/** @OnlyCurrentDoc */
// Daily Journal — Apps Script Web App.
// Paste into the sheet's Extensions → Apps Script → Code.gs. Setup guides: docs/ in the project.
// The key lives in Project Settings → Script properties → SECRET, never in this file.
// Personal use: requests without a name read and write the "Journal" tab.
// Team use: everyone shares the key, and each request names the person's own tab (e.g. "Rina").
// The tab must already exist and look like a journal tab, so a typo can't write anywhere else.
// The "tabs" action lists the journal tabs (names only) so the extension's Settings can offer a picker.
// @OnlyCurrentDoc limits the authorization to this one spreadsheet instead of all of them.

// API version reported by ping. Bump it whenever the API changes; changes only add, never
// remove or rename. The extension warns when a sheet's script is older than it needs.
const VERSION = 4;
const TAB = 'Journal';
const HEADERS = ['Date', 'Today', 'Tomorrow', 'Created at', 'Updated at'];
const MAX_TEXT = 20000;
const DATETIME = 'yyyy-mm-dd hh:mm:ss';
// Person tab names: plain, so they are safe to show anywhere and can't look like a range.
const NAME_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,39}$/u;

// ---- Sheet menu ----

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Daily Journal')
    .addItem('Set up', 'setUp')
    .addItem('New secret key…', 'newSecret')
    .addSeparator()
    .addItem('Add person…', 'addPerson')
    .addToUi();
}

// Creates and formats the Journal tab, then creates a secret key if there is none yet.
function setUp() {
  const ui = SpreadsheetApp.getUi();
  ensureTab(TAB);
  if (props().getProperty('SECRET')) {
    ui.alert('Daily Journal',
      'The sheet is set up and already has a secret key (Extensions → Apps Script → Project Settings → ' +
      'Script properties). To replace it, use Daily Journal → New secret key.', ui.ButtonSet.OK);
    return;
  }
  const secret = newKey();
  props().setProperty('SECRET', secret);
  showKey(secret, 'Next: Extensions → Apps Script → Deploy → New deployment → Web app ' +
    '(Execute as: Me, Who has access: Anyone). Also check that File → Settings → Time zone is yours.');
}

function newSecret() {
  const ui = SpreadsheetApp.getUi();
  const answer = ui.alert('Replace the secret key?',
    'The extension stops working until the new key is pasted into its Settings — for a team sheet, ' +
    'on everyone\'s extension.', ui.ButtonSet.OK_CANCEL);
  if (answer !== ui.Button.OK) return;
  const secret = newKey();
  props().setProperty('SECRET', secret);
  showKey(secret, '');
}

// Team use: creates a formatted journal tab for a person. Their extension uses it when its
// "Your tab" setting is this tab.
function addPerson() {
  const ui = SpreadsheetApp.getUi();
  const res = ui.prompt('Add person', 'Their name, used as their tab name, e.g. Rina (letters, numbers, spaces, . _ -):',
    ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  const name = res.getResponseText().trim();
  if (!NAME_PATTERN.test(name) || name.toLowerCase() === TAB.toLowerCase()) {
    ui.alert('Add person', 'That name can\'t be used. Use up to 40 letters, numbers, spaces, dots, dashes or ' +
      'underscores, starting with a letter or number. "Journal" is the default tab.', ui.ButtonSet.OK);
    return;
  }
  if (SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name)) {
    ui.alert('Add person', 'A tab named "' + name + '" already exists.', ui.ButtonSet.OK);
    return;
  }
  ensureTab(name);
  ui.alert('Add person', 'Added the tab "' + name + '". ' + name + ' picks it under "Your tab" in the ' +
    'extension\'s Settings, using this sheet\'s Web App URL and key.', ui.ButtonSet.OK);
}

// The key is hex, so nothing here can inject markup.
function showKey(key, next) {
  const html = HtmlService.createHtmlOutput(
    '<div style="font:14px/1.5 Arial,sans-serif">' +
    '<p>Copy this key into your password manager and into the extension\'s Settings. For a team sheet, ' +
    'send it to each member privately, not in a group chat.</p>' +
    '<input id="k" readonly value="' + key + '" onfocus="this.select()" ' +
    'style="width:100%;box-sizing:border-box;font:13px monospace;padding:6px">' +
    '<p><button onclick="var k=document.getElementById(\'k\');k.select();document.execCommand(\'copy\');' +
    'this.textContent=\'Copied\'">Copy</button></p>' +
    (next ? '<p>' + next + '</p>' : '') +
    '</div>').setWidth(480).setHeight(300);
  SpreadsheetApp.getUi().showModalDialog(html, 'Your secret key');
}

// Safe to run again: never touches existing rows' values.
function ensureTab(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    // A fresh copy has one empty tab ("Sheet1"); reuse it for Journal instead of leaving it around.
    const sheets = ss.getSheets();
    const reuse = name === TAB && sheets.length === 1 && sheets[0].getLastRow() === 0;
    sheet = reuse ? sheets[0].setName(TAB) : ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
  sheet.setFrozenRows(1);
  const rows = sheet.getMaxRows();
  sheet.getRange(1, 1, rows, 3).setNumberFormat('@');
  sheet.getRange(1, 2, rows, 2).setWrap(true);
  if (rows > 1) sheet.getRange(2, 4, rows - 1, 2).setNumberFormat(DATETIME);
  return sheet;
}

function props() {
  return PropertiesService.getScriptProperties();
}

// 64 random hex characters from two random UUIDs.
function newKey() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
}

// ---- Web App ----

function doGet() { return json({ ok: false, error: 'BAD_REQUEST' }); } // opening the URL shows nothing

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (_) { return json({ ok: false, error: 'BAD_REQUEST' }); }
  if (!req || typeof req !== 'object') return json({ ok: false, error: 'BAD_REQUEST' });
  const secret = props().getProperty('SECRET');
  if (!secret || req.key !== secret) return json({ ok: false, error: 'UNAUTHORIZED' });
  try {
    if (req.action === 'tabs') return json({ ok: true, tabs: journalTabs() });
    const sheet = journalSheet(req.name);
    if (!sheet) return json({ ok: false, error: 'NO_TAB' });
    // Every answer names the tab it used, so the extension can tell an older script that ignores names.
    const tab = sheet.getName();
    switch (req.action) {
      case 'ping':   return json({ ok: true, sheet: tab, version: VERSION });
      case 'get':    return json(withTab(getEntry(sheet, req.date), tab));
      case 'save':   return withLock(() => withTab(saveEntry(sheet, req), tab));
      case 'delete': return withLock(() => withTab(deleteEntry(sheet, req.date), tab));
      default:       return json({ ok: false, error: 'BAD_REQUEST' });
    }
  } catch (err) {
    console.error(err && err.stack || err); // execution log only; never includes entry text
    return json({ ok: false, error: 'SERVER_ERROR' });
  }
}

// No name → the Journal tab. A name → that person's tab, which must exist and have the journal
// header row, so a typo or another tab's name ("Budget") can never receive entries. null if not.
function journalSheet(name) {
  if (name === undefined || name === null || name === '') return getSheet(TAB);
  if (typeof name !== 'string' || !NAME_PATTERN.test(name.trim())) return null;
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name.trim());
  return sheet && isJournalTab(sheet) ? sheet : null;
}

// Names of the tabs a request may name, in sheet order: journal header row and a valid name.
function journalTabs() {
  return SpreadsheetApp.getActiveSpreadsheet().getSheets()
    .filter((s) => NAME_PATTERN.test(s.getName()) && isJournalTab(s))
    .map((s) => s.getName());
}

function isJournalTab(sheet) {
  if (sheet.getLastColumn() < HEADERS.length) return false;
  const head = sheet.getRange(1, 1, 1, HEADERS.length).getDisplayValues()[0].map((h) => h.trim());
  return head.join('|') === HEADERS.join('|');
}

function withTab(result, tab) {
  if (result.ok) result.sheet = tab;
  return result;
}

// { ok, entry: { date, today, tomorrow, updatedAt } | null, prevTomorrow }
function getEntry(sheet, date) {
  if (!isValidDate(date)) return { ok: false, error: 'BAD_REQUEST' };
  const prev = previousDate(date);
  // get runs without the lock, so a save inserting an earlier date between the two reads would
  // shift the rows. Check the rows still hold the expected dates; never return another day's text.
  for (let attempt = 0; attempt < 2; attempt++) {
    const dates = readDates(sheet);
    const row = rowOf(dates, date);
    const prevRow = rowOf(dates, prev);
    const values = readRows(sheet, [row, prevRow]);
    if (!holds(values, row, date) || !holds(values, prevRow, prev)) continue;
    let entry = null;
    if (row) {
      const v = values[row];
      entry = { date: date, today: readText(v[1]), tomorrow: readText(v[2]), updatedAt: isoTime(v[4]) };
    }
    const prevTomorrow = prevRow ? readText(values[prevRow][2]) : '';
    return { ok: true, entry: entry, prevTomorrow: prevTomorrow };
  }
  return { ok: false, error: 'BUSY' };
}

// Whether the row read back still has this date in column A (0 = no row, nothing to check).
// A cell Sheets turned into a real date can't be compared as text; it was matched by its display value.
function holds(values, row, date) {
  if (!row) return true;
  const a = values[row][0];
  return typeof a !== 'string' || a.trim() === date;
}

// Upsert by date. Runs under the script lock.
function saveEntry(sheet, req) {
  const { date, today, tomorrow } = req;
  if (!isValidDate(date) || !isValidText(today) || !isValidText(tomorrow)) return { ok: false, error: 'BAD_REQUEST' };
  const now = nowToSecond();
  const dates = readDates(sheet);
  let row = rowOf(dates, date);
  const created = !row;
  if (created) {
    // Keep the sheet in date order, oldest first: insert above the first later date, else append.
    const later = dates.findIndex((d) => d !== '' && d > date);
    if (later >= 0) {
      row = later + 2;
      sheet.insertRowBefore(row);
    } else {
      row = dates.length + 2;
      if (row > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 1);
    }
    sheet.getRange(row, 1, 1, 5)
      .setFontWeight('normal') // a row inserted under the header would otherwise copy its bold
      .setNumberFormats([['@', '@', '@', DATETIME, DATETIME]])
      .setValues([[date, safeText(today), safeText(tomorrow), now, now]]);
  } else {
    sheet.getRange(row, 2, 1, 2).setNumberFormat('@').setValues([[safeText(today), safeText(tomorrow)]]);
    sheet.getRange(row, 5).setNumberFormat(DATETIME).setValue(now);
  }
  SpreadsheetApp.flush();
  return { ok: true, created: created, updatedAt: now.toISOString() };
}

// Runs under the script lock.
function deleteEntry(sheet, date) {
  if (!isValidDate(date)) return { ok: false, error: 'BAD_REQUEST' };
  const row = rowOf(readDates(sheet), date);
  if (!row) return { ok: true, deleted: false };
  // Sheets refuses to delete the last non-frozen row, so clear it instead.
  if (sheet.getMaxRows() - sheet.getFrozenRows() <= 1) sheet.getRange(row, 1, 1, 5).clearContent();
  else sheet.deleteRow(row);
  SpreadsheetApp.flush();
  return { ok: true, deleted: true };
}

function getSheet(name) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sheet) throw new Error('Tab "' + name + '" not found');
  return sheet;
}

// Column A below the header as shown in the sheet, in one call: dates[i] is row i + 2.
function readDates(sheet) {
  const last = sheet.getLastRow();
  if (last < 2) return [];
  return sheet.getRange(2, 1, last - 1, 1).getDisplayValues().map((r) => r[0].trim());
}

// Row number of the date (exact match), or 0.
function rowOf(dates, date) {
  const i = dates.indexOf(date);
  return i < 0 ? 0 : i + 2;
}

// Columns A–E of the given rows (0s are skipped) as { row: values }. Neighbouring rows,
// like a date and the day before in a sorted sheet, come back in a single call.
function readRows(sheet, rows) {
  const wanted = rows.filter(Boolean);
  const out = {};
  if (!wanted.length) return out;
  const lo = Math.min(...wanted);
  const hi = Math.max(...wanted);
  if (hi - lo <= 1) {
    const block = sheet.getRange(lo, 1, hi - lo + 1, 5).getValues();
    for (const r of wanted) out[r] = block[r - lo];
  } else {
    for (const r of wanted) out[r] = sheet.getRange(r, 1, 1, 5).getValues()[0];
  }
  return out;
}

function isValidDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

function isValidText(s) {
  return typeof s === 'string' && s.length <= MAX_TEXT;
}

// Calendar arithmetic in UTC so the script's time zone can't shift the day.
function previousDate(s) {
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d - 1));
  const pad = (n) => String(n).padStart(2, '0');
  return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate());
}

// Text starting with = + - @ would become a formula; a leading apostrophe keeps it plain text.
// Sheets always swallows one leading apostrophe on write (even in plain-text cells), so text
// that already starts with one gets an extra one too, or it would be lost.
function safeText(s) {
  return /^[=+\-@']/.test(s) ? "'" + s : s;
}

// Sheets already dropped the escape apostrophe on write, so values read back as typed.
function readText(v) {
  return v == null ? '' : String(v);
}

// Whole seconds, so the updatedAt returned by save equals the one get reads back later.
function nowToSecond() {
  return new Date(Math.floor(Date.now() / 1000) * 1000);
}

function isoTime(v) {
  if (v instanceof Date) return new Date(Math.round(v.getTime() / 1000) * 1000).toISOString();
  return v == null ? '' : String(v);
}

function withLock(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return json({ ok: false, error: 'BUSY' });
  try { return json(fn()); } finally { lock.releaseLock(); }
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
