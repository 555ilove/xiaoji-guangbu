const config = require('./config');
const sync = require('./utils/sync');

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
    sync.autoSync();
  },

  globalData: {
    config,
    cloudReady: Boolean(config.cloudEnv && wx.cloud)
  }
});
