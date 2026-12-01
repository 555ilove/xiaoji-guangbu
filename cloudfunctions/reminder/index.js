const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const command = db.command;
const ENTRIES = 'rizhi_entries';
const SUBSCRIPTIONS = 'rizhi_subscriptions';

function airTime(entry) {
  return new Date(
    String(entry.nextAirAt || '').replace(/-/g, '/').replace('T', ' ')
  ).getTime();
}

function formatAirTime(entry) {
  const time = airTime(entry);
  if (!Number.isFinite(time)) return '';
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(new Date(time)).replace(/\//g, '-');
}

function templateFields() {
  const fallback = {
    title: 'thing1',
    time: 'time2',
    episode: 'character_string3'
  };
  if (!process.env.REMINDER_TEMPLATE_FIELDS) return fallback;
  try {
    return {
      ...fallback,
      ...JSON.parse(process.env.REMINDER_TEMPLATE_FIELDS)
    };
  } catch {
    return fallback;
  }
}

function messageData(entry) {
  const fields = templateFields();
  return {
    [fields.title]: {
      value: String(entry.title || '影视更新').slice(0, 20)
    },
    [fields.time]: {
      value: formatAirTime(entry)
    },
    [fields.episode]: {
      value: (entry.nextEpisode ? `第 ${entry.nextEpisode} 集` : '最新一集').slice(0, 20)
    }
  };
}

async function pendingGrant(openid, templateId) {
  const result = await db.collection(SUBSCRIPTIONS)
    .where({
      openid,
      accepted: true,
      consumedAt: '',
      templateId
    })
    .orderBy('grantedAt', 'asc')
    .limit(1)
    .get();
  return result.data[0] || null;
}

async function sendReminder(entry, templateId) {
  const result = await cloud.openapi.subscribeMessage.send({
    touser: entry.openid,
    page: `pages/detail/detail?id=${encodeURIComponent(entry._id)}`,
    data: messageData(entry),
    templateId,
    miniprogramState: process.env.REMINDER_MINIPROGRAM_STATE || 'formal',
    lang: 'zh_CN'
  });
  if (result && result.errCode) {
    throw new Error(`${result.errCode}: ${result.errMsg || '订阅消息发送失败'}`);
  }
  return result;
}

async function remindersForOpenid(openid, days) {
  const now = Date.now();
  const end = now + Math.max(1, Math.min(60, Number(days) || 7)) * 86400000;
  const result = await db.collection(ENTRIES)
    .where({
      openid,
      kind: 'movie',
      reminder: true,
      status: command.in(['在看', '追更中'])
    })
    .limit(100)
    .get();
  return (result.data || [])
    .filter(entry => {
      const time = airTime(entry);
      return Number.isFinite(time) && time >= now - 12 * 60 * 60 * 1000 && time <= end;
    })
    .sort((left, right) => airTime(left) - airTime(right));
}

async function refreshBangumiSchedules(entries) {
  const follows = entries.filter(entry => (
    entry.catalog
    && String(entry.catalog.catalogId || '').startsWith('bangumi:')
  ));
  if (!follows.length) return;
  try {
    const response = await cloud.callFunction({
      name: 'bangumi',
      data: {
        action: 'schedules',
        ids: [...new Set(follows.map(entry => entry.catalog.catalogId))].slice(0, 100)
      }
    });
    const result = response.result || {};
    const scheduleById = new Map(
      (result.items || []).map(item => [item.catalogId, item])
    );
    const updates = [];
    for (const entry of follows) {
      const schedule = scheduleById.get(entry.catalog.catalogId);
      if (!schedule) continue;
      const nextEpisode = String(schedule.nextEpisode || '');
      const nextAirAt = String(schedule.nextAirAt || '');
      const totalEpisodes = String(schedule.totalEpisodes || entry.totalEpisodes || '');
      if (
        entry.nextEpisode === nextEpisode
        && entry.nextAirAt === nextAirAt
        && entry.totalEpisodes === totalEpisodes
      ) {
        continue;
      }
      entry.nextEpisode = nextEpisode;
      entry.nextAirAt = nextAirAt;
      entry.totalEpisodes = totalEpisodes;
      updates.push(db.collection(ENTRIES).doc(entry._id).update({
        data: {
          nextEpisode,
          nextAirAt,
          totalEpisodes,
          scheduleSyncedAt: new Date().toISOString()
        }
      }));
    }
    await Promise.all(updates);
  } catch {
    // Existing saved schedule remains available when refresh fails.
  }
}

async function dispatchDueReminders() {
  const templateId = String(process.env.REMINDER_TEMPLATE_ID || '').trim();
  if (!templateId) {
    return {
      sent: 0,
      skipped: 0,
      failed: 0,
      configured: false,
      reason: '未配置 REMINDER_TEMPLATE_ID'
    };
  }

  const now = Date.now();
  const leadMinutes = Math.max(1, Number(process.env.REMINDER_LEAD_MINUTES) || 1440);
  const dueBefore = now + leadMinutes * 60 * 1000;
  const result = await db.collection(ENTRIES)
    .where({
      kind: 'movie',
      reminder: true,
      status: command.in(['在看', '追更中'])
    })
    .limit(100)
    .get();
  const entries = result.data || [];
  await refreshBangumiSchedules(entries);

  let sent = 0;
  let skipped = 0;
  let failed = 0;
  for (const entry of entries) {
    const time = airTime(entry);
    if (
      !Number.isFinite(time)
      || time < now - 5 * 60 * 1000
      || time > dueBefore
      || entry.lastReminderAirAt === entry.nextAirAt
    ) {
      skipped += 1;
      continue;
    }
    const grant = await pendingGrant(entry.openid, templateId);
    if (!grant) {
      skipped += 1;
      continue;
    }
    try {
      await sendReminder(entry, templateId);
      const usedAt = new Date().toISOString();
      await db.collection(SUBSCRIPTIONS).doc(grant._id).update({
        data: {
          consumedAt: usedAt,
          lastUsedAt: usedAt
        }
      });
      await db.collection(ENTRIES).doc(entry._id).update({
        data: {
          lastReminderAt: usedAt,
          lastReminderAirAt: entry.nextAirAt
        }
      });
      sent += 1;
    } catch (error) {
      failed += 1;
      await db.collection(ENTRIES).doc(entry._id).update({
        data: {
          lastReminderError: String(error.message || error).slice(0, 500)
        }
      });
    }
  }
  return { sent, skipped, failed, configured: true };
}

exports.main = async event => {
  const context = cloud.getWXContext();
  try {
    if (event.action === 'upcoming' && context.OPENID) {
      const reminders = await remindersForOpenid(context.OPENID, event.days);
      return {
        checkedAt: new Date().toISOString(),
        count: reminders.length,
        reminders
      };
    }
    if (event.action === 'dispatch') {
      return {
        checkedAt: new Date().toISOString(),
        ...(await dispatchDueReminders())
      };
    }
    return {
      checkedAt: new Date().toISOString(),
      ...(await dispatchDueReminders())
    };
  } catch (error) {
    return {
      checkedAt: new Date().toISOString(),
      sent: 0,
      failed: 1,
      error: error.message || '追番提醒执行失败'
    };
  }
};

exports.__test = {
  airTime,
  formatAirTime,
  messageData
};
