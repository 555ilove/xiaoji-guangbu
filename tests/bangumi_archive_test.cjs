const assert = require('node:assert/strict');

const bangumi = require('../cloudfunctions/bangumi');

async function main() {
  const status = await bangumi.main({ action: 'status' });
  assert.equal(status.ok, true);
  assert.equal(status.source, 'bangumi-archive');
  assert.equal(status.recordCount, 31431);
  assert.equal(status.updatedAt, '2026-11-24');

  const search = await bangumi.main({ query: '飙马野郎' });
  assert.equal(search.ok, true);
  assert.equal(search.source, 'bangumi-archive');
  assert.ok(search.items.length >= 2);
  assert.equal(search.items[0].catalogId, 'bangumi:anime:551918');
  assert.equal(search.items[0].title, '飙马野郎 JOJO的奇妙冒险 第一赛段');
  assert.equal(search.items[0].year, '2026');
  assert.equal(search.items[0].totalEpisodes, '1');
  assert.equal(search.items[0].externalRating, '7.5');
  assert.match(search.items[0].coverUrl, /^https:\/\/wsrv\.nl\//);
  assert.match(decodeURIComponent(search.items[0].coverUrl), /lain\.bgm\.tv/);
  assert.equal(search.items[0].providerLabel, 'Bangumi');

  const detail = await bangumi.main({
    action: 'get',
    catalogId: 'bangumi:anime:551918'
  });
  assert.equal(detail.ok, true);
  assert.equal(detail.source, 'bangumi-archive');
  assert.equal(detail.item.catalogId, 'bangumi:anime:551918');
  assert.match(detail.item.overview, /1890/);
  assert.match(detail.item.cast.join(' '), /木村泰大/);
  assert.equal(detail.item.sourceUrl, 'https://bgm.tv/subject/551918');

  const aliasSearch = await bangumi.main({ query: 'Steel Ball Run' });
  assert.equal(aliasSearch.ok, true);
  assert.ok(aliasSearch.items.some(item => item.catalogId === 'bangumi:anime:551918'));

  const empty = await bangumi.main({ query: '这部动画一定不存在-20261201' });
  assert.equal(empty.ok, true);
  assert.deepEqual(empty.items, []);

  console.log('BANGUMI ARCHIVE SEARCH PASS');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
