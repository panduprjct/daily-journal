import { loadSettings, isConfigured } from './lib/settings.js';
import { post } from './lib/api.js';
import { readDraft, writeDraft, clearDraft, draftTarget } from './lib/draft.js';
import { localToday, isDateKey, addDays, formatLabel, formatShort, formatClock, formatStamp } from './lib/dates.js';

const MAX_TEXT = 20000;
const COUNTER_FROM = 18000;
const SAVED_FLASH_MS = 3000;
const DELETE_CONFIRM_MS = 5000;
const DRAFT_DEBOUNCE_MS = 300;
const SETTINGS_ERRORS = new Set(['UNAUTHORIZED', 'SERVER_ERROR', 'BAD_URL', 'NO_TAB', 'OUTDATED']);

const $ = (id) => document.getElementById(id);
const el = {
  prev: $('prev'), next: $('next'), todayBtn: $('today-btn'),
  dateBtn: $('date-btn'), dateLabel: $('date-label'), dateInput: $('date-input'),
  discardBar: $('discard-bar'), discardText: $('discard-text'), discardYes: $('discard-yes'), discardNo: $('discard-no'),
  today: $('today'), tomorrow: $('tomorrow'), todayCount: $('today-count'), tomorrowCount: $('tomorrow-count'),
  hint: $('hint'), usePlan: $('use-plan'), conflict: $('conflict'),
  error: $('error'), errorText: $('error-text'), retry: $('retry'), errorSettings: $('error-settings'),
  status: $('status'), discard: $('discard'), save: $('save'),
  del: $('delete'), delCancel: $('delete-cancel'), delConfirm: $('delete-confirm'),
};

// All UI state; the textareas themselves hold the text being edited.
const state = {
  date: '',
  // loading:   fetching the date, fields locked
  // checking:  a restored draft is editable while the sheet is checked in the background
  // ready | saving | deleting | loadError
  phase: 'loading',
  row: null,           // { today, tomorrow } as stored in the sheet, or null when the date has no row
  updatedAt: '',       // the row's last save (ISO)
  baseUpdatedAt: '',   // the row's updatedAt when editing started; differs from updatedAt → changed elsewhere
  prevTomorrow: '',    // the day before's plan, offered as ghost text when the date has no row
  error: '',           // message for the red box
  errorCode: '',
  failed: '',          // what the error was about: save | delete | check
  notice: '',          // one-off status text, e.g. "Nothing to save"
  savedFlash: false,   // "Saved ✓" shown for a few seconds after a save
  pendingDate: null,   // date waiting behind the "Discard unsaved changes?" bar
  confirmDelete: false,
  checked: false,      // a get for this date succeeded since it was opened; Save requires it
};
let settings = null;
let requestId = 0;     // only the newest get may update the form (fast date clicking)
let flashTimer = 0;
let confirmTimer = 0;
let draftTimer = 0;

const base = () => state.row || { today: '', tomorrow: '' };
const isDirty = () => el.today.value !== base().today || el.tomorrow.value !== base().tomorrow;
const editable = () => state.phase === 'ready' || state.phase === 'checking';
const ghost = () => (!state.row && state.prevTomorrow.trim() ? state.prevTomorrow : '');
const conflict = () => state.phase === 'ready' && state.updatedAt !== state.baseUpdatedAt;

// ---- session draft ----

function persistDraft() {
  clearTimeout(draftTimer);
  draftTimer = 0;
  if (!editable()) return;
  if (isDirty()) {
    writeDraft({ date: state.date, today: el.today.value, tomorrow: el.tomorrow.value, baseUpdatedAt: state.baseUpdatedAt, target: draftTarget(settings) });
  } else {
    clearDraft();
  }
}

function scheduleDraft() {
  clearTimeout(draftTimer);
  draftTimer = setTimeout(persistDraft, DRAFT_DEBOUNCE_MS);
}

// The popup is destroyed as soon as it loses focus, so never leave the last keystrokes in a timer.
function flushDraft() {
  if (draftTimer) persistDraft();
}

function dropDraft() {
  clearTimeout(draftTimer);
  draftTimer = 0;
  clearDraft();
}

// ---- rendering ----

function statusLine() {
  const { phase } = state;
  if (phase === 'loading') return ['Loading…', ''];
  if (phase === 'loadError') return ["Couldn't load", 'is-error'];
  if (phase === 'saving') return ['Saving…', ''];
  if (phase === 'deleting') return ['Deleting…', ''];
  if (state.confirmDelete) return ['', ''];
  const stamped = !Number.isNaN(Date.parse(state.updatedAt));
  if (state.savedFlash) return [stamped ? `Saved ✓ ${formatClock(state.updatedAt)}` : 'Saved ✓', 'is-ok'];
  if (state.failed === 'save') return ['Not saved', 'is-error'];
  if (state.failed === 'delete') return ['Not deleted', 'is-error'];
  if (state.notice) return [state.notice, ''];
  if (isDirty()) return ['Unsaved changes', ''];
  if (state.row) return [stamped ? `Last saved ${formatStamp(state.updatedAt)}` : 'Saved entry', ''];
  return ['New entry', ''];
}

function renderCounter(textarea, out) {
  const n = textarea.value.length;
  out.hidden = n <= COUNTER_FROM;
  out.textContent = `${n.toLocaleString('en-US')} / ${MAX_TEXT.toLocaleString('en-US')}`;
  out.classList.toggle('near', n >= MAX_TEXT);
}

function render() {
  const { phase } = state;
  const busy = phase === 'saving' || phase === 'deleting';
  el.dateLabel.textContent = formatLabel(state.date);
  el.dateInput.value = state.date;
  for (const b of [el.prev, el.next, el.todayBtn, el.dateBtn]) b.disabled = busy;

  const locked = phase === 'loading' || phase === 'loadError';
  for (const t of [el.today, el.tomorrow]) {
    t.disabled = locked;
    t.readOnly = busy;
  }
  renderCounter(el.today, el.todayCount);
  renderCounter(el.tomorrow, el.tomorrowCount);

  el.today.placeholder = ghost();
  el.hint.hidden = !(ghost() && el.today.value === '' && editable());

  el.discardBar.hidden = !state.pendingDate;
  if (state.pendingDate) el.discardText.textContent = `Discard unsaved changes for ${formatShort(state.date)}?`;
  el.conflict.hidden = !(conflict() && isDirty());

  el.error.hidden = !state.error;
  el.errorText.textContent = state.error;
  el.retry.hidden = phase !== 'loadError';
  el.errorSettings.hidden = !SETTINGS_ERRORS.has(state.errorCode);

  const [text, kind] = statusLine();
  el.status.textContent = text;
  el.status.className = 'status' + (kind ? ' ' + kind : '');

  const confirming = state.confirmDelete;
  el.discard.hidden = confirming || !editable() || !isDirty();
  el.del.hidden = confirming || !(settings.allowDelete && state.row && phase === 'ready');
  el.delCancel.hidden = !confirming;
  el.delConfirm.hidden = !confirming;
  el.save.hidden = confirming;
  el.save.disabled = phase !== 'ready';
  el.save.textContent = phase === 'saving' ? 'Saving…' : 'Save';
}

function clearFlash() {
  clearTimeout(flashTimer);
  state.savedFlash = false;
}

function cancelConfirm() {
  clearTimeout(confirmTimer);
  state.confirmDelete = false;
}

function setError(err, failed) {
  state.error = err.code === 'NETWORK' && failed === 'save' ? 'No internet connection. Your text is still here.' : err.message;
  state.errorCode = err.code || '';
  state.failed = failed;
}

function clearError() {
  Object.assign(state, { error: '', errorCode: '', failed: '' });
}

function focusEnd(textarea) {
  textarea.focus();
  textarea.setSelectionRange(textarea.value.length, textarea.value.length);
}

function applyEntry(entry, prevTomorrow) {
  const text = (v) => (typeof v === 'string' ? v : ''); // a malformed reply must never show "undefined"
  state.row = entry ? { today: text(entry.today), tomorrow: text(entry.tomorrow) } : null;
  state.updatedAt = entry ? text(entry.updatedAt) : '';
  state.prevTomorrow = text(prevTomorrow);
}

// ---- loading ----

// Opens a date fresh from the sheet. Any draft is dropped: leaving a date with unsaved text
// only happens after the Discard prompt.
async function load(date, notice = '') {
  const id = ++requestId;
  dropDraft();
  clearFlash();
  cancelConfirm();
  clearError();
  Object.assign(state, { date, phase: 'loading', row: null, updatedAt: '', baseUpdatedAt: '', prevTomorrow: '', notice, pendingDate: null, checked: false });
  el.today.value = '';
  el.tomorrow.value = '';
  render();
  try {
    const res = await post('get', { date });
    if (id !== requestId) return; // the date changed while this was loading
    applyEntry(res.entry, res.prevTomorrow);
    state.checked = true;
    state.baseUpdatedAt = state.updatedAt;
    el.today.value = state.row ? state.row.today : '';
    el.tomorrow.value = state.row ? state.row.tomorrow : '';
    state.phase = 'ready';
  } catch (err) {
    if (id !== requestId) return;
    state.phase = 'loadError';
    setError(err, 'load');
    state.error = `Couldn't load ${formatShort(date)}. ${err.message}`;
  }
  render();
  if (state.phase === 'ready') focusEnd(el.today);
}

// Reopens an unsaved draft. The text is editable right away; the sheet is only checked in the
// background for the ghost text and for changes made elsewhere. The typed text is never replaced.
async function restore(draft) {
  const id = ++requestId;
  Object.assign(state, { date: draft.date, phase: 'checking', baseUpdatedAt: draft.baseUpdatedAt, checked: false });
  el.today.value = draft.today;
  el.tomorrow.value = draft.tomorrow;
  render();
  focusEnd(el.today);
  try {
    const res = await post('get', { date: draft.date });
    if (id !== requestId) return;
    applyEntry(res.entry, res.prevTomorrow);
    state.checked = true;
  } catch (err) {
    if (id !== requestId) return;
    // The text stays editable; Save first checks the sheet again (see verify), so it never writes
    // blind, e.g. into the wrong tab of a script that ignores the "Your tab" setting.
    setError(err, 'check');
    state.error = `Couldn't check the sheet. ${err.message}`;
    state.row = null;
    state.updatedAt = state.baseUpdatedAt;
  }
  state.phase = 'ready';
  persistDraft(); // clears the draft if it now matches the sheet
  render();
}

// ---- actions ----

async function save() {
  if (state.phase !== 'ready') return;
  const today = el.today.value;
  const tomorrow = el.tomorrow.value;
  clearFlash();
  cancelConfirm();
  clearError();
  if (!state.row && !today && !tomorrow) {
    state.notice = 'Nothing to save';
    return render();
  }
  state.notice = '';
  persistDraft();
  if (!state.checked && !(await verify())) return;
  state.phase = 'saving';
  render();
  try {
    const res = await post('save', { date: state.date, today, tomorrow });
    state.row = { today, tomorrow };
    state.updatedAt = res.updatedAt;
    state.baseUpdatedAt = res.updatedAt;
    dropDraft();
    state.savedFlash = true;
    flashTimer = setTimeout(() => { state.savedFlash = false; render(); }, SAVED_FLASH_MS);
  } catch (err) {
    // The text stays in the boxes and in the draft; Save stays enabled for a retry.
    setError(err, 'save');
  }
  state.phase = 'ready';
  render();
}

// Loads the sheet's version before a save that has none yet (a reopened draft whose check failed).
// Only a successful get proves the script uses the right tab. If the entry changed meanwhile, stop and
// show the warning; a second Save then overwrites knowingly.
async function verify() {
  state.phase = 'saving';
  render();
  try {
    const res = await post('get', { date: state.date });
    applyEntry(res.entry, res.prevTomorrow);
    state.checked = true;
  } catch (err) {
    setError(err, 'save');
    state.phase = 'ready';
    render();
    return false;
  }
  state.phase = 'ready';
  if (state.updatedAt !== state.baseUpdatedAt) {
    render();
    return false;
  }
  return true;
}

function discardChanges() {
  el.today.value = base().today;
  el.tomorrow.value = base().tomorrow;
  // Discarding takes the sheet's current version, so there is nothing left to overwrite.
  state.baseUpdatedAt = state.updatedAt;
  state.notice = '';
  clearError();
  dropDraft();
  render();
  focusEnd(el.today);
}

function askDelete() {
  clearFlash();
  state.confirmDelete = true;
  confirmTimer = setTimeout(() => { state.confirmDelete = false; render(); }, DELETE_CONFIRM_MS);
  render();
  el.delCancel.focus();
}

async function doDelete() {
  if (!state.confirmDelete || state.phase !== 'ready') return;
  cancelConfirm();
  clearError();
  state.phase = 'deleting';
  render();
  try {
    await post('delete', { date: state.date });
    dropDraft();
    Object.assign(state, { row: null, updatedAt: '', baseUpdatedAt: '', notice: 'Deleted' });
    el.today.value = '';
    el.tomorrow.value = '';
  } catch (err) {
    setError(err, 'delete'); // nothing changes
  }
  state.phase = 'ready';
  render();
  focusEnd(el.today);
}

function acceptGhost() {
  if (!ghost() || el.today.value !== '' || !editable()) return false;
  el.today.value = ghost();
  focusEnd(el.today);
  onEdit();
  return true;
}

function onEdit() {
  clearFlash();
  state.notice = '';
  if (state.failed === 'delete') clearError();
  scheduleDraft();
  render();
}

// Only one entry is edited at a time, so leaving a date with unsaved text asks first.
function goTo(date) {
  if (!isDateKey(date) || state.phase === 'saving' || state.phase === 'deleting') return render();
  if (date === state.date && state.phase !== 'loadError') return render();
  if (editable() && isDirty()) {
    state.pendingDate = date;
    render();
    el.discardNo.focus();
    return;
  }
  load(date);
}

function step(days) {
  goTo(addDays(state.pendingDate || state.date, days));
}

function openSettings() {
  flushDraft();
  chrome.runtime.openOptionsPage();
  window.close();
}

function wire() {
  el.prev.addEventListener('click', () => step(-1));
  el.next.addEventListener('click', () => step(1));
  el.todayBtn.addEventListener('click', () => goTo(localToday()));
  el.dateBtn.addEventListener('click', () => {
    try { el.dateInput.showPicker(); } catch (_) { el.dateInput.focus(); }
  });
  el.dateInput.addEventListener('change', () => goTo(el.dateInput.value));

  el.discardYes.addEventListener('click', () => load(state.pendingDate));
  el.discardNo.addEventListener('click', () => {
    state.pendingDate = null;
    render();
    focusEnd(el.today);
  });

  for (const t of [el.today, el.tomorrow]) t.addEventListener('input', onEdit);
  el.today.addEventListener('keydown', (e) => {
    const plain = !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey;
    if (plain && e.key === 'ArrowRight' && acceptGhost()) e.preventDefault();
  });
  el.usePlan.addEventListener('click', acceptGhost);

  el.save.addEventListener('click', save);
  el.discard.addEventListener('click', discardChanges);
  el.del.addEventListener('click', askDelete);
  el.delCancel.addEventListener('click', () => { cancelConfirm(); render(); });
  el.delConfirm.addEventListener('click', doDelete);
  el.retry.addEventListener('click', () => load(state.date));
  el.errorSettings.addEventListener('click', openSettings);

  document.addEventListener('keydown', (e) => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      step(e.key === 'ArrowLeft' ? -1 : 1);
    } else if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key === 'Enter') {
      e.preventDefault();
      if (!state.confirmDelete) save();
    } else if (e.key === 'Escape' && !e.defaultPrevented) {
      e.preventDefault();
      flushDraft(); // the draft stays in session memory
      window.close();
    }
  });

  window.addEventListener('blur', flushDraft);
  window.addEventListener('pagehide', flushDraft);
  document.addEventListener('visibilitychange', flushDraft);
}

async function init() {
  $('open-settings').addEventListener('click', openSettings);
  settings = await loadSettings();
  if (!isConfigured(settings)) {
    $('setup').hidden = false;
    return;
  }
  $('main').hidden = false;
  wire();
  const draft = await readDraft();
  // A draft written for another sheet or another tab must never be saved into this one.
  // (Drafts from before targets existed can only belong to the one journal there was.)
  if (draft && (draft.target === undefined || draft.target === draftTarget(settings))) restore(draft);
  else load(localToday(), draft ? 'Unsaved text for another journal was discarded.' : '');
}

init();
