const fs = require('fs');
const https = require('https');
const path = require('path');
const zlib = require('zlib');

const CATALOG_FILE = path.join(__dirname, 'data', 'catalog.json.br');
const DETAILS_FILE = path.join(__dirname, 'data', 'details.json.br');
const LIVE_BASE_URL = String(process.env.BANGUMI_BASE_URL || 'https://api.bgm.tv').replace(/\/+$/, '');
const USER_AGENT = 'XiaojiGuangbu/1.0 (https://github.com/555ilove/xiaoji-guangbu)';

let catalogSnapshot = null;
let detailsSnapshot = null;

const FORMAT_LABELS = {
  1: 'TV 动画',
  2: '剧场版',
  3: 'OVA',
  4: '网络动画',
  5: '特别篇',
  6: '音乐动画',
  7: '短篇动画',
  8: '动态漫画',
  9: '其他'
};

const DETAIL_FIELDS = [
  'description',
  'director',
  'production',
  'music',
  'script',
  'seriesComposition',
  'airStatus',
  'platform'
];

function loadBrotliJson(file) {
  const compressed = fs.readFileSync(file);
  return JSON.parse(zlib.brotliDecompressSync(compressed).toString('utf8'));
}

function catalogData() {
  if (!catalogSnapshot) catalogSnapshot = loadBrotliJson(CATALOG_FILE);
  return catalogSnapshot;
}

function detailsData() {
  if (!detailsSnapshot) detailsSnapshot = loadBrotliJson(DETAILS_FILE);
  return detailsSnapshot;
}

function normalizeText(value) {
  return String(value || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\-_:：·,，.!！?？'’"“”《》()（）[\]]/g, '');
}

function searchableRecord(record) {
  const aliases = String(record[11] || '').split('|').filter(Boolean);
  return {
    title: normalizeText(record[1]),
    originalTitle: normalizeText(record[2]),
    aliases: aliases.map(normalizeText),
    text: normalizeText([record[1], record[2], ...aliases].join(' '))
  };
}

function matchScore(record, normalizedQuery, tokens) {
  const searchable = searchableRecord(record);
  let score = 0;
  let titleMatched = false;

  if (searchable.title === normalizedQuery) {
    score += 1200;
    titleMatched = true;
  }
  else if (searchable.title.startsWith(normalizedQuery)) {
    score += 760;
    score += Math.max(20, 100 - searchable.title.length * 3);
    titleMatched = true;
  }
  else if (searchable.title.includes(normalizedQuery)) {
    score += 560;
    titleMatched = true;
  }

  if (searchable.originalTitle === normalizedQuery) score += 1000;
  else if (searchable.originalTitle.includes(normalizedQuery)) score += 420;

  if (!titleMatched) {
    if (searchable.aliases.some(alias => alias === normalizedQuery)) score += 900;
    else if (searchable.aliases.some(alias => alias.includes(normalizedQuery))) score += 360;
  }

  if (tokens.length > 1 && tokens.every(token => searchable.text.includes(token))) score += 260;
  if (!score) return 0;

  const ratingCount = Number(record[8] || 0);
  const popularity = Number(record[9] || 0);
  score += Math.min(160, Math.log2(popularity + 1) * 8);
  score += Math.min(80, Math.log2(ratingCount + 1) * 4);
  return score;
}

function proxyCover(url) {
  if (!url) return '';
  return `https://wsrv.nl/?url=${encodeURIComponent(url)}&w=500&h=750&fit=cover`;
}

function coverForRecord(record) {
  const cover = String(record[10] || '');
  const source = cover.startsWith('covers/')
    ? `https://tuotuogehh.github.io/anime-archive/${cover}`
    : cover;
  return proxyCover(source);
}

function mapArchiveItem(record) {
  const id = Number(record[0]);
  const originalTitle = String(record[2] || '');
  const title = String(record[1] || originalTitle || '未命名番剧');
  const aliases = String(record[11] || '')
    .split('|')
    .map(value => value.trim())
    .filter((value, index, list) => value && list.indexOf(value) === index);
  const formatLabel = FORMAT_LABELS[Number(record[5])] || '番剧';
  const totalEpisodes = Number(record[6] || 0);
  const score = Number(record[7] || 0);
  const data = catalogData();

  return {
    catalogId: `bangumi:anime:${id}`,
    provider: 'bangumi',
    providerLabel: 'Bangumi',
    title,
    originalTitle,
    aliases: [title, originalTitle, ...aliases].filter(
      (value, index, list) => value && list.indexOf(value) === index
    ),
    type: 'anime',
    format: '番剧',
    formatLabel,
    year: record[3] ? String(record[3]) : '',
    region: '日本',
    genres: Array.isArray(record[4]) ? record[4].slice(0, 8) : [],
    runtime: '',
    totalEpisodes: totalEpisodes ? String(totalEpisodes) : '',
    nextEpisode: '',
    nextAirAt: '',
    overview: '',
    cast: [],
    externalRating: score ? (score / 10).toFixed(1) : '',
    ratingSource: 'Bangumi',
    ratingCount: Number(record[8] || 0),
    popularity: Number(record[9] || 0),
    coverUrl: coverForRecord(record),
    sourceUrl: `https://bgm.tv/subject/${id}`,
    dataSource: 'Bangumi 官方归档',
    dataUpdatedAt: data.u || '',
    tone: ['#597d70', '#17252b'],
    posterMark: title.slice(0, 1) || '番'
  };
}

function archiveDetails(catalogId) {
  const match = /^bangumi:anime:(\d+)$/.exec(String(catalogId || ''));
  if (!match) return null;
  const id = Number(match[1]);
  const record = catalogData().r.find(item => Number(item[0]) === id);
  if (!record) return null;

  const item = mapArchiveItem(record);
  const values = detailsData().r[String(id)] || [];
  const detail = {};
  DETAIL_FIELDS.forEach((field, index) => {
    detail[field] = String(values[index] || '');
  });

  item.overview = detail.description;
  item.airStatus = detail.airStatus;
  item.platform = detail.platform;
  item.director = detail.director;
  item.production = detail.production;
  item.cast = [
    detail.director ? `导演 ${detail.director}` : '',
    detail.seriesComposition ? `系列构成 ${detail.seriesComposition}` : '',
    detail.music ? `音乐 ${detail.music}` : ''
  ].filter(Boolean);
  return item;
}

function searchArchive(query, limit = 8) {
  const normalizedQuery = normalizeText(query);
  if (!normalizedQuery) return [];
  const tokens = String(query || '')
    .trim()
    .split(/\s+/)
    .map(normalizeText)
    .filter(Boolean);

  return catalogData()
    .r.map(record => ({ record, score: matchScore(record, normalizedQuery, tokens) }))
    .filter(entry => entry.score > 0)
    .sort((left, right) => (
      right.score - left.score
      || Number(right.record[9] || 0) - Number(left.record[9] || 0)
      || Number(left.record[0]) - Number(right.record[0])
    ))
    .slice(0, Math.min(10, Math.max(1, Number(limit) || 8)))
    .map(entry => mapArchiveItem(entry.record));
}

function requestOnce(method, pathname, body = null, timeoutMs = 1500, address = '') {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    let settled = false;
    const options = {
      method,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'User-Agent': USER_AGENT,
        ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {})
      }
    };
    if (address) {
      options.lookup = (hostname, lookupOptions, callback) => {
        if (typeof lookupOptions === 'function') {
          callback = lookupOptions;
          lookupOptions = {};
        }
        if (lookupOptions && lookupOptions.all) {
          callback(null, [{ address, family: 4 }]);
          return;
        }
        callback(null, address, 4);
      };
    }
    const request = https.request(
      `${LIVE_BASE_URL}${pathname}`,
      options,
      response => {
        let data = '';
        response.setEncoding('utf8');
        response.on('data', chunk => { data += chunk; });
        response.on('end', () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          try {
            const parsed = data ? JSON.parse(data) : {};
            if (response.statusCode < 200 || response.statusCode >= 300) {
              reject(new Error(parsed.description || parsed.message || `Bangumi 请求失败：${response.statusCode}`));
              return;
            }
            resolve(parsed);
          } catch (error) {
            reject(error);
          }
        });
      }
    );
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      request.destroy();
      reject(new Error('Bangumi 请求超时'));
    }, timeoutMs);
    request.on('error', error => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(error);
    });
    if (payload) request.write(payload);
    request.end();
  });
}

async function requestLiveJson(method, pathname, body = null, timeoutMs = 1500) {
  const addresses = String(process.env.BANGUMI_API_FALLBACK_IPS || '')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean);
  let firstError = null;
  for (const address of addresses) {
    try {
      return await requestOnce(method, pathname, body, 900, address);
    } catch (error) {
      firstError = firstError || error;
    }
  }
  try {
    return await requestOnce(method, pathname, body, timeoutMs);
  } catch (error) {
    throw firstError || error;
  }
}

function mapLiveItem(row) {
  const title = row.name_cn || row.name || '';
  return {
    catalogId: `bangumi:anime:${row.id}`,
    provider: 'bangumi',
    providerLabel: 'Bangumi',
    title,
    originalTitle: row.name || '',
    aliases: [row.name, row.name_cn].filter((value, index, list) => value && list.indexOf(value) === index),
    type: 'anime',
    format: '番剧',
    formatLabel: '番剧',
    year: String(row.date || '').slice(0, 4),
    region: '日本',
    genres: [...(row.meta_tags || []), ...((row.tags || []).map(tag => tag && tag.name).filter(Boolean))]
      .filter((value, index, list) => value && list.indexOf(value) === index)
      .slice(0, 8),
    runtime: '',
    totalEpisodes: String(row.eps || row.total_episodes || ''),
    nextEpisode: '',
    nextAirAt: '',
    overview: String(row.summary || '').slice(0, 3000),
    cast: [],
    externalRating: row.rating && row.rating.score ? Number(row.rating.score).toFixed(1) : '',
    ratingSource: 'Bangumi',
    coverUrl: proxyCover(
      row.images && (row.images.large || row.images.common || row.images.medium)
    ),
    sourceUrl: `https://bgm.tv/subject/${row.id}`,
    dataSource: 'Bangumi 官方 API',
    tone: ['#597d70', '#17252b'],
    posterMark: title.slice(0, 1) || '番'
  };
}

async function searchLive(query) {
  const data = await requestLiveJson(
    'POST',
    '/v0/search/subjects?limit=8',
    {
      keyword: query,
      sort: 'match',
      filter: {
        type: [2],
        nsfw: false
      }
    }
  );
  return (data.data || []).map(mapLiveItem);
}

async function getLiveDetails(catalogId) {
  const match = /^bangumi:anime:(\d+)$/.exec(String(catalogId || ''));
  if (!match) return null;
  const subject = await requestLiveJson('GET', `/v0/subjects/${match[1]}`, null, 1800);
  return mapLiveItem(subject);
}

exports.main = async event => {
  try {
    const data = catalogData();
    if (event.action === 'status') {
      return {
        ok: true,
        source: 'bangumi-archive',
        recordCount: data.n,
        updatedAt: data.u,
        liveFallbackEnabled: process.env.BANGUMI_LIVE_FALLBACK === 'true'
      };
    }

    if (event.action === 'get') {
      const archived = archiveDetails(event.catalogId);
      if (archived) {
        return { ok: true, source: 'bangumi-archive', item: archived };
      }
      if (process.env.BANGUMI_LIVE_FALLBACK === 'true') {
        const live = await getLiveDetails(event.catalogId);
        if (live) return { ok: true, source: 'bangumi-live', item: live };
      }
      throw new Error('没有找到这部 Bangumi 番剧');
    }

    const query = String(event.query || event.q || '').trim();
    if (!query) return { ok: true, source: 'empty', items: [] };

    const archivedItems = searchArchive(query, event.limit);
    if (archivedItems.length) {
      return {
        ok: true,
        source: 'bangumi-archive',
        updatedAt: data.u,
        items: archivedItems
      };
    }

    if (process.env.BANGUMI_LIVE_FALLBACK === 'true') {
      const liveItems = await searchLive(query);
      return { ok: true, source: 'bangumi-live', updatedAt: data.u, items: liveItems };
    }

    return {
      ok: true,
      source: 'bangumi-archive',
      updatedAt: data.u,
      items: []
    };
  } catch (error) {
    return {
      ok: false,
      source: 'bangumi',
      items: [],
      error: error.message || 'Bangumi 请求失败'
    };
  }
};

exports.__test = {
  normalizeText,
  searchArchive,
  archiveDetails,
  mapArchiveItem
};
