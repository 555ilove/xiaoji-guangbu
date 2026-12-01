import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { getDb } from './db.js';
import { mediaUrl } from './media-token.js';

const ALLOWED_KINDS = new Set(['moment', 'movie', 'gym', 'ledger']);
const ALLOWED_THEMES = new Set(['cyan', 'amber', 'emerald', 'rose']);
const ALLOWED_BGS = new Set(['river', 'cinema', 'anime', 'run']);
const ALLOWED_PLANETS = new Set([
  'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'
]);
const LEDGER_DIRECTIONS = new Set(['expense', 'income']);

const DEFAULT_SEEDS = [
  { id: 'walk', kind: 'moment', date: '2026-11-28', time: '17:42', title: '在江边，多站了一会儿。', note: '风已经有点冷了。刚想走，桥上过了一列小车，水面又亮了一下。', sub: '散步回来的路上', media: 'river' },
  { id: 'cinema', kind: 'movie', date: '2026-11-28', time: '21:30', title: '海街日记', note: '这次最想记住的，是她们挤在厨房里做饭的样子。', format: '电影', status: '重看', stars: '5', info: '2015 · 日本 · 电影\n导演：是枝裕和\n片长：约 128 分钟' },
  { id: 'lift', kind: 'gym', date: '2026-11-28', time: '18:20', title: '下肢力量', minutes: '38', intensity: '有点累', exercises: [{ name: '杠铃深蹲', load: '总重量', sets: [{ kg: 20, reps: 10 }, { kg: 30, reps: 8 }, { kg: 30, reps: 7 }] }, { name: '徒手深蹲', load: '自重', sets: [{ kg: null, reps: 12 }, { kg: null, reps: 10 }] }], note: '最后一组慢了点，但比上次稳。' },
  { id: 'show', kind: 'movie', date: '2026-11-26', time: '20:10', title: '葬送的芙莉莲', format: '番剧', status: '在看', episode: '8', note: '片尾响起来的时候，还不太舍得关掉。' },
  { id: 'run', kind: 'gym', date: '2026-11-24', time: '07:10', title: '绕公园慢跑', minutes: '26', intensity: '轻松', note: '桂花已经快闻不到了。' },
  { id: 'food', kind: 'moment', date: '2026-11-22', time: '13:06', title: '把周日留给一锅汤', note: '冰箱里的番茄和土豆，慢慢煮成了一个下午。' }
];

function nowIso() {
  return new Date().toISOString();
}

function todayStr() {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}

function timeStr() {
  const n = new Date();
  return `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`;
}

function genId(prefix = 'e') {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

function assertOwnedMedia(userId, mediaIds) {
  const ids = [...new Set((mediaIds || []).filter(Boolean))];
  if (!ids.length) return;
  const found = new Set(
    getDb()
      .prepare(`SELECT id FROM media WHERE user_id = ? AND id IN (${ids.map(() => '?').join(',')})`)
      .all(userId, ...ids)
      .map(row => row.id)
  );
  if (ids.some(id => !found.has(id))) {
    throw new Error('记录引用了不存在或无权访问的附件');
  }
}

function extractPayload(input) {
  const payload = {};
  if (input.kind === 'ledger') {
    const amountCents = Number(input.amountCents);
    payload.amountCents = Number.isSafeInteger(amountCents) && amountCents > 0 ? amountCents : 0;
    payload.direction = LEDGER_DIRECTIONS.has(input.direction) ? input.direction : 'expense';
    payload.category = String(input.category || '其他').trim().slice(0, 20) || '其他';
  } else if (input.kind === 'movie') {
    if (input.format) payload.format = String(input.format).slice(0, 20);
    if (input.status) payload.status = String(input.status).slice(0, 20);
    if (input.episode !== undefined && input.episode !== '' && input.episode !== null) {
      payload.episode = String(input.episode).slice(0, 10);
    }
    if (input.stars && input.stars !== '未评分') payload.stars = String(input.stars).slice(0, 5);
    if (input.info) payload.info = String(input.info).slice(0, 800);
    if (input.nextEpisode !== undefined && input.nextEpisode !== '') payload.nextEpisode = String(input.nextEpisode).slice(0, 10);
    if (input.totalEpisodes !== undefined && input.totalEpisodes !== '') payload.totalEpisodes = String(input.totalEpisodes).slice(0, 10);
    if (input.nextAirAt) payload.nextAirAt = String(input.nextAirAt).slice(0, 40);
    payload.reminder = Boolean(input.reminder);
    if (input.catalog && typeof input.catalog === 'object') {
      const catalog = input.catalog;
      payload.catalog = {
        catalogId: String(catalog.catalogId || '').slice(0, 120),
        provider: String(catalog.provider || '').slice(0, 40),
        providerLabel: String(catalog.providerLabel || '').slice(0, 60),
        title: String(catalog.title || '').slice(0, 160),
        originalTitle: String(catalog.originalTitle || '').slice(0, 160),
        type: ['movie', 'series', 'anime'].includes(catalog.type) ? catalog.type : 'movie',
        format: String(catalog.format || '').slice(0, 20),
        year: String(catalog.year || '').slice(0, 10),
        region: String(catalog.region || '').slice(0, 120),
        genres: Array.isArray(catalog.genres) ? catalog.genres.slice(0, 12).map(item => String(item).slice(0, 30)) : [],
        runtime: String(catalog.runtime || '').slice(0, 60),
        totalEpisodes: String(catalog.totalEpisodes || '').slice(0, 10),
        airStatus: String(catalog.airStatus || '').slice(0, 40),
        nextEpisode: String(catalog.nextEpisode || '').slice(0, 10),
        nextAirAt: String(catalog.nextAirAt || '').slice(0, 40),
        overview: String(catalog.overview || '').slice(0, 3000),
        cast: Array.isArray(catalog.cast) ? catalog.cast.slice(0, 12).map(item => String(item).slice(0, 80)) : [],
        externalRating: String(catalog.externalRating || '').slice(0, 10),
        ratingSource: String(catalog.ratingSource || '').slice(0, 60),
        coverUrl: String(catalog.coverUrl || '').slice(0, 1000),
        tone: Array.isArray(catalog.tone) ? catalog.tone.slice(0, 2).map(item => String(item).slice(0, 20)) : [],
        posterMark: String(catalog.posterMark || '').slice(0, 8)
      };
    }
  } else if (input.kind === 'gym') {
    if (input.minutes !== undefined && input.minutes !== '' && input.minutes !== null) {
      payload.minutes = String(input.minutes).slice(0, 10);
    }
    if (input.intensity && input.intensity !== '未记录') payload.intensity = String(input.intensity).slice(0, 20);
    if (input.gymMode) payload.gymMode = String(input.gymMode).slice(0, 20);
    if (input.template) payload.template = String(input.template).slice(0, 30);
    for (const key of ['distance', 'avgHeartRate', 'calories', 'sessionRpe', 'bodyWeight', 'sleepHours']) {
      if (input[key] !== undefined && input[key] !== '' && input[key] !== null) payload[key] = String(input[key]).slice(0, 20);
    }
    if (input.cardioType && input.cardioType !== '未记录') payload.cardioType = String(input.cardioType).slice(0, 20);
    if (input.trainingPlace) payload.trainingPlace = String(input.trainingPlace).slice(0, 80);
    if (input.summary && typeof input.summary === 'object') {
      payload.summary = {
        volume: Number(input.summary.volume) || 0,
        sets: Number(input.summary.sets) || 0,
        reps: Number(input.summary.reps) || 0,
        top1rm: Number(input.summary.top1rm) || 0
      };
    }
    if (Array.isArray(input.exercises)) {
      payload.exercises = input.exercises
        .filter(x => x && typeof x.name === 'string' && x.name.trim())
        .map(x => ({
          name: x.name.trim().slice(0, 60),
          load: String(x.load || '总重量').slice(0, 20),
          rest: Number(x.rest) || 0,
          note: String(x.note || '').slice(0, 160),
          sets: Array.isArray(x.sets)
            ? x.sets
                .filter(s => s && Number(s.reps) > 0)
                .map(s => ({
                  kg: x.load === '自重' || s.kg === null || s.kg === '' || s.kg === undefined ? null : Number(s.kg),
                  reps: Number(s.reps),
                  rpe: s.rpe === null || s.rpe === '' || s.rpe === undefined ? null : Number(s.rpe),
                  type: ['正式', '热身', '递减', '力竭'].includes(s.type) ? s.type : '正式'
                }))
            : []
        }))
        .filter(x => x.sets.length > 0);
    }
  } else if (input.kind === 'moment') {
    if (input.media) payload.media = String(input.media).slice(0, 40);
    for (const key of ['mood', 'momentType', 'location', 'people', 'weather']) {
      if (input[key]) payload[key] = String(input[key]).slice(0, 80);
    }
    if (Array.isArray(input.tags)) payload.tags = input.tags.slice(0, 12).map(tag => String(tag).slice(0, 30));
    payload.favorite = Boolean(input.favorite);
    if (Array.isArray(input.attachments)) {
      payload.attachments = input.attachments.slice(0, 9).map(item => ({
        mediaId: String(item.mediaId || '').slice(0, 80),
        type: String(item.type || '').slice(0, 80),
        name: String(item.name || '').slice(0, 120),
        size: Number(item.size) || 0,
        video: Boolean(item.video)
      })).filter(item => item.mediaId);
    }
  }
  return payload;
}

export function serializeEntry(row) {
  let extra = {};
  try {
    extra = JSON.parse(row.payload_json || '{}');
  } catch {}
  const out = {
    id: row.id,
    clientRef: row.client_ref || '',
    kind: row.kind,
    date: row.date,
    time: row.time,
    title: row.title,
    note: row.note || '',
    sub: row.sub || '',
    ...extra,
    user: !row.is_sample,
    sample: Boolean(row.is_sample),
    deletedAt: row.deleted_at || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
  if (row.media_id) {
    out.mediaId = row.media_id;
    out.mediaUrl = mediaUrl(row.media_id, row.user_id);
    out.video = Boolean(row.video);
  }
  if (Array.isArray(out.attachments)) {
    out.attachments = out.attachments.map(item => ({
      ...item,
      mediaUrl: item.mediaId ? mediaUrl(item.mediaId, row.user_id) : item.mediaUrl || ''
    }));
  }
  return out;
}

export function serializeUser(row) {
  return {
    id: row.id,
    nickname: row.nickname,
    theme: row.theme,
    welcomeBg: row.welcome_bg,
    planet: row.planet || 'earth',
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function findOrCreateUser({ openid, nickname, planet, seedSamples = true }) {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM users WHERE openid = ?').get(openid);
  if (existing) {
    const cleanNick = nickname && nickname.trim()
      ? nickname.trim().slice(0, 16)
      : existing.nickname;
    const cleanPlanet = ALLOWED_PLANETS.has(planet) ? planet : existing.planet || 'earth';
    db.prepare(`
      UPDATE users SET nickname = ?, planet = ?, updated_at = ?
      WHERE id = ?
    `).run(cleanNick, cleanPlanet, nowIso(), existing.id);
    return serializeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(existing.id));
  }

  const id = genId('u');
  const ts = nowIso();
  const cleanNick = (nickname || '').trim().slice(0, 16) || '旅人';
  const cleanPlanet = ALLOWED_PLANETS.has(planet) ? planet : 'earth';
  db.prepare(
    'INSERT INTO users (id, openid, nickname, theme, welcome_bg, planet, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(id, openid, cleanNick, 'cyan', 'river', cleanPlanet, ts, ts);

  if (seedSamples) {
    const stmt = db.prepare(`
      INSERT INTO entries (id, user_id, kind, date, time, title, note, sub, media_id, video, is_sample, payload_json, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, 1, ?, ?, ?)
    `);
    for (const s of DEFAULT_SEEDS) {
      const payload = extractPayload(s);
      stmt.run(
        `${id}_${s.id}`,
        id,
        s.kind,
        s.date,
        s.time,
        s.title,
        s.note || '',
        s.sub || '',
        JSON.stringify(payload),
        ts,
        ts
      );
    }
  }
  return serializeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
}

export function getUserById(userId) {
  const row = getDb().prepare('SELECT * FROM users WHERE id = ?').get(userId);
  return row ? serializeUser(row) : null;
}

export function updateUserPrefs(userId, patch) {
  const db = getDb();
  const cur = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!cur) return null;
  const nickname = patch.nickname !== undefined ? (String(patch.nickname).trim().slice(0, 16) || '旅人') : cur.nickname;
  const theme = patch.theme && ALLOWED_THEMES.has(patch.theme) ? patch.theme : cur.theme;
  const welcomeBg = patch.welcomeBg && ALLOWED_BGS.has(patch.welcomeBg) ? patch.welcomeBg : cur.welcome_bg;
  const planet = patch.planet && ALLOWED_PLANETS.has(patch.planet)
    ? patch.planet
    : cur.planet || 'earth';
  db.prepare('UPDATE users SET nickname = ?, theme = ?, welcome_bg = ?, planet = ?, updated_at = ? WHERE id = ?')
    .run(nickname, theme, welcomeBg, planet, nowIso(), userId);
  return serializeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(userId));
}

export function listEntries(userId, {
  kind = 'all',
  q = '',
  month = '',
  status = '',
  mood = ''
} = {}) {
  const db = getDb();
  let rows;
  if (kind && kind !== 'all' && ALLOWED_KINDS.has(kind)) {
    rows = db.prepare(
      'SELECT * FROM entries WHERE user_id = ? AND deleted_at IS NULL AND kind = ? ORDER BY date DESC, time DESC, created_at DESC'
    ).all(userId, kind);
  } else {
    rows = db.prepare(
      'SELECT * FROM entries WHERE user_id = ? AND deleted_at IS NULL ORDER BY date DESC, time DESC, created_at DESC'
    ).all(userId);
  }
  let items = rows.map(serializeEntry);
  const cleanMonth = /^\d{4}-\d{2}$/.test(month) ? month : '';
  const needle = String(q || '').trim().toLowerCase();
  items = items.filter(r => {
      if (cleanMonth && r.date.slice(0, 7) !== cleanMonth) return false;
      if (status && r.kind === 'movie' && r.status !== status) return false;
      if (mood && r.kind === 'moment' && r.mood !== mood) return false;
      if (!needle) return true;
      const exNames = (r.exercises || []).map(x => x.name).join(' ');
      const tagNames = Array.isArray(r.tags) ? r.tags.join(' ') : r.tags;
      return [r.title, r.note, r.sub, r.info, r.format, r.status, r.category, r.direction, exNames, tagNames]
        .some(v => String(v || '').toLowerCase().includes(needle));
    });
  return items;
}

export function getEntry(userId, id) {
  const row = getDb()
    .prepare('SELECT * FROM entries WHERE id = ? AND user_id = ? AND deleted_at IS NULL')
    .get(id, userId);
  return row ? serializeEntry(row) : null;
}

export function createEntry(userId, input) {
  const db = getDb();
  const kind = ALLOWED_KINDS.has(input.kind) ? input.kind : 'moment';
  const clientRef = input.clientId ? String(input.clientId).trim().slice(0, 100) : null;
  if (clientRef) {
    const existing = db
      .prepare('SELECT * FROM entries WHERE user_id = ? AND client_ref = ? AND deleted_at IS NULL')
      .get(userId, clientRef);
    if (existing) return serializeEntry(existing);
  }
  const fallbackTitle = kind === 'gym' ? '今日训练' : kind === 'ledger' ? '日常账本' : '';
  const title = String(input.title || '').trim().slice(0, 80) || fallbackTitle;
  if (!title) throw new Error('标题不能为空');
  if (kind === 'ledger') {
    const amountCents = Number(input.amountCents);
    if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
      throw new Error('记账金额需大于零');
    }
    if (!LEDGER_DIRECTIONS.has(input.direction)) {
      throw new Error('记账类型必须为支出或收入');
    }
  }

  // Client IDs are local to one device. The server owns globally unique IDs.
  const id = genId('e');
  const date = /^\d{4}-\d{2}-\d{2}$/.test(input.date || '') ? input.date : todayStr();
  const time = /^\d{2}:\d{2}$/.test(input.time || '') ? input.time : timeStr();
  const note = String(input.note || '').slice(0, 1200);
  const sub = String(input.sub || '').slice(0, 80);
  const mediaId = input.mediaId ? String(input.mediaId).slice(0, 80) : null;
  const video = input.video ? 1 : 0;
  const isSample = input.sample || input.isSample ? 1 : 0;
  const payload = extractPayload({ ...input, kind });
  const ts = nowIso();
  assertOwnedMedia(userId, [
    mediaId,
    ...(payload.attachments || []).map(item => item.mediaId)
  ]);

  db.prepare(`
    INSERT INTO entries (
      id, user_id, kind, date, time, title, note, sub, media_id, video,
      is_sample, client_ref, payload_json, created_at, updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    userId,
    kind,
    date,
    time,
    title,
    note,
    sub,
    mediaId,
    video,
    isSample,
    clientRef,
    JSON.stringify(payload),
    ts,
    ts
  );

  return getEntry(userId, id);
}

export function updateEntry(userId, id, patch) {
  const db = getDb();
  const cur = db.prepare('SELECT * FROM entries WHERE id = ? AND user_id = ? AND deleted_at IS NULL').get(id, userId);
  if (!cur) return null;

  const merged = { ...serializeEntry(cur), ...patch };
  const kind = ALLOWED_KINDS.has(merged.kind) ? merged.kind : cur.kind;
  const title = String(merged.title || '').trim().slice(0, 80)
    || (kind === 'gym' ? '今日训练' : kind === 'ledger' ? '日常账本' : cur.title);
  if (kind === 'ledger') {
    const amountCents = Number(merged.amountCents);
    if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
      throw new Error('记账金额需大于零');
    }
    if (!LEDGER_DIRECTIONS.has(merged.direction)) {
      throw new Error('记账类型必须为支出或收入');
    }
  }
  const date = /^\d{4}-\d{2}-\d{2}$/.test(merged.date || '') ? merged.date : cur.date;
  const time = /^\d{2}:\d{2}$/.test(merged.time || '') ? merged.time : cur.time;
  const note = String(merged.note || '').slice(0, 1200);
  const sub = String(merged.sub || '').slice(0, 80);
  const mediaId = patch.mediaId === null ? null : (patch.mediaId !== undefined ? String(patch.mediaId) : cur.media_id);
  const video = patch.mediaId === null ? 0 : (patch.video !== undefined ? (patch.video ? 1 : 0) : cur.video);
  const payload = extractPayload({ ...merged, kind });
  assertOwnedMedia(userId, [
    mediaId,
    ...(payload.attachments || []).map(item => item.mediaId)
  ]);

  db.prepare(`
    UPDATE entries
    SET kind = ?, date = ?, time = ?, title = ?, note = ?, sub = ?, media_id = ?, video = ?, payload_json = ?, updated_at = ?
    WHERE id = ? AND user_id = ?
  `).run(kind, date, time, title, note, sub, mediaId, video, JSON.stringify(payload), nowIso(), id, userId);

  pruneUnreferencedMedia(userId);
  return getEntry(userId, id);
}

export function incrementEpisode(userId, id) {
  const entry = getEntry(userId, id);
  if (!entry || entry.kind !== 'movie') return null;
  const nextEp = String((Number(entry.episode) || 0) + 1);
  return updateEntry(userId, id, { episode: nextEp });
}

export function softDeleteEntry(userId, id) {
  const db = getDb();
  const res = db
    .prepare('UPDATE entries SET deleted_at = ?, updated_at = ? WHERE id = ? AND user_id = ? AND deleted_at IS NULL')
    .run(nowIso(), nowIso(), id, userId);
  return res.changes > 0;
}

export function restoreEntry(userId, id) {
  const db = getDb();
  const res = db
    .prepare('UPDATE entries SET deleted_at = NULL, updated_at = ? WHERE id = ? AND user_id = ? AND deleted_at IS NOT NULL')
    .run(nowIso(), id, userId);
  if (!res.changes) return null;
  return getEntry(userId, id);
}

export function clearSampleEntries(userId) {
  const res = getDb()
    .prepare('DELETE FROM entries WHERE user_id = ? AND is_sample = 1')
    .run(userId);
  return res.changes;
}

export function clearAllEntries(userId) {
  const db = getDb();
  const media = db.prepare('SELECT filename FROM media WHERE user_id = ?').all(userId);
  const entryResult = db.prepare('DELETE FROM entries WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM media WHERE user_id = ?').run(userId);
  for (const item of media) {
    const target = path.join(config.uploadDir, item.filename);
    if (fs.existsSync(target)) fs.unlinkSync(target);
  }
  return {
    entries: Number(entryResult.changes || 0),
    media: media.length
  };
}

function ledgerTotals(entries) {
  let incomeCents = 0;
  let expenseCents = 0;
  for (const entry of entries) {
    if (entry.kind !== 'ledger' || !Number.isSafeInteger(entry.amountCents)) continue;
    if (entry.direction === 'income') incomeCents += entry.amountCents;
    if (entry.direction === 'expense') expenseCents += entry.amountCents;
  }
  return {
    incomeCents,
    expenseCents,
    balanceCents: incomeCents - expenseCents
  };
}

export function getUserStats(userId, requestedMonth = '') {
  const db = getDb();
  const all = listEntries(userId);
  const month = /^\d{4}-\d{2}$/.test(requestedMonth)
    ? requestedMonth
    : todayStr().slice(0, 7);
  const movieCount = all.filter(r => r.kind === 'movie').length;
  const gymSets = all
    .filter(r => r.kind === 'gym')
    .reduce((n, r) => n + (r.exercises || []).reduce((s, x) => s + (x.sets?.length || 0), 0), 0);
  const sampleCount = all.filter(r => !r.user).length;
  const mRow = db
    .prepare('SELECT COUNT(*) AS cnt, COALESCE(SUM(size), 0) AS bytes FROM media WHERE user_id = ?')
    .get(userId);
  return {
    totalEntries: all.length,
    userEntries: all.length - sampleCount,
    sampleCount,
    momentCount: all.filter(r => r.kind === 'moment').length,
    movieCount,
    workoutCount: all.filter(r => r.kind === 'gym').length,
    ledgerCount: all.filter(r => r.kind === 'ledger').length,
    gymSets,
    ledgerTotal: ledgerTotals(all),
    ledgerThisMonth: ledgerTotals(all.filter(entry => entry.date.slice(0, 7) === month)),
    mediaCount: Number(mRow?.cnt || 0),
    mediaBytes: Number(mRow?.bytes || 0)
  };
}

export function listDeletedEntries(userId) {
  return getDb()
    .prepare(
      `SELECT * FROM entries
       WHERE user_id = ? AND deleted_at IS NOT NULL
       ORDER BY deleted_at DESC, date DESC, time DESC`
    )
    .all(userId)
    .map(serializeEntry);
}

export function listUpcomingReminders(userId, days = 14) {
  const now = Date.now();
  const end = now + Math.max(1, Number(days) || 14) * 24 * 60 * 60 * 1000;
  return listEntries(userId)
    .filter(entry => entry.kind === 'movie' && entry.reminder && entry.nextAirAt)
    .filter(entry => ['在看', '追更中'].includes(entry.status))
    .map(entry => ({ entry, airTime: new Date(entry.nextAirAt).getTime() }))
    .filter(item => Number.isFinite(item.airTime) && item.airTime >= now - 12 * 60 * 60 * 1000 && item.airTime <= end)
    .sort((a, b) => a.airTime - b.airTime)
    .map(item => item.entry);
}

export function getUserOpenId(userId) {
  const row = getDb().prepare('SELECT openid FROM users WHERE id = ?').get(userId);
  return row?.openid || '';
}

export function listReminderUserIds() {
  return getDb()
    .prepare(`
      SELECT DISTINCT user_id AS userId
      FROM entries
      WHERE kind = 'movie'
        AND deleted_at IS NULL
        AND payload_json LIKE '%"reminder":true%'
    `)
    .all()
    .map(row => row.userId);
}

export function grantReminderSubscription(userId, templateId) {
  const id = genId('grant');
  getDb().prepare(`
    INSERT INTO reminder_grants (id, user_id, template_id, granted_at, consumed_at)
    VALUES (?, ?, ?, ?, NULL)
  `).run(id, userId, templateId, nowIso());
  return { id, templateId, grantedAt: nowIso() };
}

export function getReminderSubscriptionStatus(userId, templateId) {
  const row = getDb().prepare(`
    SELECT COUNT(*) AS count
    FROM reminder_grants
    WHERE user_id = ? AND template_id = ? AND consumed_at IS NULL
  `).get(userId, templateId);
  return { pendingGrants: Number(row?.count || 0) };
}

export function claimReminderDelivery(userId, entryId, airTime) {
  const result = getDb().prepare(`
    INSERT OR IGNORE INTO reminder_deliveries (
      user_id, entry_id, air_time, status, sent_at, error
    )
    VALUES (?, ?, ?, 'pending', NULL, '')
  `).run(userId, entryId, airTime);
  return Number(result.changes || 0) > 0;
}

export function finishReminderDelivery(userId, entryId, airTime, status, error = '') {
  const db = getDb();
  const ts = nowIso();
  db.prepare(`
    UPDATE reminder_deliveries
    SET status = ?, sent_at = ?, error = ?
    WHERE user_id = ? AND entry_id = ? AND air_time = ?
  `).run(status, status === 'sent' ? ts : null, String(error || '').slice(0, 500), userId, entryId, airTime);
  if (status === 'sent') {
    const grant = db.prepare(`
      SELECT id FROM reminder_grants
      WHERE user_id = ? AND consumed_at IS NULL
      ORDER BY granted_at ASC
      LIMIT 1
    `).get(userId);
    if (grant) {
      db.prepare('UPDATE reminder_grants SET consumed_at = ? WHERE id = ?').run(ts, grant.id);
    }
  }
}

const EXT_BY_MIME = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/heic': '.heic',
  'image/heif': '.heif',
  'image/bmp': '.bmp',
  'video/mp4': '.mp4',
  'video/quicktime': '.mov',
  'video/webm': '.webm',
  'video/x-m4v': '.m4v',
  'video/3gpp': '.3gp'
};
const ALLOWED_MEDIA_TYPES = new Set(Object.keys(EXT_BY_MIME));

export function saveMediaFile(userId, { buffer, mimeType, origName }) {
  if (!buffer || !buffer.length) throw new Error('上传文件为空');
  if (buffer.length > config.maxUploadBytes) throw new Error('文件超出大小限制');
  let cleanMime = String(mimeType || 'application/octet-stream').split(';')[0].trim().toLowerCase();
  if (cleanMime === 'application/octet-stream') {
    const origExt = path.extname(origName || '').toLowerCase();
    cleanMime = Object.keys(EXT_BY_MIME).find(key => EXT_BY_MIME[key] === origExt) || cleanMime;
  }
  if (!ALLOWED_MEDIA_TYPES.has(cleanMime)) {
    throw new Error('不支持的图片或视频格式');
  }
  const ext = EXT_BY_MIME[cleanMime];
  const id = genId('m');
  const filename = `${id}${ext}`;
  fs.mkdirSync(config.uploadDir, { recursive: true });
  const fullPath = path.join(config.uploadDir, filename);
  fs.writeFileSync(fullPath, buffer);
  const isVideo = cleanMime.startsWith('video/') ? 1 : 0;
  const ts = nowIso();
  try {
    getDb().prepare(`
      INSERT INTO media (id, user_id, filename, orig_name, mime_type, size, is_video, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, userId, filename, String(origName || '').slice(0, 120), cleanMime, buffer.length, isVideo, ts);
  } catch (error) {
    fs.rmSync(fullPath, { force: true });
    throw error;
  }
  return {
    id,
    url: mediaUrl(id, userId),
    mimeType: cleanMime,
    size: buffer.length,
    video: Boolean(isVideo)
  };
}

export function getMediaRecord(mediaId, userId = '') {
  const row = userId
    ? getDb().prepare('SELECT * FROM media WHERE id = ? AND user_id = ?').get(mediaId, userId)
    : getDb().prepare('SELECT * FROM media WHERE id = ?').get(mediaId);
  if (!row) return null;
  const fullPath = path.join(config.uploadDir, row.filename);
  if (!fs.existsSync(fullPath)) return null;
  return { ...row, fullPath };
}

export function deleteMediaFile(userId, mediaId) {
  const db = getDb();
  const row = db.prepare('SELECT * FROM media WHERE id = ? AND user_id = ?').get(mediaId, userId);
  if (!row) return false;
  const inUse = db.prepare(`
    SELECT 1 FROM entries
    WHERE user_id = ?
      AND (media_id = ? OR payload_json LIKE ?)
    LIMIT 1
  `).get(userId, mediaId, `%${mediaId}%`);
  if (inUse) throw new Error('附件仍被记录使用，不能单独删除');
  db.prepare('DELETE FROM media WHERE id = ? AND user_id = ?').run(mediaId, userId);
  const target = path.join(config.uploadDir, row.filename);
  if (fs.existsSync(target)) fs.unlinkSync(target);
  return true;
}

export function pruneUnreferencedMedia(userId) {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM media WHERE user_id = ?').all(userId);
  let removed = 0;
  for (const row of rows) {
    const inUse = db.prepare(`
      SELECT 1 FROM entries
      WHERE user_id = ? AND (media_id = ? OR payload_json LIKE ?)
      LIMIT 1
    `).get(userId, row.id, `%${row.id}%`);
    if (inUse) continue;
    db.prepare('DELETE FROM media WHERE id = ? AND user_id = ?').run(row.id, userId);
    const target = path.join(config.uploadDir, row.filename);
    if (fs.existsSync(target)) fs.rmSync(target, { force: true });
    removed += 1;
  }
  return removed;
}

export function exportUserBackup(userId) {
  const user = getUserById(userId);
  const entries = listEntries(userId);
  const exportedEntries = entries.map(item => {
    const out = { ...item };
    delete out.mediaUrl;
    if (Array.isArray(out.attachments)) {
      out.attachments = out.attachments.map(attachment => {
        const clean = { ...attachment };
        delete clean.mediaUrl;
        if (clean.mediaId) {
          const rec = getMediaRecord(clean.mediaId, userId);
          if (rec) {
            const buf = fs.readFileSync(rec.fullPath);
            clean._mediaDataUrl = `data:${rec.mime_type};base64,${buf.toString('base64')}`;
            clean._mediaType = rec.mime_type;
          }
        }
        return clean;
      });
    }
    if (out.mediaId) {
      const rec = getMediaRecord(out.mediaId);
      if (rec) {
        const buf = fs.readFileSync(rec.fullPath);
        out._mediaDataUrl = `data:${rec.mime_type};base64,${buf.toString('base64')}`;
        out._mediaType = rec.mime_type;
      }
    }
    return out;
  });
  return {
    app: '日子有迹',
    version: 2,
    exportedAt: nowIso(),
    prefs: user ? {
      userName: user.nickname,
      theme: user.theme,
      welcomeBg: user.welcomeBg,
      planet: user.planet
    } : {},
    entries: exportedEntries
  };
}

export function importUserBackup(userId, backup, mode = 'merge') {
  if (!backup || !Array.isArray(backup.entries)) {
    throw new Error('备份格式不正确：缺少 entries 数组');
  }
  const db = getDb();
  if (mode === 'replace') {
    clearAllEntries(userId);
  }
  let added = 0;
  let updated = 0;
  for (const raw of backup.entries) {
    if (!raw || typeof raw !== 'object' || !ALLOWED_KINDS.has(raw.kind)) continue;
    const item = { ...raw };
    if (typeof item._mediaDataUrl === 'string' && item._mediaDataUrl.startsWith('data:')) {
      const m = /^data:([^;]+);base64,(.+)$/.exec(item._mediaDataUrl);
      if (m) {
        const saved = saveMediaFile(userId, {
          buffer: Buffer.from(m[2], 'base64'),
          mimeType: m[1],
          origName: 'backup-media'
        });
        item.mediaId = saved.id;
        item.video = saved.video;
      }
    }
    if (Array.isArray(item.attachments)) {
      item.attachments = item.attachments.map(attachment => {
        if (
          !attachment
          || typeof attachment._mediaDataUrl !== 'string'
          || !attachment._mediaDataUrl.startsWith('data:')
        ) {
          return attachment;
        }
        const m = /^data:([^;]+);base64,(.+)$/.exec(attachment._mediaDataUrl);
        if (!m) return attachment;
        const saved = saveMediaFile(userId, {
          buffer: Buffer.from(m[2], 'base64'),
          mimeType: m[1],
          origName: attachment.name || 'backup-attachment'
        });
        return {
          ...attachment,
          mediaId: saved.id,
          type: saved.video ? 'video' : attachment.type || 'image',
          video: saved.video,
          size: saved.size,
          _mediaDataUrl: undefined,
          _mediaType: undefined
        };
      });
    }
    const existing = item.id
      ? db.prepare('SELECT id FROM entries WHERE id = ? AND user_id = ?').get(item.id, userId)
      : null;
    if (existing) {
      db.prepare('UPDATE entries SET deleted_at = NULL WHERE id = ? AND user_id = ?').run(item.id, userId);
      updateEntry(userId, item.id, item);
      updated++;
    } else {
      createEntry(userId, item);
      added++;
    }
  }
  if (backup.prefs && typeof backup.prefs === 'object') {
    updateUserPrefs(userId, {
      nickname: backup.prefs.userName || backup.prefs.nickname,
      theme: backup.prefs.theme,
      welcomeBg: backup.prefs.welcomeBg,
      planet: backup.prefs.planet
    });
  }
  return { added, updated, total: listEntries(userId).length };
}
