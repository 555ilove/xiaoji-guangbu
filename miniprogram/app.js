const config = require('./config');
const sync = require('./utils/sync');
const ledgerJobs = require('./utils/ledgerJobs');

App({
  onLaunch() {
    if (config.cloudEnv && wx.cloud) {
      wx.cloud.init({
        env: config.cloudEnv,
        traceUser: true
      });
    }
  },

  onShow() {
    ledgerJobs.materializeRecurring();
    sync.autoSync();
  },

  globalData: {
    config,
    cloudReady: Boolean(config.cloudEnv && wx.cloud)
  }
});
