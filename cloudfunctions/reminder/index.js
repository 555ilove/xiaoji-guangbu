const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async event => {
  const db = cloud.database();
  const context = cloud.getWXContext();
  const now = Date.now();
  const end = now + Number(event.days || 7) * 24 * 60 * 60 * 1000;
  const result = await db.collection('entries')
    .where({
      _openid: context.OPENID,
      kind: 'movie',
      reminder: true,
      status: db.command.in(['在看', '追更中'])
    })
    .get();
  const reminders = (result.data || []).filter(entry => {
    const time = new Date(String(entry.nextAirAt || '').replace(/-/g, '/').replace('T', ' ')).getTime();
    return Number.isFinite(time) && time >= now - 12 * 60 * 60 * 1000 && time <= end;
  });
  return {
    checkedAt: new Date().toISOString(),
    count: reminders.length,
    reminders
  };
};
