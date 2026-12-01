import crypto from 'node:crypto';
import { config } from './config.js';

function b64url(input) {
  return Buffer.from(input).toString('base64url');
}

function unb64url(str) {
  return Buffer.from(str, 'base64url').toString('utf8');
}

export function signToken(payload, ttlSeconds = 30 * 24 * 3600) {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const body = b64url(JSON.stringify({ ...payload, iat: now, exp: now + ttlSeconds }));
  const sig = crypto
    .createHmac('sha256', config.tokenSecret)
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${sig}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto
    .createHmac('sha256', config.tokenSecret)
    .update(`${header}.${body}`)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(unb64url(body));
    if (data.exp && data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}

export async function resolveWechatOpenId(code) {
  if (config.wxAppId && config.wxAppSecret && code && !code.startsWith('dev:')) {
    const url = new URL('https://api.weixin.qq.com/sns/jscode2session');
    url.searchParams.set('appid', config.wxAppId);
    url.searchParams.set('secret', config.wxAppSecret);
    url.searchParams.set('js_code', code);
    url.searchParams.set('grant_type', 'authorization_code');
    const res = await fetch(url);
    const json = await res.json();
    if (!json.openid) {
      throw new Error(json.errmsg || '微信登录凭证校验失败');
    }
    return { openid: json.openid, mode: 'wechat' };
  }

  if (!config.allowDevLogin) {
    throw new Error('未配置微信 AppID / AppSecret，且已禁用开发登录');
  }
  const clean = String(code || 'default').replace(/^dev:/, '').trim() || 'default';
  const hash = crypto.createHash('sha256').update(clean).digest('hex').slice(0, 16);
  return { openid: `dev_${hash}`, mode: 'dev' };
}
