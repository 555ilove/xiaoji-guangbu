const config = require('../config');
const seeds = require('../data/seeds');

const ENTRY_KEY = config.storageKeys.entries;
const PROFILE_KEY = config.storageKeys.profile;
const INIT_KEY = config.storageKeys.initialized;
const SYNC_QUEUE_KEY = config.storageKeys.syncQueue;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function getEntries() {
  let entries = wx.getStorageSync(ENTRY_KEY);
  if (!Array.isArray(entries) || !entries.length) {
    if (!wx.getStorageSync(INIT_KEY)) {
      entries = clone(seeds);
      wx.setStorageSync(ENTRY_KEY, entries);
      wx.setStorageSync(INIT_KEY, true);
    } else if (!Array.isArray(entries)) {
      entries = [];
    }
  }
  return entries;
}

function saveEntries(entries) {
  wx.setStorageSync(ENTRY_KEY, entries);
  wx.setStorageSync(INIT_KEY, true);
}

function getEntry(id) {
  return getEntries().find(entry => entry.id === id) || null;
}

function upsertEntry(entry) {
  const entries = getEntries();
  const index = entries.findIndex(item => item.id === entry.id);
  if (index >= 0) entries[index] = entry;
  else entries.unshift(entry);
  saveEntries(entries);
  return entry;
}

function removeEntry(id) {
  const entries = getEntries();
  const entry = entries.find(item => item.id === id);
  if (entry && !entry.sample && entry.kind !== 'ledger') {
    const queue = getSyncQueue();
    if (!queue.deletes.some(item => item.id === id)) {
      queue.deletes.push({
        id,
        serverId: entry.serverId || '',
        clientRef: entry.clientRef || id,
        kind: entry.kind || '',
        deletedAt: new Date().toISOString()
      });
      saveSyncQueue(queue);
    }
  }
  saveEntries(entries.filter(item => item.id !== id));
  return entry;
}

function getProfile() {
  const saved = wx.getStorageSync(PROFILE_KEY);
  return saved && typeof saved === 'object'
    ? saved
    : { name: '旅人', city: config.weather.city, planet: 'earth' };
}

function saveProfile(profile) {
  wx.setStorageSync(PROFILE_KEY, profile);
  return profile;
}

function createId(prefix = 'entry') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function sortedEntries(entries = getEntries()) {
  return [...entries].sort((a, b) => {
    const left = `${b.date || ''}${b.time || ''}`;
    const right = `${a.date || ''}${a.time || ''}`;
    return left.localeCompare(right);
  });
}

function stats() {
  const entries = getEntries();
  const userEntries = entries.filter(entry => !entry.sample);
  return {
    total: entries.length,
    user: userEntries.length,
    samples: entries.length - userEntries.length,
    moments: entries.filter(entry => entry.kind === 'moment').length,
    movies: entries.filter(entry => entry.kind === 'movie').length,
    workouts: entries.filter(entry => entry.kind === 'gym').length,
    bills: entries.filter(entry => entry.kind === 'ledger').length
  };
}

function clearSamples() {
  const entries = getEntries().filter(entry => !entry.sample);
  saveEntries(entries);
  return entries;
}

function clearAll() {
  const queue = getSyncQueue();
  queue.clearAll = true;
  queue.deletes = [];
  saveSyncQueue(queue);
  saveEntries([]);
  wx.setStorageSync(INIT_KEY, true);
}

function replaceAll(entries) {
  saveEntries(Array.isArray(entries) ? entries : []);
}

function getSyncQueue() {
  const saved = wx.getStorageSync(SYNC_QUEUE_KEY);
  return {
    clearAll: Boolean(saved && saved.clearAll),
    deletes: saved && Array.isArray(saved.deletes) ? saved.deletes : []
  };
}

function saveSyncQueue(queue) {
  wx.setStorageSync(SYNC_QUEUE_KEY, {
    clearAll: Boolean(queue && queue.clearAll),
    deletes: queue && Array.isArray(queue.deletes) ? queue.deletes : []
  });
}

function clearSyncQueue() {
  wx.setStorageSync(SYNC_QUEUE_KEY, { clearAll: false, deletes: [] });
}

module.exports = {
  clone,
  getEntries,
  saveEntries,
  getEntry,
  upsertEntry,
  removeEntry,
  getProfile,
  saveProfile,
  createId,
  sortedEntries,
  stats,
  clearSamples,
  clearAll,
  replaceAll,
  getSyncQueue,
  saveSyncQueue,
  clearSyncQueue
};
