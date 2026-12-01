const assert = require('node:assert/strict');

const storage = new Map();
global.wx = {
  getStorageSync(key) {
    return storage.has(key) ? storage.get(key) : '';
  },
  setStorageSync(key, value) {
    storage.set(key, value);
  }
};

const review = require('../miniprogram/utils/review');

const entries = [
  {
    id: 'moment_1',
    kind: 'moment',
    date: '2026-12-01',
    title: '晚风',
    favorite: true,
    attachments: [{ type: 'image', filePath: 'a.jpg' }]
  },
  {
    id: 'movie_1',
    kind: 'movie',
    date: '2026-12-01',
    title: '芙莉莲',
    status: '追更中',
    episode: '9',
    nextEpisode: '10',
    nextAirAt: '2026-12-04T23:00'
  },
  {
    id: 'gym_1',
    kind: 'gym',
    date: '2026-11-30',
    title: '下肢',
    minutes: '45',
    summary: { volume: 1800, sets: 6, reps: 48, top1rm: 50 },
    exercises: [{
      name: '深蹲',
      sets: [{ kg: 40, reps: 8, rpe: 8, type: '正式' }]
    }]
  },
  {
    id: 'bill_1',
    kind: 'ledger',
    date: '2026-12-01',
    direction: 'expense',
    category: '餐饮',
    amountCents: 3560
  }
];

const report = review.buildReview(entries, new Date('2026-12-01T20:00:00+08:00'));
assert.equal(report.range.from, '2026-11-25');
assert.equal(report.range.to, '2026-12-01');
assert.equal(report.totals.moments, 1);
assert.equal(report.totals.favorites, 1);
assert.equal(report.totals.media, 1);
assert.equal(report.totals.workouts, 1);
assert.equal(report.totals.volume, 1800);
assert.equal(report.totals.expense, '35.60');
assert.equal(report.trends.length, 6);
assert.equal(report.trends[5].key, '2026-12');
assert.equal(report.records[0].name, '深蹲');
assert.equal(report.highlights.favoriteMoment.id, 'moment_1');
assert.equal(report.highlights.latestWorkout.id, 'gym_1');
assert.equal(report.highlights.follow.id, 'movie_1');

const annual = review.buildAnnualReview(entries, new Date('2026-12-01T20:00:00+08:00'));
assert.equal(annual.mode, 'year');
assert.equal(annual.title, '2026 年');
assert.equal(annual.trends.length, 12);
assert.equal(annual.totals.moments, 1);
assert.equal(annual.totals.workouts, 1);
assert.equal(annual.totals.expense, '35.60');

console.log('WEEKLY REVIEW PASS');
