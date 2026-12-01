const { chromeMetrics, closeSheet } = require('../../utils/chrome');
const store = require('../../utils/store');
const config = require('../../config');
const media = require('../../utils/media');
const backend = require('../../utils/backend');
const sync = require('../../utils/sync');

Page({
  closeSheet,

  data: {
    chrome: chromeMetrics(),
    profile: { name: '旅人', city: config.weather.city, avatar: '旅' },
    stats: {},
    cloudEnabled: Boolean(config.cloudEnv),
    apiEnabled: backend.enabled(),
    ledgerVisible: !backend.enabled(),
    syncing: false,
    syncedAt: '',
    syncCopy: '手记、偏好和账本可同步，账本仅管理员可查看'
  },

  onShow() {
    this.refreshStats();
    if (backend.enabled()) this.refreshLedgerAccess();
  },

  refreshStats() {
    const profile = store.getProfile();
    const stats = store.stats();
    if (!this.data.ledgerVisible) stats.bills = 0;
    this.setData({
      profile: { ...profile, avatar: String(profile.name || '旅').slice(0, 1) },
      stats
    });
  },

  async refreshLedgerAccess() {
    try {
      const permission = await backend.ledgerAccess();
      const ledgerVisible = Boolean(permission.ledgerAdmin);
      if (this.data.ledgerVisible !== ledgerVisible) {
        this.setData({ ledgerVisible }, () => this.refreshStats());
      }
    } catch (error) {
      console.warn('ledger access check failed', error.message || error);
    }
  },

  onNameInput(event) {
    this.setData({ 'profile.name': event.detail.value });
  },

  saveProfile() {
    const name = String(this.data.profile.name || '').trim() || '旅人';
    const profile = store.saveProfile({
      ...store.getProfile(),
      name
    });
    this.setData({ profile: { ...profile, avatar: String(profile.name).slice(0, 1) } });
    wx.showToast({ title: '称呼已更新', icon: 'success' });
    if (backend.enabled()) {
      backend.updateMe({ nickname: name, planet: profile.planet }).catch(() => {});
    }
  },

  async syncNow() {
    if (this.data.syncing) return;
    if (!backend.enabled()) {
      wx.showToast({ title: '后端地址尚未配置', icon: 'none' });
      return;
    }
    this.setData({ syncing: true });
    wx.showLoading({ title: '同步中', mask: true });
    try {
      const result = await sync.syncNow();
      this.setData({
        syncedAt: result.syncedAt,
        syncCopy: `刚刚完成同步 · ${result.downloaded} 条记录`,
        syncing: false
      }, () => this.onShow());
      wx.hideLoading();
      wx.showToast({ title: `已同步 ${result.downloaded} 条`, icon: 'success' });
    } catch (error) {
      wx.hideLoading();
      this.setData({ syncing: false });
      wx.showToast({ title: error.message || '同步失败', icon: 'none' });
    }
  },

  exportData() {
    const payload = {
      app: '日子有迹小程序',
      version: 1,
      exportedAt: new Date().toISOString(),
      profile: store.getProfile(),
      entries: store.getEntries(),
      note: '媒体文件需要由微信文件系统另行保留，本备份包含记录与附件元数据。'
    };
    wx.setClipboardData({
      data: JSON.stringify(payload),
      success() {
        wx.showToast({ title: '备份已复制', icon: 'success' });
      }
    });
  },

  importData() {
    wx.getClipboardData({
      success: result => {
        try {
          const payload = JSON.parse(result.data);
          if (!payload || !Array.isArray(payload.entries)) throw new Error('格式不正确');
          wx.showModal({
            title: '合并备份？',
            content: `剪贴板中有 ${payload.entries.length} 条记录，将按记录 ID 合并。`,
            confirmText: '合并',
            success: modal => {
              if (!modal.confirm) return;
              const map = new Map(store.getEntries().map(entry => [entry.id, entry]));
              payload.entries.forEach(entry => {
                if (entry && entry.id && entry.kind) {
                  map.set(entry.id, { ...map.get(entry.id), ...entry, sample: false });
                }
              });
              store.replaceAll([...map.values()]);
              if (payload.profile && payload.profile.name) {
                store.saveProfile({ ...store.getProfile(), ...payload.profile });
              }
              this.onShow();
              wx.showToast({ title: '导入完成', icon: 'success' });
            }
          });
        } catch (error) {
          wx.showToast({ title: '剪贴板中没有有效备份', icon: 'none' });
        }
      }
    });
  },

  clearSamples() {
    wx.showModal({
      title: '清除示例记录？',
      content: '只会删除内置示例，不影响你创建的内容。',
      confirmText: '清除',
      success: result => {
        if (!result.confirm) return;
        const samples = store.getEntries().filter(entry => entry.sample);
        samples.forEach(entry => media.removeFiles(entry.attachments || []));
        store.clearSamples();
        this.onShow();
        wx.showToast({ title: '示例已清除', icon: 'success' });
      }
    });
  },

  clearAll() {
    wx.showModal({
      title: '清除全部记录？',
      content: '此操作不可撤销。建议先复制备份。',
      confirmText: '全部清除',
      confirmColor: '#d96f6f',
      success: result => {
        if (!result.confirm) return;
        store.getEntries().forEach(entry => media.removeFiles(entry.attachments || []));
        store.clearAll();
        this.onShow();
        wx.showToast({ title: '记录已清除', icon: 'success' });
      }
    });
  }
});
