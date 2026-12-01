const assert = require('node:assert/strict');

const storage = new Map();
const calls = [];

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
  getSystemInfoSync() {
    return { platform: 'devtools' };
  },
  cloud: {
    callFunction(options) {
      calls.push(options);
      if (options.name === 'catalog') {
        if (options.data.action === 'get') {
          options.success({
            result: {
              item: {
                catalogId: options.data.catalogId,
                title: '沙丘',
                genres: ['科幻', '冒险'],
                runtime: '155 分钟'
              }
            }
          });
          return;
        }
        options.success({
          result: {
            source: 'demo',
            items: [{ catalogId: 'demo-frieren', title: '葬送的芙莉莲' }]
          }
        });
        return;
      }
      if (options.name === 'bangumi') {
        if (options.data.action === 'schedules') {
          options.success({
            result: {
              ok: true,
              items: options.data.ids.map(catalogId => ({
                catalogId,
                totalEpisodes: '24',
                nextEpisode: '9',
                nextAirAt: '2026-12-04T23:00'
              }))
            }
          });
          return;
        }
        if (options.data.action === 'get') {
          options.success({
            result: {
              ok: true,
              item: {
                catalogId: options.data.catalogId,
                title: '飙马野郎',
                type: 'anime',
                format: '番剧',
                totalEpisodes: '24'
              }
            }
          });
          return;
        }
        options.success({
          result: {
            ok: true,
            source: 'bangumi',
            items: [{
              catalogId: 'bangumi:anime:401',
              title: '飙马野郎',
              originalTitle: 'スティール・ボール・ラン',
              type: 'anime',
              format: '番剧',
              year: '2026',
              provider: 'bangumi',
              providerLabel: 'Bangumi'
            }]
          }
        });
        return;
      }
      const { action, payload } = options.data;
      let data;
      if (action === 'login') {
        data = {
          user: { nickname: payload.nickname || '旅人', planet: payload.planet || 'earth' },
          stats: { total: 0 }
        };
      } else if (action === 'entries.create') {
        data = { entry: { id: 'cloud_entry_1', ...payload } };
      } else if (action === 'media.register') {
        data = {
          media: {
            id: payload.fileId,
            url: payload.fileId,
            size: payload.size,
            video: payload.video
          }
        };
      } else {
        data = {};
      }
      options.success({ result: { ok: true, data } });
    },
    uploadFile(options) {
      options.success({ fileID: `cloud://demo/${options.cloudPath}` });
    }
  }
};

(async () => {
  const config = require('../miniprogram/config');
  config.cloudEnv = 'test-cloud-env';
  const backend = require('../miniprogram/utils/backend');

  assert.equal(backend.enabled(), true);
  assert.equal(backend.cloudEnabled(), true);
  const login = await backend.login();
  assert.equal(login.mode, 'cloud');

  const created = await backend.createEntry({
    kind: 'ledger',
    title: '午餐',
    direction: 'expense',
    category: '餐饮',
    amountCents: 2800
  });
  assert.equal(created.entry.id, 'cloud_entry_1');

  const uploaded = await backend.upload('wxfile://demo.jpg');
  assert.match(uploaded.id, /^cloud:\/\//);
  assert.equal(uploaded.video, false);
  assert.ok(calls.some(call => call.data.action === 'media.register'));
  const catalogResult = await backend.searchCatalog('芙莉莲');
  assert.equal(catalogResult.items[0].catalogId, 'demo-frieren');
  assert.ok(catalogResult.items.some(item => item.provider === 'bangumi'));
  const catalogDetail = await backend.catalogItem('tmdb:movie:438631');
  assert.equal(catalogDetail.title, '沙丘');
  assert.equal(catalogDetail.runtime, '155 分钟');
  const bangumiDetail = await backend.catalogItem('bangumi:anime:401');
  assert.equal(bangumiDetail.title, '飙马野郎');
  assert.equal(bangumiDetail.totalEpisodes, '24');
  const catalog = require('../miniprogram/utils/catalog');
  const catalogBangumiDetail = await catalog.detail('bangumi:anime:401');
  assert.equal(catalogBangumiDetail.title, '飙马野郎');
  const schedules = await backend.catalogSchedules(['bangumi:anime:401', 'tmdb:movie:1']);
  assert.equal(schedules.length, 1);
  assert.equal(schedules[0].nextEpisode, '9');

  console.log('MINIPROGRAM CLOUD CLIENT PASS');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
