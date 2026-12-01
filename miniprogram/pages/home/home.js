const ledger = require('../../utils/ledger');
const { recordCover } = require('../../utils/cover');
const { chromeMetrics } = require('../../utils/chrome');
const store = require('../../utils/store');
const format = require('../../utils/format');
const backend = require('../../utils/backend');

function entryMeta(entry) {
  if (entry.kind === 'ledger') return ledger.signedAmount(entry);
  if (entry.kind === 'moment') {
    return [format.moodLabel(entry.mood), entry.location, entry.momentType].filter(Boolean).join(' · ') || '私人手记';
  }
  if (entry.kind === 'movie') {
    return [entry.format, format.normalizeStatus(entry.status), entry.episode && `第 ${entry.episode} 集`].filter(Boolean).join(' · ');
  }
  if (entry.gymMode === '有氧记录') {
    return [entry.minutes && `${entry.minutes} 分钟`, entry.distance && `${entry.distance} km`, entry.avgHeartRate && `${entry.avgHeartRate} bpm`].filter(Boolean).join(' · ');
  }
  const summary = entry.summary || format.workoutMetrics(entry);
  return [entry.minutes && `${entry.minutes} 分钟`, summary.volume && `${summary.volume} kg`, summary.sets && `${summary.sets} 组`].filter(Boolean).join(' · ');
}

function decorate(entry) {
  const cover = recordCover(entry);
  return {
    ...entry,
    typeLabel: format.TYPES[entry.kind],
    stageDate: entry.date || '',
    noteText: entry.note || entryMeta(entry),
    cover
  };
}

Page({
  data: {
    chrome: chromeMetrics(),
    profile: { name: '旅人' },
    modules: [],
    feature: null,
    watchAlerts: [],
    ledgerVisible: !backend.enabled()
  },

  onShow() {
    this.loadPage();
    this.refreshFollowSchedules();
    this.refreshLedgerAccess();
  },

  loadPage() {
    const profile = store.getProfile();
    const allEntries = store.sortedEntries();
    const entries = this.data.ledgerVisible
      ? allEntries
      : allEntries.filter(entry => entry.kind !== 'ledger');
    const journal = entries.filter(entry => entry.kind !== 'ledger');
    const preferred = journal.find(entry => !entry.sample) || journal.find(entry => entry.id === 'walk') || journal[0];
    const feature = preferred ? decorate(preferred) : null;
    const totals = ledger.monthTotals(entries, format.dateString().slice(0, 7));
    const modules = Object.entries(format.TYPES)
      .filter(([kind]) => kind !== 'ledger' || this.data.ledgerVisible)
      .map(([kind, label]) => {
      const latest = entries.find(entry => entry.kind === kind);
      return {
        kind, label,
        cover: recordCover(latest || { kind }),
        caption: kind === 'ledger' ? '本月支出 ¥' + totals.expense : (latest && latest.title) || '暂无记录'
      };
      });
    const thresholds = Date.now() + 7 * 24 * 60 * 60 * 1000;
    const seenFollows = new Set();
    const watchAlerts = entries
      .filter(entry => entry.kind === 'movie' && entry.reminder && entry.nextAirAt)
      .filter(entry => ['在看', '追更中'].includes(entry.status))
      .sort((a, b) => (
        Number(Boolean(a.sample)) - Number(Boolean(b.sample))
        || a.nextAirAt.localeCompare(b.nextAirAt)
      ))
      .filter(entry => {
        const time = new Date(entry.nextAirAt.replace(/-/g, '/').replace('T', ' ')).getTime();
        return time >= Date.now() - 12 * 60 * 60 * 1000 && time <= thresholds;
      })
      .filter(entry => {
        const key = String(entry.title || '').trim().toLowerCase();
        if (!key || seenFollows.has(key)) return false;
        seenFollows.add(key);
        return true;
      })
      .slice(0, 4)
      .map(entry => ({
        ...decorate(entry),
        nextEpisodeLabel: entry.nextEpisode ? `第 ${entry.nextEpisode} 集` : '下一集',
        airText: format.airTimeText(entry.nextAirAt)
      }));
    this.setData({
      profile: { ...profile, avatar: String(profile.name || '旅人').slice(0, 1) },
      modules,
      feature,
      watchAlerts
    });
  },

  async refreshLedgerAccess() {
    if (!backend.enabled()) return;
    try {
      const permission = await backend.ledgerAccess();
      if (this.data.ledgerVisible !== Boolean(permission.ledgerAdmin)) {
        this.setData({ ledgerVisible: Boolean(permission.ledgerAdmin) }, () => this.loadPage());
      }
    } catch (error) {
      console.warn('ledger access check failed', error.message || error);
    }
  },

  async refreshFollowSchedules() {
    if (!backend.enabled()) return;
    const entries = store.getEntries();
    const follows = entries.filter(entry => (
      entry.kind === 'movie'
      && ['在看', '追更中'].includes(format.normalizeStatus(entry.status))
      && entry.catalog
      && String(entry.catalog.catalogId || '').startsWith('bangumi:')
    ));
    if (!follows.length) return;
    try {
      const items = await backend.catalogSchedules(follows.map(entry => entry.catalog.catalogId));
      if (!items.length) return;
      const scheduleById = new Map(items.map(item => [item.catalogId, item]));
      let changed = false;
      for (const entry of entries) {
        const schedule = scheduleById.get(entry.catalog && entry.catalog.catalogId);
        if (!schedule) continue;
        const nextEpisode = String(schedule.nextEpisode || '');
        const nextAirAt = String(schedule.nextAirAt || '');
        if (
          entry.nextEpisode !== nextEpisode
          || entry.nextAirAt !== nextAirAt
          || entry.totalEpisodes !== String(schedule.totalEpisodes || '')
        ) {
          entry.nextEpisode = nextEpisode;
          entry.nextAirAt = nextAirAt;
          entry.totalEpisodes = String(schedule.totalEpisodes || entry.totalEpisodes || '');
          entry.updatedAt = new Date().toISOString();
          changed = true;
        }
      }
      if (changed) {
        store.saveEntries(entries);
        this.loadPage();
      }
    } catch (error) {
      console.warn('follow schedule refresh failed', error.message || error);
    }
  },

  openModule(event) {
    const kind = event.currentTarget.dataset.kind;
    wx.navigateTo({ url: '/pages/library/library?kind=' + kind });
  },

  openEditor(event) {
    const type = event.currentTarget.dataset.type || 'moment';
    wx.navigateTo({ url: `/pages/editor/editor?type=${type}` });
  },

  openDetail(event) {
    wx.navigateTo({ url: `/pages/detail/detail?id=${event.currentTarget.dataset.id}` });
  },

  openFeature() {
    if (!this.data.feature) return;
    wx.navigateTo({ url: `/pages/detail/detail?id=${this.data.feature.id}` });
  },

  openSettings() {
    wx.navigateTo({ url: '/pages/settings/settings' });
  }
});
