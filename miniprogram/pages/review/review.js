const { chromeMetrics } = require('../../utils/chrome');
const { recordCover } = require('../../utils/cover');
const store = require('../../utils/store');
const format = require('../../utils/format');
const review = require('../../utils/review');

Page({
  data: {
    chrome: chromeMetrics(),
    profile: { name: '旅人', avatar: '旅' },
    mode: 'week',
    modeOptions: [
      { id: 'week', label: '最近 7 天' },
      { id: 'year', label: '全年回顾' }
    ],
    report: null
  },

  onShow() {
    this.loadReport();
  },

  loadReport() {
    const profile = store.getProfile();
    const entries = store.sortedEntries();
    const report = this.data.mode === 'year'
      ? review.buildAnnualReview(entries)
      : review.buildReview(entries);
    if (report.highlights.favoriteMoment) {
      report.highlights.favoriteMoment.cover = recordCover(report.highlights.favoriteMoment);
      report.highlights.favoriteMoment.notePreview = String(report.highlights.favoriteMoment.note || '一条值得珍藏的生活切片').slice(0, 80);
    }
    if (report.highlights.latestWorkout) {
      report.highlights.latestWorkout.cover = recordCover(report.highlights.latestWorkout);
      report.highlights.latestWorkout.metaText = [
        report.highlights.latestWorkout.summary && report.highlights.latestWorkout.summary.volume
          ? `${report.highlights.latestWorkout.summary.volume} kg 容量`
          : '',
        report.highlights.latestWorkout.minutes
          ? `${report.highlights.latestWorkout.minutes} 分钟`
          : ''
      ].filter(Boolean).join(' · ');
    }
    if (report.highlights.follow) {
      report.highlights.follow.cover = recordCover(report.highlights.follow);
      report.highlights.follow.airText = format.airTimeText(report.highlights.follow.nextAirAt);
      report.highlights.follow.nextText = report.highlights.follow.nextEpisode
        ? `第 ${report.highlights.follow.nextEpisode} 集`
        : '下一集';
    }
    this.setData({
      profile: { ...profile, avatar: String(profile.name || '旅').slice(0, 1) },
      report
    });
  },

  switchMode(event) {
    const mode = event.currentTarget.dataset.mode;
    if (mode === this.data.mode) return;
    this.setData({ mode }, () => this.loadReport());
  },

  openEntry(event) {
    const id = event.currentTarget.dataset.id;
    if (!id) return;
    wx.navigateTo({ url: `/pages/detail/detail?id=${encodeURIComponent(id)}` });
  },

  openModule(event) {
    const kind = event.currentTarget.dataset.kind || 'moment';
    wx.navigateTo({ url: `/pages/library/library?kind=${kind}` });
  },

  openSettings() {
    wx.navigateTo({ url: '/pages/settings/settings' });
  }
});
