const MOODS = [
  { id: 'calm', label: '平静', color: '#87c9ba' },
  { id: 'happy', label: '开心', color: '#f3c96f' },
  { id: 'tired', label: '疲惫', color: '#9ba9be' },
  { id: 'low', label: '低落', color: '#8195c9' },
  { id: 'hopeful', label: '期待', color: '#77cce9' },
  { id: 'nostalgic', label: '怀念', color: '#d6a17b' }
];

const TYPES = {
  moment: '生活瞬间',
  movie: '观影手记',
  gym: '训练日志',
  ledger: '日常账本'
};

function pad(value) {
  return String(value).padStart(2, '0');
}

function dateString(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function timeString(date = new Date()) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function greeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 6) return '夜深了';
  if (hour < 11) return '早上好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

function todayLabel(date = new Date()) {
  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日 · ${weekdays[date.getDay()]}`;
}

function moodLabel(id) {
  return (MOODS.find(item => item.id === id) || MOODS[0]).label;
}

function normalizeStatus(status) {
  return { 看完: '已看完', 在看: '追更中' }[status] || status || '想看';
}

function setCount(workout) {
  return (workout.exercises || []).reduce((total, exercise) => total + (exercise.sets || []).length, 0);
}

function workoutMetrics(workout) {
  let volume = 0;
  let sets = 0;
  let reps = 0;
  let top1rm = 0;
  for (const exercise of workout.exercises || []) {
    for (const set of exercise.sets || []) {
      const kg = Number(set.kg) || 0;
      const rep = Number(set.reps) || 0;
      if (!rep) continue;
      const multiplier = exercise.load === '单只哑铃' ? 2 : 1;
      sets += 1;
      reps += rep;
      volume += kg * multiplier * rep;
      if (kg > 0 && rep > 0) top1rm = Math.max(top1rm, kg * (1 + rep / 30));
    }
  }
  return {
    volume: Math.round(volume),
    sets,
    reps,
    top1rm: top1rm ? Math.round(top1rm * 10) / 10 : 0
  };
}

function airTimeText(value) {
  if (!value) return '';
  const date = new Date(value.replace(/-/g, '/').replace('T', ' '));
  if (Number.isNaN(date.getTime())) return value;
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日 ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

module.exports = {
  MOODS,
  TYPES,
  pad,
  dateString,
  timeString,
  greeting,
  todayLabel,
  moodLabel,
  normalizeStatus,
  setCount,
  workoutMetrics,
  airTimeText
};
