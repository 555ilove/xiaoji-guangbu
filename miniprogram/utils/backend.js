const config = require('../config');

const SESSION_KEY = config.storageKeys.session;
let loginPromise = null;

function cloudEnabled() {
  return Boolean(config.cloudEnv && wx.cloud && wx.cloud.callFunction);
}

function localDevtoolsEnabled() {
  try {
    return wx.getSystemInfoSync().platform === 'devtools';
  } catch {
    return false;
  }
}

function httpEnabled() {
  return Boolean(config.apiBase || localDevtoolsEnabled());
}

function enabled() {
  return cloudEnabled() || httpEnabled();
}

function baseUrl() {
  const base = config.apiBase || (localDevtoolsEnabled() ? 'http://127.0.0.1:3080' : '');
  return String(base).replace(/\/+$/, '');
}

function absoluteUrl(url) {
  if (!url) return '';
  const value = String(url);
  if (
    value.startsWith('cloud://')
    || value.startsWith('wxfile://')
    || /^https?:\/\//.test(value)
  ) return value;
  return baseUrl() + (value.startsWith('/') ? value : `/${value}`);
}

function session() {
  const saved = wx.getStorageSync(SESSION_KEY);
  return saved && typeof saved === 'object' ? saved : null;
}

function saveSession(value) {
  if (value) wx.setStorageSync(SESSION_KEY, value);
}

function clearSession() {
  wx.removeStorageSync(SESSION_KEY);
}

function wxLogin() {
  return new Promise((resolve, reject) => {
    wx.login({
      success(result) {
        if (result.code) resolve(result.code);
        else reject(new Error('微信登录未返回有效凭证'));
      },
      fail: reject
    });
  });
}

function cloudCall(action, payload = {}, functionName = 'api') {
  return new Promise((resolve, reject) => {
    wx.cloud.callFunction({
      name: functionName,
      data: { action, payload },
      success(response) {
        const result = response.result;
        if (!result) {
          reject(new Error('云函数没有返回数据'));
          return;
        }
        if (result.ok === false) {
          reject(new Error(result.error || '云函数处理失败'));
          return;
        }
        resolve(result.data !== undefined ? result.data : result);
      },
      fail(error) {
        reject(new Error(error.errMsg || '云函数调用失败'));
      }
    });
  });
}

function callCloudFunction(functionName, data) {
  return new Promise((resolve, reject) => {
    wx.cloud.callFunction({
      name: functionName,
      data,
      success(response) {
        const result = response.result;
        if (!result) {
          reject(new Error(`${functionName} 云函数没有返回数据`));
          return;
        }
        if (result.ok === false || result.error) {
          reject(new Error(result.error || `${functionName} 云函数处理失败`));
          return;
        }
        resolve(result);
      },
      fail(error) {
        reject(new Error(`${functionName}：${error.errMsg || '云函数调用失败'}`));
      }
    });
  });
}

function parseResponse(response) {
  const data = response.data;
  if (response.statusCode >= 200 && response.statusCode < 300) return data;
  const message = data && (data.error || data.message);
  const error = new Error(message || `服务请求失败（${response.statusCode}）`);
  error.statusCode = response.statusCode;
  throw error;
}

function requestOnce(pathname, options = {}, token = '') {
  return new Promise((resolve, reject) => {
    wx.request({
      url: absoluteUrl(pathname),
      method: options.method || 'GET',
      data: options.data,
      header: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.header || {})
      },
      success(response) {
        try {
          resolve(parseResponse(response));
        } catch (error) {
          reject(error);
        }
      },
      fail(error) {
        reject(new Error(error.errMsg || '网络连接失败'));
      }
    });
  });
}

async function login(force = false) {
  if (!enabled()) throw new Error('尚未配置云端服务');
  const existing = session();
  if (cloudEnabled() && !force && existing?.mode === 'cloud' && existing.user && existing.permissions) {
    return existing;
  }
  if (!cloudEnabled() && !force && existing?.token) return existing;
  if (loginPromise) return loginPromise;

  loginPromise = (async () => {
    const profile = wx.getStorageSync(config.storageKeys.profile) || {};
    if (cloudEnabled()) {
      const result = await cloudCall('login', {
        nickname: profile.name || '',
        planet: profile.planet || 'earth'
      });
      const value = {
        mode: 'cloud',
        user: result.user,
        permissions: result.permissions || {},
        savedAt: new Date().toISOString()
      };
      saveSession(value);
      return value;
    }

    const code = await wxLogin();
    const result = await requestOnce('/api/auth/wx-login', {
      method: 'POST',
      data: {
        code,
        nickname: profile.name || '',
        planet: profile.planet || 'earth',
        seedSamples: false
      }
    });
    if (!result || !result.token) throw new Error('后端没有返回登录凭证');
    const value = {
      token: result.token,
      user: result.user,
      mode: result.mode,
      savedAt: new Date().toISOString()
    };
    saveSession(value);
    return value;
  })();

  try {
    return await loginPromise;
  } finally {
    loginPromise = null;
  }
}

async function request(pathname, options = {}, retried = false) {
  if (!httpEnabled()) throw new Error('尚未配置后端地址');
  const current = await login();
  try {
    return await requestOnce(pathname, options, current.token);
  } catch (error) {
    if (error.statusCode === 401 && !retried) {
      clearSession();
      await login(true);
      return request(pathname, options, true);
    }
    throw error;
  }
}

function queryString(params = {}) {
  return Object.keys(params)
    .filter(key => params[key] !== undefined && params[key] !== null && params[key] !== '')
    .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`)
    .join('&');
}

function normalizeCatalogTitle(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[\s\-_:：·,，.!！?？'’"“”《》()（）[\]]/g, '');
}

function mergeCatalogItems(tmdbItems = [], bangumiItems = []) {
  const seen = new Set();
  const merged = [];
  for (const item of [...tmdbItems, ...bangumiItems]) {
    const year = String(item.year || '');
    const keys = [
      normalizeCatalogTitle(item.title),
      normalizeCatalogTitle(item.originalTitle)
    ].filter(Boolean);
    if (keys.some(key => seen.has(year ? `${key}:${year}` : key))) continue;
    for (const key of keys) seen.add(year ? `${key}:${year}` : key);
    merged.push(item);
  }
  return merged.slice(0, 10);
}

function fileExtension(filePath) {
  const match = /\.([a-zA-Z0-9]{2,5})$/.exec(String(filePath || ''));
  return match ? match[1].toLowerCase() : 'jpg';
}

function cloudUpload(filePath) {
  return new Promise((resolve, reject) => {
    const extension = fileExtension(filePath);
    const video = ['mp4', 'mov', 'webm', 'm4v', '3gp'].includes(extension);
    const cloudPath = `rizhi/${Date.now()}_${Math.random().toString(36).slice(2, 9)}.${extension}`;
    wx.cloud.uploadFile({
      cloudPath,
      filePath,
      success(response) {
        resolve({ fileId: response.fileID, video, type: video ? 'video' : 'image' });
      },
      fail(error) {
        reject(new Error(error.errMsg || '附件上传失败'));
      }
    });
  });
}

function uploadOnce(filePath, token) {
  return new Promise((resolve, reject) => {
    wx.uploadFile({
      url: absoluteUrl('/api/media/upload'),
      filePath,
      name: 'file',
      header: { Authorization: `Bearer ${token}` },
      success(response) {
        let data = response.data;
        try {
          data = typeof data === 'string' ? JSON.parse(data) : data;
        } catch (error) {
          reject(new Error('附件上传响应格式错误'));
          return;
        }
        if (response.statusCode >= 200 && response.statusCode < 300 && data.media) {
          resolve({ ...data.media, url: absoluteUrl(data.media.url) });
          return;
        }
        const uploadError = new Error(data.error || `附件上传失败（${response.statusCode}）`);
        uploadError.statusCode = response.statusCode;
        reject(uploadError);
      },
      fail(error) {
        reject(new Error(error.errMsg || '附件上传失败'));
      }
    });
  });
}

async function upload(filePath, retried = false) {
  if (cloudEnabled()) {
    const uploaded = await cloudUpload(filePath);
    const result = await cloudCall('media.register', uploaded);
    return result.media;
  }
  const current = await login();
  try {
    return await uploadOnce(filePath, current.token);
  } catch (error) {
    if (error.statusCode === 401 && !retried) {
      clearSession();
      await login(true);
      return upload(filePath, true);
    }
    throw error;
  }
}

function me() {
  return cloudEnabled() ? cloudCall('me') : request('/api/me');
}

function ledgerAccess() {
  if (!cloudEnabled()) return Promise.resolve({ ledgerAdmin: true });
  const saved = session();
  if (saved && saved.permissions && typeof saved.permissions.ledgerAdmin === 'boolean') {
    return Promise.resolve({ ledgerAdmin: saved.permissions.ledgerAdmin });
  }
  return cloudCall('permissions').then(result => {
    const permissions = { ledgerAdmin: Boolean(result.ledgerAdmin) };
    const saved = session();
    if (saved) saveSession({ ...saved, permissions });
    return permissions;
  });
}

function updateMe(patch) {
  return cloudEnabled()
    ? cloudCall('updateMe', patch)
    : request('/api/me', { method: 'PATCH', data: patch });
}

function entries(params = {}) {
  if (cloudEnabled()) return cloudCall('entries.list', params);
  const query = queryString(params);
  return request(`/api/entries${query ? `?${query}` : ''}`);
}

function stats(params = {}) {
  if (cloudEnabled()) return cloudCall('stats', params);
  const query = queryString(params);
  return request(`/api/stats${query ? `?${query}` : ''}`);
}

function createEntry(entry) {
  return cloudEnabled()
    ? cloudCall('entries.create', entry)
    : request('/api/entries', { method: 'POST', data: entry });
}

function updateEntry(id, entry) {
  return cloudEnabled()
    ? cloudCall('entries.update', { id, entry })
    : request(`/api/entries/${encodeURIComponent(id)}`, { method: 'PATCH', data: entry });
}

function removeEntry(id) {
  return cloudEnabled()
    ? cloudCall('entries.delete', { id })
    : request(`/api/entries/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

function deletedEntries() {
  return cloudEnabled()
    ? cloudCall('entries.deleted')
    : request('/api/entries/deleted');
}

function restoreEntry(id) {
  return cloudEnabled()
    ? cloudCall('entries.restore', { id })
    : request(`/api/entries/${encodeURIComponent(id)}/restore`, { method: 'POST' });
}

function clearAll() {
  return cloudEnabled()
    ? cloudCall('entries.clear')
    : request('/api/entries', { method: 'DELETE' });
}

function removeMedia(id) {
  if (cloudEnabled()) return cloudCall('media.delete', { fileId: id });
  return request(`/api/media/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

function exportBackup() {
  return cloudEnabled() ? cloudCall('backup.export') : request('/api/backup/export');
}

function importBackup(backup, mode = 'merge') {
  return cloudEnabled()
    ? cloudCall('backup.import', { backup, mode })
    : request('/api/backup/import', { method: 'POST', data: { backup, mode } });
}

function searchCatalog(query, type = '') {
  if (cloudEnabled()) {
    return Promise.allSettled([
      callCloudFunction('catalog', { query, q: query, type, skipBangumi: true }),
      callCloudFunction('bangumi', { query, q: query })
    ]).then(results => {
      const tmdbResult = results[0].status === 'fulfilled' ? results[0].value : {};
      const bangumiResult = results[1].status === 'fulfilled' ? results[1].value : {};
      const tmdbItems = Array.isArray(tmdbResult.items) ? tmdbResult.items : [];
      const bangumiItems = Array.isArray(bangumiResult.items) ? bangumiResult.items : [];
      const items = mergeCatalogItems(tmdbItems, bangumiItems);
      if (!items.length) {
        const errors = results
          .filter(result => result.status === 'rejected')
          .map(result => result.reason?.message)
          .filter(Boolean);
        if (errors.length) throw new Error(errors[0]);
      }
      return {
        items,
        source: [
          tmdbItems.length ? 'tmdb' : '',
          bangumiItems.length ? 'bangumi' : ''
        ].filter(Boolean).join('+')
      };
    });
  }
  return request(`/api/catalog/search?${queryString({ q: query, type })}`);
}

function catalogItem(id) {
  if (cloudEnabled()) {
    return String(id).startsWith('bangumi:')
      ? callCloudFunction('bangumi', { action: 'get', catalogId: id }).then(result => result.item)
      : callCloudFunction('catalog', { action: 'get', catalogId: id }).then(result => result.item || result);
  }
  return request(`/api/catalog/items/${encodeURIComponent(id)}`);
}

function catalogSchedules(ids = []) {
  const catalogIds = [...new Set(ids.filter(value => String(value).startsWith('bangumi:')))];
  if (!catalogIds.length || !cloudEnabled()) return Promise.resolve([]);
  return callCloudFunction('bangumi', {
    action: 'schedules',
    ids: catalogIds
  }).then(result => (Array.isArray(result.items) ? result.items : []));
}

function reminders(params = {}) {
  return cloudEnabled()
    ? cloudCall('reminders.upcoming', params)
    : request(`/api/reminders/upcoming?${queryString(params)}`);
}

function requestReminderSubscription() {
  if (!config.reminderTemplateId) {
    return Promise.resolve({ configured: false, accepted: false });
  }
  return new Promise((resolve, reject) => {
    wx.requestSubscribeMessage({
      tmplIds: [config.reminderTemplateId],
      success(result) {
        const accepted = result[config.reminderTemplateId] === 'accept';
        if (!accepted) {
          resolve({ configured: true, accepted: false, status: result[config.reminderTemplateId] });
          return;
        }
        const save = cloudEnabled()
          ? cloudCall('subscription.set', {
              accepted: true,
              templateId: config.reminderTemplateId
            })
          : request('/api/subscriptions/reminder', {
              method: 'POST',
              data: { accepted: true }
            });
        save.then(() => resolve({ configured: true, accepted: true }), reject);
      },
      fail: reject
    });
  });
}

module.exports = {
  enabled,
  cloudEnabled,
  absoluteUrl,
  cloudCall,
  login,
  session,
  clearSession,
  ledgerAccess,
  me,
  updateMe,
  entries,
  stats,
  createEntry,
  updateEntry,
  removeEntry,
  deletedEntries,
  restoreEntry,
  clearAll,
  upload,
  removeMedia,
  exportBackup,
  importBackup,
  searchCatalog,
  catalogItem,
  catalogSchedules,
  reminders,
  requestReminderSubscription
};
