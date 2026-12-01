Component({
  options: {
    styleIsolation: 'apply-shared'
  },

  properties: {
    kind: { type: String, value: 'moment' },
    active: {
      type: String,
      value: 'home'
    }
  },

  methods: {
    navigate(event) {
      const page = event.currentTarget.dataset.page;
      if (!page || page === this.data.active) return;
      const urls = {
        home: '/pages/home/home',
        library: '/pages/library/library'
      };
      wx.redirectTo({ url: urls[page] });
    },

    create() {
      wx.navigateTo({ url: '/pages/editor/editor?type=' + (this.data.kind || 'moment') });
    }
  }
});
