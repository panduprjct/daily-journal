// The one unsaved draft, kept in chrome.storage.session: RAM only, erased when Chrome quits.
// Entry text never goes to chrome.storage.local or anywhere else on disk.

import { isDateKey } from './dates.js';

const KEY = 'draft';

// { date, today, tomorrow, baseUpdatedAt, target } or null. baseUpdatedAt is the sheet row's updatedAt
// when editing started ('' if the date had no row), to notice edits made elsewhere meanwhile.
// target says which journal the text belongs to (see draftTarget), so it is never offered for another one.
export async function readDraft() {
  const { [KEY]: d } = await chrome.storage.session.get(KEY);
  const ok = d && isDateKey(d.date) && typeof d.today === 'string' && typeof d.tomorrow === 'string'
    && typeof d.baseUpdatedAt === 'string' && (d.target === undefined || typeof d.target === 'string');
  return ok ? d : null;
}

export function writeDraft({ date, today, tomorrow, baseUpdatedAt, target }) {
  return chrome.storage.session.set({ [KEY]: { date, today, tomorrow, baseUpdatedAt, target } });
}

// The journal a draft belongs to: the sheet's Web App URL and the person's tab name (no key).
export function draftTarget(settings) {
  return `${settings.webAppUrl}\n${settings.name || ''}`;
}

export function clearDraft() {
  return chrome.storage.session.remove(KEY);
}
