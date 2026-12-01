import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { getDb } from './db.js';
import { resolveWechatOpenId, signToken, verifyToken } from './auth.js';
import { getCatalogItem, searchCatalog } from './catalog.js';
import { verifyMediaToken } from './media-token.js';
import { parseMultipart } from './multipart.js';
import {
  clearAllEntries,
  clearSampleEntries,
  createEntry,
  deleteMediaFile,
  exportUserBackup,
  findOrCreateUser,
  getEntry,
  getMediaRecord,
  getReminderSubscriptionStatus,
  getUserById,
  getUserStats,
  grantReminderSubscription,
  importUserBackup,
  incrementEpisode,
  listEntries,
  listDeletedEntries,
  listUpcomingReminders,
  pruneUnreferencedMedia,
  restoreEntry,
  saveMediaFile,
  softDeleteEntry,
  updateEntry,
  updateUserPrefs
} from './store.js';
import {
  dispatchDueReminders,
  startReminderScheduler
} from './notifications.js';

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', config.corsOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
}

function sendJson(res, status, data) {
  setCors(res);
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}

function readBodyBuffer(req, limit = config.maxUploadBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let tooLarge = false;
    req.on('data', chunk => {
      total += chunk.length;
      if (total > limit) {
        tooLarge = true;
        chunks.length = 0;
        return;
      }
      if (!tooLarge) chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooLarge) {
        reject(new Error('请求体超出大小限制'));
        return;
      }
      resolve(Buffer.concat(chunks));
    });
    req.on('error', reject);
  });
}

async function readJson(req, limit = 10 * 1024 * 1024) {
  const buf = await readBodyBuffer(req, limit);
  if (!buf.length) return {};
  try {
    return JSON.parse(buf.toString('utf8'));
  } catch {
    throw new Error('JSON 请求体格式错误');
  }
}

function requireAuth(req, res) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const claims = verifyToken(token);
  if (!claims?.uid) {
    sendJson(res, 401, { error: '未登录或登录已过期' });
    return null;
  }
  const user = getUserById(claims.uid);
  if (!user) {
    sendJson(res, 401, { error: '用户不存在，请重新登录' });
    return null;
  }
  return user;
}

const STATIC_MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp'
};

const WEB_PREVIEW_DIR = path.resolve(config.rootDir, '..', '重构设计');

function tryServeStatic(pathname, res) {
  if (!pathname.startsWith('/app')) return false;
  const rel = pathname === '/app' || pathname === '/app/' ? 'index.html' : pathname.replace(/^\/app\//, '');
  const target = path.resolve(WEB_PREVIEW_DIR, decodeURIComponent(rel));
  if (
    (target !== WEB_PREVIEW_DIR && !target.startsWith(`${WEB_PREVIEW_DIR}${path.sep}`))
    || !fs.existsSync(target)
    || fs.statSync(target).isDirectory()
  ) {
    return false;
  }
  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, { 'Content-Type': STATIC_MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(target).pipe(res);
  return true;
}

export function createAppServer() {
  getDb();
  return http.createServer(async (req, res) => {
    try {
      setCors(res);
      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      const p = url.pathname;

      if (req.method === 'GET' && p === '/api/health') {
        return sendJson(res, 200, {
          ok: true,
          service: 'rizhi-backend',
          wechatConfigured: Boolean(config.wxAppId && config.wxAppSecret),
          time: new Date().toISOString()
        });
      }

      if (req.method === 'POST' && p === '/api/auth/wx-login') {
        const body = await readJson(req);
        const { openid, mode } = await resolveWechatOpenId(body.code);
        const user = findOrCreateUser({
          openid,
          nickname: body.nickname,
          planet: body.planet,
          seedSamples: body.seedSamples !== false
        });
        const token = signToken({ uid: user.id });
        return sendJson(res, 200, { token, user, mode });
      }

      if ((req.method === 'GET' || req.method === 'HEAD') && p.startsWith('/api/media/')) {
        const mediaId = decodeURIComponent(p.slice('/api/media/'.length));
        const claims = verifyMediaToken(url.searchParams.get('token'), mediaId);
        if (!claims) return sendJson(res, 401, { error: '附件访问凭证无效或已过期' });
        const rec = getMediaRecord(mediaId, claims.uid);
        if (!rec) return sendJson(res, 404, { error: '附件不存在' });
        res.writeHead(200, {
          'Content-Type': rec.mime_type,
          'Content-Length': rec.size,
          'Cache-Control': `private, max-age=${config.mediaUrlTtlSeconds}`,
          'X-Content-Type-Options': 'nosniff'
        });
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        fs.createReadStream(rec.fullPath).pipe(res);
        return;
      }

      if (tryServeStatic(p, res)) return;

      if (!p.startsWith('/api/')) {
        return sendJson(res, 404, { error: '接口不存在' });
      }

      const user = requireAuth(req, res);
      if (!user) return;

      if (req.method === 'GET' && p === '/api/me') {
        return sendJson(res, 200, { user, stats: getUserStats(user.id) });
      }

      if (req.method === 'POST' && p === '/api/auth/refresh') {
        return sendJson(res, 200, { token: signToken({ uid: user.id }), user });
      }

      if (req.method === 'PATCH' && p === '/api/me') {
        const body = await readJson(req);
        const updated = updateUserPrefs(user.id, body);
        return sendJson(res, 200, { user: updated });
      }

      if (req.method === 'GET' && p === '/api/catalog/search') {
        const q = url.searchParams.get('q') || '';
        const type = url.searchParams.get('type') || '';
        return sendJson(res, 200, await searchCatalog(q, type));
      }

      const catalogMatch = /^\/api\/catalog\/items\/([^/]+)$/.exec(p);
      if (req.method === 'GET' && catalogMatch) {
        const item = await getCatalogItem(decodeURIComponent(catalogMatch[1]));
        if (!item) return sendJson(res, 404, { error: '未找到影视资料' });
        return sendJson(res, 200, { item });
      }

      if (req.method === 'POST' && p === '/api/media/upload') {
        const buf = await readBodyBuffer(req, config.maxUploadBytes);
        const ct = req.headers['content-type'] || '';
        let file = null;
        if (ct.includes('multipart/form-data')) {
          const parsed = parseMultipart(buf, ct);
          file = parsed.files[0] || null;
        } else {
          file = { buffer: buf, mimeType: ct || 'application/octet-stream', filename: 'upload.bin' };
        }
        if (!file) return sendJson(res, 400, { error: '未检测到上传文件' });
        const saved = saveMediaFile(user.id, {
          buffer: file.buffer,
          mimeType: file.mimeType,
          origName: file.filename
        });
        return sendJson(res, 201, { media: saved });
      }

      if (req.method === 'POST' && p === '/api/media/cleanup') {
        return sendJson(res, 200, { removed: pruneUnreferencedMedia(user.id) });
      }

      const mediaMatch = /^\/api\/media\/([^/]+)$/.exec(p);
      if (req.method === 'DELETE' && mediaMatch) {
        const removed = deleteMediaFile(user.id, decodeURIComponent(mediaMatch[1]));
        if (!removed) return sendJson(res, 404, { error: '附件不存在' });
        return sendJson(res, 200, { deleted: true });
      }

      if (req.method === 'GET' && p === '/api/entries') {
        const kind = url.searchParams.get('kind') || 'all';
        const q = url.searchParams.get('q') || '';
        const month = url.searchParams.get('month') || '';
        const status = url.searchParams.get('status') || '';
        const mood = url.searchParams.get('mood') || '';
        return sendJson(res, 200, {
          entries: listEntries(user.id, { kind, q, month, status, mood }),
          stats: getUserStats(user.id, month)
        });
      }

      if (req.method === 'GET' && p === '/api/entries/deleted') {
        return sendJson(res, 200, { entries: listDeletedEntries(user.id) });
      }

      if (req.method === 'DELETE' && p === '/api/entries') {
        const removed = clearAllEntries(user.id);
        return sendJson(res, 200, { removed, stats: getUserStats(user.id) });
      }

      if (req.method === 'GET' && p === '/api/stats') {
        const month = url.searchParams.get('month') || '';
        return sendJson(res, 200, { stats: getUserStats(user.id, month) });
      }

      if (req.method === 'GET' && p === '/api/reminders/upcoming') {
        const days = Math.min(60, Math.max(1, Number(url.searchParams.get('days') || 14)));
        return sendJson(res, 200, { reminders: listUpcomingReminders(user.id, days) });
      }

      if (req.method === 'GET' && p === '/api/subscriptions/reminder') {
        return sendJson(res, 200, {
          configured: Boolean(config.wxReminderTemplateId),
          templateId: config.wxReminderTemplateId,
          ...getReminderSubscriptionStatus(user.id, config.wxReminderTemplateId)
        });
      }

      if (req.method === 'POST' && p === '/api/subscriptions/reminder') {
        const body = await readJson(req);
        if (body.accepted !== true) {
          return sendJson(res, 200, { accepted: false });
        }
        if (!config.wxReminderTemplateId) {
          return sendJson(res, 409, { error: '服务端尚未配置追更提醒模板' });
        }
        return sendJson(res, 201, {
          accepted: true,
          grant: grantReminderSubscription(user.id, config.wxReminderTemplateId)
        });
      }

      if (req.method === 'POST' && p === '/api/reminders/dispatch') {
        return sendJson(res, 200, await dispatchDueReminders(user.id));
      }

      if (req.method === 'POST' && p === '/api/entries') {
        const body = await readJson(req);
        const entry = createEntry(user.id, body);
        return sendJson(res, 201, { entry });
      }

      if (req.method === 'DELETE' && p === '/api/entries/samples') {
        const removed = clearSampleEntries(user.id);
        return sendJson(res, 200, { removed, stats: getUserStats(user.id) });
      }

      const epMatch = /^\/api\/entries\/([^/]+)\/episode$/.exec(p);
      if (req.method === 'POST' && epMatch) {
        const entry = incrementEpisode(user.id, decodeURIComponent(epMatch[1]));
        if (!entry) return sendJson(res, 404, { error: '未找到对应的观影手记' });
        return sendJson(res, 200, { entry });
      }

      const restoreMatch = /^\/api\/entries\/([^/]+)\/restore$/.exec(p);
      if (req.method === 'POST' && restoreMatch) {
        const entry = restoreEntry(user.id, decodeURIComponent(restoreMatch[1]));
        if (!entry) return sendJson(res, 404, { error: '未找到可恢复的手记' });
        return sendJson(res, 200, { entry });
      }

      const itemMatch = /^\/api\/entries\/([^/]+)$/.exec(p);
      if (itemMatch) {
        const id = decodeURIComponent(itemMatch[1]);
        if (req.method === 'GET') {
          const entry = getEntry(user.id, id);
          if (!entry) return sendJson(res, 404, { error: '手记不存在' });
          return sendJson(res, 200, { entry });
        }
        if (req.method === 'PATCH' || req.method === 'PUT') {
          const body = await readJson(req);
          const entry = updateEntry(user.id, id, body);
          if (!entry) return sendJson(res, 404, { error: '手记不存在' });
          return sendJson(res, 200, { entry });
        }
        if (req.method === 'DELETE') {
          const ok = softDeleteEntry(user.id, id);
          if (!ok) return sendJson(res, 404, { error: '手记不存在' });
          return sendJson(res, 200, { deleted: true, id });
        }
      }

      if (req.method === 'GET' && p === '/api/backup/export') {
        return sendJson(res, 200, exportUserBackup(user.id));
      }

      if (req.method === 'POST' && p === '/api/backup/import') {
        const body = await readJson(req, config.maxBackupBytes);
        const mode = body.mode === 'replace' ? 'replace' : 'merge';
        const payload = body.backup || body;
        const result = importUserBackup(user.id, payload, mode);
        return sendJson(res, 200, result);
      }

      return sendJson(res, 404, { error: '接口不存在' });
    } catch (err) {
      const status = /超出大小/.test(err.message) ? 413 : 400;
      sendJson(res, status, { error: err.message || '服务器处理失败' });
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const server = createAppServer();
  startReminderScheduler();
  server.listen(config.port, config.host, () => {
    console.log(`[rizhi-backend] listening on http://127.0.0.1:${config.port}`);
    console.log(`[rizhi-backend] mobile web preview: http://127.0.0.1:${config.port}/app/`);
  });
}
