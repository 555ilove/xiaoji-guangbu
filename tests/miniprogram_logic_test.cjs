const assert = require('node:assert/strict');
const path = require('node:path');

const storage = new Map();
let lastPage = null;
let lastComponent = null;
let redirectUrl = '';
let clipboardText = '';

global.wx = {
  getStorageSync(key) {
    return storage.has(key) ? storage.get(key) : '';
  },
  setStorageSync(key, value) {
    storage.set(key, value);
  },
  setNavigationBarTitle() {},
  showToast() {},
  showLoading() {},
  hideLoading() {},
  redirectTo(options) {
    redirectUrl = options.url;
  },
  navigateTo() {},
  navigateBack() {},
  reLaunch() {},
  showModal(options) {
    if (options && options.success) options.success({ confirm: true, cancel: false });
  },
  setClipboardData(options) {
    clipboardText = options.data;
    if (options.success) options.success();
  },
  getClipboardData(options) {
    if (options.success) options.success({ data: clipboardText });
  },
  cloud: null
};

global.Page = definition => {
  lastPage = definition;
};

global.Component = definition => {
  lastComponent = definition;
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function applyPath(target, key, value) {
  const parts = key.replace(/\[(\d+)\]/g, '.$1').split('.');
  let cursor = target;
  for (let index = 0; index < parts.length - 1; index += 1) {
    const part = parts[index];
    if (cursor[part] === undefined) cursor[part] = /^\d+$/.test(parts[index + 1]) ? [] : {};
    cursor = cursor[part];
  }
  cursor[parts[parts.length - 1]] = value;
}

function instantiate(definition) {
  const instance = {
    ...definition,
    data: clone(definition.data || {})
  };
  instance.setData = function setData(patch, callback) {
    for (const [key, value] of Object.entries(patch)) applyPath(this.data, key, value);
    if (callback) callback.call(this);
  };
  return instance;
}

function loadPage(relative) {
  const file = path.resolve(__dirname, '..', relative);
  delete require.cache[file];
  lastPage = null;
  require(file);
  assert.ok(lastPage, `Page() not called by ${relative}`);
  return instantiate(lastPage);
}

async function wait(milliseconds) {
  await new Promise(resolve => setTimeout(resolve, milliseconds));
}

(async () => {
  const store = require('../miniprogram/utils/store');
  assert.equal(store.getEntries().length, 6);

  const editor = loadPage('miniprogram/pages/editor/editor.js');
  editor.onLoad({ type: 'moment' });
  editor.setData({
    title: '江边的下午',
    note: '风很轻。',
    'moment.location': '江滩',
    'moment.people': '自己',
    'moment.tags': '晚风 秋天',
    'moment.mood': 'happy',
    'moment.momentType': '散步',
    'moment.favorite': true
  });
  await editor.save();
  const moment = store.getEntries().find(entry => entry.title === '江边的下午');
  assert.ok(moment);
  assert.equal(moment.location, '江滩');
  assert.equal(moment.favorite, true);

  const movieEditor = loadPage('miniprogram/pages/editor/editor.js');
  movieEditor.onLoad({ type: 'movie' });
  movieEditor.onMovieSearch({ detail: { value: '芙莉莲' } });
  await wait(350);
  assert.ok(movieEditor.data.movie.results.length > 0);
  const result = movieEditor.data.movie.results[0];
  await movieEditor.selectMovie({ currentTarget: { dataset: { id: result.catalogId } } });
  movieEditor.chooseMovieStatus({ currentTarget: { dataset: { status: '追更中' } } });
  movieEditor.setData({ 'movie.episode': '8', 'movie.nextAirDate': '2026-12-02', 'movie.nextAirTime': '23:00' });
  movieEditor.toggleReminder();
  await movieEditor.save();
  const movie = store.getEntries().find(entry => entry.title === '葬送的芙莉莲' && entry.status === '追更中');
  assert.ok(movie);
  assert.equal(movie.reminder, true);
  assert.equal(movie.episode, '8');

  const gymEditor = loadPage('miniprogram/pages/editor/editor.js');
  gymEditor.onLoad({ type: 'gym' });
  gymEditor.applyPreset({ currentTarget: { dataset: { id: 'legs' } } });
  gymEditor.onSetField({
    currentTarget: { dataset: { exerciseIndex: 0, setIndex: 0, field: 'kg' } },
    detail: { value: '50' }
  });
  gymEditor.onSetField({
    currentTarget: { dataset: { exerciseIndex: 0, setIndex: 0, field: 'reps' } },
    detail: { value: '8' }
  });
  gymEditor.onSetField({
    currentTarget: { dataset: { exerciseIndex: 0, setIndex: 0, field: 'rpe' } },
    detail: { value: '8.5' }
  });
  gymEditor.onGymField({
    currentTarget: { dataset: { field: 'minutes' } },
    detail: { value: '35' }
  });
  assert.equal(gymEditor.data.gym.metrics.volume, 400);
  assert.equal(gymEditor.data.gym.metrics.sets, 1);
  assert.equal(gymEditor.data.gym.metrics.reps, 8);
  await gymEditor.save();
  const workout = store.getEntries().find(entry => entry.kind === 'gym' && entry.summary && entry.summary.volume === 400);
  assert.ok(workout);
  const repeatedGymEditor = loadPage('miniprogram/pages/editor/editor.js');
  repeatedGymEditor.onLoad({ type: 'gym' });
  assert.ok(repeatedGymEditor.data.gym.lastWorkout);
  repeatedGymEditor.loadPreviousWorkout();
  assert.ok(repeatedGymEditor.data.gym.exercises.length > 0);
  repeatedGymEditor.startRestTimer({ currentTarget: { dataset: { index: 0 } } });
  assert.equal(repeatedGymEditor.data.gym.restTimer.active, true);
  repeatedGymEditor.stopRestTimer();
  assert.equal(repeatedGymEditor.data.gym.restTimer.active, false);

  const ledgerEditor = loadPage('miniprogram/pages/editor/editor.js');
  ledgerEditor.onLoad({ type: 'ledger' });
  ledgerEditor.setData({
    'bill.direction': 'expense',
    'bill.amount': '35.60',
    'bill.category': '餐饮'
  });
  await ledgerEditor.save();
  const bill = store.getEntries().find(entry => entry.kind === 'ledger');
  assert.ok(bill);
  assert.equal(bill.amountCents, 3560);
  assert.equal(bill.direction, 'expense');
  assert.equal(bill.title, '餐饮');
  assert.equal(bill.localOnly, false);

  const library = loadPage('miniprogram/pages/library/library.js');
  library.onShow();
  library.chooseFilter({ currentTarget: { dataset: { id: 'movie' } } });
  assert.ok(library.data.groups.length > 0);
  library.chooseFilter({ currentTarget: { dataset: { id: 'gym' } } });
  assert.ok(library.data.gymSummary.workouts >= 1);
  library.chooseFilter({ currentTarget: { dataset: { id: 'moment' } } });
  assert.ok(library.data.momentSummary.count >= 1);
  library.chooseFilter({ currentTarget: { dataset: { id: 'ledger' } } });
  assert.equal(library.data.monthTotals.expense, '35.60');
  assert.equal(library.data.monthSummary.expenseCategories[0].category, '餐饮');

  const home = loadPage('miniprogram/pages/home/home.js');
  home.onShow();
  assert.equal(home.data.modules.length, 4);
  assert.ok(home.data.feature);
  assert.ok(home.data.modules.find(module => module.kind === 'ledger').caption.includes('35.60'));

  const detail = loadPage('miniprogram/pages/detail/detail.js');
  detail.entryId = moment.id;
  detail.onShow();
  assert.equal(detail.data.entry.favorite, true);
  detail.toggleMomentFavorite();
  assert.equal(store.getEntry(moment.id).favorite, false);
  detail.toggleMomentFavorite();
  assert.equal(store.getEntry(moment.id).favorite, true);
  detail.entryId = workout.id;
  detail.onShow();
  assert.equal(detail.data.meta.volume, 400);

  const settings = loadPage('miniprogram/pages/settings/settings.js');
  settings.onShow();
  assert.ok(settings.data.stats.total >= 10);
  assert.equal(settings.data.stats.bills, 1);
  settings.setData({ 'profile.name': '小满' });
  settings.saveProfile();
  assert.equal(store.getProfile().name, '小满');
  settings.exportData();
  const backup = JSON.parse(clipboardText);
  assert.equal(backup.version, 1);
  assert.equal(backup.profile.name, '小满');
  assert.ok(backup.entries.length >= 10);

  const removed = store.removeEntry(moment.id);
  assert.ok(removed);
  assert.equal(store.getEntry(moment.id), null);
  settings.importData();
  assert.ok(store.getEntry(moment.id));

  assert.match(redirectUrl, /pages\/detail\/detail/);
  console.log('MINIPROGRAM LOGIC FLOW PASS');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
