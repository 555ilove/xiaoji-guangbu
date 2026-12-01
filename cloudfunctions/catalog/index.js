const https = require('https');
const crypto = require('node:crypto');
const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const CACHE_COLLECTION = 'rizhi_catalog_cache';
const CONFIG_COLLECTION = 'rizhi_config';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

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
    .update(`tmdb:${query.toLowerCase()}`)
    .digest('hex');
  const credentials = await getCredentials();
  const token = credentials.readToken;
  const apiKey = credentials.apiKey;
  if (event.action === 'get' && event.catalogId) {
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
    const data = await requestJson(url, authHeaders(credentials));
    const items = (data.results || [])
      .filter(item => ['movie', 'tv'].includes(item.media_type))
      .map(mapItem)
      .slice(0, 8);
    try {
      await db.collection(CACHE_COLLECTION).doc(cacheId).set({
        data: {
          source: 'tmdb',
          query,
          items,
          createdAt: Date.now(),
          expiresAt: Date.now() + CACHE_TTL_MS
        }
      });
    } catch (error) {}
    return { source: 'tmdb', items };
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
