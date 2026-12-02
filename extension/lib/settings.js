// Settings live in chrome.storage.local. Entry text is never stored here.

const KEY = 'settings';

export const DEFAULTS = {
  webAppUrl: '',
  secret: '',
  name: '',          // team sheets: the tab to use, e.g. "Rina"; empty = the Journal tab
  reminderOn: true,
  reminderTime: '21:00',
  allowDelete: false,
};

const URL_PATTERN = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;
// Same rule as the script's person tab names.
const NAME_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,39}$/u;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
export const MIN_SECRET_LENGTH = 24;

export async function loadSettings() {
  const { [KEY]: stored } = await chrome.storage.local.get(KEY);
  return { ...DEFAULTS, ...stored };
}

// Only the known fields are written, so nothing else can end up in storage by accident.
export async function saveSettings(s) {
  const { webAppUrl, secret, name, reminderOn, reminderTime, allowDelete } = s;
  await chrome.storage.local.set({ [KEY]: { webAppUrl, secret, name, reminderOn, reminderTime, allowDelete } });
}

export function isWebAppUrl(url) {
  return typeof url === 'string' && URL_PATTERN.test(url);
}

export function isConfigured(s) {
  return isWebAppUrl(s.webAppUrl) && s.secret.length >= MIN_SECRET_LENGTH;
}

// Field name → message, for the connection fields only (Test connection needs nothing else).
export function validateConnection(s) {
  const errors = {};
  if (!s.webAppUrl) errors.webAppUrl = 'Paste the Web App URL.';
  else if (!URL_PATTERN.test(s.webAppUrl)) {
    errors.webAppUrl = 'Must start with https://script.google.com/macros/s/ and end with /exec.';
  }
  if (!s.secret) errors.secret = 'Paste the secret key.';
  else if (s.secret.length < MIN_SECRET_LENGTH) errors.secret = `At least ${MIN_SECRET_LENGTH} characters.`;
  if (s.name && !NAME_PATTERN.test(s.name)) {
    errors.name = 'Up to 40 letters, numbers, spaces, dots, dashes or underscores, starting with a letter or number.';
  }
  return errors;
}

export function validateSettings(s) {
  const errors = validateConnection(s);
  if (s.reminderOn && !TIME_PATTERN.test(s.reminderTime)) errors.reminderTime = 'Pick a time.';
  return errors;
}
