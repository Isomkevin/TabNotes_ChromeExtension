importScripts('storage.js');

const DAY = 24 * 60 * 60 * 1000;
const notificationTabId = (notificationId) => notificationId.replace(/^(reminder_|missed_)/, '');

function nextOccurrence(dateString, frequency) {
  let next = new Date(dateString);
  const now = Date.now();
  do {
    if (frequency === 'daily') next = new Date(next.getTime() + DAY);
    else if (frequency === 'weekly') next = new Date(next.getTime() + 7 * DAY);
    else {
      const day = next.getDate();
      next.setDate(1);
      next.setMonth(next.getMonth() + 1);
      next.setDate(Math.min(day, new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()));
    }
  } while (next.getTime() <= now);
  return next.toISOString();
}

async function createAlarm(tab) {
  if (!tab.reminder) return chrome.alarms.clear(tab.id);
  await chrome.alarms.create(tab.id, { when: new Date(tab.reminder).getTime() });
}

async function reconcileAlarms({ notifyMissed = false } = {}) {
  const tabs = await TabNotesStore.getTabs();
  const tabIds = new Set(tabs.map((tab) => tab.id));
  const alarms = await chrome.alarms.getAll();
  await Promise.all(alarms.filter((alarm) => alarm.name.startsWith('tab_') && !tabIds.has(alarm.name)).map((alarm) => chrome.alarms.clear(alarm.name)));
  const now = Date.now();
  let changed = false;
  for (const tab of tabs) {
    if (!tab.reminder) { await chrome.alarms.clear(tab.id); continue; }
    const reminderTime = new Date(tab.reminder).getTime();
    if (reminderTime <= now) {
      if (tab.repeatReminder) { tab.reminder = nextOccurrence(tab.reminder, tab.repeatReminder); changed = true; await createAlarm(tab); }
      else {
        await chrome.alarms.clear(tab.id);
        if (notifyMissed && reminderTime > now - DAY) await showNotification(tab, 'missed');
        tab.reminder = null;
        tab.repeatReminder = null;
        changed = true;
      }
    } else await createAlarm(tab);
  }
  if (changed) await TabNotesStore.setTabs(tabs);
}

async function showNotification(tab, kind = 'reminder') {
  const missed = kind === 'missed';
  await chrome.notifications.create(`${kind}_${tab.id}`, {
    type: 'basic', iconUrl: 'icons/icon128.png',
    title: missed ? 'Missed TabNotes reminder' : 'TabNotes reminder',
    message: `${missed ? 'You meant to revisit' : 'Time to revisit'}: ${tab.title}`,
    contextMessage: tab.notes ? tab.notes.slice(0, 80) : '',
    buttons: [{ title: 'Open tab' }, { title: 'Dismiss' }],
    priority: 2
  });
}

async function openReminderTab(notificationId) {
  const tab = (await TabNotesStore.getTabs()).find((item) => item.id === notificationTabId(notificationId));
  if (tab) await chrome.tabs.create({ url: tab.url });
  await chrome.notifications.clear(notificationId);
}

chrome.runtime.onInstalled.addListener(() => { reconcileAlarms().catch(console.error); });
chrome.runtime.onStartup.addListener(() => { reconcileAlarms({ notifyMissed: true }).catch(console.error); });

chrome.alarms.onAlarm.addListener((alarm) => {
  (async () => {
    const tabs = await TabNotesStore.getTabs();
    const tab = tabs.find((item) => item.id === alarm.name);
    if (!tab) return chrome.alarms.clear(alarm.name);
    await showNotification(tab);
    if (tab.repeatReminder) { tab.reminder = nextOccurrence(tab.reminder, tab.repeatReminder); await TabNotesStore.setTabs(tabs); await createAlarm(tab); }
  })().catch(console.error);
});

chrome.notifications.onButtonClicked.addListener((notificationId, buttonIndex) => {
  if (/^(reminder_|missed_)/.test(notificationId)) {
    (buttonIndex === 0 ? openReminderTab(notificationId) : chrome.notifications.clear(notificationId)).catch(console.error);
  }
});

chrome.notifications.onClicked.addListener((notificationId) => {
  if (/^(reminder_|missed_)/.test(notificationId)) openReminderTab(notificationId).catch(console.error);
});
