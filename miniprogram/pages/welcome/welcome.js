const { createPlanetStage } = require('../../utils/planet');
const { chromeMetrics } = require('../../utils/chrome');
const store = require('../../utils/store');
const format = require('../../utils/format');
const config = require('../../config');

const planets = [
  { id: 'mercury', name: '水星', tag: '炽阳银岩', color: '#b8c0cc' },
  { id: 'venus', name: '金星', tag: '鎏金浓云', color: '#f5d287' },
  { id: 'earth', name: '地球', tag: '蔚蓝母星', color: '#4bb8ff' },
  { id: 'mars', name: '火星', tag: '赤铁峡谷', color: '#e06441' },
  { id: 'jupiter', name: '木星', tag: '红斑巨星', color: '#d99a6c' },
  { id: 'saturn', name: '土星', tag: '卡西尼环', color: '#e8d29c' },
  { id: 'uranus', name: '天王星', tag: '侧倾冰晶', color: '#8ef0e8' },
  { id: 'neptune', name: '海王星', tag: '深蓝飓风', color: '#3668ff' }
];

Page({

  data: {
    chrome: chromeMetrics(),
    planets,
    canvasReady: false,
    planetIndex: 2,
    planetId: 'earth',
    planetName: '地球',
    planetTag: '蔚蓝母星',
    greeting: '',
    dateLabel: '',
    name: '旅人',
    weather: `${config.weather.condition} · ${config.weather.temperature}°C`,
    weatherCity: config.weather.city
  },

  onLoad() {
    const now = new Date();
    const profile = store.getProfile();
    const savedIndex = planets.findIndex(item => item.id === profile.planet);
    const planetIndex = savedIndex < 0 ? 2 : savedIndex;
    this.setData({
      name: profile.name || '旅人',
      greeting: format.greeting(now),
      dateLabel: format.todayLabel(now),
      ...this.planetData(planetIndex)
    });
  },

  onReady() {
    const query = this.createSelectorQuery();
    query.select('#planet').fields({node: true, size: true});
    query.select('#starfield').fields({node: true, size: true});
    query.exec(([stage, background]) => {
      if (this.disposed || !stage || !background || !stage.node || !background.node) return;
      try {
        this.planetRenderer = createPlanetStage(stage, background, wx.getWindowInfo().pixelRatio);
        this.planetRenderer.setPlanet(this.data.planetId);
        if (this.hidden) this.planetRenderer.setActive(false);
        this.setData({ canvasReady: true });
      } catch (error) {
        if (this.planetRenderer) this.planetRenderer.setActive(false);
        this.planetRenderer = null;
        console.warn('行星画面使用静态纹理', error.message);
      }
    });
  },

  onShow() {
    this.hidden = false;
    if (this.planetRenderer) this.planetRenderer.setActive(true);
  },

  onHide() {
    this.hidden = true;
    if (this.planetRenderer) this.planetRenderer.setActive(false);
  },

  onUnload() {
    this.disposed = true;
    this.onHide();
    this.planetRenderer = null;
  },

  startDrag(event) {
    if (this.planetRenderer && event.touches[0]) this.planetRenderer.touchStart(event.touches[0]);
  },

  dragPlanet(event) {
    if (this.planetRenderer && event.touches[0]) this.planetRenderer.touchMove(event.touches[0]);
  },

  endDrag() {
    if (this.planetRenderer) this.planetRenderer.touchEnd();
  },

  planetData(index) {
    const planet = planets[index];
    if (this.planetRenderer) this.planetRenderer.setPlanet(planet.id);
    return {
      planetIndex: index,
      planetId: planet.id,
      planetName: planet.name,
      planetTag: planet.tag
    };
  },

  stepPlanet(event) {
    const delta = Number(event.currentTarget.dataset.delta) || 0;
    const next = (this.data.planetIndex + delta + planets.length) % planets.length;
    this.setData(this.planetData(next));
  },

  choosePlanet(event) {
    this.setData(this.planetData(Number(event.currentTarget.dataset.index)));
  },

  onNameInput(event) {
    this.setData({ name: event.detail.value });
  },

  enter() {
    const name = String(this.data.name || '').trim() || '旅人';
    const profile = store.getProfile();
    store.saveProfile({
      ...profile,
      name,
      planet: this.data.planetId
    });
    wx.reLaunch({ url: '/pages/home/home' });
  }
});
