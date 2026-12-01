import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rizhi-api-test-'));
process.env.DB_PATH = path.join(tmpDir, 'test.sqlite');
process.env.UPLOAD_DIR = path.join(tmpDir, 'uploads');

const { createAppServer } = await import('../src/server.js');
const { closeDb } = await import('../src/db.js');

const server = createAppServer();
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const base = `http://127.0.0.1:${port}`;

async function api(urlPath, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${base}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const json = await res.json();
  return { status: res.status, json };
}

try {
  // 1. Health
  const health = await api('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.json.ok, true);

  // 2. WeChat / Dev Login
  const login = await api('/api/auth/wx-login', {
    method: 'POST',
    body: { code: 'dev:lin-shen', nickname: '林深' }
  });
  assert.equal(login.status, 200);
  assert.ok(login.json.token);
  assert.equal(login.json.user.nickname, '林深');
  const token = login.json.token;

  // 3. Profile & preferences update
  const me1 = await api('/api/me', { token });
  assert.equal(me1.status, 200);
  assert.equal(me1.json.stats.sampleCount, 6);

  const mePatch = await api('/api/me', {
    method: 'PATCH',
    token,
    body: { theme: 'amber', welcomeBg: 'cinema' }
  });
  assert.equal(mePatch.json.user.theme, 'amber');
  assert.equal(mePatch.json.user.welcomeBg, 'cinema');

  // 3.1 Catalog search and detail fall back to local demo data without TMDB credentials
  const catalogSearch = await api('/api/catalog/search?q=' + encodeURIComponent('芙莉莲'), { token });
  assert.equal(catalogSearch.status, 200);
  assert.equal(catalogSearch.json.source, 'demo');
  assert.equal(catalogSearch.json.items[0].title, '葬送的芙莉莲');
  const catalogDetail = await api('/api/catalog/items/demo-frieren', { token });
  assert.equal(catalogDetail.status, 200);
  assert.equal(catalogDetail.json.item.catalogId, 'demo-frieren');

  // 4. Multipart media upload (same format as wx.uploadFile)
  const form = new FormData();
  const fakeJpg = new Blob([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])], { type: 'image/jpeg' });
  form.append('file', fakeJpg, 'river.jpg');
  const uploadRes = await fetch(`${base}/api/media/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form
  });
  assert.equal(uploadRes.status, 201);
  const { media } = await uploadRes.json();
  assert.ok(media.id);

  const mediaGet = await fetch(`${base}${media.url}`);
  assert.equal(mediaGet.status, 200);
  assert.equal(mediaGet.headers.get('content-type'), 'image/jpeg');
  const unsignedMediaGet = await fetch(`${base}/api/media/${media.id}`);
  assert.equal(unsignedMediaGet.status, 401);
  const mediaHead = await fetch(`${base}${media.url}`, { method: 'HEAD' });
  assert.equal(mediaHead.status, 200);
  assert.equal(mediaHead.headers.get('content-length'), '6');

  // 5. Create, Search, Edit, +1 Episode, Soft Delete & Restore
  const created = await api('/api/entries', {
    method: 'POST',
    token,
    body: {
      kind: 'movie',
      title: '迷宫饭',
      format: '番剧',
      status: '追更中',
      episode: '3',
      totalEpisodes: '24',
      nextEpisode: '4',
      nextAirAt: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 16),
      reminder: true,
      stars: '5',
      note: '晚上边吃饭边看很解压',
      mediaId: media.id,
      catalog: {
        catalogId: 'demo-frieren',
        provider: 'demo',
        title: '迷宫饭',
        originalTitle: 'ダンジョン飯',
        type: 'anime',
        coverUrl: 'https://example.com/poster.jpg',
        genres: ['奇幻', '冒险']
      }
    }
  });
  assert.equal(created.status, 201);
  assert.equal(created.json.entry.catalog.title, '迷宫饭');
  assert.equal(created.json.entry.reminder, true);
  assert.equal(created.json.entry.nextEpisode, '4');
  const entryId = created.json.entry.id;
  const deleteUsedMedia = await api(`/api/media/${media.id}`, { method: 'DELETE', token });
  assert.equal(deleteUsedMedia.status, 400);

  const reminders = await api('/api/reminders/upcoming?days=14', { token });
  assert.equal(reminders.status, 200);
  assert.equal(reminders.json.reminders[0].id, entryId);
  const subscription = await api('/api/subscriptions/reminder', { token });
  assert.equal(subscription.status, 200);
  assert.equal(subscription.json.configured, false);
  const unconfiguredGrant = await api('/api/subscriptions/reminder', {
    method: 'POST',
    token,
    body: { accepted: true }
  });
  assert.equal(unconfiguredGrant.status, 409);
  const dispatch = await api('/api/reminders/dispatch', { method: 'POST', token });
  assert.equal(dispatch.status, 200);
  assert.equal(dispatch.json.sent, 0);

  const ep = await api(`/api/entries/${entryId}/episode`, { method: 'POST', token });
  assert.equal(ep.json.entry.episode, '4');

  const search = await api('/api/entries?kind=movie&q=' + encodeURIComponent('迷宫饭'), { token });
  assert.equal(search.json.entries.length, 1);
  assert.equal(search.json.entries[0].episode, '4');

  const del = await api(`/api/entries/${entryId}`, { method: 'DELETE', token });
  assert.equal(del.json.deleted, true);

  const afterDel = await api('/api/entries?q=' + encodeURIComponent('迷宫饭'), { token });
  assert.equal(afterDel.json.entries.length, 0);

  const restored = await api(`/api/entries/${entryId}/restore`, { method: 'POST', token });
  assert.equal(restored.status, 200);
  assert.equal(restored.json.entry.title, '迷宫饭');

  const moment = await api('/api/entries', {
    method: 'POST',
    token,
    body: {
      kind: 'moment',
      title: '江边的晚风',
      note: '今天多站了一会儿。',
      mood: 'calm',
      momentType: '散步',
      location: '江滩公园',
      people: '自己',
      weather: '晴 · 18°C',
      tags: ['晚风', '秋天'],
      favorite: true,
      attachments: [
        { mediaId: media.id, type: 'image/jpeg', name: 'river.jpg', size: 8, video: false }
      ]
    }
  });
  assert.equal(moment.status, 201);
  assert.equal(moment.json.entry.location, '江滩公园');
  assert.deepEqual(moment.json.entry.tags, ['晚风', '秋天']);
  assert.equal(moment.json.entry.attachments[0].mediaId, media.id);

  const workout = await api('/api/entries', {
    method: 'POST',
    token,
    body: {
      kind: 'gym',
      title: '背部训练',
      gymMode: '逐组记录',
      minutes: '42',
      intensity: '有点累',
      sessionRpe: '7.5',
      bodyWeight: '72.5',
      trainingPlace: '家中',
      summary: { volume: 880, sets: 2, reps: 20, top1rm: 63.3 },
      exercises: [
        {
          name: '高位下拉',
          load: '总重量',
          rest: 90,
          note: '保持稳定',
          sets: [
            { kg: 40, reps: 12, rpe: 8, type: '热身' },
            { kg: 50, reps: 8, rpe: 9, type: '正式' }
          ]
        }
      ]
    }
  });
  assert.equal(workout.status, 201);
  assert.equal(workout.json.entry.sessionRpe, '7.5');
  assert.equal(workout.json.entry.summary.volume, 880);
  assert.equal(workout.json.entry.exercises[0].rest, 90);
  assert.equal(workout.json.entry.exercises[0].sets[0].type, '热身');

  // 6. Daily ledger, monthly totals, filtering and trash restoration
  const month = new Date().toISOString().slice(0, 7);
  const expense = await api('/api/entries', {
    method: 'POST',
    token,
    body: {
      kind: 'ledger',
      date: `${month}-02`,
      time: '12:30',
      title: '午餐',
      clientId: 'bill-lunch-1',
      direction: 'expense',
      category: '餐饮',
      amountCents: 3560
    }
  });
  assert.equal(expense.status, 201);
  assert.equal(expense.json.entry.amountCents, 3560);
  assert.equal(expense.json.entry.direction, 'expense');

  const duplicateExpense = await api('/api/entries', {
    method: 'POST',
    token,
    body: {
      kind: 'ledger',
      date: `${month}-02`,
      title: '重复请求',
      clientId: 'bill-lunch-1',
      direction: 'expense',
      category: '餐饮',
      amountCents: 3560
    }
  });
  assert.equal(duplicateExpense.status, 201);
  assert.equal(duplicateExpense.json.entry.id, expense.json.entry.id);

  const income = await api('/api/entries', {
    method: 'POST',
    token,
    body: {
      kind: 'ledger',
      date: `${month}-05`,
      time: '09:00',
      title: '兼职工资',
      direction: 'income',
      category: '兼职',
      amountCents: 120000
    }
  });
  assert.equal(income.status, 201);

  const invalidLedger = await api('/api/entries', {
    method: 'POST',
    token,
    body: {
      kind: 'ledger',
      title: '错误记账',
      direction: 'expense',
      category: '其他',
      amountCents: 0
    }
  });
  assert.equal(invalidLedger.status, 400);

  const ledgerList = await api(`/api/entries?kind=ledger&month=${month}`, { token });
  assert.equal(ledgerList.status, 200);
  assert.equal(ledgerList.json.entries.length, 2);
  assert.equal(ledgerList.json.stats.ledgerThisMonth.incomeCents, 120000);
  assert.equal(ledgerList.json.stats.ledgerThisMonth.expenseCents, 3560);
  assert.equal(ledgerList.json.stats.ledgerCount, 2);

  const stats = await api(`/api/stats?month=${month}`, { token });
  assert.equal(stats.status, 200);
  assert.equal(stats.json.stats.ledgerThisMonth.balanceCents, 116440);

  const deleteLedger = await api(`/api/entries/${income.json.entry.id}`, {
    method: 'DELETE',
    token
  });
  assert.equal(deleteLedger.status, 200);
  const trash = await api('/api/entries/deleted', { token });
  assert.equal(trash.status, 200);
  assert.ok(trash.json.entries.some(entry => entry.id === income.json.entry.id));
  const restoreLedger = await api(`/api/entries/${income.json.entry.id}/restore`, {
    method: 'POST',
    token
  });
  assert.equal(restoreLedger.status, 200);

  // 7. Export backup, clear samples, import backup back
  const backup = await api('/api/backup/export', { token });
  assert.equal(backup.status, 200);
  assert.equal(backup.json.entries.length, 11);
  assert.ok(backup.json.entries.some(e => e._mediaDataUrl?.startsWith('data:image/jpeg;base64,')));
  const momentBackup = backup.json.entries.find(entry => entry.id === moment.json.entry.id);
  assert.ok(
    momentBackup.attachments[0]._mediaDataUrl.startsWith('data:image/jpeg;base64,')
  );

  const cleared = await api('/api/entries/samples', { method: 'DELETE', token });
  assert.equal(cleared.json.removed, 6);

  const imported = await api('/api/backup/import', {
    method: 'POST',
    token,
    body: { mode: 'merge', backup: backup.json }
  });
  assert.equal(imported.status, 200);
  assert.equal(imported.json.total, 11);
  const restoredMoment = await api(
    `/api/entries?kind=moment&q=${encodeURIComponent('江边的晚风')}`,
    { token }
  );
  assert.equal(restoredMoment.status, 200);
  assert.equal(restoredMoment.json.entries[0].attachments.length, 1);
  assert.ok(restoredMoment.json.entries[0].attachments[0].mediaId);

  const otherLogin = await api('/api/auth/wx-login', {
    method: 'POST',
    body: { code: 'dev:other-user', nickname: '另一位用户' }
  });
  const otherEntries = await api('/api/entries', { token: otherLogin.json.token });
  assert.equal(otherEntries.status, 200);
  assert.equal(otherEntries.json.entries.length, 6);
  assert.equal(
    otherEntries.json.entries.some(entry => entry.id === expense.json.entry.id),
    false
  );
  const foreignMedia = await api('/api/entries', {
    method: 'POST',
    token: otherLogin.json.token,
    body: {
      kind: 'moment',
      title: '不应成功的附件引用',
      attachments: [{ mediaId: media.id, type: 'image' }]
    }
  });
  assert.equal(foreignMedia.status, 400);

  console.log('ALL BACKEND API TESTS PASSED');
} finally {
  server.close();
  closeDb();
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
