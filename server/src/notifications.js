import { config } from './config.js';
import {
  claimReminderDelivery,
  finishReminderDelivery,
  getReminderSubscriptionStatus,
  getUserOpenId,
  listReminderUserIds,
  listUpcomingReminders
} from './store.js';

let accessTokenCache = {
  token: '',
  expiresAt: 0
};

function reminderConfigured() {
  return Boolean(
    config.wxAppId
    && config.wxAppSecret
    && config.wxReminderTemplateId
  );
}

async function wechatAccessToken() {
  if (accessTokenCache.token && accessTokenCache.expiresAt > Date.now() + 60_000) {
    return accessTokenCache.token;
  }
  const url = new URL('https://api.weixin.qq.com/cgi-bin/token');
  url.searchParams.set('grant_type', 'client_credential');
  url.searchParams.set('appid', config.wxAppId);
  url.searchParams.set('secret', config.wxAppSecret);
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  const result = await response.json();
  if (!result.access_token) {
    throw new Error(result.errmsg || '无法获取微信 access_token');
  }
  accessTokenCache = {
    token: result.access_token,
    expiresAt: Date.now() + Math.max(60, Number(result.expires_in || 7200) - 300) * 1000
  };
  return accessTokenCache.token;
}

function airTime(entry) {
  return new Date(String(entry.nextAirAt || '').replace(/-/g, '/').replace('T', ' ')).getTime();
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

function templateData(entry) {
  const data = {};
  data[config.wxReminderFieldTitle] = {
    value: String(entry.title || '影视更新').slice(0, 20)
  };
  data[config.wxReminderFieldTime] = {
    value: formatAirTime(entry)
  };
  data[config.wxReminderFieldEpisode] = {
    value: (entry.nextEpisode ? `第 ${entry.nextEpisode} 集` : '最新一集').slice(0, 20)
  };
  return data;
}

async function sendReminder(userId, openid, entry) {
  const token = await wechatAccessToken();
  const response = await fetch(
    `https://api.weixin.qq.com/cgi-bin/message/subscribe/send?access_token=${encodeURIComponent(token)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        touser: openid,
        template_id: config.wxReminderTemplateId,
        page: `pages/detail/detail?id=${encodeURIComponent(entry.id)}`,
        data: templateData(entry),
        miniprogram_state: config.wxMiniprogramState,
        lang: 'zh_CN'
      }),
      signal: AbortSignal.timeout(8000)
    }
  );
  const result = await response.json();
  if (result.errcode) {
    throw new Error(`${result.errcode}: ${result.errmsg || '订阅消息发送失败'}`);
  }
  return result;
}

export async function dispatchDueReminders(userId = '') {
  if (!reminderConfigured()) {
    return {
      sent: 0,
      skipped: 0,
      reason: '未配置 WX_APPID、WX_APPSECRET 或 WX_REMINDER_TEMPLATE_ID'
    };
  }

  const now = Date.now();
  const dueBefore = now + Math.max(1, config.reminderLeadMinutes) * 60 * 1000;
  const userIds = userId ? [userId] : listReminderUserIds();
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const currentUserId of userIds) {
    const openid = getUserOpenId(currentUserId);
    const subscription = getReminderSubscriptionStatus(
      currentUserId,
      config.wxReminderTemplateId
    );
    if (!openid || !subscription.pendingGrants) continue;

    const reminders = listUpcomingReminders(currentUserId, 1)
      .filter(entry => {
        const time = airTime(entry);
        return Number.isFinite(time) && time >= now - 5 * 60 * 1000 && time <= dueBefore;
      });

    for (const entry of reminders) {
      if (getReminderSubscriptionStatus(currentUserId, config.wxReminderTemplateId).pendingGrants <= 0) {
        skipped += 1;
        break;
      }
      const air = entry.nextAirAt || '';
      if (!claimReminderDelivery(currentUserId, entry.id, air)) {
        skipped += 1;
        continue;
      }
      try {
        await sendReminder(currentUserId, openid, entry);
        finishReminderDelivery(currentUserId, entry.id, air, 'sent');
        sent += 1;
      } catch (error) {
        finishReminderDelivery(currentUserId, entry.id, air, 'failed', error.message);
        failed += 1;
      }
    }
  }

  return { sent, skipped, failed };
}

export function startReminderScheduler() {
  if (!config.reminderSchedulerEnabled || !reminderConfigured()) return null;
  const tick = () => {
    dispatchDueReminders().catch(error => {
      console.error('[rizhi-backend] reminder dispatch failed:', error.message);
    });
  };
  tick();
  const timer = setInterval(tick, 60 * 1000);
  timer.unref();
  return timer;
}
