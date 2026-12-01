const ledger = require('../../utils/ledger');
const { recordCover } = require('../../utils/cover');
const { chromeMetrics } = require('../../utils/chrome');
const store = require('../../utils/store');
const format = require('../../utils/format');
const training = require('../../utils/training');

const filters = [{ id: 'all', label: '全部' }, ...Object.entries(format.TYPES).map(([id, label]) => ({ id, label }))];

const moods = [
  { id: 'calm', label: '平静' },
  { id: 'happy', label: '开心' },
  { id: 'tired', label: '疲惫' },
  { id: 'low', label: '低落' },
  { id: 'hopeful', label: '期待' },
  { id: 'nostalgic', label: '怀念' }
];

const watchStatuses = ['想看', '待看', '追更中', '已看完', '重看', '搁置'];
const billDirections = [
  { id: 'all', label: '全部' },
  { id: 'expense', label: '支出' },
  { id: 'income', label: '收入' }
];
const timeScopes = [
  { id: 'all', label: '全部时间' },
  { id: 'week', label: '近 7 天' },
  { id: 'month', label: '本月' }
];
function entryMeta(entry) {
  if (entry.kind === 'ledger') return ledger.signedAmount(entry) + ' · ' + ledger.directionName(entry.direction);
  if (entry.kind === 'moment') {
    const mediaCount = (entry.attachments || []).length;
    return [
      format.moodLabel(entry.mood),
      entry.location,
      entry.momentType,
      mediaCount ? `${mediaCount} 份影像` : '',
      entry.favorite ? '已珍藏' : ''
    ].filter(Boolean).join(' · ');
  }
  if (entry.kind === 'movie') {
    return [entry.format, format.normalizeStatus(entry.status), entry.episode && `看到第 ${entry.episode} 集`].filter(Boolean).join(' · ');
  }
  const summary = entry.summary || format.workoutMetrics(entry);
  return [entry.minutes && `${entry.minutes} 分钟`, entry.gymMode === '有氧记录' ? entry.distance && `${entry.distance} km` : summary.volume && `${summary.volume} kg`, summary.sets && `${summary.sets} 组`, entry.intensity].filter(Boolean).join(' · ');
}

Page({

  data: {
    chrome: chromeMetrics(),
    filters,
    activeFilter: 'all',
    activeFilterLabel: '全部',
    moods,
    watchStatuses,
    billDirections,
    billDirection: 'all',
    timeScopes,
    timeScope: 'all',
    billMonth: '',
    monthTotals: null,
    monthSummary: null,
    monthBudget: null,
    recurringRules: [],
    ledgerCategoryTitle: '支出分类',
    ledgerCategories: [],
    gymSummary: null,
    momentSummary: null,
    subFilter: 'all',
    query: '',
    groups: [],
    count: 0,
    stats: {},
    profile: { name: '旅人', avatar: '旅' }
  },

  onLoad(options) {
    const kind = filters.some(filter => filter.id === options.kind) ? options.kind : 'all';
    this.setData({ activeFilter: kind, billMonth: format.dateString().slice(0, 7) });
  },

  chooseMonth(event) {
    this.setData({ billMonth: event.detail.value.slice(0, 7) }, () => this.refresh());
  },

  onShow() {
    this.refresh();
  },

  refresh() {
    const entries = store.sortedEntries();
    const query = this.data.query.trim().toLowerCase();
    const activeFilter = this.data.activeFilter;
    const subFilter = this.data.subFilter;
    const billDirection = this.data.billDirection;
    const timeScope = this.data.timeScope;
    const month = this.data.billMonth || format.dateString().slice(0, 7);
    const today = new Date();
    const weekStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
    const weekFrom = format.dateString(weekStart);
    const currentMonth = format.dateString(today).slice(0, 7);
    const visible = entries.filter(entry => {
      if (timeScope === 'week' && entry.date < weekFrom) return false;
      if (timeScope === 'month' && String(entry.date || '').slice(0, 7) !== currentMonth) return false;
      if (activeFilter === 'ledger' && String(entry.date).slice(0, 7) !== month) return false;
      if (activeFilter === 'ledger' && billDirection !== 'all' && entry.direction !== billDirection) return false;
      if (activeFilter !== 'all' && entry.kind !== activeFilter) return false;
      if ((activeFilter === 'movie' || activeFilter === 'all') && subFilter !== 'all' && (entry.kind !== 'movie' || format.normalizeStatus(entry.status) !== subFilter)) return false;
      if (activeFilter === 'moment' && subFilter === 'favorite' && !entry.favorite) return false;
      if (
        activeFilter === 'moment'
        && subFilter !== 'all'
        && subFilter !== 'favorite'
        && entry.mood !== subFilter
      ) return false;
      if (!query) return true;
      const exerciseText = (entry.exercises || []).map(exercise => exercise.name).join(' ');
      const tagText = Array.isArray(entry.tags) ? entry.tags.join(' ') : entry.tags;
      return [
        entry.title,
        entry.note,
        entry.location,
        entry.people,
        entry.trainingPlace,
        entry.catalog && entry.catalog.originalTitle,
        entry.catalog && entry.catalog.overview,
        exerciseText,
        tagText
      ].some(value => String(value || '').toLowerCase().includes(query));
    });
    const monthSummary = ledger.monthSummary(entries, month);
    const ledgerCategoryTitle = billDirection === 'income' ? '收入分类' : '支出分类';
    const ledgerCategories = billDirection === 'income'
      ? monthSummary.incomeCategories
      : monthSummary.expenseCategories;
    const momentEntries = entries.filter(entry => (
      entry.kind === 'moment'
      && String(entry.date || '').slice(0, 7) === currentMonth
    ));
    const groups = [];
    for (const entry of visible) {
      let group = groups.find(item => item.date === entry.date);
      if (!group) {
        group = { date: entry.date, entries: [] };
        groups.push(group);
      }
      group.entries.push({
        ...entry,
        typeLabel: format.TYPES[entry.kind],
        typeInitial: format.TYPES[entry.kind].slice(0, 1),
        metaText: entryMeta(entry),
        cover: recordCover(entry)
      });
    }
    const profile = store.getProfile();
    this.setData({
      groups,
      billMonth: month,
      monthTotals: activeFilter === 'ledger'
        ? { income: monthSummary.income, expense: monthSummary.expense, balance: monthSummary.balance }
        : null,
      monthSummary: activeFilter === 'ledger' ? monthSummary : null,
      monthBudget: activeFilter === 'ledger'
        ? ledger.budgetFor(month, monthSummary.expenseCents)
        : null,
      recurringRules: activeFilter === 'ledger'
        ? ledger.recurringRules().map(rule => ({
            ...rule,
            amount: ledger.money(rule.amountCents)
          }))
        : [],
      ledgerCategoryTitle,
      ledgerCategories: activeFilter === 'ledger' ? ledgerCategories.slice(0, 6) : [],
      gymSummary: activeFilter === 'gym' ? training.weeklySummary(entries) : null,
      momentSummary: activeFilter === 'moment' ? {
        count: momentEntries.length,
        favorites: momentEntries.filter(entry => entry.favorite).length,
        media: momentEntries.reduce((total, entry) => total + (entry.attachments || []).length, 0),
        places: new Set(momentEntries.map(entry => entry.location).filter(Boolean)).size
      } : null,
      statusChoices: watchStatuses.map(label => ({ label, count: entries.filter(item => item.kind === 'movie' && format.normalizeStatus(item.status) === label).length })).filter(item => item.count || activeFilter === 'movie'),
      count: visible.length,
      stats: store.stats(),
      activeFilterLabel: (filters.find(item => item.id === activeFilter) || filters[0]).label,
      profile: {
        ...profile,
        avatar: String(profile.name || '旅人').slice(0, 1)
      }
    });
  },

  chooseFilter(event) {
    const activeFilter = event.currentTarget.dataset.id;
    this.setData({
      activeFilter,
      subFilter: 'all',
      billDirection: 'all',
      timeScope: 'all'
    }, () => this.refresh());
  },

  chooseBillDirection(event) {
    this.setData({ billDirection: event.currentTarget.dataset.id }, () => this.refresh());
  },

  chooseTimeScope(event) {
    this.setData({ timeScope: event.currentTarget.dataset.id }, () => this.refresh());
  },

  editBudget() {
    const month = this.data.billMonth || format.dateString().slice(0, 7);
    wx.showModal({
      title: `${month} 预算`,
      editable: true,
      content: this.data.monthBudget && this.data.monthBudget.set
        ? this.data.monthBudget.amount
        : '',
      placeholderText: '输入本月支出预算，留空可取消',
      confirmText: '保存',
      success: result => {
        if (!result.confirm) return;
        try {
          ledger.setBudget(month, result.content || '');
          this.refresh();
          wx.showToast({ title: result.content ? '预算已保存' : '预算已取消', icon: 'success' });
        } catch (error) {
          wx.showToast({ title: error.message || '预算格式错误', icon: 'none' });
        }
      }
    });
  },

  chooseSubFilter(event) {
    this.setData({ subFilter: event.currentTarget.dataset.id }, () => this.refresh());
  },

  onSearch(event) {
    this.setData({ query: event.detail.value }, () => this.refresh());
  },

  clearSearch() {
    this.setData({ query: '' }, () => this.refresh());
  },

  openDetail(event) {
    wx.navigateTo({ url: `/pages/detail/detail?id=${event.currentTarget.dataset.id}` });
  },

  openSettings() {
    wx.navigateTo({ url: '/pages/settings/settings' });
  },

  create() {
    const kind = this.data.activeFilter === 'all' ? 'moment' : this.data.activeFilter;
    wx.navigateTo({ url: '/pages/editor/editor?type=' + kind });
  }
});
