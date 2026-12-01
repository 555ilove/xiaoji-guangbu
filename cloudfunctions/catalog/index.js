const https = require('https');
const crypto = require('node:crypto');
const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const CACHE_COLLECTION = 'rizhi_catalog_cache';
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

function requestJson(url, headers) {
  return new Promise((resolve, reject) => {
    const request = https.get(url, { headers }, response => {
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

exports.main = async event => {
  const query = String(event.query || event.q || event.payload?.query || '').trim();
  const cacheId = crypto
    .createHash('sha1')
    .update(`tmdb:${query.toLowerCase()}`)
    .digest('hex');
  const token = process.env.TMDB_READ_TOKEN || '';
  const apiKey = process.env.TMDB_API_KEY || '';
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

  const url = new URL('https://api.themoviedb.org/3/search/multi');
  url.searchParams.set('query', query);
  url.searchParams.set('language', 'zh-CN');
  url.searchParams.set('include_adult', 'false');
  if (!token && apiKey) url.searchParams.set('api_key', apiKey);
  const headers = {
    Accept: 'application/json',
    'User-Agent': 'rizhi-miniprogram/1.0'
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const data = await requestJson(url, headers);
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
    throw error;
  }
};
