module.exports = [
  {
    id: 'walk',
    kind: 'moment',
    date: '2026-11-28',
    time: '17:42',
    title: '在江边，多站了一会儿。',
    note: '风已经有点冷了。刚想走，桥上过了一列小车，水面又亮了一下。',
    location: '江边',
    mood: 'calm',
    momentType: '散步',
    tags: ['晚风', '散步'],
    attachments: [],
    sample: true
  },
  {
    id: 'cinema',
    kind: 'movie',
    date: '2026-11-28',
    time: '21:30',
    title: '海街日记',
    note: '这次最想记住的，是她们挤在厨房里做饭的样子。',
    format: '电影',
    status: '重看',
    stars: 5,
    catalog: {
      title: '海街日记',
      originalTitle: '海街diary',
      year: '2015',
      region: '日本',
      genres: ['剧情', '家庭'],
      overview: '镰仓四姐妹在旧宅中共同生活，慢慢修补彼此的人生。',
      coverUrl: '',
      tone: ['#7b5e4d', '#1c2830'],
      posterMark: '海'
    },
    sample: true
  },
  {
    id: 'lift',
    kind: 'gym',
    date: '2026-11-28',
    time: '18:20',
    title: '下肢力量',
    minutes: 38,
    intensity: '有点累',
    gymMode: '逐组记录',
    summary: { volume: 1260, sets: 5, reps: 47, top1rm: 40 },
    exercises: [
      {
        name: '杠铃深蹲',
        load: '总重量',
        rest: 120,
        note: '',
        sets: [
          { kg: 20, reps: 10, rpe: 6, type: '热身' },
          { kg: 30, reps: 8, rpe: 8, type: '正式' },
          { kg: 30, reps: 7, rpe: 9, type: '正式' }
        ]
      },
      {
        name: '徒手深蹲',
        load: '自重',
        rest: 60,
        note: '',
        sets: [
          { kg: null, reps: 12, rpe: 7, type: '正式' },
          { kg: null, reps: 10, rpe: 8, type: '正式' }
        ]
      }
    ],
    sample: true
  },
  {
    id: 'show',
    kind: 'movie',
    date: '2026-11-26',
    time: '20:10',
    title: '葬送的芙莉莲',
    format: '番剧',
    status: '追更中',
    episode: 8,
    totalEpisodes: 28,
    nextEpisode: 9,
    nextAirAt: '2026-12-01T23:00',
    reminder: true,
    note: '片尾响起来的时候，还不太舍得关掉。',
    sample: true
  },
  {
    id: 'run',
    kind: 'gym',
    date: '2026-11-24',
    time: '07:10',
    title: '绕公园慢跑',
    minutes: 26,
    intensity: '轻松',
    gymMode: '有氧记录',
    cardioType: '跑步',
    distance: 5.1,
    avgHeartRate: 138,
    note: '桂花已经快闻不到了。',
    sample: true
  },
  {
    id: 'food',
    kind: 'moment',
    date: '2026-11-22',
    time: '13:06',
    title: '把周日留给一锅汤',
    note: '冰箱里的番茄和土豆，慢慢煮成了一个下午。',
    mood: 'happy',
    momentType: '美食',
    tags: ['周末', '做饭'],
    attachments: [],
    sample: true
  }
];
