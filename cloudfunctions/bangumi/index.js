const https = require('https');

const BASE_URL = (process.env.BANGUMI_BASE_URL || 'https://api.bgm.tv').replace(/\/+$/, '');
const USER_AGENT = 'XiaojiGuangbu/1.0 (https://github.com/555ilove/xiaoji-guangbu)';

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
      `${BASE_URL}${pathname}`,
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

async function requestJson(method, pathname, body = null, timeoutMs = 1500) {
  const addresses = String(
    process.env.BANGUMI_API_FALLBACK_IPS
      || '104.26.9.23,104.26.8.23,172.67.73.67'
  )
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

function coverUrl(images) {
  if (!images) return '';
  return images.large || images.common || images.medium || images.small || images.grid || '';
}

function tags(row) {
  return [...new Set([
    ...(row.meta_tags || []),
    ...((row.tags || []).map(tag => tag && tag.name).filter(Boolean))
  ])].slice(0, 8);
}

function mapItem(row) {
  const date = String(row.date || '');
  const title = row.name_cn || row.name || '';
  const episodes = Number(row.eps || row.total_episodes || 0);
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
    genres: tags(row).slice(0, 5),
    runtime: '',
    totalEpisodes: episodes ? String(episodes) : '',
    nextEpisode: '',
    nextAirAt: '',
    overview: String(row.summary || '').slice(0, 3000),
    cast: [],
    externalRating: row.rating && row.rating.score ? Number(row.rating.score).toFixed(1) : '',
    ratingSource: 'Bangumi',
    coverUrl: coverUrl(row.images),
    tone: ['#597d70', '#17252b'],
    posterMark: title.slice(0, 1) || '番'
  };
}

async function searchSubjects(query) {
  const data = await requestJson(
    'POST',
    '/v0/search/subjects?limit=6',
    {
      keyword: query,
      sort: 'match',
      filter: {
        type: [2],
        nsfw: false
      }
    }
  );
  return (data.data || []).map(mapItem);
}

async function subjectDetail(id) {
  const [subject, characters] = await Promise.all([
    requestJson('GET', `/v0/subjects/${id}`, null, 1800),
    requestJson('GET', `/v0/subjects/${id}/characters`, null, 1800).catch(() => [])
  ]);
  const item = mapItem(subject);
  const info = Object.fromEntries(
    (subject.infobox || []).map(entry => [
      entry.key,
      Array.isArray(entry.value)
        ? entry.value.map(value => value.v || value).join(' / ')
        : entry.value
    ])
  );
  const characterList = Array.isArray(characters) ? characters : (characters.data || []);
  item.region = info['地区'] || item.region;
  item.airStatus = info['放送状态'] || '';
  item.cast = characterList
    .flatMap(character => character.actors || [])
    .map(actor => actor.name)
    .filter((name, index, list) => name && list.indexOf(name) === index)
    .slice(0, 6);
  return item;
}

exports.main = async event => {
  try {
    if (event.action === 'get') {
      const match = /^bangumi:anime:(\d+)$/.exec(String(event.catalogId || ''));
      if (!match) throw new Error('Bangumi 作品编号无效');
      const item = await subjectDetail(match[1]);
      return { ok: true, item };
    }
    const query = String(event.query || event.q || '').trim();
    if (!query) return { ok: true, source: 'empty', items: [] };
    const items = await searchSubjects(query);
    return { ok: true, source: 'bangumi', items };
  } catch (error) {
    return {
      ok: false,
      source: 'bangumi',
      items: [],
      error: error.message || 'Bangumi 请求失败'
    };
  }
};
