const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const storage = new Map();

global.wx = {
  getStorageSync(key) {
    return storage.has(key) ? storage.get(key) : '';
  },
  setStorageSync(key, value) {
    storage.set(key, value);
  },
  removeStorageSync(key) {
    storage.delete(key);
  },
  login(options) {
    options.success({ code: 'dev:miniprogram-client-test' });
  },
  request(options) {
    const headers = { ...(options.header || {}) };
    const init = {
      method: options.method || 'GET',
      headers
    };
    if (options.data !== undefined && init.method !== 'GET') {
      init.body = JSON.stringify(options.data);
    }
    fetch(options.url, init)
      .then(async response => {
        const text = await response.text();
        options.success({
          statusCode: response.status,
          data: text ? JSON.parse(text) : {}
        });
      })
      .catch(error => options.fail({ errMsg: error.message }));
  },
  uploadFile(options) {
    const form = new FormData();
    form.append(
      'file',
      new Blob([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])], { type: 'image/jpeg' }),
      'river.jpg'
    );
    fetch(options.url, {
      method: 'POST',
      headers: { Authorization: options.header.Authorization },
      body: form
    })
      .then(async response => {
        options.success({
          statusCode: response.status,
          data: await response.text()
        });
      })
      .catch(error => options.fail({ errMsg: error.message }));
  },
  downloadFile(options) {
    options.success({ statusCode: 200, tempFilePath: options.url });
  },
  saveFile(options) {
    options.success({ savedFilePath: options.tempFilePath });
  },
  requestSubscribeMessage(options) {
    options.success({});
  },
  showToast() {},
  showLoading() {},
  hideLoading() {},
  setNavigationBarTitle() {}
};

async function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rizhi-mini-sync-'));
  process.env.DB_PATH = path.join(tmpDir, 'test.sqlite');
  process.env.UPLOAD_DIR = path.join(tmpDir, 'uploads');

  const serverModuleUrl = pathToFileURL(
    path.resolve(__dirname, '..', 'server', 'src', 'server.js')
  ).href;
  const dbModuleUrl = pathToFileURL(
    path.resolve(__dirname, '..', 'server', 'src', 'db.js')
  ).href;
  const { createAppServer } = await import(serverModuleUrl);
  const { closeDb } = await import(dbModuleUrl);
  const server = createAppServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const miniprogramConfig = require('../miniprogram/config');
    miniprogramConfig.apiBase = baseUrl;
    const backend = require('../miniprogram/utils/backend');
    const store = require('../miniprogram/utils/store');
    const sync = require('../miniprogram/utils/sync');

    store.saveProfile({ name: '同步用户', city: '武汉', planet: 'saturn' });
    store.upsertEntry({
      id: 'local_bill_sync',
      clientRef: 'local_bill_sync',
      kind: 'ledger',
      date: '2026-12-01',
      time: '12:00',
      title: '午餐',
      direction: 'expense',
      category: '餐饮',
      amountCents: 2800,
      createdAt: '2026-12-01T04:00:00.000Z',
      updatedAt: '2026-12-01T04:00:00.000Z',
      sample: false
    });
    store.upsertEntry({
      id: 'local_moment_sync',
      clientRef: 'local_moment_sync',
      kind: 'moment',
      date: '2026-12-01',
      time: '18:00',
      title: '一次同步的生活瞬间',
      note: '附件也要同步。',
      mood: 'calm',
      momentType: '散步',
      attachments: [{
        filePath: 'wxfile://river.jpg',
        type: 'image',
        size: 6
      }],
      createdAt: '2026-12-01T04:00:00.000Z',
      updatedAt: '2026-12-01T04:00:00.000Z',
      sample: false
    });

    const login = await backend.login();
    assert.ok(login.token);
    assert.equal(login.user.planet, 'saturn');

    const first = await sync.syncNow();
    assert.equal(first.uploaded, 2);
    assert.equal(store.getEntries().length, 8);
    assert.equal(store.getEntries().filter(entry => entry.sample).length, 6);
    const localBill = store.getEntries().find(entry => entry.kind === 'ledger');
    assert.ok(localBill.serverId);
    assert.equal(localBill.amountCents, 2800);
    const localMoment = store.getEntries().find(entry => entry.clientRef === 'local_moment_sync');
    assert.ok(localMoment.attachments[0].mediaId);
    assert.match(localMoment.attachments[0].filePath, /^http:/);

    const second = await sync.syncNow();
    assert.equal(second.uploaded, 0);
    const remote = await backend.entries({ kind: 'ledger' });
    assert.equal(remote.entries.length, 1);

    await backend.updateEntry(localBill.serverId, {
      amountCents: 3200,
      direction: 'expense',
      category: '餐饮',
      updatedAt: new Date(Date.now() + 1000).toISOString()
    });
    store.upsertEntry({
      ...localBill,
      amountCents: 3200,
      updatedAt: new Date(Date.now() + 2000).toISOString()
    });
    const third = await sync.syncNow();
    assert.equal(third.uploaded, 1);
    assert.equal(store.getEntries().find(entry => entry.kind === 'ledger').amountCents, 3200);

    console.log('MINIPROGRAM BACKEND SYNC PASS');
  } finally {
    await new Promise(resolve => server.close(resolve));
    closeDb();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
