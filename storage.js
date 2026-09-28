/* Shared, versioned storage for every extension context. */
const TabNotesStore = (() => {
  const KEY = 'savedTabs';
  const MIGRATION_KEY = 'tabNotesStorageV2Migrated';

  const validUrl = (value) => {
    try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) ? url.href : null; } catch { return null; }
  };
  const validDate = (value, fallback) => Number.isNaN(new Date(value).getTime()) ? fallback : new Date(value).toISOString();
  const tags = (value) => [...new Set((Array.isArray(value) ? value : []).filter((tag) => typeof tag === 'string').map((tag) => tag.trim().replace(/\s+/g, ' ')).filter(Boolean))].slice(0, 12);
  const normalise = (raw, fallbackDate = new Date().toISOString()) => {
    if (!raw || typeof raw !== 'object') return null;
    const url = validUrl(raw.url);
    if (!url) return null;
    const reminder = raw.reminder && !Number.isNaN(new Date(raw.reminder).getTime()) ? new Date(raw.reminder).toISOString() : null;
    return {
      id: typeof raw.id === 'string' && raw.id ? raw.id : `tab_${crypto.randomUUID()}`,
      url,
      title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim().slice(0, 500) : new URL(url).hostname,
      notes: typeof raw.notes === 'string' ? raw.notes.trim().slice(0, 1000) : '',
      tags: tags(raw.tags),
      createdAt: validDate(raw.createdAt, fallbackDate),
      updatedAt: validDate(raw.updatedAt || raw.createdAt, fallbackDate),
      reminder,
      repeatReminder: reminder && ['daily', 'weekly', 'monthly'].includes(raw.repeatReminder) ? raw.repeatReminder : null
    };
  };
  const normaliseAll = (items) => {
    if (!Array.isArray(items)) return [];
    const ids = new Set();
    return items.map(normalise).filter(Boolean).map((tab) => {
      while (ids.has(tab.id)) tab.id = `tab_${crypto.randomUUID()}`;
      ids.add(tab.id); return tab;
    });
  };
  const ensureMigrated = async () => {
    const local = await chrome.storage.local.get([KEY, MIGRATION_KEY]);
    if (local[MIGRATION_KEY]) return;
    const legacy = await chrome.storage.sync.get(KEY);
    const source = Array.isArray(local[KEY]) ? local[KEY] : legacy[KEY];
    await chrome.storage.local.set({ [KEY]: normaliseAll(source), [MIGRATION_KEY]: true });
  };
  const getTabs = async () => { await ensureMigrated(); const data = await chrome.storage.local.get({ [KEY]: [] }); return normaliseAll(data[KEY]); };
  const setTabs = async (tabsToSave) => { await ensureMigrated(); await chrome.storage.local.set({ [KEY]: normaliseAll(tabsToSave) }); };
  return { getTabs, setTabs, normalise, normaliseAll, validUrl, ensureMigrated };
})();
