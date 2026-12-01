const ledger = require('./ledger');
const store = require('./store');

function materializeRecurring(reference = new Date()) {
  const additions = ledger.materializeRecurring(store.getEntries(), reference);
  if (additions.length) {
    store.saveEntries([...additions, ...store.getEntries()]);
  }
  return additions;
}

module.exports = {
  materializeRecurring
};
