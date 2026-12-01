const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const SOURCE_URL = process.env.BANGUMI_DATA_URL
  || 'https://cdn.jsdelivr.net/npm/bangumi-data/dist/data.json';
const OUTPUT_FILE = path.resolve(
  __dirname,
  '..',
  'cloudfunctions',
  'bangumi',
  'data',
  'schedule.json.br'
);

async function main() {
  const response = await fetch(SOURCE_URL, {
    headers: { 'User-Agent': 'XiaojiGuangbu/1.0' },
    signal: AbortSignal.timeout(60000)
  });
  if (!response.ok) {
    throw new Error(`Bangumi 日程下载失败：HTTP ${response.status}`);
  }

  const source = await response.json();
  const items = {};
  for (const item of source.items || []) {
    const bangumi = (item.sites || []).find(site => site.site === 'bangumi' && site.id);
    if (!bangumi) continue;
    items[String(bangumi.id)] = [
      item.title || '',
      item.titleTranslate && item.titleTranslate['zh-Hans']
        ? item.titleTranslate['zh-Hans'][0] || ''
        : '',
      item.begin || '',
      item.broadcast || '',
      item.end || '',
      item.type || '',
      item.officialSite || ''
    ];
  }

  const payload = {
    version: 1,
    source: 'bangumi-data',
    sourceVersion: response.headers.get('x-jsd-version') || 'latest',
    generatedAt: new Date().toISOString(),
    count: Object.keys(items).length,
    items
  };
  const raw = Buffer.from(JSON.stringify(payload));
  const compressed = zlib.brotliCompressSync(raw, {
    params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
      [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length
    }
  });
  fs.writeFileSync(OUTPUT_FILE, compressed);
  console.log(
    `Bangumi schedule updated: ${payload.count} records, `
    + `${raw.length} -> ${compressed.length} bytes`
  );
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
