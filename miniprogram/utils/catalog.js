const catalog = require('../data/catalog');
const backend = require('./backend');

function demoSearch(query) {
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) return [];
  return catalog
    .filter(item => {
      const haystack = [
        item.title,
        item.originalTitle,
        item.format,
        item.year,
        ...(item.aliases || [])
      ].join(' ').toLowerCase();
      return haystack.includes(needle);
    })
    .slice(0, 6);
}

function search(query) {
  if (!backend.enabled()) return Promise.resolve(demoSearch(query));
  return backend.searchCatalog(query)
    .then(result => {
      const items = result && (result.items || result);
      return Array.isArray(items) ? items : demoSearch(query);
    })
    .catch(error => {
      console.warn('catalog search failed', error.message || error);
      return demoSearch(query);
    });
}

function find(id) {
  return catalog.find(item => item.catalogId === id) || null;
}

function detail(id) {
  const demo = find(id);
  if (!backend.enabled()) return Promise.resolve(demo);
  const catalogId = String(id || '');
  if (!catalogId.startsWith('tmdb:') && !catalogId.startsWith('bangumi:')) {
    return Promise.resolve(null);
  }
  return backend.catalogItem(catalogId).catch(() => demo);
}

module.exports = { search, find, detail, all: catalog };
