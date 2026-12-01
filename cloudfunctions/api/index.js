const crypto = require('node:crypto');
const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const command = db.command;
const USERS = 'rizhi_users';
const ENTRIES = 'rizhi_entries';
const MEDIA = 'rizhi_media';
const SUBSCRIPTIONS = 'rizhi_subscriptions';
const ALLOWED_KINDS = new Set(['moment', 'movie', 'gym', 'ledger']);
const ALLOWED_THEMES = new Set(['cyan', 'amber', 'emerald', 'rose']);
const ALLOWED_BGS = new Set(['river', 'cinema', 'anime', 'run']);
const CONFIG = 'rizhi_config';
const ALLOWED_PLANETS = new Set([
  'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'
]);

function nowIso() {
  return new Date().toISOString();
}

function todayStr() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function timeStr() {
  const date = new Date();
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function createId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}`;
}

async function getAll(collectionName, query, orderBy) {
  const rows = [];
  while (true) {
    let request = db.collection(collectionName).where(query);
    if (orderBy) {
      for (const item of orderBy) request = request.orderBy(item.field, item.direction);
    }
    const result = await request.skip(rows.length).limit(100).get();
    rows.push(...result.data);
    if (result.data.length < 100) return rows;
  }
}

async function getDocument(collectionName, id) {
  try {
    const result = await db.collection(collectionName).doc(id).get();
    return result.data || null;
  } catch (error) {
    return null;
  }
}

async function ledgerAdmin(openid) {
  const envAdmins = String(process.env.LEDGER_ADMIN_OPENIDS || '')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean);
  const config = await getDocument(CONFIG, 'admin');
  const configured = Array.isArray(config && config.adminOpenids)
    ? config.adminOpenids.map(value => String(value).trim()).filter(Boolean)
    : [];
  const admins = [...new Set([...envAdmins, ...configured])];
  return Boolean(openid && admins.includes(openid));
}

function publicUser(row) {
  return {
    nickname: row.nickname || '旅人',
    theme: ALLOWED_THEMES.has(row.theme) ? row.theme : 'cyan',
    welcomeBg: ALLOWED_BGS.has(row.welcomeBg) ? row.welcomeBg : 'river',
    planet: ALLOWED_PLANETS.has(row.planet) ? row.planet : 'earth',
    createdAt: row.createdAt || '',
    updatedAt: row.updatedAt || ''
  };
}

async function ensureUser(openid, input = {}) {
  const existing = await getDocument(USERS, openid);
  const now = nowIso();
  if (!existing) {
    const row = {
      nickname: String(input.nickname || '').trim().slice(0, 16) || '旅人',
      theme: ALLOWED_THEMES.has(input.theme) ? input.theme : 'cyan',
      welcomeBg: ALLOWED_BGS.has(input.welcomeBg) ? input.welcomeBg : 'river',
      planet: ALLOWED_PLANETS.has(input.planet) ? input.planet : 'earth',
      createdAt: now,
      updatedAt: now
    };
    await db.collection(USERS).doc(openid).set({ data: row });
    return publicUser({ _id: openid, ...row });
  }
  return publicUser(existing);
}

function normalizeAttachments(input) {
  if (!Array.isArray(input)) return [];
  return input
    .filter(item => item && item.mediaId)
    .slice(0, 9)
    .map(item => ({
      mediaId: String(item.mediaId).slice(0, 1000),
      type: String(item.type || 'image').slice(0, 40),
      name: String(item.name || '').slice(0, 120),
      size: Math.max(0, Number(item.size) || 0),
      duration: Math.max(0, Number(item.duration) || 0),
      video: Boolean(item.video || item.type === 'video')
    }));
}

function normalizePayload(input, base = {}) {
  const kind = ALLOWED_KINDS.has(input.kind) ? input.kind : base.kind || 'moment';
  const now = nowIso();
  const fallbackTitle = kind === 'gym' ? '今日训练' : kind === 'ledger' ? '日常账本' : '';
  const title = String(input.title ?? base.title ?? '').trim().slice(0, 80) || fallbackTitle;
  if (!title) throw new Error('标题不能为空');

  const row = {
    kind,
    date: /^\d{4}-\d{2}-\d{2}$/.test(input.date || '') ? input.date : base.date || todayStr(),
    time: /^\d{2}:\d{2}$/.test(input.time || '') ? input.time : base.time || timeStr(),
    title,
    note: String(input.note ?? base.note ?? '').slice(0, 1200),
    sub: String(input.sub ?? base.sub ?? '').slice(0, 80),
    clientRef: String(input.clientId || input.clientRef || base.clientRef || '').slice(0, 100),
    mediaId: input.mediaId === null ? '' : String(input.mediaId ?? base.mediaId ?? '').slice(0, 1000),
    video: Boolean(input.video ?? base.video),
    updatedAt: now
  };

  if (kind === 'moment') {
    row.mood = String(input.mood ?? base.mood ?? 'calm').slice(0, 30);
    row.momentType = String(input.momentType ?? base.momentType ?? '日常').slice(0, 30);
    row.location = String(input.location ?? base.location ?? '').slice(0, 80);
    row.people = String(input.people ?? base.people ?? '').slice(0, 80);
    row.weather = String(input.weather ?? base.weather ?? '').slice(0, 80);
    row.tags = Array.isArray(input.tags ?? base.tags)
      ? (input.tags ?? base.tags).slice(0, 12).map(item => String(item).slice(0, 30))
      : [];
    row.favorite = Boolean(input.favorite ?? base.favorite);
    row.attachments = normalizeAttachments(input.attachments ?? base.attachments);
  } else if (kind === 'movie') {
    for (const field of ['format', 'status', 'episode', 'totalEpisodes', 'nextEpisode', 'nextAirAt', 'info']) {
      row[field] = String(input[field] ?? base[field] ?? '').slice(0, field === 'info' ? 800 : 40);
    }
    row.stars = Math.min(5, Math.max(0, Number(input.stars ?? base.stars) || 0));
    row.reminder = Boolean(input.reminder ?? base.reminder);
    row.catalog = input.catalog === null
      ? null
      : (input.catalog || base.catalog || null);
  } else if (kind === 'gym') {
    for (const field of [
      'minutes', 'intensity', 'gymMode', 'template', 'distance', 'avgHeartRate',
      'calories', 'sessionRpe', 'bodyWeight', 'sleepHours', 'cardioType', 'trainingPlace'
    ]) {
      row[field] = String(input[field] ?? base[field] ?? '').slice(0, 80);
    }
    row.summary = input.summary ?? base.summary ?? null;
    row.exercises = Array.isArray(input.exercises ?? base.exercises)
      ? (input.exercises ?? base.exercises).slice(0, 50)
      : [];
  } else {
    const amountCents = Number(input.amountCents ?? base.amountCents);
    if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
      throw new Error('记账金额需大于零');
    }
    const direction = input.direction ?? base.direction;
    if (!['expense', 'income'].includes(direction)) {
      throw new Error('记账类型必须为支出或收入');
    }
    row.amountCents = amountCents;
    row.direction = direction;
    row.category = String(input.category ?? base.category ?? '其他').slice(0, 20);
  }
  return row;
}

function publicEntry(row) {
  const result = { ...row, id: row._id, user: !row.sample };
  delete result._id;
  delete result._openid;
  delete result.openid;
  if (result.mediaId) result.mediaUrl = result.mediaId;
  if (Array.isArray(result.attachments)) {
    result.attachments = result.attachments.map(item => ({
      ...item,
      mediaUrl: item.mediaId || ''
    }));
  }
  return result;
}

async function getOwnedEntry(openid, id) {
  const row = await getDocument(ENTRIES, id);
  if (!row || row.openid !== openid || row.deletedAt) return null;
  return row;
}

async function assertMediaOwnership(openid, ids) {
  const unique = [...new Set((ids || []).filter(Boolean))];
  if (!unique.length) return;
  const result = await db.collection(MEDIA)
    .where({ openid, fileId: command.in(unique) })
    .limit(100)
    .get();
  const found = new Set(result.data.map(item => item.fileId));
  if (unique.some(id => !found.has(id))) {
    throw new Error('记录引用了不存在或无权访问的附件');
  }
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

async function listEntries(openid, options = {}, canViewLedger = true) {
  const entries = (await getAll(ENTRIES, { openid, deletedAt: '' }, [
    { field: 'date', direction: 'desc' },
    { field: 'time', direction: 'desc' }
  ]))
    .filter(entry => canViewLedger || entry.kind !== 'ledger')
    .map(publicEntry);
  const query = String(options.q || '').trim().toLowerCase();
  const month = /^\d{4}-\d{2}$/.test(options.month || '') ? options.month : '';
  return entries.filter(entry => {
    if (options.kind && options.kind !== 'all' && entry.kind !== options.kind) return false;
    if (month && entry.date.slice(0, 7) !== month) return false;
    if (options.status && entry.kind === 'movie' && entry.status !== options.status) return false;
    if (options.mood && entry.kind === 'moment' && entry.mood !== options.mood) return false;
    if (!query) return true;
    const exerciseText = (entry.exercises || []).map(item => item.name).join(' ');
    const tagText = Array.isArray(entry.tags) ? entry.tags.join(' ') : '';
    return [
      entry.title, entry.note, entry.location, entry.people, entry.trainingPlace,
      entry.category, exerciseText, tagText,
      entry.catalog && entry.catalog.originalTitle,
      entry.catalog && entry.catalog.overview
    ].some(value => String(value || '').toLowerCase().includes(query));
  });
}

async function getUserStats(openid, month = '', canViewLedger = true) {
  const entries = await listEntries(openid, {}, canViewLedger);
  const targetMonth = /^\d{4}-\d{2}$/.test(month) ? month : todayStr().slice(0, 7);
  const sampleCount = entries.filter(entry => entry.sample).length;
  const media = await getAll(MEDIA, { openid });
  return {
    total: entries.length,
    totalEntries: entries.length,
    user: entries.length - sampleCount,
    userEntries: entries.length - sampleCount,
    samples: sampleCount,
    sampleCount,
    moments: entries.filter(entry => entry.kind === 'moment').length,
    momentCount: entries.filter(entry => entry.kind === 'moment').length,
    movies: entries.filter(entry => entry.kind === 'movie').length,
    movieCount: entries.filter(entry => entry.kind === 'movie').length,
    workouts: entries.filter(entry => entry.kind === 'gym').length,
    workoutCount: entries.filter(entry => entry.kind === 'gym').length,
    bills: entries.filter(entry => entry.kind === 'ledger').length,
    ledgerCount: entries.filter(entry => entry.kind === 'ledger').length,
    gymSets: entries.filter(entry => entry.kind === 'gym').reduce(
      (total, entry) => total + (entry.exercises || []).reduce(
        (count, exercise) => count + (exercise.sets || []).length,
        0
      ),
      0
    ),
    ledgerTotal: ledgerTotals(entries),
    ledgerThisMonth: ledgerTotals(entries.filter(entry => entry.date.slice(0, 7) === targetMonth)),
    mediaCount: media.length,
    mediaBytes: media.reduce((total, item) => total + (Number(item.size) || 0), 0)
  };
}

async function createEntry(openid, input) {
  const clientRef = String(input.clientId || input.clientRef || '').slice(0, 100);
  if (clientRef) {
    const existing = await db.collection(ENTRIES)
      .where({ openid, clientRef, deletedAt: '' })
      .limit(1)
      .get();
    if (existing.data[0]) return publicEntry(existing.data[0]);
  }
  const entry = normalizePayload(input, {});
  const mediaIds = [
    entry.mediaId,
    ...(entry.attachments || []).map(item => item.mediaId)
  ].filter(Boolean);
  await assertMediaOwnership(openid, mediaIds);
  const id = createId('e');
  const now = nowIso();
  const row = {
    ...entry,
    openid,
    sample: Boolean(input.sample || input.isSample),
    createdAt: now,
    updatedAt: now,
    deletedAt: ''
  };
  await db.collection(ENTRIES).doc(id).set({ data: row });
  return publicEntry({ _id: id, ...row });
}

async function updateEntry(openid, id, patch) {
  const current = await getOwnedEntry(openid, id);
  if (!current) return null;
  const normalized = normalizePayload({ ...current, ...patch, clientId: current.clientRef }, current);
  const mediaIds = [
    normalized.mediaId,
    ...(normalized.attachments || []).map(item => item.mediaId)
  ].filter(Boolean);
  await assertMediaOwnership(openid, mediaIds);
  await db.collection(ENTRIES).doc(id).update({ data: normalized });
  return publicEntry({ ...current, ...normalized });
}

async function incrementEpisode(openid, id) {
  const current = await getOwnedEntry(openid, id);
  if (!current || current.kind !== 'movie') return null;
  return updateEntry(openid, id, {
    episode: String((Number(current.episode) || 0) + 1)
  });
}

async function clearEntries(openid, includeLedger = true) {
  const entries = await getAll(ENTRIES, { openid });
  const media = await getAll(MEDIA, { openid });
  if (entries.length) {
    const query = includeLedger
      ? { openid }
      : { openid, kind: command.neq('ledger') };
    await db.collection(ENTRIES).where(query).remove();
  }
  if (media.length) {
    for (let index = 0; index < media.length; index += 50) {
      await cloud.deleteFile({ fileList: media.slice(index, index + 50).map(item => item.fileId) });
    }
    await db.collection(MEDIA).where({ openid }).remove();
  }
  return { entries: entries.length, media: media.length };
}

async function exportBackup(openid, canViewLedger = true) {
  const user = await ensureUser(openid);
  const entries = await listEntries(openid, {}, canViewLedger);
  return {
    app: '日子有迹',
    version: 3,
    storage: 'cloudbase',
    exportedAt: nowIso(),
    prefs: {
      userName: user.nickname,
      theme: user.theme,
      welcomeBg: user.welcomeBg,
      planet: user.planet
    },
    entries
  };
}

async function importBackup(openid, backup, mode, canImportLedger = true) {
  if (!backup || !Array.isArray(backup.entries)) throw new Error('备份格式错误');
  if (mode === 'replace') await clearEntries(openid, canImportLedger);
  let added = 0;
  for (const item of backup.entries) {
    if (!item || !ALLOWED_KINDS.has(item.kind)) continue;
    if (!canImportLedger && item.kind === 'ledger') continue;
    await createEntry(openid, {
      ...item,
      clientId: item.clientRef || item.id || createId('import')
    });
    added += 1;
  }
  if (backup.prefs) {
    await updateUser(openid, {
      nickname: backup.prefs.userName || backup.prefs.nickname,
      theme: backup.prefs.theme,
      welcomeBg: backup.prefs.welcomeBg,
      planet: backup.prefs.planet
    });
  }
  return { added, total: (await listEntries(openid)).length };
}

async function updateUser(openid, patch) {
  const current = await getDocument(USERS, openid);
  const base = current || { nickname: '旅人', theme: 'cyan', welcomeBg: 'river', planet: 'earth' };
  const data = {
    nickname: patch.nickname !== undefined
      ? String(patch.nickname).trim().slice(0, 16) || '旅人'
      : base.nickname,
    theme: ALLOWED_THEMES.has(patch.theme) ? patch.theme : base.theme,
    welcomeBg: ALLOWED_BGS.has(patch.welcomeBg) ? patch.welcomeBg : base.welcomeBg,
    planet: ALLOWED_PLANETS.has(patch.planet) ? patch.planet : base.planet,
    updatedAt: nowIso()
  };
  await db.collection(USERS).doc(openid).set({
    data: { ...data, createdAt: base.createdAt || nowIso() }
  });
  return publicUser({ ...base, ...data });
}

async function registerMedia(openid, input) {
  const fileId = String(input.fileId || '').slice(0, 1000);
  if (!/^cloud:\/\//.test(fileId)) throw new Error('无效的云存储文件');
  const data = {
    fileId,
    openid,
    type: String(input.type || 'image').slice(0, 40),
    size: Math.max(0, Number(input.size) || 0),
    video: Boolean(input.video),
    createdAt: nowIso()
  };
  const existing = await db.collection(MEDIA).where({ openid, fileId }).limit(1).get();
  if (!existing.data[0]) await db.collection(MEDIA).add({ data });
  return {
    id: fileId,
    url: fileId,
    mimeType: input.mimeType || '',
    size: data.size,
    video: data.video
  };
}

async function deleteMedia(openid, fileId) {
  const owned = await db.collection(MEDIA).where({ openid, fileId }).limit(1).get();
  if (!owned.data[0]) return false;
  const entries = await getAll(ENTRIES, { openid });
  const inUse = entries.some(entry => (
    entry.mediaId === fileId
    || (entry.attachments || []).some(item => item.mediaId === fileId)
  ));
  if (inUse) throw new Error('附件仍被记录使用，不能单独删除');
  await cloud.deleteFile({ fileList: [fileId] });
  await db.collection(MEDIA).where({ openid, fileId }).remove();
  return true;
}

async function dispatch(action, openid, payload, permissions) {
  const canManageLedger = Boolean(permissions && permissions.ledgerAdmin);
  if (action === 'login' || action === 'me') {
    const user = action === 'login'
      ? await ensureUser(openid, payload)
      : await ensureUser(openid);
    return {
      user,
      stats: await getUserStats(openid, '', canManageLedger),
      permissions
    };
  }
  if (action === 'updateMe') {
    return {
      user: await updateUser(openid, payload),
      stats: await getUserStats(openid, '', canManageLedger),
      permissions
    };
  }
  if (action === 'entries.list') {
    return {
      entries: await listEntries(openid, payload, canManageLedger),
      stats: await getUserStats(openid, payload.month, canManageLedger),
      permissions
    };
  }
  if (action === 'entries.get') {
    const entry = await getOwnedEntry(openid, payload.id);
    if (!entry || (entry.kind === 'ledger' && !canManageLedger)) throw new Error('手记不存在');
    return { entry: publicEntry(entry) };
  }
  if (action === 'entries.create') {
    if (payload.kind === 'ledger' && !canManageLedger) throw new Error('无权访问账本');
    return { entry: await createEntry(openid, payload) };
  }
  if (action === 'entries.update') {
    const current = await getOwnedEntry(openid, payload.id);
    if (!current || (current.kind === 'ledger' && !canManageLedger)) throw new Error('手记不存在');
    if (payload.entry && payload.entry.kind === 'ledger' && !canManageLedger) {
      throw new Error('无权访问账本');
    }
    const entry = await updateEntry(openid, payload.id, payload.entry || {});
    if (!entry) throw new Error('手记不存在');
    return { entry };
  }
  if (action === 'entries.delete') {
    const entry = await getOwnedEntry(openid, payload.id);
    if (!entry || (entry.kind === 'ledger' && !canManageLedger)) throw new Error('手记不存在');
    await db.collection(ENTRIES).doc(payload.id).update({
      data: { deletedAt: nowIso(), updatedAt: nowIso() }
    });
    return { deleted: true, id: payload.id };
  }
  if (action === 'entries.restore') {
    const entry = await getDocument(ENTRIES, payload.id);
    if (
      !entry
      || entry.openid !== openid
      || !entry.deletedAt
      || (entry.kind === 'ledger' && !canManageLedger)
    ) throw new Error('记录无法恢复');
    await db.collection(ENTRIES).doc(payload.id).update({
      data: { deletedAt: '', updatedAt: nowIso() }
    });
    return { entry: publicEntry({ ...entry, deletedAt: '' }) };
  }
  if (action === 'entries.deleted') {
    const rows = await getAll(ENTRIES, { openid }, [{ field: 'updatedAt', direction: 'desc' }]);
    return {
      entries: rows
        .filter(item => item.deletedAt && (canManageLedger || item.kind !== 'ledger'))
        .map(publicEntry)
    };
  }
  if (action === 'entries.clear') {
    return {
      removed: await clearEntries(openid, canManageLedger),
      stats: await getUserStats(openid, '', canManageLedger)
    };
  }
  if (action === 'entries.incrementEpisode') {
    const entry = await incrementEpisode(openid, payload.id);
    if (!entry) throw new Error('未找到对应的观影手记');
    return { entry };
  }
  if (action === 'stats') {
    return { stats: await getUserStats(openid, payload.month, canManageLedger) };
  }
  if (action === 'media.register') return { media: await registerMedia(openid, payload) };
  if (action === 'media.delete') return { deleted: await deleteMedia(openid, payload.fileId) };
  if (action === 'backup.export') return exportBackup(openid, canManageLedger);
  if (action === 'backup.import') {
    return importBackup(
      openid,
      payload.backup || payload,
      payload.mode || 'merge',
      canManageLedger
    );
  }
  if (action === 'permissions') return permissions;
  if (action === 'reminders.upcoming') {
    const entries = await listEntries(openid, {}, canManageLedger);
    const days = Math.min(60, Math.max(1, Number(payload.days) || 14));
    const now = Date.now();
    const end = now + days * 24 * 60 * 60 * 1000;
    const reminders = entries.filter(entry => {
      if (entry.kind !== 'movie' || !entry.reminder || !entry.nextAirAt) return false;
      if (!['在看', '追更中'].includes(entry.status)) return false;
      const time = new Date(entry.nextAirAt.replace(/-/g, '/').replace('T', ' ')).getTime();
      return Number.isFinite(time) && time >= now - 12 * 60 * 60 * 1000 && time <= end;
    });
    return { reminders };
  }
  if (action === 'subscription.set') {
    const templateId = String(payload.templateId || '').slice(0, 200);
    if (!templateId) throw new Error('订阅消息模板尚未配置');
    await db.collection(SUBSCRIPTIONS).add({
      data: {
        openid,
        templateId,
        accepted: Boolean(payload.accepted),
        grantedAt: nowIso(),
        consumedAt: ''
      }
    });
    return { accepted: Boolean(payload.accepted) };
  }
  if (action === 'subscription.status') {
    const templateId = String(payload.templateId || '').slice(0, 200);
    const query = { openid, accepted: true, consumedAt: '' };
    if (templateId) query.templateId = templateId;
    const result = await db.collection(SUBSCRIPTIONS)
      .where(query)
      .count();
    return { pendingGrants: result.total };
  }
  throw new Error(`未知操作：${action}`);
}

exports.main = async event => {
  const context = cloud.getWXContext();
  const openid = context.OPENID;
  if (!openid) throw new Error('无法获取当前微信身份');
  const action = String(event.action || 'login');
  const payload = event.payload && typeof event.payload === 'object' ? event.payload : {};
  try {
    const permissions = { ledgerAdmin: await ledgerAdmin(openid) };
    const data = await dispatch(action, openid, payload, permissions);
    return { ok: true, data, permissions };
  } catch (error) {
    return {
      ok: false,
      error: error.message || '云函数处理失败'
    };
  }
};

exports.__test = {
  ledgerAdmin
};
