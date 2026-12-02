import { loadSettings, saveSettings, isConfigured, validateConnection, validateSettings } from './lib/settings.js';
import { ping, listTabs } from './lib/api.js';
import { scheduleReminder } from './lib/reminder.js';

const $ = (id) => document.getElementById(id);
const form = $('form');
const url = $('url');
const secret = $('secret');
const toggleSecret = $('toggle-secret');
const tabSelect = $('tab');
const nameInput = $('name');
const nameHelp = $('name-help');
const testBtn = $('test');
const testStatus = $('test-status');
const reminderOn = $('reminder-on');
const time = $('time');
const allowDelete = $('allow-delete');
const saveBtn = $('save');
const saveStatus = $('save-status');

// The tab is picked from a list the sheet provides. Scripts older than version 4 can't list their
// tabs, so for those the name is typed instead (typedName = true).
let typedName = false;
const fields = { webAppUrl: [url, $('url-error')], secret: [secret, $('secret-error')], name: [tabSelect, $('name-error')], reminderTime: [time, $('time-error')] };

const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();

function currentName() {
  return typedName ? nameInput.value.trim() : tabSelect.value;
}

function readForm() {
  return {
    webAppUrl: url.value.trim(),
    secret: secret.value.trim(),
    name: currentName(),
    reminderOn: reminderOn.checked,
    reminderTime: time.value,
    allowDelete: allowDelete.checked,
  };
}

function showErrors(errors) {
  for (const [name, [input, out]] of Object.entries(fields)) {
    out.textContent = errors[name] || '';
    input.setAttribute('aria-invalid', String(Boolean(errors[name])));
  }
  const first = Object.keys(fields).find((name) => errors[name]);
  if (first) fields[first][0].focus();
  return !first;
}

function setStatus(el, text, kind = '') {
  el.textContent = text;
  el.className = 'status' + (kind ? ' ' + kind : '');
}

function syncReminder() {
  time.disabled = !reminderOn.checked;
}

function addOption(value, label) {
  const o = document.createElement('option');
  o.value = value;
  o.textContent = label; // tab names come from the sheet: text only, never markup
  tabSelect.append(o);
}

// tabs: the sheet's journal tabs, or null when not loaded yet. "" means the Journal tab.
function fillTabs(tabs, selected) {
  tabSelect.replaceChildren();
  addOption('', 'Journal');
  for (const t of tabs || []) if (!sameName(t, 'Journal')) addOption(t, t);
  const known = !selected || sameName(selected, 'Journal') || (tabs || []).some((t) => sameName(t, selected));
  if (selected && !sameName(selected, 'Journal') && (!known || !tabs)) {
    addOption(selected, tabs ? `${selected} (not in this sheet)` : selected);
  }
  const match = [...tabSelect.options].find((o) => o.value && sameName(o.value, selected));
  tabSelect.value = match ? match.value : '';
}

function useTypedName(name) {
  typedName = true;
  tabSelect.hidden = true;
  nameInput.hidden = false;
  nameInput.value = name;
  fields.name[0] = nameInput;
  nameHelp.textContent = 'This sheet’s script can’t list its tabs yet: type your tab’s name exactly (or leave empty ' +
    'for Journal), or ask the owner to update the script.';
}

// Loads the tab list into the picker. Returns the list, or null for an older script (then the
// name is typed instead). Other errors are thrown unless quiet.
async function loadTabs(conn, quiet) {
  if (typedName) return null;
  // A list that arrives after the URL or key was edited belongs to the other sheet: ignore it.
  const stale = () => url.value.trim() !== conn.webAppUrl || secret.value.trim() !== conn.secret;
  try {
    const tabs = await listTabs(conn);
    if (stale()) return null;
    fillTabs(tabs, currentName());
    return tabs;
  } catch (err) {
    if (stale()) return null;
    if (err.code === 'BAD_REQUEST') {
      useTypedName(currentName());
      return null;
    }
    if (!quiet) throw err;
    return null;
  }
}

async function init() {
  const s = await loadSettings();
  url.value = s.webAppUrl;
  secret.value = s.secret;
  fillTabs(null, s.name);
  reminderOn.checked = s.reminderOn;
  time.value = s.reminderTime;
  allowDelete.checked = s.allowDelete;
  syncReminder();
  $('welcome').hidden = isConfigured(s);
  if (isConfigured(s)) loadTabs(s, true);
}

toggleSecret.addEventListener('click', () => {
  const show = secret.type === 'password';
  secret.type = show ? 'text' : 'password';
  toggleSecret.textContent = show ? 'Hide' : 'Show';
  toggleSecret.setAttribute('aria-pressed', String(show));
});

// A result for different values would be misleading, so editing clears it.
for (const input of [url, secret, nameInput]) input.addEventListener('input', () => setStatus(testStatus, ''));
tabSelect.addEventListener('change', () => setStatus(testStatus, ''));
form.addEventListener('input', () => setStatus(saveStatus, ''));
form.addEventListener('change', () => setStatus(saveStatus, ''));
reminderOn.addEventListener('change', syncReminder);

testBtn.addEventListener('click', async () => {
  if (!showErrors(validateConnection(readForm()))) return setStatus(testStatus, '');
  testBtn.disabled = true;
  setStatus(testStatus, 'Testing…');
  let s = readForm();
  try {
    const tabs = await loadTabs(s, false);
    s = readForm();
    if (tabs && s.name && !tabs.some((t) => sameName(t, s.name))) {
      setStatus(testStatus, `No journal tab named “${s.name}” in this sheet. Pick your tab from the list.`, 'error');
      return;
    }
    const body = await ping(s);
    setStatus(testStatus, `✓ Connected to tab “${body.sheet}”`, 'ok');
  } catch (err) {
    const msg = err.code === 'NO_TAB'
      ? `No journal tab named “${s.name}” in the sheet. Check the spelling, or add it with Daily Journal → Add person.`
      : err.message;
    setStatus(testStatus, msg, 'error');
  } finally {
    testBtn.disabled = false;
  }
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const s = readForm();
  if (!showErrors(validateSettings(s))) return setStatus(saveStatus, 'Fix the fields above.', 'error');
  saveBtn.disabled = true;
  try {
    await saveSettings(s);
    await scheduleReminder();
    $('welcome').hidden = true;
    setStatus(saveStatus, 'Settings saved ✓', 'ok');
  } catch (_) {
    setStatus(saveStatus, "Couldn't save settings. Try again.", 'error');
  } finally {
    saveBtn.disabled = false;
  }
});

init();
