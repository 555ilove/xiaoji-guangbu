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

const ledger = require('../miniprogram/utils/ledger');

assert.equal(ledger.parseAmount('35.6'), 3560);
assert.equal(ledger.parseAmount('100'), 10000);
assert.throws(() => ledger.parseAmount('0'), /大于零/);
assert.throws(() => ledger.parseAmount('12.345'), /两位小数/);

const entries = [
  { kind: 'ledger', date: '2026-12-01', direction: 'expense', category: '餐饮', amountCents: 3560 },
  { kind: 'ledger', date: '2026-12-02', direction: 'expense', category: '餐饮', amountCents: 2440 },
  { kind: 'ledger', date: '2026-12-03', direction: 'expense', category: '交通', amountCents: 4000 },
  { kind: 'ledger', date: '2026-12-04', direction: 'income', category: '工资', amountCents: 120000 },
  { kind: 'ledger', date: '2026-11-30', direction: 'expense', category: '购物', amountCents: 9900 },
  { kind: 'movie', date: '2026-12-01', direction: 'expense', category: '餐饮', amountCents: 9900 }
];

const summary = ledger.monthSummary(entries, '2026-12');
assert.equal(summary.count, 4);
assert.equal(summary.expenseCents, 10000);
assert.equal(summary.incomeCents, 120000);
assert.equal(summary.balanceCents, 110000);
assert.equal(summary.expense, '100.00');
assert.equal(summary.income, '1200.00');
assert.equal(summary.balance, '1100.00');
assert.deepEqual(summary.expenseCategories[0], {
  category: '餐饮',
  cents: 6000,
  amount: '60.00',
  percent: 60
});
assert.equal(summary.incomeCategories[0].category, '工资');

ledger.setBudget('2026-12', '500');
const budget = ledger.budgetFor('2026-12', 10000);
assert.equal(budget.set, true);
assert.equal(budget.amount, '500.00');
assert.equal(budget.remaining, '400.00');
assert.equal(budget.percent, 20);

const recurring = ledger.saveRecurringRule({
  id: 'recurring_rent',
  recurringId: 'recurring_rent',
  title: '房租',
  category: '居家',
  direction: 'expense',
  amountCents: 200000,
  recurringDay: 10,
  note: '每月房租'
});
const generated = ledger.materializeRecurring([], new Date('2026-12-15T09:00:00+08:00'));
assert.equal(generated.length, 1);
assert.equal(generated[0].date, '2026-12-10');
assert.equal(generated[0].recurringId, recurring.id);
assert.equal(
  ledger.materializeRecurring(generated, new Date('2026-12-15T09:00:00+08:00')).length,
  0
);

const customExpense = ledger.addCategory('expense', '宠物');
assert.ok(customExpense.includes('宠物'));
assert.ok(ledger.categoriesFor('expense').includes('宠物'));
const customIncome = ledger.addCategory('income', '副业');
assert.ok(customIncome.includes('副业'));
assert.ok(!ledger.categoriesFor('expense').includes('副业'));

const store = require('../miniprogram/utils/store');
store.replaceAll([
  {
    id: 'local_only_bill',
    kind: 'ledger',
    date: '2026-12-01',
    time: '12:00',
    title: '餐饮',
    direction: 'expense',
    category: '餐饮',
    amountCents: 2000
  }
]);
store.removeEntry('local_only_bill');
assert.equal(store.getSyncQueue().deletes.length, 1);
assert.equal(store.getSyncQueue().deletes[0].kind, 'ledger');

console.log('LEDGER LOCAL SUMMARY PASS');
