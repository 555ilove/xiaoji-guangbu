const categories = {
  expense: ['餐饮', '交通', '购物', '居家', '娱乐', '健康', '学习', '人情', '其他'],
  income: ['工资', '奖金', '兼职', '退款', '礼金', '其他']
};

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

module.exports = { categories, parseAmount, money, directionName, signedAmount, monthTotals };
