const { chromeMetrics, closeSheet } = require('../../utils/chrome');

Page({
  closeSheet,

  data: {
    chrome: chromeMetrics()
  }
});
