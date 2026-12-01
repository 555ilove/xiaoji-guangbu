'use strict';
(function (global) {
  let apiBase = String(global.MEDIA_CATALOG_BASE || '').replace(/\/$/, '');
  let authToken = '';
  const DEMO_DELAY = 220;

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function futureDateTime(days, hour = 20) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    date.setHours(hour, 0, 0, 0);
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  const demoItems = [
    {
      catalogId: 'demo-dune-2',
      provider: 'demo',
      providerLabel: '演示目录',
      title: '沙丘 2',
      originalTitle: 'Dune: Part Two',
      aliases: ['沙丘2', '沙丘：第二部', 'Dune Part Two'],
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
      overview: '保罗·厄崔迪与契妮及弗雷曼人并肩作战，在复仇、预言与整个宇宙的未来之间作出选择。',
      cast: ['提莫西·查拉梅', '赞达亚', '丽贝卡·弗格森', '奥斯汀·巴特勒'],
      externalRating: '8.5',
      ratingSource: 'TMDB 演示',
      tone: ['#9b623c', '#182d38'],
      posterMark: 'Ⅱ',
      coverUrl: ''
    },
    {
      catalogId: 'demo-perfect-days',
      provider: 'demo',
      providerLabel: '演示目录',
      title: '完美的日子',
      originalTitle: 'Perfect Days',
      aliases: ['Perfect Days', '東京の日々'],
      type: 'movie',
      format: '电影',
      year: '2023',
      region: '日本 / 德国',
      genres: ['剧情'],
      runtime: '124 分钟',
      totalEpisodes: '',
      airStatus: '已上映',
      nextEpisode: '',
      nextAirAt: '',
      overview: '东京公厕清洁工平山过着规律而安静的生活，在音乐、书籍与树影之间发现日常的微光。',
      cast: ['役所广司', '柄本时生', '中野有纱'],
      externalRating: '8.1',
      ratingSource: 'TMDB 演示',
      tone: ['#617f72', '#1d2830'],
      posterMark: '日',
      coverUrl: ''
    },
    {
      catalogId: 'demo-shogun',
      provider: 'demo',
      providerLabel: '演示目录',
      title: '幕府将军',
      originalTitle: 'Shōgun',
      aliases: ['Shogun', '将军'],
      type: 'series',
      format: '剧集',
      year: '2024',
      region: '美国 / 日本',
      genres: ['剧情', '历史', '战争'],
      runtime: '单集约 60 分钟',
      totalEpisodes: '10',
      airStatus: '已完结',
      nextEpisode: '',
      nextAirAt: '',
      overview: '故事发生在日本战国末期，一名英国领航员卷入两大领主之间的政治角力。',
      cast: ['真田广之', '科斯莫·贾维斯', '泽井杏奈', '浅野忠信'],
      externalRating: '8.6',
      ratingSource: 'TMDB 演示',
      tone: ['#7e3329', '#141c24'],
      posterMark: '将',
      coverUrl: ''
    },
    {
      catalogId: 'demo-frieren',
      provider: 'demo',
      providerLabel: '演示目录',
      title: '葬送的芙莉莲',
      originalTitle: '葬送のフリーレン',
      aliases: ['Frieren', "Frieren: Beyond Journey's End", '芙莉莲'],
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
      overview: '勇者一行击败魔王之后，精灵魔法使芙莉莲踏上重新理解时间、同伴与告别的旅程。',
      cast: ['种崎敦美', '市之濑加那', '小林千晃'],
      externalRating: '9.2',
      ratingSource: 'Bangumi 演示',
      tone: ['#6b9177', '#192b39'],
      posterMark: '旅',
      coverUrl: ''
    },
    {
      catalogId: 'demo-link-click',
      provider: 'demo',
      providerLabel: '演示目录',
      title: '时光代理人',
      originalTitle: '时光代理人',
      aliases: ['Link Click', '时光代理人 第二季'],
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
      ratingSource: 'Bangumi 演示',
      tone: ['#315ea5', '#161c36'],
      posterMark: '时',
      coverUrl: ''
    },
    {
      catalogId: 'demo-robot-dreams',
      provider: 'demo',
      providerLabel: '演示目录',
      title: '机器人之梦',
      originalTitle: 'Robot Dreams',
      aliases: ['Robot Dreams', '再见机器人'],
      type: 'movie',
      format: '电影',
      year: '2023',
      region: '西班牙 / 法国',
      genres: ['动画', '剧情', '音乐'],
      runtime: '102 分钟',
      totalEpisodes: '',
      airStatus: '已上映',
      nextEpisode: '',
      nextAirAt: '',
      overview: '在不会说话的纽约，一只小狗和机器人成为朋友，又在漫长错过里学会记住与告别。',
      cast: [],
      externalRating: '8.2',
      ratingSource: 'TMDB 演示',
      tone: ['#d47d55', '#202749'],
      posterMark: '梦',
      coverUrl: ''
    }
  ];

  function clone(item) {
    return JSON.parse(JSON.stringify(item));
  }

  async function request(path) {
    const headers = { Accept: 'application/json' };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    const response = await fetch(`${apiBase}${path}`, { headers });
    if (!response.ok) throw new Error(`影视目录请求失败：${response.status}`);
    return response.json();
  }

  function normalize(item) {
    return {
      catalogId: item.catalogId || item.id || '',
      provider: item.provider || 'remote',
      providerLabel: item.providerLabel || '网络资料',
      title: item.title || item.name || '',
      originalTitle: item.originalTitle || item.original_title || '',
      aliases: Array.isArray(item.aliases) ? item.aliases : [],
      type: ['movie', 'series', 'anime'].includes(item.type) ? item.type : 'movie',
      format: item.format || ({ movie: '电影', series: '剧集', anime: '番剧' }[item.type] || '电影'),
      year: String(item.year || item.releaseYear || ''),
      region: item.region || '',
      genres: Array.isArray(item.genres) ? item.genres : [],
      runtime: item.runtime || '',
      totalEpisodes: item.totalEpisodes ? String(item.totalEpisodes) : '',
      airStatus: item.airStatus || '',
      nextEpisode: item.nextEpisode ? String(item.nextEpisode) : '',
      nextAirAt: item.nextAirAt || '',
      overview: item.overview || '',
      cast: Array.isArray(item.cast) ? item.cast : [],
      externalRating: item.externalRating ? String(item.externalRating) : '',
      ratingSource: item.ratingSource || '',
      tone: Array.isArray(item.tone) && item.tone.length === 2 ? item.tone : ['#40566a', '#19212d'],
      posterMark: item.posterMark || '',
      coverUrl: item.coverUrl || item.posterUrl || ''
    };
  }

  function searchDemo(query) {
    const needle = String(query || '').trim().toLowerCase();
    if (!needle) return [];
    return demoItems.filter((item) => {
      const haystack = [
        item.title,
        item.originalTitle,
        item.format,
        item.year,
        ...item.aliases
      ].join(' ').toLowerCase();
      return haystack.includes(needle);
    }).slice(0, 6).map(clone);
  }

  async function search(query, options = {}) {
    const keyword = String(query || '').trim();
    if (!keyword) return [];
    if (apiBase) {
      try {
        const params = new URLSearchParams({ q: keyword });
        if (options.type) params.set('type', options.type);
        const data = await request(`/api/catalog/search?${params}`);
        const items = Array.isArray(data) ? data : data.items;
        return (items || []).map(normalize);
      } catch {
        // The local framework remains usable while the network provider is being connected.
      }
    }
    await new Promise((resolve) => setTimeout(resolve, DEMO_DELAY));
    return searchDemo(keyword);
  }

  async function details(catalogId) {
    if (apiBase && catalogId) {
      try {
        const data = await request(`/api/catalog/items/${encodeURIComponent(catalogId)}`);
        return normalize(data.item || data);
      } catch {}
    }
    return demoItems.find((item) => item.catalogId === catalogId) || null;
  }

  function suggestions() {
    return demoItems.slice(0, 5).map(clone);
  }

  const api = {
    search,
    details,
    suggestions,
    configure(options = {}) {
      if (options.baseUrl !== undefined) apiBase = String(options.baseUrl || '').replace(/\/$/, '');
      if (options.token !== undefined) authToken = String(options.token || '');
    }
  };
  Object.defineProperty(api, 'isRemote', {
    enumerable: true,
    get: () => Boolean(apiBase)
  });
  global.MovieCatalog = api;
})(window);
