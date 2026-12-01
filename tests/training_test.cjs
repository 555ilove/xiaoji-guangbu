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

const training = require('../miniprogram/utils/training');
const gym = require('../miniprogram/data/gym');

const entries = [
  {
    id: 'gym_old',
    kind: 'gym',
    date: '2026-11-30',
    time: '18:20',
    gymMode: '逐组记录',
    title: '下肢力量',
    minutes: '40',
    summary: { volume: 1200, sets: 4, reps: 36, top1rm: 42 },
    exercises: [{
      name: '杠铃深蹲',
      load: '总重量',
      rest: 120,
      sets: [
        { kg: 30, reps: 8, rpe: 8, type: '正式' },
        { kg: 35, reps: 5, rpe: 9, type: '正式' }
      ]
    }]
  },
  {
    id: 'gym_new',
    kind: 'gym',
    date: '2026-12-01',
    time: '19:00',
    gymMode: '逐组记录',
    title: '下肢力量',
    minutes: '45',
    summary: { volume: 1500, sets: 5, reps: 40, top1rm: 46 },
    exercises: [{
      name: '杠铃深蹲',
      load: '总重量',
      rest: 120,
      sets: [
        { kg: 40, reps: 6, rpe: 9, type: '正式' }
      ]
    }]
  },
  {
    id: 'run',
    kind: 'gym',
    date: '2026-12-01',
    time: '07:00',
    gymMode: '有氧记录',
    minutes: '26',
    distance: '5.1',
    summary: null,
    exercises: []
  }
];

const week = training.weeklySummary(entries, new Date('2026-12-02T12:00:00+08:00'));
assert.equal(week.workouts, 3);
assert.equal(week.volume, 2700);
assert.equal(week.sets, 9);
assert.equal(week.minutes, 111);
assert.equal(week.cardioDistance, 5.1);

assert.deepEqual(training.cardioPace(entries[2]), {
  pace: "5'06\"/km",
  speed: '11.8 km/h'
});

const latest = training.previousWorkout(entries, 'current', '2026-12-01');
assert.equal(latest.id, 'gym_new');

const currentExercise = entries[1].exercises[0];
const record = training.exerciseRecord(entries[1], currentExercise, entries);
assert.equal(record.isPr, true);
assert.ok(record.best.value > record.previousBest);
assert.equal(record.best.kg, 40);
assert.equal(record.best.reps, 6);

const templates = gym.saveCustomTemplate('周一深蹲', entries[1].exercises);
assert.equal(templates[0].name, '周一深蹲');
assert.equal(gym.customTemplates()[0].moves[0].name, '杠铃深蹲');
const remaining = gym.removeCustomTemplate(templates[0].id);
assert.equal(remaining.length, 0);

console.log('TRAINING SUMMARY PASS');
