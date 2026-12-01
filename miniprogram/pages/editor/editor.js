const ledger = require('../../utils/ledger');
const { chromeMetrics, closeSheet } = require('../../utils/chrome');
const store = require('../../utils/store');
const format = require('../../utils/format');
const media = require('../../utils/media');
const catalog = require('../../utils/catalog');
const backend = require('../../utils/backend');
const config = require('../../config');
const {
  presets,
  exerciseNames,
  customTemplates: loadCustomTemplates,
  saveCustomTemplate,
  removeCustomTemplate
} = require('../../data/gym');
const training = require('../../utils/training');
const sync = require('../../utils/sync');

const typeOptions = Object.entries(format.TYPES).map(([id, label]) => ({ id, label }));

const movieStatuses = ['想看', '待看', '追更中', '已看完', '重看', '搁置'];
const setTypes = ['正式', '热身', '递减', '力竭'];
const presetOptions = Object.keys(presets).map(id => ({ id, label: presets[id].label }));

function emptySet() {
  return {
    _key: store.createId('set'),
    kg: '',
    reps: '',
    rpe: '',
    type: '正式'
  };
}

function createExercise(name = '', load = '总重量') {
  return {
    _key: store.createId('exercise'),
    name,
    load,
    rest: 90,
    note: '',
    previous: '',
    sets: [emptySet()]
  };
}

function defaultMoment() {
  return {
    mood: 'calm',
    moods: format.MOODS,
    momentType: '日常',
    momentTypes: ['日常', '散步', '美食', '旅行', '相聚', '纪念'],
    location: '',
    people: '',
    tags: '',
    weather: `${config.weather.condition} · ${config.weather.temperature}°C`,
    favorite: false,
    attachments: []
  };
}

function defaultMovie() {
  return {
    query: '',
    results: [],
    searching: false,
    catalogSource: '演示目录',
    selected: null,
    posterStyle: '',
    format: '电影',
    formats: ['电影', '剧集', '番剧', '纪录片'],
    status: '想看',
    statuses: movieStatuses,
    episode: '',
    totalEpisodes: '',
    nextEpisode: '',
    nextAirDate: '',
    nextAirTime: '20:00',
    reminder: false,
    stars: 0,
    starOptions: [1, 2, 3, 4, 5],
    isEpisodic: false,
    canFollow: false,
    showDetails: false
  };
}

function defaultGym() {
  return {
    mode: '逐组记录',
    modes: ['逐组记录', '有氧记录', '仅记时长与感受'],
    preset: '',
    presetOptions,
    minutes: '',
    intensity: '未记录',
    intensities: ['未记录', '轻松', '适中', '有点累', '很累'],
    sessionRpe: '',
    bodyWeight: '',
    sleepHours: '',
    trainingPlace: '',
    distance: '',
    avgHeartRate: '',
    calories: '',
    cardioType: '未记录',
    cardioTypes: ['未记录', '跑步', '骑行', '游泳', '快走', '力量循环'],
    metrics: { volume: 0, sets: 0, reps: 0, top1rm: 0 },
    exercises: [createExercise()],
    customTemplates: [],
    lastWorkout: null,
    restTimer: {
      active: false,
      display: '00:00',
      exerciseIndex: -1,
      label: ''
    },
    exerciseNames
  };
}

function posterStyle(tone) {
  const colors = Array.isArray(tone) && tone.length >= 2 ? tone : ['#43576b', '#141c27'];
  return `background: linear-gradient(145deg, ${colors[0]}, ${colors[1]});`;
}

function displayCoverUrl(url) {
  const value = String(url || '');
  if (!value || value.startsWith('https://wsrv.nl/') || !value.includes('lain.bgm.tv')) {
    return value;
  }
  return `https://wsrv.nl/?url=${encodeURIComponent(value)}&w=500&h=750&fit=cover`;
}

function decorateCatalog(item) {
  return {
    ...item,
    coverUrl: displayCoverUrl(item.coverUrl),
    posterStyle: posterStyle(item.tone),
    castText: (item.cast || []).join(' / ')
  };
}

Page({
  closeSheet,

  data: {
    chrome: chromeMetrics(),
    type: 'moment',
    typeOptions,
    editing: false,
    entryId: '',
    title: '',
    date: '',
    time: '',
    note: '',
    bill: {
      direction: 'expense',
      amount: '',
      category: '餐饮',
      recurring: false,
      recurringDay: String(new Date().getDate())
    },
    billCategories: ledger.categoriesFor('expense'),
    billQuickAmounts: ['10', '20', '30', '50', '100'],
    moment: defaultMoment(),
    movie: defaultMovie(),
    gym: defaultGym(),
    saving: false
  },

  onLoad(options) {
    const now = new Date();
    const type = typeOptions.some(item => item.id === options.type) ? options.type : 'moment';
    const entry = options.id ? store.getEntry(options.id) : null;
    if (!entry) {
      this.setData({
        type,
        title: '',
        date: format.dateString(now),
        time: format.timeString(now),
        note: ''
      }, () => this.prepareType(type));
      wx.setNavigationBarTitle({ title: type === 'gym' ? '记录训练' : '记一笔' });
      return;
    }
    this.hydrateEntry(entry);
  },

  onUnload() {
    clearInterval(this._restTimerInterval);
    this._restTimerInterval = null;
    this._restTimerEnd = 0;
  },

  hydrateEntry(entry) {
    const base = {
      type: entry.kind,
      editing: true,
      entryId: entry.id,
      title: entry.title || '',
      date: entry.date || format.dateString(),
      time: entry.time || format.timeString(),
      note: entry.note || ''
    };
    if (entry.kind === 'moment') {
      base.moment = {
        ...defaultMoment(),
        ...entry,
        attachments: (entry.attachments || []).map(item => ({ ...item, _key: store.createId('media') }))
      };
    } else if (entry.kind === 'movie') {
      const nextAir = String(entry.nextAirAt || '').split('T');
      base.movie = {
        ...defaultMovie(),
        ...entry,
        selected: entry.catalog ? decorateCatalog(entry.catalog) : null,
        catalogSource: entry.catalog
          ? entry.catalog.providerLabel || entry.catalog.dataSource || '已保存作品'
          : defaultMovie().catalogSource,
        posterStyle: entry.catalog ? posterStyle(entry.catalog.tone) : '',
        format: entry.format || '电影',
        status: format.normalizeStatus(entry.status),
        nextAirDate: nextAir ? nextAir[0] : '',
        nextAirTime: nextAir[1] || '20:00',
        isEpisodic: ['剧集', '番剧'].includes(entry.format),
        canFollow: ['剧集', '番剧'].includes(entry.format) && format.normalizeStatus(entry.status) === '追更中'
      };
    } else if (entry.kind === 'ledger') {
      base.bill = {
        direction: entry.direction,
        amount: ledger.money(entry.amountCents),
        category: entry.category,
        recurring: Boolean(entry.recurringId),
        recurringDay: String(entry.recurringDay || Number(String(entry.date || '').slice(8, 10)) || 1)
      };
      base.billCategories = ledger.categoriesFor(entry.direction);
    } else {
      base.gym = {
        ...defaultGym(),
        ...entry,
        exercises: (entry.exercises || []).length
          ? entry.exercises.map(exercise => ({
              ...exercise,
              _key: store.createId('exercise'),
              rest: exercise.rest || 90,
              note: exercise.note || '',
              previous: '',
              sets: (exercise.sets || []).map(set => ({ ...set, _key: store.createId('set') }))
            }))
          : [createExercise()]
      };
      base.gym.metrics = format.workoutMetrics(base.gym);
    }
    this.setData(base, () => {
      this.prepareType(entry.kind);
      wx.setNavigationBarTitle({ title: '编辑' + format.TYPES[entry.kind] });
    });
  },

  prepareType(type) {
    if (type === 'gym') {
      this.refreshGymMetrics();
      this.refreshLastWorkout();
      this.refreshCustomTemplates();
    }
    if (type === 'movie') this.refreshMovieFlags();
  },

  chooseType(event) {
    const type = event.currentTarget.dataset.id;
    if (type === this.data.type) return;
    this.setData({ type }, () => {
      if (type === 'moment' && !this.data.moment.attachments) {
        this.setData({ moment: defaultMoment() });
      }
      if (type === 'movie' && !this.data.movie.selected) {
        this.setData({ movie: defaultMovie() });
      }
      if (type === 'gym' && !this.data.gym.exercises.length) {
        this.setData({ gym: defaultGym() });
      }
      this.prepareType(type);
    });
  },

  chooseDirection(event) {
    const direction = event.currentTarget.dataset.direction;
    if (direction === this.data.bill.direction) return;
    const categories = ledger.categoriesFor(direction);
    this.setData({ 'bill.direction': direction, 'bill.category': categories[0], billCategories: categories });
  },

  chooseBillCategory(event) {
    this.setData({ 'bill.category': event.currentTarget.dataset.category });
  },

  chooseBillAmount(event) {
    this.setData({ 'bill.amount': event.currentTarget.dataset.amount });
  },

  toggleBillRecurring() {
    this.setData({ 'bill.recurring': !this.data.bill.recurring });
  },

  addBillCategory() {
    const direction = this.data.bill.direction;
    wx.showModal({
      title: direction === 'income' ? '新增收入分类' : '新增支出分类',
      editable: true,
      placeholderText: '例如：宠物、房租、副业',
      confirmText: '添加',
      success: result => {
        if (!result.confirm || !result.content) return;
        try {
          const categories = ledger.addCategory(direction, result.content);
          this.setData({
            billCategories: categories,
            'bill.category': String(result.content).trim().slice(0, 10)
          });
        } catch (error) {
          wx.showToast({ title: error.message || '无法添加分类', icon: 'none' });
        }
      }
    });
  },

  onCommonInput(event) {
    this.setData({ [event.currentTarget.dataset.field]: event.detail.value });
  },

  onDateChange(event) {
    this.setData({ date: event.detail.value });
  },

  onTimeChange(event) {
    this.setData({ time: event.detail.value });
  },

  async chooseMomentMedia() {
    const remaining = config.mediaLimit - this.data.moment.attachments.length;
    if (remaining <= 0) {
      wx.showToast({ title: `最多 ${config.mediaLimit} 份`, icon: 'none' });
      return;
    }
    try {
      const files = await media.chooseMedia(remaining);
      const additions = files.map(file => ({
        _key: store.createId('media'),
        tempFilePath: file.tempFilePath,
        type: file.fileType === 'video' ? 'video' : 'image',
        size: file.size || 0,
        duration: file.duration || 0
      }));
      this.setData({ 'moment.attachments': [...this.data.moment.attachments, ...additions] });
    } catch (error) {
      wx.showToast({ title: '无法读取媒体文件', icon: 'none' });
    }
  },

  removeMomentAttachment(event) {
    const index = Number(event.currentTarget.dataset.index);
    const attachments = [...this.data.moment.attachments];
    attachments.splice(index, 1);
    this.setData({ 'moment.attachments': attachments });
  },

  moveMomentMedia(event) {
    const index = Number(event.currentTarget.dataset.index);
    const direction = Number(event.currentTarget.dataset.direction);
    const target = index + direction;
    const attachments = [...this.data.moment.attachments];
    if (target < 0 || target >= attachments.length) return;
    [attachments[index], attachments[target]] = [attachments[target], attachments[index]];
    this.setData({ 'moment.attachments': attachments });
  },

  previewMomentImage(event) {
    const current = event.currentTarget.dataset.path;
    media.previewImages(this.data.moment.attachments, current);
  },

  chooseMood(event) {
    this.setData({ 'moment.mood': event.currentTarget.dataset.id });
  },

  chooseMomentType(event) {
    this.setData({ 'moment.momentType': event.currentTarget.dataset.value });
  },

  toggleFavorite() {
    this.setData({ 'moment.favorite': !this.data.moment.favorite });
  },

  toggleWeather() {
    this.setData({
      'moment.weather': this.data.moment.weather
        ? ''
        : `${config.weather.condition} · ${config.weather.temperature}°C`
    });
  },

  onMomentField(event) {
    this.setData({ [`moment.${event.currentTarget.dataset.field}`]: event.detail.value });
  },

  onMovieSearch(event) {
    const query = event.detail.value;
    this.setData({ 'movie.query': query });
    clearTimeout(this._movieSearchTimer);
    if (!query.trim()) {
      this.setData({ 'movie.results': [], 'movie.searching': false });
      return;
    }
    this.setData({ 'movie.searching': true });
    this._movieSearchTimer = setTimeout(async () => {
      const results = await catalog.search(query);
      const providers = [...new Set(results.map(item => item.providerLabel).filter(Boolean))];
      this.setData({
        'movie.results': results.map(decorateCatalog),
        'movie.catalogSource': providers.join(' / ') || '演示目录',
        'movie.searching': false
      });
    }, 220);
  },

  debugBangumiSearch() {
    return new Promise((resolve, reject) => {
      wx.cloud.callFunction({
        name: 'bangumi',
        data: { query: '飙马野郎' },
        success: response => {
          this.setData({ debugBangumi: response.result });
          resolve(response.result);
        },
        fail: error => {
          const message = error.errMsg || 'Bangumi 调试失败';
          this.setData({ debugBangumi: { error: message } });
          reject(new Error(message));
        }
      });
    });
  },

  async selectMovie(event) {
    let item = this.data.movie.results.find(result => result.catalogId === event.currentTarget.dataset.id);
    if (!item) return;
    const detailed = await catalog.detail(item.catalogId);
    if (detailed) item = { ...item, ...detailed };
    item = decorateCatalog(item);
    const nextAir = String(item.nextAirAt || '').split('T');
    this.setData({
      title: item.title,
      'movie.selected': item,
      'movie.catalogSource': item.providerLabel || item.dataSource || '作品资料',
      'movie.posterStyle': posterStyle(item.tone),
      'movie.format': item.format || '电影',
      'movie.query': '',
      'movie.results': [],
      'movie.totalEpisodes': item.totalEpisodes || '',
      'movie.nextEpisode': item.nextEpisode || '',
      'movie.nextAirDate': nextAir[0] || '',
      'movie.nextAirTime': nextAir[1] || '20:00',
      'movie.isEpisodic': ['剧集', '番剧'].includes(item.format)
    }, () => this.refreshMovieFlags());
  },

  clearMovie() {
    this.setData({
      'movie.selected': null,
      'movie.posterStyle': '',
      'movie.query': ''
    });
  },

  chooseMovieStatus(event) {
    this.setData({ 'movie.status': event.currentTarget.dataset.status }, () => this.refreshMovieFlags());
  },

  chooseMovieFormat(event) {
    this.setData({ 'movie.format': event.currentTarget.dataset.value }, () => this.refreshMovieFlags());
  },

  toggleReminder() {
    this.setData({ 'movie.reminder': !this.data.movie.reminder });
  },

  toggleMovieDetails() {
    this.setData({ 'movie.showDetails': !this.data.movie.showDetails });
  },

  onMovieField(event) {
    const field = event.currentTarget.dataset.field;
    this.setData({ [`movie.${field}`]: event.detail.value }, () => {
      if (field === 'stars') return;
    });
  },

  chooseStars(event) {
    const value = Number(event.currentTarget.dataset.value);
    this.setData({ 'movie.stars': this.data.movie.stars === value ? 0 : value });
  },

  onNextAirDate(event) {
    this.setData({ 'movie.nextAirDate': event.detail.value });
  },

  onNextAirTime(event) {
    this.setData({ 'movie.nextAirTime': event.detail.value });
  },

  refreshMovieFlags() {
    const isEpisodic = ['剧集', '番剧'].includes(this.data.movie.format);
    this.setData({
      'movie.isEpisodic': isEpisodic,
      'movie.canFollow': isEpisodic && this.data.movie.status === '追更中'
    });
  },

  chooseGymMode(event) {
    const mode = event.currentTarget.dataset.value;
    this.setData({ 'gym.mode': mode }, () => this.refreshGymMetrics());
  },

  chooseIntensity(event) {
    this.setData({ 'gym.intensity': event.currentTarget.dataset.value });
  },

  chooseCardioType(event) {
    this.setData({ 'gym.cardioType': event.currentTarget.dataset.value });
  },

  cycleCardioType() {
    const types = this.data.gym.cardioTypes;
    const index = Math.max(0, types.indexOf(this.data.gym.cardioType));
    this.setData({ 'gym.cardioType': types[(index + 1) % types.length] });
  },

  onGymField(event) {
    this.setData({ [`gym.${event.currentTarget.dataset.field}`]: event.detail.value }, () => {
      if (['minutes', 'distance', 'avgHeartRate'].includes(event.currentTarget.dataset.field)) this.refreshGymMetrics();
    });
  },

  refreshLastWorkout() {
    const latest = training.previousWorkout(
      store.sortedEntries(),
      this.data.entryId,
      this.data.date
    );
    this.setData({
      'gym.lastWorkout': latest ? {
        id: latest.id,
        title: latest.title || '上次训练',
        date: latest.date,
        time: latest.time || '',
        exerciseCount: (latest.exercises || []).length,
        summaryText: [
          latest.summary && latest.summary.volume ? `${latest.summary.volume} kg 容量` : '',
          latest.summary && latest.summary.sets ? `${latest.summary.sets} 组` : '',
          latest.minutes ? `${latest.minutes} 分钟` : ''
        ].filter(Boolean).join(' · ')
      } : null
    });
  },

  refreshCustomTemplates() {
    this.setData({ 'gym.customTemplates': loadCustomTemplates() });
  },

  saveCurrentAsTemplate() {
    const exercises = this.data.gym.exercises.filter(exercise => exercise.name);
    if (!exercises.length) {
      wx.showToast({ title: '请先填写训练动作', icon: 'none' });
      return;
    }
    wx.showModal({
      title: '保存训练模板',
      editable: true,
      placeholderText: '例如：周一上肢',
      confirmText: '保存',
      success: result => {
        if (!result.confirm || !result.content) return;
        try {
          const templates = saveCustomTemplate(result.content, exercises);
          this.setData({ 'gym.customTemplates': templates });
          wx.showToast({ title: '模板已保存', icon: 'success' });
        } catch (error) {
          wx.showToast({ title: error.message || '保存失败', icon: 'none' });
        }
      }
    });
  },

  applyCustomTemplate(event) {
    const template = this.data.gym.customTemplates.find(
      item => item.id === event.currentTarget.dataset.id
    );
    if (!template) return;
    const exercises = template.moves.map(move => ({
      ...createExercise(move.name, move.load),
      rest: Number(move.rest) || 90,
      note: move.note || '',
      sets: move.sets.length
        ? move.sets.map(set => ({ ...emptySet(), ...set }))
        : [emptySet()]
    }));
    this.setData({
      'gym.preset': '',
      'gym.exercises': exercises,
      title: this.data.title || template.name
    }, () => this.refreshGymMetrics());
  },

  deleteCustomTemplate(event) {
    const id = event.currentTarget.dataset.id;
    wx.showModal({
      title: '删除这个模板？',
      content: '不会删除已经保存的训练记录。',
      confirmText: '删除',
      confirmColor: '#e47777',
      success: result => {
        if (!result.confirm) return;
        this.setData({ 'gym.customTemplates': removeCustomTemplate(id) });
      }
    });
  },

  loadPreviousWorkout() {
    const latest = training.previousWorkout(
      store.sortedEntries(),
      this.data.entryId,
      this.data.date
    );
    if (!latest) return;
    const exercises = (latest.exercises || []).map(exercise => ({
      ...createExercise(exercise.name, exercise.load || '总重量'),
      rest: Number(exercise.rest) || 90,
      note: exercise.note || '',
      sets: (exercise.sets || []).map(set => ({
        ...emptySet(),
        kg: set.kg == null ? '' : String(set.kg),
        reps: set.reps == null ? '' : String(set.reps),
        rpe: set.rpe == null ? '' : String(set.rpe),
        type: set.type || '正式'
      }))
    }));
    if (!exercises.length) return;
    this.setData({
      title: this.data.title || latest.title || '',
      'gym.exercises': exercises
    }, () => {
      this.refreshGymMetrics();
      this.updatePreviousHistory();
    });
    wx.showToast({ title: '已沿用上次训练', icon: 'success' });
  },

  startRestTimer(event) {
    const exerciseIndex = Number(event.currentTarget.dataset.index);
    const exercise = this.data.gym.exercises[exerciseIndex];
    if (!exercise) return;
    clearInterval(this._restTimerInterval);
    const seconds = Math.max(10, Number(exercise.rest) || 90);
    this._restTimerEnd = Date.now() + seconds * 1000;
    this.setData({
      'gym.restTimer.active': true,
      'gym.restTimer.display': `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`,
      'gym.restTimer.exerciseIndex': exerciseIndex,
      'gym.restTimer.label': exercise.name || `动作 ${exerciseIndex + 1}`
    });
    this._restTimerInterval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((this._restTimerEnd - Date.now()) / 1000));
      const display = `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;
      this.setData({ 'gym.restTimer.display': display });
      if (!remaining) {
        this.stopRestTimer();
        if (wx.vibrateShort) wx.vibrateShort({ type: 'medium' });
        wx.showToast({ title: '休息结束', icon: 'none' });
      }
    }, 1000);
  },

  stopRestTimer() {
    clearInterval(this._restTimerInterval);
    this._restTimerInterval = null;
    this._restTimerEnd = 0;
    if (this.data.gym && this.data.gym.restTimer) {
      this.setData({
        'gym.restTimer.active': false,
        'gym.restTimer.exerciseIndex': -1,
        'gym.restTimer.label': ''
      });
    }
  },

  applyPreset(event) {
    const id = event.currentTarget.dataset.id;
    if (this.data.gym.preset === id) {
      this.setData({ 'gym.preset': '' });
      return;
    }
    const preset = presets[id];
    if (!preset) return;
    const exercises = preset.moves.map(move => createExercise(move[0], move[1]));
    this.setData({
      'gym.preset': id,
      'gym.exercises': exercises,
      title: this.data.title || `${preset.label}训练`
    }, () => {
      this.refreshGymMetrics();
      this.updatePreviousHistory();
    });
  },

  addExercise() {
    this.setData({ 'gym.exercises': [...this.data.gym.exercises, createExercise()] });
  },

  removeExercise(event) {
    const index = Number(event.currentTarget.dataset.index);
    if (this.data.gym.exercises.length <= 1) {
      wx.showToast({ title: '至少保留一个动作', icon: 'none' });
      return;
    }
    const exercises = [...this.data.gym.exercises];
    exercises.splice(index, 1);
    this.setData({ 'gym.exercises': exercises }, () => this.refreshGymMetrics());
  },

  onExerciseField(event) {
    const index = Number(event.currentTarget.dataset.index);
    const field = event.currentTarget.dataset.field;
    this.setData({ [`gym.exercises[${index}].${field}`]: event.detail.value }, () => {
      this.refreshGymMetrics();
      if (field === 'name') this.updatePreviousHistory();
    });
  },

  cycleExerciseLoad(event) {
    const index = Number(event.currentTarget.dataset.index);
    const loads = ['总重量', '单只哑铃', '自重', '助力重量', '器械重量'];
    const current = this.data.gym.exercises[index].load;
    const next = loads[(Math.max(0, loads.indexOf(current)) + 1) % loads.length];
    this.setData({ [`gym.exercises[${index}].load`]: next }, () => this.refreshGymMetrics());
  },

  addSet(event) {
    const index = Number(event.currentTarget.dataset.index);
    const exercises = [...this.data.gym.exercises];
    const previous = exercises[index].sets[exercises[index].sets.length - 1];
    exercises[index].sets.push({
      ...emptySet(),
      kg: previous && previous.kg,
      reps: previous && previous.reps,
      rpe: previous && previous.rpe
    });
    this.setData({ 'gym.exercises': exercises }, () => this.refreshGymMetrics());
  },

  removeSet(event) {
    const exerciseIndex = Number(event.currentTarget.dataset.exerciseIndex);
    const setIndex = Number(event.currentTarget.dataset.setIndex);
    const exercises = [...this.data.gym.exercises];
    if (exercises[exerciseIndex].sets.length <= 1) {
      wx.showToast({ title: '至少保留一组', icon: 'none' });
      return;
    }
    exercises[exerciseIndex].sets.splice(setIndex, 1);
    this.setData({ 'gym.exercises': exercises }, () => this.refreshGymMetrics());
  },

  onSetField(event) {
    const exerciseIndex = Number(event.currentTarget.dataset.exerciseIndex);
    const setIndex = Number(event.currentTarget.dataset.setIndex);
    const field = event.currentTarget.dataset.field;
    this.setData({
      [`gym.exercises[${exerciseIndex}].sets[${setIndex}].${field}`]: event.detail.value
    }, () => this.refreshGymMetrics());
  },

  cycleSetType(event) {
    const exerciseIndex = Number(event.currentTarget.dataset.exerciseIndex);
    const setIndex = Number(event.currentTarget.dataset.setIndex);
    const current = this.data.gym.exercises[exerciseIndex].sets[setIndex].type || '正式';
    const next = setTypes[(setTypes.indexOf(current) + 1) % setTypes.length];
    this.setData({
      [`gym.exercises[${exerciseIndex}].sets[${setIndex}].type`]: next
    });
  },

  refreshGymMetrics() {
    this.setData({ 'gym.metrics': format.workoutMetrics(this.data.gym) });
    this.updatePreviousHistory();
  },

  updatePreviousHistory() {
    const grouped = {};
    for (const exercise of this.data.gym.exercises) {
      const name = String(exercise.name || '').trim();
      if (!name) {
        grouped[exercise._key] = '';
        continue;
      }
      const history = this.findPreviousExercise(name);
      grouped[exercise._key] = history
        ? `上次 ${history.date.slice(5)} · ${history.set.kg == null ? '自重' : `${history.set.kg} kg`} × ${history.set.reps}`
        : '';
    }
    const updates = {};
    this.data.gym.exercises.forEach((exercise, index) => {
      updates[`gym.exercises[${index}].previous`] = grouped[exercise._key] || '';
    });
    this.setData(updates);
  },

  findPreviousExercise(name) {
    const needle = name.toLowerCase();
    const entries = store.sortedEntries().filter(entry => entry.kind === 'gym' && entry.id !== this.data.entryId);
    for (const entry of entries) {
      const exercise = (entry.exercises || []).find(item => String(item.name || '').toLowerCase() === needle && item.sets && item.sets.length);
      if (exercise) {
        return {
          date: entry.date,
          set: exercise.sets[exercise.sets.length - 1]
        };
      }
    }
    return null;
  },

  async save() {
    if (this.data.saving) return;
    const title = String(this.data.title || '').trim();
    if (!title && !['gym', 'ledger'].includes(this.data.type)) {
      wx.showToast({ title: '请先写一个标题', icon: 'none' });
      return;
    }
    if (
      this.data.type === 'movie'
      && this.data.movie.canFollow
      && this.data.movie.reminder
      && backend.enabled()
    ) {
      try {
        await backend.requestReminderSubscription();
      } catch (error) {
        wx.showToast({ title: '提醒授权未完成', icon: 'none' });
      }
    }
    this.setData({ saving: true });
    wx.showLoading({ title: '保存中', mask: true });
    try {
      const now = new Date().toISOString();
      const existing = this.data.entryId ? store.getEntry(this.data.entryId) : null;
      const entry = {
        ...(existing || {}),
        id: existing ? existing.id : store.createId(),
        kind: this.data.type,
        title: title || '今日训练',
        date: this.data.date,
        time: this.data.time,
        note: this.data.note,
        sample: existing ? Boolean(existing.sample) : false,
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now
      };

      if (this.data.type === 'moment') {
        const attachments = await media.persistAttachments(this.data.moment.attachments);
        Object.assign(entry, {
          mood: this.data.moment.mood,
          momentType: this.data.moment.momentType,
          location: this.data.moment.location,
          people: this.data.moment.people,
          tags: String(this.data.moment.tags || '').split(/[,，、\s]+/).filter(Boolean).slice(0, 12),
          weather: this.data.moment.weather,
          favorite: Boolean(this.data.moment.favorite),
          attachments
        });
        if (existing && existing.attachments) {
          const kept = new Set(attachments.map(item => item.filePath));
          media.removeFiles(existing.attachments.filter(item => !kept.has(item.filePath)));
        }
      } else if (this.data.type === 'movie') {
        const movie = this.data.movie;
        Object.assign(entry, {
          format: movie.format || '电影',
          status: movie.status,
          catalog: movie.selected || null,
          episode: movie.episode || '',
          totalEpisodes: movie.totalEpisodes || '',
          nextEpisode: movie.nextEpisode || '',
          nextAirAt: movie.canFollow && movie.nextAirDate ? `${movie.nextAirDate}T${movie.nextAirTime || '20:00'}` : '',
          reminder: movie.canFollow && Boolean(movie.reminder),
          stars: Number(movie.stars) || 0
        });
      } else if (this.data.type === 'ledger') {
        const {
          direction,
          category,
          amount,
          recurring,
          recurringDay
        } = this.data.bill;
        const recurringId = recurring
          ? (existing && existing.recurringId) || store.createId('recurring')
          : '';
        Object.assign(entry, {
          title: category,
          category,
          direction,
          amountCents: ledger.parseAmount(amount),
          recurringId,
          recurringDay: recurring ? String(recurringDay || 1) : '',
          localOnly: false
        });
        if (recurring) {
          ledger.saveRecurringRule(entry);
        } else if (existing && existing.recurringId) {
          ledger.removeRecurringRule(existing.recurringId);
        }
      } else {
        const gym = this.data.gym;
        const exercises = gym.mode === '逐组记录'
          ? gym.exercises
              .map(exercise => ({
                name: exercise.name,
                load: exercise.load,
                rest: Number(exercise.rest) || 0,
                note: exercise.note,
                sets: exercise.sets
                  .filter(set => Number(set.reps) > 0)
                  .map(set => ({
                    kg: exercise.load === '自重' ? null : Number(set.kg) || 0,
                    reps: Number(set.reps) || 0,
                    rpe: Number(set.rpe) || null,
                    type: set.type || '正式'
                  }))
              }))
              .filter(exercise => exercise.name && exercise.sets.length)
          : [];
        if (gym.mode === '逐组记录' && !exercises.length) {
          throw new Error('至少记录一组实际完成的训练');
        }
        Object.assign(entry, {
          gymMode: gym.mode,
          template: gym.preset || '',
          minutes: gym.minutes,
          intensity: gym.intensity,
          sessionRpe: gym.sessionRpe,
          bodyWeight: gym.bodyWeight,
          sleepHours: gym.sleepHours,
          trainingPlace: gym.trainingPlace,
          distance: gym.distance,
          avgHeartRate: gym.avgHeartRate,
          calories: gym.calories,
          cardioType: gym.cardioType,
          exercises,
          summary: exercises.length ? format.workoutMetrics({ exercises }) : null
        });
      }
      store.upsertEntry(entry);
      sync.autoSync(true);
      wx.hideLoading();
      wx.showToast({ title: '已保存', icon: 'success' });
      setTimeout(() => {
        wx.redirectTo({ url: `/pages/detail/detail?id=${entry.id}` });
      }, 320);
    } catch (error) {
      wx.hideLoading();
      wx.showToast({ title: error.message || '保存失败', icon: 'none' });
      this.setData({ saving: false });
    }
  }
});
