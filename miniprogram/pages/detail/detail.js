const ledger = require('../../utils/ledger');
const { recordCover } = require('../../utils/cover');
const { chromeMetrics, closeSheet } = require('../../utils/chrome');
const store = require('../../utils/store');
const format = require('../../utils/format');
const media = require('../../utils/media');
const training = require('../../utils/training');

function posterStyle(tone) {
  const colors = Array.isArray(tone) && tone.length >= 2 ? tone : ['#43576b', '#141c27'];
  return `background: linear-gradient(145deg, ${colors[0]}, ${colors[1]});`;
}

Page({
  closeSheet,

  data: {
    chrome: chromeMetrics(),
    entry: null,
    typeLabel: '',
    meta: null,
    heroCover: ''
  },

  onLoad(options) {
    this.entryId = options.id;
  },

  onShow() {
    this.loadEntry();
  },

  loadEntry() {
    const entry = store.getEntry(this.entryId);
    if (!entry) {
      wx.showToast({ title: '记录不存在', icon: 'none' });
      setTimeout(() => wx.navigateBack({
        fail() { wx.reLaunch({ url: '/pages/library/library' }); }
      }), 300);
      return;
    }
    const base = {
      entry,
      typeLabel: format.TYPES[entry.kind],
      meta: null,
      starLabel: '★'.repeat(Math.min(5, Math.max(0, Number(entry.stars) || 0))),
      heroCover: recordCover(entry)
    };
    if (entry.kind === 'moment') {
      const attachments = entry.attachments || [];
      base.meta = {
        moodLabel: format.moodLabel(entry.mood),
        tagList: Array.isArray(entry.tags) ? entry.tags : [],
        attachments: attachments.map((item, index) => ({ ...item, _key: `media_${index}` })),
        mediaSummary: attachments.length
          ? `${attachments.length} 份影像 · ${attachments.filter(item => item.type !== 'video').length} 张照片`
          : '纯文字记录'
      };
    } else if (entry.kind === 'movie') {
      const catalog = entry.catalog || {};
      const totalEpisodes = entry.totalEpisodes || catalog.totalEpisodes || '';
      const watchedEpisodes = Number(entry.episode) || 0;
      const progressPercent = totalEpisodes
        ? Math.min(100, Math.max(0, Math.round(watchedEpisodes / Number(totalEpisodes) * 100)))
        : 0;
      base.meta = {
        catalog: {
          ...catalog,
          posterStyle: posterStyle(catalog.tone),
          castText: (catalog.cast || []).join(' / '),
          genres: Array.isArray(catalog.genres) ? catalog.genres : [],
          factText: [
            entry.format || catalog.format,
            catalog.year,
            catalog.region,
            catalog.runtime
          ].filter(Boolean).join(' · ')
        },
        statusText: format.normalizeStatus(entry.status),
        progressText: entry.episode ? `看到第 ${entry.episode}${totalEpisodes ? ` / ${totalEpisodes}` : ''} 集` : '',
        progressPercent,
        nextAirText: format.airTimeText(entry.nextAirAt),
        nextEpisodeText: entry.nextEpisode ? `下一集 · 第 ${entry.nextEpisode} 集` : '下一集',
        canAdvance: ['剧集', '番剧'].includes(entry.format) && ['在看', '追更中'].includes(entry.status) && (!totalEpisodes || watchedEpisodes < Number(totalEpisodes))
      };
    } else if (entry.kind === 'ledger') {
      base.meta = { direction: ledger.directionName(entry.direction), amount: ledger.signedAmount(entry) };
    } else {
      const metrics = entry.summary || format.workoutMetrics(entry);
      const pace = training.cardioPace(entry);
      const allEntries = store.getEntries();
      base.meta = {
        ...metrics,
        isCardio: entry.gymMode === '有氧记录',
        paceText: pace.pace,
        speedText: pace.speed,
        exercises: (entry.exercises || []).map((exercise, exerciseIndex) => {
          const record = training.exerciseRecord(entry, exercise, allEntries);
          if (record.best) {
            record.best.displayValue = Number(record.best.value).toFixed(1);
          }
          return {
            ...exercise,
            _key: `exercise_${exerciseIndex}`,
            loadText: `${exercise.load}${exercise.rest ? ` · 休息 ${exercise.rest} 秒` : ''}`,
            record,
            sets: (exercise.sets || []).map((set, setIndex) => ({
              ...set,
              _key: `set_${exerciseIndex}_${setIndex}`,
              kgText: exercise.load === '自重' ? '自重' : `${set.kg} kg`
            }))
          };
        })
      };
    }
    this.setData(base);
    wx.setNavigationBarTitle({ title: format.TYPES[entry.kind] });
  },

  previewImage(event) {
    media.previewImages(this.data.entry.attachments || [], event.currentTarget.dataset.path);
  },

  edit() {
    wx.redirectTo({ url: `/pages/editor/editor?id=${this.data.entry.id}` });
  },

  advanceEpisode() {
    const entry = { ...this.data.entry };
    entry.episode = String((Number(entry.episode) || 0) + 1);
    if (entry.totalEpisodes && Number(entry.episode) >= Number(entry.totalEpisodes)) {
      entry.status = '已看完';
    }
    entry.updatedAt = new Date().toISOString();
    store.upsertEntry(entry);
    wx.showToast({ title: '已更新进度', icon: 'success' });
    this.loadEntry();
  },

  toggleMomentFavorite() {
    const entry = {
      ...this.data.entry,
      favorite: !this.data.entry.favorite,
      updatedAt: new Date().toISOString()
    };
    store.upsertEntry(entry);
    wx.showToast({
      title: entry.favorite ? '已珍藏' : '已取消珍藏',
      icon: 'success'
    });
    this.loadEntry();
  },

  remove() {
    wx.showModal({
      title: '删除这条手记？',
      content: this.data.entry.kind === 'ledger' ? '删除后将重新计算当月收支。' : '附件也会一起删除，操作后无法恢复。',
      confirmText: '删除',
      confirmColor: '#e47777',
      success: result => {
        if (!result.confirm) return;
        media.removeFiles(this.data.entry.attachments || []);
        store.removeEntry(this.data.entry.id);
        wx.showToast({ title: '已删除', icon: 'success' });
        setTimeout(() => {
          wx.navigateBack({
            fail() { wx.reLaunch({ url: '/pages/library/library' }); }
          });
        }, 260);
      }
    });
  }
});
