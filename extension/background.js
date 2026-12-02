// Service worker: no DOM, may stop at any time, so it keeps no state in globals.
// Listeners are registered at the top level so Chrome can wake the worker for them.

import { loadSettings } from './lib/settings.js';
import { ALARM, NOTIFICATION, scheduleReminder, maybeRemind, isPastReminderTime, openJournal } from './lib/reminder.js';

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === chrome.runtime.OnInstalledReason.INSTALL) chrome.runtime.openOptionsPage();
  await scheduleReminder();
});

// Chrome was closed at reminder time: remind on the next start the same day.
chrome.runtime.onStartup.addListener(async () => {
  await scheduleReminder();
  const s = await loadSettings();
  if (isPastReminderTime(s.reminderTime)) await maybeRemind();
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== ALARM) return;
  await maybeRemind();
  await scheduleReminder();
});

// Notification buttons don't show in some OS notification centres (e.g. macOS), so a click on
// the notification itself opens the popup too.
function onNotification(id) {
  if (id !== NOTIFICATION) return;
  chrome.notifications.clear(id);
  openJournal();
}
chrome.notifications.onClicked.addListener(onNotification);
chrome.notifications.onButtonClicked.addListener(onNotification);
