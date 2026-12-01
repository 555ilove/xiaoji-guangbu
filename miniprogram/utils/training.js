function dateValue(value) {
  const time = new Date(String(value || '').replace(/-/g, '/').replace('T', ' ')).getTime();
  return Number.isFinite(time) ? time : 0;
}

function startOfWeek(reference = new Date()) {
  const date = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  const day = date.getDay() || 7;
  date.setDate(date.getDate() - day + 1);
  return date;
}

function dateString(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-');
}

function weeklySummary(entries, reference = new Date()) {
  const start = startOfWeek(reference);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  const from = dateString(start);
  const to = dateString(end);
  const workouts = entries.filter(entry => (
    entry.kind === 'gym'
    && entry.date >= from
    && entry.date < to
  ));
  let volume = 0;
  let sets = 0;
  let minutes = 0;
  let cardioDistance = 0;
  for (const entry of workouts) {
    minutes += Number(entry.minutes) || 0;
    cardioDistance += Number(entry.distance) || 0;
    const metrics = entry.summary || {};
    volume += Number(metrics.volume) || 0;
    sets += Number(metrics.sets) || 0;
  }
  return {
    from,
    to,
    workouts: workouts.length,
    volume: Math.round(volume),
    sets,
    minutes,
    cardioDistance: Math.round(cardioDistance * 10) / 10
  };
}

function cardioPace(entry) {
  const minutes = Number(entry.minutes) || 0;
  const distance = Number(entry.distance) || 0;
  if (!minutes || !distance) return { pace: '', speed: '' };
  const secondsPerKm = Math.round(minutes * 60 / distance);
  const paceMinutes = Math.floor(secondsPerKm / 60);
  const paceSeconds = String(secondsPerKm % 60).padStart(2, '0');
  return {
    pace: `${paceMinutes}'${paceSeconds}"/km`,
    speed: `${Math.round(distance / minutes * 60 * 10) / 10} km/h`
  };
}

function estimatedOneRepMax(set) {
  const kg = Number(set.kg) || 0;
  const reps = Number(set.reps) || 0;
  if (!kg || !reps) return 0;
  return kg * (1 + reps / 30);
}

function exerciseBest(exercise) {
  let best = null;
  for (const set of exercise.sets || []) {
    const value = estimatedOneRepMax(set);
    if (!value || (best && value <= best.value)) continue;
    best = {
      value,
      kg: Number(set.kg) || 0,
      reps: Number(set.reps) || 0
    };
  }
  return best;
}

function previousWorkout(entries, currentId = '', beforeDate = '') {
  return entries
    .filter(entry => (
      entry.kind === 'gym'
      && entry.id !== currentId
      && entry.gymMode !== '有氧记录'
      && (!beforeDate || entry.date <= beforeDate)
      && Array.isArray(entry.exercises)
      && entry.exercises.length
    ))
    .sort((left, right) => (
      dateValue(`${right.date}T${right.time || '00:00'}`)
      - dateValue(`${left.date}T${left.time || '00:00'}`)
    ))[0] || null;
}

function exerciseRecord(entry, exercise, entries) {
  const current = exerciseBest(exercise);
  if (!current) return { isPr: false, best: null };
  let previousBest = 0;
  const currentTime = dateValue(`${entry.date || ''}T${entry.time || '00:00'}`);
  for (const other of entries) {
    if (other.kind !== 'gym' || other.id === entry.id) continue;
    const otherTime = dateValue(`${other.date || ''}T${other.time || '00:00'}`);
    if (otherTime >= currentTime) continue;
    for (const previousExercise of other.exercises || []) {
      if (String(previousExercise.name || '') !== String(exercise.name || '')) continue;
      const best = exerciseBest(previousExercise);
      if (best) previousBest = Math.max(previousBest, best.value);
    }
  }
  return {
    isPr: previousBest > 0 && current.value > previousBest,
    best: current,
    previousBest
  };
}

module.exports = {
  weeklySummary,
  cardioPace,
  exerciseBest,
  previousWorkout,
  exerciseRecord
};
