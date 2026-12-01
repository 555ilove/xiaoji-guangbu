const categories = {
  expense: ['餐饮', '交通', '购物', '居家', '娱乐', '健康', '学习', '人情', '其他'],
  income: ['工资', '奖金', '兼职', '退款', '礼金', '其他']
};

const CUSTOM_CATEGORY_KEY = 'rizhi_ledger_custom_categories_v1';
const BUDGET_KEY = 'rizhi_ledger_budgets_v1';
const RECURRING_KEY = 'rizhi_ledger_recurring_v1';

function customCategories() {
  const saved = wx.getStorageSync(CUSTOM_CATEGORY_KEY);
  return saved && typeof saved === 'object'
    ? {
        expense: Array.isArray(saved.expense) ? saved.expense : [],
        income: Array.isArray(saved.income) ? saved.income : []
      }
    : { expense: [], income: [] };
}

function categoriesFor(direction) {
  const key = direction === 'income' ? 'income' : 'expense';
  const custom = customCategories()[key];
  return [...new Set([...categories[key], ...custom])];
}

function addCategory(direction, value) {
  const key = direction === 'income' ? 'income' : 'expense';
  const name = String(value || '').trim().slice(0, 10);
  if (!name) throw new Error('请输入分类名称');
  const current = customCategories();
  if (![...categories[key], ...current[key]].includes(name)) {
    current[key].push(name);
    wx.setStorageSync(CUSTOM_CATEGORY_KEY, current);
  }
  return categoriesFor(key);
}

function parseAmount(value) {
  const input = String(value).trim();
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(input)) throw new Error('请输入正数金额，最多两位小数');
  const [whole, fraction = ''] = input.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!cents) throw new Error('金额需大于零');
  return cents;
}

function money(cents) {
  return (cents / 100).toFixed(2);
}

function directionName(direction) {
  return direction === 'income' ? '收入' : '支出';
}

function signedAmount(entry) {
  return (entry.direction === 'income' ? '+' : '−') + '¥' + money(entry.amountCents);
}

function monthTotals(entries, month) {
  let income = 0;
  let expense = 0;
  for (const entry of entries) {
    if (entry.kind !== 'ledger' || String(entry.date).slice(0, 7) !== month || !Number.isSafeInteger(entry.amountCents) || entry.amountCents <= 0) continue;
    if (entry.direction === 'income') income += entry.amountCents;
    if (entry.direction === 'expense') expense += entry.amountCents;
  }
  return { income: money(income), expense: money(expense), balance: money(income - expense) };
}

function monthSummary(entries, month) {
  const totals = { incomeCents: 0, expenseCents: 0 };
  const incomeMap = new Map();
  const expenseMap = new Map();
  let count = 0;
  for (const entry of entries) {
    if (
      entry.kind !== 'ledger'
      || String(entry.date || '').slice(0, 7) !== month
      || !Number.isSafeInteger(entry.amountCents)
      || entry.amountCents <= 0
    ) continue;
    count += 1;
    const income = entry.direction === 'income';
    const direction = income ? 'incomeCents' : 'expenseCents';
    const categoryMap = income ? incomeMap : expenseMap;
    const category = String(entry.category || '其他');
    totals[direction] += entry.amountCents;
    categoryMap.set(category, (categoryMap.get(category) || 0) + entry.amountCents);
  }
  const categoriesForDirection = (map, total) => [...map.entries()]
    .map(([category, cents]) => ({
      category,
      cents,
      amount: money(cents),
      percent: total ? Math.max(1, Math.round(cents / total * 100)) : 0
    }))
    .sort((left, right) => right.cents - left.cents);
  return {
    count,
    incomeCents: totals.incomeCents,
    expenseCents: totals.expenseCents,
    balanceCents: totals.incomeCents - totals.expenseCents,
    income: money(totals.incomeCents),
    expense: money(totals.expenseCents),
    balance: money(totals.incomeCents - totals.expenseCents),
    incomeCategories: categoriesForDirection(incomeMap, totals.incomeCents),
    expenseCategories: categoriesForDirection(expenseMap, totals.expenseCents)
  };
}

function budgets() {
  const saved = wx.getStorageSync(BUDGET_KEY);
  return saved && typeof saved === 'object' ? saved : {};
}

function budgetFor(month, expenseCents = 0) {
  const cents = Number(budgets()[month]) || 0;
  return {
    set: cents > 0,
    cents,
    amount: money(cents),
    remaining: cents > 0 ? money(Math.max(0, cents - expenseCents)) : '0.00',
    over: cents > 0 && expenseCents > cents,
    percent: cents > 0 ? Math.min(100, Math.round(expenseCents / cents * 100)) : 0
  };
}

function setBudget(month, value) {
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error('月份格式无效');
  const all = budgets();
  const input = String(value || '').trim();
  if (!input) delete all[month];
  else all[month] = parseAmount(input);
  wx.setStorageSync(BUDGET_KEY, all);
  return budgetFor(month);
}

function recurringRules() {
  const saved = wx.getStorageSync(RECURRING_KEY);
  return Array.isArray(saved) ? saved : [];
}

function saveRecurringRule(entry) {
  const amountCents = Number(entry.amountCents);
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    throw new Error('固定账目金额无效');
  }
  const rules = recurringRules();
  const id = entry.recurringId || `recurring_${Date.now().toString(36)}`;
  const rule = {
    id,
    title: String(entry.title || entry.category || '固定账目').slice(0, 80),
    category: String(entry.category || '其他').slice(0, 20),
    direction: entry.direction === 'income' ? 'income' : 'expense',
    amountCents,
    day: Math.min(28, Math.max(1, Number(entry.recurringDay) || 1)),
    note: String(entry.note || '').slice(0, 1200),
    createdAt: entry.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  const index = rules.findIndex(item => item.id === id);
  if (index >= 0) rules[index] = rule;
  else rules.unshift(rule);
  wx.setStorageSync(RECURRING_KEY, rules);
  return rule;
}

function removeRecurringRule(id) {
  const rules = recurringRules().filter(item => item.id !== id);
  wx.setStorageSync(RECURRING_KEY, rules);
  return rules;
}

function materializeRecurring(entries, reference = new Date()) {
  const month = [
    reference.getFullYear(),
    String(reference.getMonth() + 1).padStart(2, '0')
  ].join('-');
  const today = reference.getDate();
  const existing = new Set(
    (entries || [])
      .filter(entry => entry.kind === 'ledger' && entry.recurringId)
      .map(entry => `${entry.recurringId}:${String(entry.date || '').slice(0, 7)}`)
  );
  return recurringRules()
    .filter(rule => Number(rule.day) <= today)
    .filter(rule => !existing.has(`${rule.id}:${month}`))
    .map(rule => ({
      id: `ledger_recurring_${rule.id}_${month}`,
      kind: 'ledger',
      date: `${month}-${String(rule.day).padStart(2, '0')}`,
      time: '09:00',
      title: rule.title,
      note: rule.note,
      category: rule.category,
      direction: rule.direction,
      amountCents: rule.amountCents,
      recurringId: rule.id,
      recurringDay: rule.day,
      autoGenerated: true,
      sample: false,
      createdAt: reference.toISOString(),
      updatedAt: reference.toISOString()
    }));
}

module.exports = {
  categories,
  categoriesFor,
  addCategory,
  parseAmount,
  money,
  directionName,
  signedAmount,
  monthTotals,
  monthSummary,
  budgetFor,
  setBudget,
  recurringRules,
  saveRecurringRule,
  removeRecurringRule,
  materializeRecurring
};
