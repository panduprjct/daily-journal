// Calls the Apps Script Web App. Every call is a POST with a JSON body sent as text/plain,
// so Apps Script reads it from e.postData.contents. The secret travels in the body, never the URL.

import { loadSettings, isWebAppUrl } from './settings.js';

// Lowest script VERSION (apps-script/Code.gs) this extension works with.
export const MIN_SCRIPT_VERSION = 1;
const TIMEOUT_MS = 20000;

export const MESSAGES = {
  NETWORK: 'No internet connection.',
  TIMEOUT: "Google didn't respond. Try again.",
  UNAUTHORIZED: 'Secret key rejected. Check Settings.',
  BUSY: 'The sheet is busy. Try again in a moment.',
  BAD_REQUEST: 'Invalid date or text too long.',
  SERVER_ERROR: 'Script error. Check the Web App deployment in Settings.',
  OUTDATED: "Your sheet's script is outdated. Paste the new Code.gs into it and deploy a new version.",
  BAD_URL: 'The Web App URL is invalid. Check Settings.',
  NO_TAB: "Your tab isn't in the sheet anymore. In Settings, click Test connection and pick your tab again.",
};

export class ApiError extends Error {
  constructor(code) {
    const known = Object.hasOwn(MESSAGES, code) ? code : 'SERVER_ERROR';
    super(MESSAGES[known]);
    this.name = 'ApiError';
    this.code = known;
  }
}

// key, action and name come only from the settings and the caller's action, never from data.
function requestBody(data, secret, action, name) {
  const body = { ...data, key: secret, action };
  delete body.name;
  if (name) body.name = name;
  return body;
}

// conn = { webAppUrl, secret, name }; defaults to the saved settings.
// Resolves with the response body when ok is true, otherwise throws an ApiError.
export async function post(action, data = {}, conn = null) {
  const { webAppUrl, secret, name = '' } = conn || await loadSettings();
  // A text/plain POST needs no CORS preflight, so a wrong URL would receive the secret. Never send it
  // anywhere but an Apps Script Web App, even if storage holds something else.
  if (!isWebAppUrl(webAppUrl)) throw new ApiError('BAD_URL');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res, text;
  try {
    res = await fetch(webAppUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(requestBody(data, secret, action, name)),
      credentials: 'omit', // never send Google cookies; the secret is the only credential
      signal: controller.signal,
    });
    text = await res.text();
  } catch (_) {
    throw new ApiError(controller.signal.aborted ? 'TIMEOUT' : 'NETWORK');
  } finally {
    clearTimeout(timer);
  }
  // Apps Script answers with an HTML page when the deployment is missing or not authorized.
  let body;
  try { body = JSON.parse(text); } catch (_) { throw new ApiError('SERVER_ERROR'); }
  if (!res.ok || !body || typeof body !== 'object') throw new ApiError('SERVER_ERROR');
  if (body.ok !== true) throw new ApiError(body.error);
  // A script older than version 3 ignores the name and would use the Journal tab instead. Every
  // save is preceded by a get, so this stops it before anything is written to the wrong tab.
  if (name && (typeof body.sheet !== 'string' || body.sheet.toLowerCase() !== name.toLowerCase())) {
    throw new ApiError('OUTDATED');
  }
  return body;
}

// Names of the journal tabs in the sheet (script version 4+). Asked without a name, since it is
// about the whole sheet. An older script answers BAD_REQUEST, which the caller treats as "no list".
export async function listTabs(conn) {
  const body = await post('tabs', {}, { ...conn, name: '' });
  if (!Array.isArray(body.tabs) || !body.tabs.every((t) => typeof t === 'string')) throw new ApiError('SERVER_ERROR');
  return body.tabs;
}

// Checks the connection and that the sheet's script is new enough for this extension.
export async function ping(conn = null) {
  const body = await post('ping', {}, conn);
  if (!(body.version >= MIN_SCRIPT_VERSION)) throw new ApiError('OUTDATED');
  return body;
}
