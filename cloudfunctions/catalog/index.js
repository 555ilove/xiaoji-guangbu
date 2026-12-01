const https = require('https');
const crypto = require('node:crypto');
const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const CACHE_COLLECTION = 'rizhi_catalog_cache';
const CONFIG_COLLECTION = 'rizhi_config';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const BANGUMI_BASE_URL = 'https://api.bgm.tv';
const BANGUMI_USER_AGENT = 'XiaojiGuangbu/1.0 (https://github.com/555ilove/xiaoji-guangbu)';

const demo = [
  {
    catalogId: 'demo-dune-2',
    provider: 'demo',
    providerLabel: '演示目录',
    title: '沙丘 2',
    originalTitle: 'Dune: Part Two',
    aliases: ['沙丘2', 'Dune Part Two'],
    type: 'movie',
    format: '电影',
    year: '2024',
    region: '美国 / 加拿大',
    genres: ['科幻', '冒险'],
    runtime: '166 分钟',
    overview: '保罗·厄崔迪与弗雷曼人并肩作战。',
    cast: ['提莫西·查拉梅', '赞达亚'],
    externalRating: '8.5',
    tone: ['#9b623c', '#182d38'],
    posterMark: 'Ⅱ'
  },
  {
    catalogId: 'demo-frieren',
    provider: 'demo',
    providerLabel: '演示目录',
    title: '葬送的芙莉莲',
    originalTitle: '葬送のフリーレン',
    aliases: ['Frieren', '芙莉莲'],
    type: 'anime',
    format: '番剧',
    year: '2023',
    region: '日本',
    genres: ['奇幻', '冒险'],
    runtime: '单集约 24 分钟',
    totalEpisodes: 28,
    nextEpisode: 25,
    nextAirAt: '2026-12-01T23:00',
    overview: '勇者一行击败魔王之后，精灵魔法使芙莉莲重新理解时间与同伴。',
    cast: ['种崎敦美', '市之濑加那'],
    externalRating: '9.2',
    tone: ['#6b9177', '#192b39'],
    posterMark: '旅'
  }
];

function requestOnce(url, headers, address = '') {
  return new Promise((resolve, reject) => {
    const options = { headers };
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
    const request = https.get(url, options, response => {
      let data = '';
      response.setEncoding('utf8');
      response.on('data', chunk => { data += chunk; });
      response.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (response.statusCode < 200 || response.statusCode >= 300) {
            reject(new Error(parsed.status_message || `TMDB 请求失败：${response.statusCode}`));
            return;
          }
          resolve(parsed);
        } catch (error) {
          reject(error);
        }
      });
    });
    request.setTimeout(8000, () => request.destroy(new Error('TMDB 请求超时')));
    request.on('error', reject);
  });
}

async function requestJson(url, headers) {
  const addresses = String(process.env.TMDB_API_FALLBACK_IPS || '13.225.51.80,18.164.154.90')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean);
  let firstError = null;
  for (const address of addresses) {
    try {
      return await requestOnce(url, headers, address);
    } catch (error) {
      firstError = firstError || error;
    }
  }
  try {
    return await requestOnce(url, headers);
  } catch (error) {
    throw firstError || error;
  }
}

function requestBangumi(method, pathname, body = null, timeoutMs = 1800) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const request = https.request(
      `${BANGUMI_BASE_URL}${pathname}`,
      {
        method,
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'User-Agent': BANGUMI_USER_AGENT,
          ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {})
        }
      },
      response => {
        let data = '';
        response.setEncoding('utf8');
        response.on('data', chunk => { data += chunk; });
        response.on('end', () => {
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
    request.setTimeout(timeoutMs, () => request.destroy(new Error('Bangumi 请求超时')));
    request.on('error', reject);
    if (payload) request.write(payload);
    request.end();
  });
}

function typeOf(row) {
  if (row.media_type === 'movie') return 'movie';
  return row.original_language === 'ja' && (row.genre_ids || []).includes(16) ? 'anime' : 'series';
}

function mapItem(row) {
  const type = typeOf(row);
  const date = row.release_date || row.first_air_date || '';
  return {
    catalogId: `tmdb:${type}:${row.id}`,
    provider: 'tmdb',
    providerLabel: 'TMDB',
    title: row.title || row.name || row.original_title || row.original_name,
    originalTitle: row.original_title || row.original_name || '',
    aliases: [],
    type,
    format: { movie: '电影', series: '剧集', anime: '番剧' }[type],
    year: date.slice(0, 4),
    region: (row.origin_country || []).join(' / '),
    genres: [],
    runtime: '',
    totalEpisodes: row.number_of_episodes || '',
    nextEpisode: row.next_episode_to_air && row.next_episode_to_air.episode_number || '',
    nextAirAt: row.next_episode_to_air && row.next_episode_to_air.air_date
      ? `${row.next_episode_to_air.air_date}T20:00`
      : '',
    overview: row.overview || '',
    cast: [],
    externalRating: row.vote_average ? Number(row.vote_average).toFixed(1) : '',
    coverUrl: row.poster_path ? `https://image.tmdb.org/t/p/w500${row.poster_path}` : '',
    tone: ['#43576b', '#141c27'],
    posterMark: (row.title || row.name || '影').slice(0, 1)
  };
}

function bangumiCover(images) {
  if (!images) return '';
  return images.large || images.common || images.medium || images.small || images.grid || '';
}

function bangumiTags(row) {
  const tags = row.meta_tags || [];
  const publicTags = (row.tags || []).map(tag => tag && tag.name).filter(Boolean);
  return [...new Set([...tags, ...publicTags])].slice(0, 8);
}

function mapBangumiItem(row) {
  const date = String(row.date || '');
  const title = row.name_cn || row.name || '';
  const totalEpisodes = Number(row.eps || row.total_episodes || 0);
  return {
    catalogId: `bangumi:anime:${row.id}`,
    provider: 'bangumi',
    providerLabel: 'Bangumi',
    title,
    originalTitle: row.name || '',
    aliases: [row.name, row.name_cn].filter((value, index, list) => value && list.indexOf(value) === index),
    type: 'anime',
    format: '番剧',
    year: date.slice(0, 4),
    region: '',
    genres: bangumiTags(row).slice(0, 5),
    runtime: '',
    totalEpisodes: totalEpisodes ? String(totalEpisodes) : '',
    nextEpisode: '',
    nextAirAt: '',
    overview: String(row.summary || '').slice(0, 3000),
    cast: [],
    externalRating: row.rating && row.rating.score ? Number(row.rating.score).toFixed(1) : '',
    ratingSource: 'Bangumi',
    coverUrl: bangumiCover(row.images),
    tone: ['#597d70', '#17252b'],
    posterMark: title.slice(0, 1) || '番'
  };
}

function normalizeTitle(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[\s\-_:：·,，.!！?？'’"“”《》()（）[\]]/g, '');
}

function mergeCatalogItems(tmdbItems = [], bangumiItems = []) {
  const seen = new Set();
  const merged = [];
  for (const item of [...tmdbItems, ...bangumiItems]) {
    const keys = [
      normalizeTitle(item.title),
      normalizeTitle(item.originalTitle)
    ].filter(Boolean);
    const year = String(item.year || '');
    if (keys.some(key => seen.has(year ? `${key}:${year}` : key))) continue;
    for (const key of keys) {
      seen.add(year ? `${key}:${year}` : key);
    }
    merged.push(item);
  }
  return merged.slice(0, 10);
}

async function searchBangumi(query) {
  const data = await requestBangumi(
    'POST',
    '/v0/search/subjects?limit=6',
    {
      keyword: query,
      sort: 'match',
      filter: {
        type: [2],
        nsfw: false
      }
    },
    1800
  );
  return (data.data || []).map(mapBangumiItem);
}

async function getCredentials() {
  let readToken = process.env.TMDB_READ_TOKEN || '';
  let apiKey = process.env.TMDB_API_KEY || '';
  if (!readToken && !apiKey) {
    try {
      const credentials = await db.collection(CONFIG_COLLECTION).doc('tmdb').get();
      readToken = credentials.data?.readToken || '';
      apiKey = credentials.data?.apiKey || '';
    } catch (error) {}
  }
  return { readToken, apiKey };
}

function authenticatedUrl(pathname, credentials) {
  const url = new URL(`https://api.themoviedb.org/3${pathname}`);
  url.searchParams.set('language', 'zh-CN');
  if (!credentials.readToken && credentials.apiKey) {
    url.searchParams.set('api_key', credentials.apiKey);
  }
  return url;
}

function authHeaders(credentials) {
  const headers = {
    Accept: 'application/json',
    'User-Agent': 'rizhi-miniprogram/1.0'
  };
  if (credentials.readToken) {
    headers.Authorization = `Bearer ${credentials.readToken}`;
  }
  return headers;
}

async function getTmdbDetails(catalogId, credentials) {
  const match = /^tmdb:(movie|series|anime):(\d+)$/.exec(String(catalogId || ''));
  if (!match) return null;
  const type = match[1];
  const id = match[2];
  const requestType = type === 'movie' ? 'movie' : 'tv';
  const url = authenticatedUrl(`/${requestType}/${id}`, credentials);
  url.searchParams.set('append_to_response', 'credits');
  const row = await requestJson(url, authHeaders(credentials));
  const item = summarizeDetails(row, type);
  return { item };
}

async function getBangumiDetails(catalogId) {
  const match = /^bangumi:anime:(\d+)$/.exec(String(catalogId || ''));
  if (!match) return null;
  const id = match[1];
  const [subject, characters] = await Promise.all([
    requestBangumi('GET', `/v0/subjects/${id}`, null, 2200),
    requestBangumi('GET', `/v0/subjects/${id}/characters`, null, 2200).catch(() => [])
  ]);
  const item = mapBangumiItem(subject);
  const infobox = Object.fromEntries(
    (subject.infobox || []).map(entry => [
      entry.key,
      Array.isArray(entry.value)
        ? entry.value.map(value => value.v || value).join(' / ')
        : entry.value
    ])
  );
  item.region = infobox['地区'] || item.region;
  item.runtime = infobox['动画制作'] ? '' : item.runtime;
  const characterList = Array.isArray(characters) ? characters : (characters.data || []);
  item.cast = characterList
    .flatMap(character => character.actors || [])
    .map(actor => actor.name)
    .filter((name, index, list) => name && list.indexOf(name) === index)
    .slice(0, 6);
  item.airStatus = infobox['放送状态'] || '';
  return { item };
}

function summarizeDetails(row, type) {
  const date = row.release_date || row.first_air_date || '';
  return {
    catalogId: `tmdb:${type}:${row.id}`,
    provider: 'tmdb',
    providerLabel: 'TMDB',
    title: row.title || row.name || row.original_title || row.original_name || '',
    originalTitle: row.original_title || row.original_name || '',
    aliases: [],
    type,
    format: { movie: '电影', series: '剧集', anime: '番剧' }[type] || '电影',
    year: date ? date.slice(0, 4) : '',
    region: (row.origin_country || row.production_countries?.map(country => country.name) || [])
      .filter(Boolean)
      .join(' / '),
    genres: (row.genres || []).map(genre => genre.name),
    runtime: type === 'movie'
      ? row.runtime ? `${row.runtime} 分钟` : ''
      : row.episode_run_time?.[0] ? `单集约 ${row.episode_run_time[0]} 分钟` : '',
    totalEpisodes: row.number_of_episodes ? String(row.number_of_episodes) : '',
    airStatus: row.status || '',
    nextEpisode: row.next_episode_to_air?.episode_number
      ? String(row.next_episode_to_air.episode_number)
      : '',
    nextAirAt: row.next_episode_to_air?.air_date
      ? `${row.next_episode_to_air.air_date}T20:00`
      : '',
    overview: row.overview || '',
    cast: (row.credits?.cast || []).slice(0, 6).map(person => person.name),
    externalRating: row.vote_average ? Number(row.vote_average).toFixed(1) : '',
    ratingSource: 'TMDB',
    coverUrl: row.poster_path
      ? `https://image.tmdb.org/t/p/w500${row.poster_path}`
      : '',
    tone: ['#43576b', '#141c27'],
    posterMark: (row.title || row.name || '影').slice(0, 1)
  };
}

exports.main = async event => {
  const query = String(event.query || event.q || event.payload?.query || '').trim();
  const cacheId = crypto
    .createHash('sha1')
    .update(`catalog-v2:${query.toLowerCase()}`)
    .digest('hex');
  const credentials = await getCredentials();
  const token = credentials.readToken;
  const apiKey = credentials.apiKey;
  if (event.action === 'get' && event.catalogId) {
    if (String(event.catalogId).startsWith('bangumi:')) {
      return getBangumiDetails(event.catalogId);
    }
    if (!token && !apiKey) return { error: 'TMDB 尚未配置' };
    return getTmdbDetails(event.catalogId, credentials);
  }
  if (!query) return { source: 'empty', items: [] };
  if (!token && !apiKey) {
    const needle = query.toLowerCase();
    return {
      source: 'demo',
      items: demo.filter(item => {
        const text = [item.title, item.originalTitle, ...item.aliases].join(' ').toLowerCase();
        return !needle || text.includes(needle);
      })
    };
  }

  try {
    const cached = await db.collection(CACHE_COLLECTION).doc(cacheId).get();
    if (cached.data && cached.data.expiresAt > Date.now() && Array.isArray(cached.data.items)) {
      return {
        source: 'tmdb-cache',
        items: cached.data.items
      };
    }
  } catch (error) {}

  const url = authenticatedUrl('/search/multi', credentials);
  url.searchParams.set('query', query);
  url.searchParams.set('include_adult', 'false');

  try {
    const [tmdbResult, bangumiResult] = await Promise.allSettled([
      token || apiKey
        ? requestJson(url, authHeaders(credentials)).then(data => (
          (data.results || [])
            .filter(item => ['movie', 'tv'].includes(item.media_type))
            .map(mapItem)
            .slice(0, 8)
        ))
        : Promise.resolve([]),
      event.skipBangumi ? Promise.resolve([]) : searchBangumi(query)
    ]);
    const tmdbItems = tmdbResult.status === 'fulfilled' ? tmdbResult.value : [];
    const bangumiItems = bangumiResult.status === 'fulfilled' ? bangumiResult.value : [];
    const items = mergeCatalogItems(tmdbItems, bangumiItems);
    const providers = [
      tmdbItems.length ? 'tmdb' : '',
      bangumiItems.length ? 'bangumi' : ''
    ].filter(Boolean);
    if (!items.length) {
      throw (tmdbResult.status === 'rejected' && tmdbResult.reason)
        || (bangumiResult.status === 'rejected' && bangumiResult.reason)
        || new Error('没有找到影视资料');
    }
    try {
      await db.collection(CACHE_COLLECTION).doc(cacheId).set({
        data: {
          source: providers.join('+'),
          query,
          items,
          createdAt: Date.now(),
          expiresAt: Date.now() + CACHE_TTL_MS
        }
      });
    } catch (error) {}
    return { source: providers.join('+'), items };
  } catch (error) {
    try {
      const cached = await db.collection(CACHE_COLLECTION).doc(cacheId).get();
      if (cached.data && Array.isArray(cached.data.items)) {
        return {
          source: 'tmdb-stale-cache',
          items: cached.data.items
        };
      }
    } catch (cacheError) {}
    return {
      source: 'error',
      items: [],
      error: error.message || 'TMDB 请求失败'
    };
  }
};
