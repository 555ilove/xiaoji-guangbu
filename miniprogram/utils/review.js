const ledger = require('./ledger');
const training = require('./training');

function dateKey(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-');
}

function addDays(date, days) {
  const value = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  value.setDate(value.getDate() + days);
  return value;
}

function inRange(entry, from, to) {
  const date = String(entry.date || '');
  return date >= from && date <= to;
}

function compactNumber(value) {
  const number = Number(value) || 0;
  if (number >= 10000) return `${Math.round(number / 1000) / 10}万`;
  return String(Math.round(number));
}

function monthlyTrend(entries, reference = new Date(), count = 6) {
  const months = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const date = new Date(reference.getFullYear(), reference.getMonth() - offset, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const monthEntries = entries.filter(entry => String(entry.date || '').slice(0, 7) === key);
    const totals = ledger.monthSummary(monthEntries, key);
    const workouts = monthEntries.filter(entry => entry.kind === 'gym');
    const volume = workouts.reduce((sum, entry) => sum + Number(entry.summary && entry.summary.volume || 0), 0);
    months.push({
      key,
      label: `${date.getMonth() + 1}月`,
      volume,
      volumeLabel: compactNumber(volume),
      expenseCents: totals.expenseCents,
      expense: totals.expense,
      moments: monthEntries.filter(entry => entry.kind === 'moment').length,
      movies: monthEntries.filter(entry => entry.kind === 'movie').length
    });
  }
  const max = name => Math.max(1, ...months.map(item => item[name]));
  const maxVolume = max('volume');
  const maxExpense = max('expenseCents');
  const maxMoments = max('moments');
  return months.map(item => ({
    ...item,
    volumePercent: Math.round(item.volume / maxVolume * 100),
    expensePercent: Math.round(item.expenseCents / maxExpense * 100),
    momentPercent: Math.round(item.moments / maxMoments * 100)
  }));
}

function strongestRecords(entries) {
  const records = new Map();
  for (const entry of entries.filter(item => item.kind === 'gym' && item.gymMode !== '有氧记录')) {
    for (const exercise of entry.exercises || []) {
      const best = training.exerciseBest(exercise);
      if (!best) continue;
      const current = records.get(exercise.name);
      if (!current || best.value > current.value) {
        records.set(exercise.name, {
          name: exercise.name,
          value: Math.round(best.value * 10) / 10,
          kg: best.kg,
          reps: best.reps,
          date: entry.date,
          entryId: entry.id
        });
      }
    }
  }
  return [...records.values()]
    .sort((left, right) => right.value - left.value)
    .slice(0, 6);
}

function buildReview(entries, reference = new Date()) {
  const today = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  const start = addDays(today, -6);
  const from = dateKey(start);
  const to = dateKey(today);
  const weekly = entries.filter(entry => inRange(entry, from, to));
  const moments = weekly.filter(entry => entry.kind === 'moment');
  const movies = weekly.filter(entry => entry.kind === 'movie');
  const workouts = weekly.filter(entry => entry.kind === 'gym');
  const bills = weekly.filter(entry => entry.kind === 'ledger');
  const workoutTotals = {
    volume: workouts.reduce((sum, entry) => sum + Number(entry.summary && entry.summary.volume || 0), 0),
    sets: workouts.reduce((sum, entry) => sum + Number(entry.summary && entry.summary.sets || 0), 0),
    minutes: workouts.reduce((sum, entry) => sum + Number(entry.minutes) || 0, 0),
    cardioDistance: workouts.reduce((sum, entry) => sum + Number(entry.distance) || 0, 0)
  };
  const ledgerTotals = ledger.monthSummary(bills, to.slice(0, 7));
  const favoriteMoment = moments.filter(entry => entry.favorite).slice(-1)[0]
    || moments[moments.length - 1]
    || null;
  const latestWorkout = workouts.slice().sort((left, right) => (
    `${right.date}${right.time || ''}`.localeCompare(`${left.date}${left.time || ''}`)
  ))[0] || null;
  const follow = entries
    .filter(entry => entry.kind === 'movie' && ['在看', '追更中'].includes(entry.status) && entry.nextAirAt)
    .sort((left, right) => String(left.nextAirAt).localeCompare(String(right.nextAirAt)))[0] || null;

  return {
    mode: 'week',
    title: '最近 7 天',
    trendTitle: '六个月趋势',
    scopeWord: '本周',
    range: { from, to, label: `${from.slice(5).replace('-', '月')}日 — ${to.slice(5).replace('-', '月')}日` },
    totals: {
      moments: moments.length,
      favorites: moments.filter(entry => entry.favorite).length,
      media: moments.reduce((sum, entry) => sum + (entry.attachments || []).length, 0),
      movies: movies.length,
      episodes: movies.reduce((sum, entry) => sum + (Number(entry.episode) || 0), 0),
      workouts: workouts.length,
      volume: workoutTotals.volume,
      sets: workoutTotals.sets,
      minutes: workoutTotals.minutes,
      distance: workoutTotals.cardioDistance,
      income: ledgerTotals.income,
      expense: ledgerTotals.expense,
      balance: ledgerTotals.balance
    },
    trends: monthlyTrend(entries, today),
    records: strongestRecords(entries),
    highlights: { favoriteMoment, latestWorkout, follow }
  };
}

function buildAnnualReview(entries, reference = new Date()) {
  const year = reference.getFullYear();
  const from = `${year}-01-01`;
  const to = `${year}-12-31`;
  const yearly = entries.filter(entry => inRange(entry, from, to));
  const moments = yearly.filter(entry => entry.kind === 'moment');
  const movies = yearly.filter(entry => entry.kind === 'movie');
  const workouts = yearly.filter(entry => entry.kind === 'gym');
  const bills = yearly.filter(entry => entry.kind === 'ledger');
  const annualLedger = bills.reduce((result, entry) => {
    const cents = Number(entry.amountCents) || 0;
    if (entry.direction === 'income') result.incomeCents += cents;
    if (entry.direction === 'expense') result.expenseCents += cents;
    return result;
  }, { incomeCents: 0, expenseCents: 0 });
  const totals = {
    income: ledger.money(annualLedger.incomeCents),
    expense: ledger.money(annualLedger.expenseCents),
    balance: ledger.money(annualLedger.incomeCents - annualLedger.expenseCents)
  };
  const favoriteMoment = moments.filter(entry => entry.favorite).slice(-1)[0]
    || moments[moments.length - 1]
    || null;
  const latestWorkout = workouts.slice().sort((left, right) => (
    `${right.date}${right.time || ''}`.localeCompare(`${left.date}${left.time || ''}`)
  ))[0] || null;
  const follow = yearly
    .filter(entry => entry.kind === 'movie' && ['在看', '追更中'].includes(entry.status) && entry.nextAirAt)
    .sort((left, right) => String(left.nextAirAt).localeCompare(String(right.nextAirAt)))[0] || null;
  return {
    mode: 'year',
    title: `${year} 年`,
    trendTitle: '十二个月趋势',
    scopeWord: '全年',
    range: { from, to, label: `${year} 年 1 月 1 日 — 12 月 31 日` },
    totals: {
      moments: moments.length,
      favorites: moments.filter(entry => entry.favorite).length,
      media: moments.reduce((sum, entry) => sum + (entry.attachments || []).length, 0),
      movies: movies.length,
      episodes: movies.reduce((sum, entry) => sum + (Number(entry.episode) || 0), 0),
      workouts: workouts.length,
      volume: workouts.reduce((sum, entry) => sum + Number(entry.summary && entry.summary.volume || 0), 0),
      sets: workouts.reduce((sum, entry) => sum + Number(entry.summary && entry.summary.sets || 0), 0),
      minutes: workouts.reduce((sum, entry) => sum + Number(entry.minutes) || 0, 0),
      distance: workouts.reduce((sum, entry) => sum + Number(entry.distance) || 0, 0),
      income: totals.income,
      expense: totals.expense,
      balance: totals.balance
    },
    trends: monthlyTrend(entries, reference, 12),
    records: strongestRecords(yearly),
    highlights: { favoriteMoment, latestWorkout, follow }
  };
}

module.exports = {
  buildReview,
  buildAnnualReview,
  monthlyTrend,
  strongestRecords
};
