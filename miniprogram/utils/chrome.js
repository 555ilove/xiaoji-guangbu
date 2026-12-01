function chromeMetrics() {
  const info = wx.getWindowInfo ? wx.getWindowInfo() : { statusBarHeight: 24, windowWidth: 375 };
  const capsule = wx.getMenuButtonBoundingClientRect && wx.getMenuButtonBoundingClientRect();
  if (capsule && capsule.height && capsule.left > 0) {
    return { top: capsule.top, height: capsule.height, right: info.windowWidth - capsule.left + 8, bottom: capsule.bottom + 8 };
  }
  const top = (info.statusBarHeight || 24) + 4;
  return { top, height: 32, right: 104, bottom: top + 40 };
}

function closeSheet() {
  wx.navigateBack({ fail() { wx.reLaunch({ url: '/pages/home/home' }); } });
}

module.exports = { chromeMetrics, closeSheet };
