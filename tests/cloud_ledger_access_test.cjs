const assert = require('node:assert/strict');
const Module = require('node:module');

const originalLoad = Module._load;
const config = {
  adminOpenids: ['admin-openid']
};

Module._load = function mockLoad(request, parent, isMain) {
  if (request === 'wx-server-sdk') {
    const database = {
      command: {},
      collection() {
        return {
          doc() {
            return {
              async get() {
                return { data: config };
              }
            };
          }
        };
      }
    };
    return {
      DYNAMIC_CURRENT_ENV: 'test-env',
      init() {},
      database() {
        return database;
      },
      getWXContext() {
        return { OPENID: 'admin-openid' };
      }
    };
  }
  return originalLoad.call(this, request, parent, isMain);
};

async function main() {
  const api = require('../cloudfunctions/api');
  assert.equal(await api.__test.ledgerAdmin('admin-openid'), true);
  assert.equal(await api.__test.ledgerAdmin('ordinary-openid'), false);

  process.env.LEDGER_ADMIN_OPENIDS = 'environment-admin';
  assert.equal(await api.__test.ledgerAdmin('environment-admin'), true);
  assert.equal(await api.__test.ledgerAdmin('ordinary-openid'), false);

  delete process.env.LEDGER_ADMIN_OPENIDS;
  config.adminOpenids = [];
  assert.equal(await api.__test.ledgerAdmin('admin-openid'), false);

  console.log('CLOUD LEDGER ACCESS PASS');
}

main()
  .catch(error => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    Module._load = originalLoad;
  });
