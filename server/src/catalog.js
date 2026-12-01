import { config } from './config.js';

const DEMO_ITEMS = [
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
    genres: ['科幻', '冒险', '剧情'],
    runtime: '166 分钟',
    totalEpisodes: '',
    airStatus: '已上映',
    nextEpisode: '',
    nextAirAt: '',
    overview: '保罗·厄崔迪与弗雷曼人并肩作战，在复仇、预言与整个宇宙的未来之间作出选择。',
    cast: ['提莫西·查拉梅', '赞达亚', '丽贝卡·弗格森'],
    externalRating: '8.5',
    ratingSource: '演示资料',
    coverUrl: '',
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
    genres: ['奇幻', '冒险', '治愈'],
    runtime: '单集约 24 分钟',
    totalEpisodes: '28',
    airStatus: '连载中',
    nextEpisode: '25',
    nextAirAt: futureDateTime(2, 23),
    overview: '勇者一行击败魔王之后，精灵魔法使芙莉莲踏上重新理解时间与同伴的旅程。',
    cast: ['种崎敦美', '市之濑加那', '小林千晃'],
    externalRating: '9.2',
    ratingSource: '演示资料',
    coverUrl: '',
    tone: ['#6b9177', '#192b39'],
    posterMark: '旅'
  },
  {
    catalogId: 'demo-link-click',
    provider: 'demo',
    providerLabel: '演示目录',
    title: '时光代理人',
    originalTitle: '时光代理人',
    aliases: ['Link Click'],
    type: 'anime',
    format: '番剧',
    year: '2024',
    region: '中国',
    genres: ['悬疑', '奇幻', '都市'],
    runtime: '单集约 24 分钟',
    totalEpisodes: '12',
    airStatus: '连载中',
    nextEpisode: '9',
    nextAirAt: futureDateTime(4, 11),
    overview: '程小时和陆光通过照片进入过去，在改变事件与承担后果之间寻找平衡。',
    cast: ['苏尚卿', '杨天翔', '李诗萌'],
    externalRating: '8.8',
    ratingSource: '演示资料',
    coverUrl: '',
    tone: ['#315ea5', '#161c36'],
    posterMark: '时'
  }
];

function pad(value) {
  return String(value).padStart(2, '0');
}

function futureDateTime(days, hour) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function isConfigured() {
  return Boolean(config.tmdbReadToken || config.tmdbApiKey);
}

async function tmdb(pathname, params = {}) {
  const url = new URL(`${config.tmdbBaseUrl}${pathname}`);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  }
  if (!config.tmdbReadToken && config.tmdbApiKey) url.searchParams.set('api_key', config.tmdbApiKey);
  const headers = { Accept: 'application/json' };
  if (config.tmdbReadToken) headers.Authorization = `Bearer ${config.tmdbReadToken}`;
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`TMDB 请求失败：${response.status}`);
  return response.json();
}

function mediaType(row) {
  if (row.media_type === 'movie') return 'movie';
  if (row.media_type === 'tv' || row.first_air_date) {
    const animated = (row.genre_ids || []).includes(16);
    return animated && row.original_language === 'ja' ? 'anime' : 'series';
  }
  return 'movie';
}

function formatType(type) {
  return { movie: '电影', series: '剧集', anime: '番剧' }[type] || '电影';
}

function posterUrl(pathname, size = 'w500') {
  return pathname ? `https://image.tmdb.org/t/p/${size}${pathname}` : '';
}

function summarizeTmdb(row, forcedType = '') {
  const type = forcedType || mediaType(row);
  const date = row.release_date || row.first_air_date || '';
  const nextAirDate = row.next_episode_to_air?.air_date || '';
  const region = row.origin_country?.join(' / ')
    || row.production_countries?.map(country => country.name).filter(Boolean).join(' / ')
    || '';
  return {
    catalogId: `tmdb:${type}:${row.id}`,
    provider: 'tmdb',
    providerLabel: 'TMDB',
    title: row.title || row.name || row.original_title || row.original_name || '',
    originalTitle: row.original_title || row.original_name || '',
    aliases: [],
    type,
    format: formatType(type),
    year: date ? date.slice(0, 4) : '',
    region,
    genres: [],
    runtime: '',
    totalEpisodes: row.number_of_episodes ? String(row.number_of_episodes) : '',
    airStatus: row.status || '',
    nextEpisode: row.next_episode_to_air?.episode_number ? String(row.next_episode_to_air.episode_number) : '',
    nextAirAt: nextAirDate ? `${nextAirDate}T20:00` : '',
    overview: row.overview || '',
    cast: [],
    externalRating: row.vote_average ? Number(row.vote_average).toFixed(1) : '',
    ratingSource: 'TMDB',
    coverUrl: posterUrl(row.poster_path),
    tone: ['#43576b', '#141c27'],
    posterMark: (row.title || row.name || '影').slice(0, 1)
  };
}

async function tmdbDetails(type, id) {
  const requestType = type === 'movie' ? 'movie' : 'tv';
  const data = await tmdb(`/${requestType}/${id}`, {
    language: 'zh-CN',
    append_to_response: 'credits'
  });
  const item = summarizeTmdb(
    {
      ...data,
      media_type: requestType,
      genre_ids: (data.genres || []).map((genre) => genre.id)
    },
    type
  );
  item.genres = (data.genres || []).map((genre) => genre.name);
  item.cast = (data.credits?.cast || []).slice(0, 6).map((person) => person.name);
  item.runtime = type === 'movie'
    ? data.runtime ? `${data.runtime} 分钟` : ''
    : data.episode_run_time?.[0] ? `单集约 ${data.episode_run_time[0]} 分钟` : '';
  return item;
}

function filterDemo(query, type) {
  const needle = String(query || '').trim().toLowerCase();
  return DEMO_ITEMS
    .filter((item) => !type || item.type === type || (type === 'series' && item.type === 'anime'))
    .filter((item) => {
      const text = [item.title, item.originalTitle, item.format, item.year, ...(item.aliases || [])].join(' ').toLowerCase();
      return !needle || text.includes(needle);
    })
    .slice(0, 8);
}

export async function searchCatalog(query, type = '') {
  const keyword = String(query || '').trim();
  if (!keyword) return { items: [], source: 'empty' };
  if (!isConfigured()) return { items: filterDemo(keyword, type), source: 'demo' };
  const data = await tmdb('/search/multi', {
    query: keyword,
    language: 'zh-CN',
    include_adult: false,
    page: 1
  });
  const items = (data.results || [])
    .filter((row) => ['movie', 'tv'].includes(row.media_type))
    .map((row) => summarizeTmdb(row))
    .filter((item) => !type || item.type === type || (type === 'series' && item.type === 'anime'))
    .slice(0, 8);
  return { items, source: 'tmdb' };
}

export async function getCatalogItem(catalogId) {
  const demo = DEMO_ITEMS.find((item) => item.catalogId === catalogId);
  if (demo) return demo;
  const match = /^tmdb:(movie|series|anime):(\d+)$/.exec(String(catalogId || ''));
  if (!match || !isConfigured()) return null;
  return tmdbDetails(match[1], match[2]);
}
