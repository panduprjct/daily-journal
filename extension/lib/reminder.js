// Daily reminder: a one-shot alarm at the next local reminder time, re-created after each firing
// so it stays exact. All state lives in chrome.storage and alarms (the service worker may stop anytime).

import { loadSettings, isConfigured } from './settings.js';
import { post } from './api.js';
import { localToday } from './dates.js';

export const ALARM = 'reminder';
export const NOTIFICATION = 'reminder';
const LAST_KEY = 'lastRemindedDate'; // a date string only; no entry text

const minutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

// Next local occurrence of hh:mm, as a timestamp. Built from local date parts, so it follows the
// computer's time zone (and any daylight-saving change) instead of a fixed 24-hour step.
export function nextReminderTime(hhmm, now = new Date()) {
  const m = minutes(hhmm);
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Math.floor(m / 60), m % 60);
  if (t <= now) t.setDate(t.getDate() + 1);
  return t.getTime();
}

export function isPastReminderTime(hhmm, now = new Date()) {
  return now.getHours() * 60 + now.getMinutes() >= minutes(hhmm);
}

export async function scheduleReminder() {
  const s = await loadSettings();
  await chrome.alarms.clear(ALARM);
  if (s.reminderOn && isConfigured(s)) {
    await chrome.alarms.create(ALARM, { when: nextReminderTime(s.reminderTime) });
  }
}

// Notifies once per day, and only if today's entry is empty (or the sheet can't be reached).
export async function maybeRemind() {
  const s = await loadSettings();
  if (!s.reminderOn || !isConfigured(s)) return;
  const today = localToday();
  const { [LAST_KEY]: last } = await chrome.storage.local.get(LAST_KEY);
  if (last === today) return;
  let message = '';
  try {
    const { entry } = await post('get', { date: today });
    const blank = (v) => typeof v !== 'string' || v.trim() === '';
    if (!entry || (blank(entry.today) && blank(entry.tomorrow))) message = "You haven't written today's entry yet.";
  } catch (_) {
    message = "Couldn't check your sheet. Have you written today?";
  }
  if (message) {
    // Re-creating an id that is still in the notification centre only updates it without a banner,
    // so yesterday's unread reminder would swallow today's. Clear it first.
    await chrome.notifications.clear(NOTIFICATION);
    await chrome.notifications.create(NOTIFICATION, {
      type: 'basic',
      iconUrl: 'icons/128.png',
      title: 'Daily journal',
      message,
      buttons: [{ title: 'Write now' }],
      silent: true,
    });
  }
  await chrome.storage.local.set({ [LAST_KEY]: today });
}

export async function openJournal() {
  try {
    await chrome.action.openPopup();
  } catch (_) {
    // Chrome refuses when no browser window is focused; a small window works everywhere.
    await chrome.windows.create({ url: chrome.runtime.getURL('popup.html'), type: 'popup', width: 400, height: 560 });
  }
}
