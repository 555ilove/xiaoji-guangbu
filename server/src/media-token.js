import crypto from 'node:crypto';
import { config } from './config.js';

function sign(value) {
  return crypto.createHmac('sha256', config.tokenSecret).update(value).digest('base64url');
}

export function createMediaToken(userId, mediaId) {
  const expiresAt = Math.floor(Date.now() / 1000) + config.mediaUrlTtlSeconds;
  const payload = Buffer.from(JSON.stringify({
    uid: userId,
    mid: mediaId,
    exp: expiresAt
  })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function verifyMediaToken(token, mediaId) {
  try {
    const [payload, signature] = String(token || '').split('.');
    if (!payload || !signature) return null;
    const expected = sign(payload);
    const left = Buffer.from(signature);
    const right = Buffer.from(expected);
    if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.uid || data.mid !== mediaId) return null;
    if (!Number.isFinite(data.exp) || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}

export function mediaUrl(mediaId, userId) {
  if (!mediaId || !userId) return '';
  return `/api/media/${encodeURIComponent(mediaId)}?token=${encodeURIComponent(createMediaToken(userId, mediaId))}`;
}
