'use strict';
(function () {
  const TEX_W = 512;
  const TEX_H = 256;
  const SPHERE_SIZE = 216;

  const SOLAR_PLANETS = [
    {
      id: 'mercury',
      order: '01',
      name: '水星',
      en: 'MERCURY',
      tag: '炽阳银岩',
      dot: '#b8c0cc',
      aura: 'rgba(195, 208, 226, 0.14)',
      nebula: [165, 178, 198],
      rimRGB: [215, 224, 238],
      rimStrength: 0.08,
      ambient: 0.025,
      terminatorSoft: 0.07,
      spinSpeed: 0.045,
      tilt: 0.04,
      oblate: 1.0,
      radiusRatio: 0.31,
      sunFlare: true,
      moons: []
    },
    {
      id: 'venus',
      order: '02',
      name: '金星',
      en: 'VENUS',
      tag: '鎏金浓云',
      dot: '#f5d287',
      aura: 'rgba(255, 210, 128, 0.34)',
      nebula: [248, 196, 108],
      rimRGB: [255, 236, 188],
      rimStrength: 0.68,
      ambient: 0.14,
      terminatorSoft: 0.34,
      spinSpeed: -0.055,
      tilt: 0.08,
      oblate: 1.0,
      radiusRatio: 0.335,
      moons: []
    },
    {
      id: 'earth',
      order: '03',
      name: '地球',
      en: 'EARTH',
      tag: '蔚蓝母星',
      dot: '#4bb8ff',
      aura: 'rgba(72, 184, 255, 0.34)',
      nebula: [76, 178, 255],
      rimRGB: [110, 206, 255],
      rimStrength: 0.72,
      ambient: 0.04,
      terminatorSoft: 0.16,
      spinSpeed: 0.095,
      tilt: -0.26,
      oblate: 0.99,
      radiusRatio: 0.34,
      hasClouds: true,
      hasOceanSpec: true,
      hasNightLights: true,
      moons: [
        { orbit: 1.56, speed: 0.52, tilt: -0.28, size: 5.0, colorA: '#edf0f5', colorB: '#7a8290', glow: 'rgba(218, 232, 252, 0.36)', phase: 0.85 }
      ]
    },
    {
      id: 'mars',
      order: '04',
      name: '火星',
      en: 'MARS',
      tag: '赤铁峡谷',
      dot: '#e06441',
      aura: 'rgba(226, 98, 62, 0.22)',
      nebula: [220, 96, 62],
      rimRGB: [255, 168, 128],
      rimStrength: 0.28,
      ambient: 0.04,
      terminatorSoft: 0.12,
      spinSpeed: 0.088,
      tilt: -0.29,
      oblate: 0.99,
      radiusRatio: 0.315,
      moons: [
        { orbit: 1.44, speed: 0.92, tilt: -0.22, size: 2.3, colorA: '#decbc0', colorB: '#6e5c52', glow: 'rgba(255, 196, 160, 0.28)', phase: 1.1 },
        { orbit: 1.66, speed: 0.48, tilt: 0.18, size: 1.7, colorA: '#d4c8c0', colorB: '#5e534c', glow: 'rgba(255, 196, 160, 0.22)', phase: 4.0 }
      ]
    },
    {
      id: 'jupiter',
      order: '05',
      name: '木星',
      en: 'JUPITER',
      tag: '红斑巨星',
      dot: '#d99a6c',
      aura: 'rgba(214, 152, 102, 0.22)',
      nebula: [212, 148, 98],
      rimRGB: [242, 212, 178],
      rimStrength: 0.26,
      ambient: 0.06,
      terminatorSoft: 0.19,
      spinSpeed: 0.16,
      tilt: -0.06,
      oblate: 0.935,
      radiusRatio: 0.365,
      moons: [
        { orbit: 1.42, speed: 0.86, tilt: -0.06, size: 2.9, colorA: '#ffe588', colorB: '#9e7226', glow: 'rgba(255, 220, 120, 0.44)', phase: 0.3 },
        { orbit: 1.58, speed: 0.56, tilt: -0.06, size: 2.5, colorA: '#eaf3fa', colorB: '#8ca2b5', glow: 'rgba(182, 222, 255, 0.38)', phase: 2.4 },
        { orbit: 1.75, speed: 0.34, tilt: -0.06, size: 3.4, colorA: '#dbd2c7', colorB: '#73685d', glow: 'rgba(220, 206, 190, 0.32)', phase: 4.9 }
      ]
    },
    {
      id: 'saturn',
      order: '06',
      name: '土星',
      en: 'SATURN',
      tag: '卡西尼环',
      dot: '#e8d29c',
      aura: 'rgba(232, 208, 150, 0.22)',
      nebula: [224, 198, 142],
      rimRGB: [248, 232, 192],
      rimStrength: 0.24,
      ambient: 0.07,
      terminatorSoft: 0.20,
      spinSpeed: 0.145,
      tilt: -0.36,
      oblate: 0.905,
      radiusRatio: 0.255,
      ringShadow: true,
      rings: {
        tilt: -0.36,
        flatness: 0.31,
        inner: 1.25,
        outer: 2.12,
        style: 'saturn'
      },
      moons: [
        { orbit: 2.16, speed: 0.42, tilt: -0.36, size: 3.6, colorA: '#ffdfa0', colorB: '#a87430', glow: 'rgba(255, 208, 128, 0.48)', phase: 1.7 }
      ]
    },
    {
      id: 'uranus',
      order: '07',
      name: '天王星',
      en: 'URANUS',
      tag: '侧倾冰晶',
      dot: '#8ef0e8',
      aura: 'rgba(132, 238, 232, 0.28)',
      nebula: [118, 224, 222],
      rimRGB: [192, 255, 250],
      rimStrength: 0.52,
      ambient: 0.10,
      terminatorSoft: 0.24,
      spinSpeed: -0.10,
      tilt: 1.38,
      oblate: 0.975,
      radiusRatio: 0.30,
      rings: {
        tilt: 1.38,
        flatness: 0.24,
        inner: 1.38,
        outer: 1.78,
        style: 'uranus'
      },
      moons: [
        { orbit: 1.88, speed: 0.50, tilt: 1.38, size: 2.4, colorA: '#e4fbfc', colorB: '#6a9ea8', glow: 'rgba(164, 245, 245, 0.40)', phase: 0.9 }
      ]
    },
    {
      id: 'neptune',
      order: '08',
      name: '海王星',
      en: 'NEPTUNE',
      tag: '深蓝飓风',
      dot: '#3668ff',
      aura: 'rgba(54, 106, 255, 0.36)',
      nebula: [56, 108, 255],
      rimRGB: [112, 168, 255],
      rimStrength: 0.62,
      ambient: 0.06,
      terminatorSoft: 0.22,
      spinSpeed: 0.135,
      tilt: -0.28,
      oblate: 0.98,
      radiusRatio: 0.32,
      rings: {
        tilt: -0.28,
        flatness: 0.26,
        inner: 1.42,
        outer: 1.62,
        style: 'neptune'
      },
      moons: [
        { orbit: 1.74, speed: -0.46, tilt: 0.42, size: 3.0, colorA: '#f5e4ec', colorB: '#856e80', glow: 'rgba(182, 198, 255, 0.42)', phase: 3.1 }
      ]
    }
  ];

  function seededRand(seed) {
    let x = seed >>> 0 || 1234567;
    return () => {
      x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
      return x / 4294967296;
    };
  }

  // Smooth tileable value noise for realistic planetary terrain & clouds
  function makeNoise(seed, gridX, gridY) {
    const rnd = seededRand(seed);
    const vals = new Float32Array(gridX * gridY);
    for (let i = 0; i < vals.length; i++) vals[i] = rnd();
    return (u, v) => {
      const fx = ((u % 1) + 1) % 1 * gridX;
      const fy = Math.max(0, Math.min(0.9999, v)) * (gridY - 1);
      const x0 = Math.floor(fx), y0 = Math.floor(fy);
      const x1 = (x0 + 1) % gridX, y1 = Math.min(gridY - 1, y0 + 1);
      const tx = fx - x0, ty = fy - y0;
      const sx = tx * tx * (3 - 2 * tx);
      const sy = ty * ty * (3 - 2 * ty);
      const a = vals[y0 * gridX + x0], b = vals[y0 * gridX + x1];
      const c = vals[y1 * gridX + x0], d = vals[y1 * gridX + x1];
      return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
    };
  }

  function makeFbm(seed) {
    const n1 = makeNoise(seed, 10, 5);
    const n2 = makeNoise(seed + 17, 22, 11);
    const n3 = makeNoise(seed + 43, 48, 24);
    const n4 = makeNoise(seed + 89, 96, 48);
    return (u, v) => n1(u, v) * 0.50 + n2(u, v) * 0.26 + n3(u, v) * 0.15 + n4(u, v) * 0.09;
  }

  // Precompute unit-sphere ray-casting lookup table once
  const sphereLUT = (() => {
    const S = SPHERE_SIZE;
    const half = S * 0.5;
    const R = half - 2;
    const maxCount = S * S;
    const pixIdx = new Int32Array(maxCount);
    const nxArr = new Float32Array(maxCount);
    const nyArr = new Float32Array(maxCount);
    const nzArr = new Float32Array(maxCount);
    const lonArr = new Float32Array(maxCount);
    const vRowArr = new Int32Array(maxCount);
    const alphaArr = new Float32Array(maxCount);
    let count = 0;

    for (let y = 0; y < S; y++) {
      const ny = (y + 0.5 - half) / R;
      for (let x = 0; x < S; x++) {
        const nx = (x + 0.5 - half) / R;
        const r2 = nx * nx + ny * ny;
        if (r2 > 1.018) continue;
        const r = Math.sqrt(r2);
        const edgeAlpha = r <= 1 ? 1 : Math.max(0, 1 - (r - 1) * R * 1.15);
        if (edgeAlpha <= 0.01) continue;
        const clampedR2 = Math.min(0.999999, r2);
        const nz = Math.sqrt(1 - clampedR2);
        const lat = Math.asin(Math.max(-1, Math.min(1, ny)));
        const lon = Math.atan2(nx, nz) / (Math.PI * 2);
        const v = Math.max(0, Math.min(TEX_H - 1, Math.floor((lat / Math.PI + 0.5) * (TEX_H - 1))));
        pixIdx[count] = (y * S + x) * 4;
        nxArr[count] = nx;
        nyArr[count] = ny;
        nzArr[count] = nz;
        lonArr[count] = lon;
        vRowArr[count] = v * TEX_W;
        alphaArr[count] = edgeAlpha;
        count++;
      }
    }
    return { S, count, pixIdx, nxArr, nyArr, nzArr, lonArr, vRowArr, alphaArr };
  })();

  // High-detail procedural equirectangular textures cached as RGBA byte arrays
  const textureCache = new Map();
  function getPlanetTextures(id) {
    if (textureCache.has(id)) return textureCache.get(id);
    const W = TEX_W, H = TEX_H;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    const wrapDraw = (fn) => { for (const ox of [-W, 0, W]) fn(ox); };
    let clouds = null;
    let nightLights = null;

    if (id === 'mercury') {
      // Airless silver-ash silicate crust with high-contrast multi-ring basins & bright ejecta rays
      const fbm = makeFbm(101);
      const img = g.createImageData(W, H);
      const d = img.data;
      for (let y = 0; y < H; y++) {
        const v = y / H;
        for (let x = 0; x < W; x++) {
          const u = x / W;
          const n = fbm(u, v);
          const ridge = Math.abs(fbm(u * 2.1 + 0.3, v * 2.1) - 0.5) * 2;
          const lum = 88 + n * 86 - ridge * 26;
          const o = (y * W + x) * 4;
          d[o] = Math.min(255, Math.max(0, lum * 0.99));
          d[o + 1] = Math.min(255, Math.max(0, lum * 0.99));
          d[o + 2] = Math.min(255, Math.max(0, lum * 1.03));
          d[o + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);

      const rnd = seededRand(109);
      // Major impact basins (Caloris-style)
      for (let i = 0; i < 6; i++) {
        const cx = rnd() * W, cy = 36 + rnd() * (H - 72), r = 16 + rnd() * 22;
        wrapDraw((ox) => {
          const gr = g.createRadialGradient(cx + ox, cy, r * 0.2, cx + ox, cy, r * 1.45);
          gr.addColorStop(0, 'rgba(66, 70, 78, 0.55)');
          gr.addColorStop(0.68, 'rgba(182, 188, 198, 0.42)');
          gr.addColorStop(1, 'rgba(130, 136, 146, 0)');
          g.fillStyle = gr;
          g.beginPath();
          g.arc(cx + ox, cy, r * 1.45, 0, Math.PI * 2);
          g.fill();
        });
      }
      // Crisp shadowed craters + bright ray craters
      for (let i = 0; i < 130; i++) {
        const cx = rnd() * W, cy = 12 + rnd() * (H - 24), r = 1.6 + Math.pow(rnd(), 2.2) * 14;
        const hasRays = i < 10 && r > 5;
        wrapDraw((ox) => {
          if (hasRays) {
            g.strokeStyle = 'rgba(232, 236, 244, 0.30)';
            g.lineWidth = 0.9;
            for (let k = 0; k < 9; k++) {
              const a = (k / 9) * Math.PI * 2 + rnd() * 0.4;
              const len = r * (2.2 + rnd() * 3.0);
              g.beginPath();
              g.moveTo(cx + ox + Math.cos(a) * r, cy + Math.sin(a) * r);
              g.lineTo(cx + ox + Math.cos(a) * len, cy + Math.sin(a) * len);
              g.stroke();
            }
          }
          g.fillStyle = 'rgba(24, 27, 34, 0.56)';
          g.beginPath();
          g.arc(cx + ox + r * 0.18, cy + r * 0.16, r, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = 'rgba(116, 122, 132, 0.72)';
          g.beginPath();
          g.arc(cx + ox, cy, r * 0.82, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = 'rgba(236, 240, 248, 0.58)';
          g.lineWidth = 1.0;
          g.beginPath();
          g.arc(cx + ox - r * 0.08, cy - r * 0.08, r * 0.92, Math.PI * 0.85, Math.PI * 1.85);
          g.stroke();
        });
      }
    } else if (id === 'venus') {
      // Luminous ivory-amber sulfuric acid cloud deck with iconic chevron/Y-wave super-rotation
      const fbm = makeFbm(202);
      const img = g.createImageData(W, H);
      const d = img.data;
      for (let y = 0; y < H; y++) {
        const v = y / H;
        const lat = (v - 0.5) * 2;
        const polarBright = Math.pow(Math.abs(lat), 2.4) * 26;
        for (let x = 0; x < W; x++) {
          const u = x / W;
          // Signature Venusian chevron wave (equator leads mid-latitudes)
          const chevronU = u + Math.abs(lat) * 0.32 + Math.sin(v * Math.PI * 5) * 0.04;
          const swirl = fbm(chevronU, v);
          const fine = fbm(chevronU * 2.4 + swirl * 0.25, v * 1.6);
          const band = Math.sin((v * 7.5 + swirl * 1.6) * Math.PI) * 0.5 + 0.5;
          const t = band * 0.45 + fine * 0.55;
          const o = (y * W + x) * 4;
          d[o] = Math.min(255, 206 + t * 44 + polarBright * 0.7);
          d[o + 1] = Math.min(255, 162 + t * 62 + polarBright * 0.9);
          d[o + 2] = Math.min(255, 96 + t * 72 + polarBright * 1.2);
          d[o + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
    } else if (id === 'earth') {
      // Photorealistic Blue Marble: deep sapphire oceans, emerald/ochre/snow continents, polar ice, separate cloud & city-light layers
      const fbm = makeFbm(303);
      const detail = makeFbm(337);
      const cloudFbm = makeFbm(389);
      const img = g.createImageData(W, H);
      const d = img.data;
      clouds = new Uint8Array(W * H);
      nightLights = new Uint8Array(W * H);

      // Macro continent basins for natural Earth-like distribution
      const hubs = [
        { u: 0.18, v: 0.34, ru: 0.14, rv: 0.15 }, // North America
        { u: 0.27, v: 0.64, ru: 0.08, rv: 0.17 }, // South America
        { u: 0.52, v: 0.32, ru: 0.18, rv: 0.14 }, // Eurasia west
        { u: 0.70, v: 0.36, ru: 0.15, rv: 0.14 }, // East Asia
        { u: 0.53, v: 0.58, ru: 0.10, rv: 0.18 }, // Africa
        { u: 0.79, v: 0.68, ru: 0.08, rv: 0.09 }  // Australia
      ];

      for (let y = 0; y < H; y++) {
        const v = y / H;
        const absLat = Math.abs(v - 0.5) * 2;
        for (let x = 0; x < W; x++) {
          const u = x / W;
          let macro = 0;
          for (let k = 0; k < hubs.length; k++) {
            const h = hubs[k];
            let du = Math.abs(u - h.u);
            if (du > 0.5) du = 1 - du;
            const dist = Math.hypot(du / h.ru, (v - h.v) / h.rv);
            if (dist < 1.35) macro = Math.max(macro, 1 - dist / 1.35);
          }
          const n = fbm(u, v);
          const det = detail(u * 2.0, v * 2.0);
          const elev = macro * 0.62 + n * 0.58 + det * 0.14 - 0.58;
          const idx = y * W + x;
          const o = idx * 4;

          // Polar ice caps
          const iceLine = 0.84 + (det - 0.5) * 0.08;
          if (absLat > iceLine) {
            d[o] = 232; d[o + 1] = 242; d[o + 2] = 250; d[o + 3] = 255;
          } else if (elev > 0.02) {
            // Landmass: lush green temperate/tropical, Sahara-like arid belt around absLat 0.22-0.46, snow peaks
            const arid = Math.max(0, 1 - Math.abs(absLat - 0.32) / 0.20) * (det * 0.85 + 0.15);
            const snow = elev > 0.36 ? Math.min(1, (elev - 0.36) * 5) : 0;
            let r = 34 + det * 36 + arid * 145;
            let gr = 92 + det * 52 + arid * 74;
            let b = 46 + det * 24 + arid * 42;
            if (snow > 0) {
              r = r * (1 - snow) + 232 * snow;
              gr = gr * (1 - snow) + 238 * snow;
              b = b * (1 - snow) + 245 * snow;
            }
            d[o] = Math.min(255, r);
            d[o + 1] = Math.min(255, gr);
            d[o + 2] = Math.min(255, b);
            d[o + 3] = 255;

            // Coastal & mid-latitude city light clusters on land
            if (elev < 0.20 && absLat > 0.10 && absLat < 0.64) {
              const cityN = detail(u * 6.5 + 0.13, v * 6.5 + 0.27);
              if (cityN > 0.72) {
                nightLights[idx] = Math.min(255, Math.floor((cityN - 0.72) * 900));
              }
            }
          } else {
            // Deep ocean with turquoise coastal shelf
            const shallow = Math.max(0, (elev + 0.08) / 0.10);
            const depth = Math.max(0, Math.min(1, -elev * 3.2));
            d[o] = Math.round(10 + shallow * 24 + (1 - depth) * 10);
            d[o + 1] = Math.round(44 + shallow * 82 + (1 - depth) * 28);
            d[o + 2] = Math.round(112 + shallow * 58 + (1 - depth) * 34);
            d[o + 3] = 255;
          }

          // Separate swirling cloud deck
          const cw = cloudFbm(u + Math.sin(v * Math.PI * 4) * 0.05, v);
          const cf = cloudFbm(u * 2.4 + cw * 0.22, v * 1.8);
          const cv = cw * 0.62 + cf * 0.38;
          clouds[idx] = cv > 0.54 ? Math.min(255, Math.floor((cv - 0.54) * 580)) : 0;
        }
      }
      g.putImageData(img, 0, 0);
    } else if (id === 'mars') {
      // Iron-oxide crimson desert, dark basalt maria, Valles Marineris canyon, bright CO2 polar caps
      const fbm = makeFbm(404);
      const fine = makeFbm(449);
      const img = g.createImageData(W, H);
      const d = img.data;
      for (let y = 0; y < H; y++) {
        const v = y / H;
        const absLat = Math.abs(v - 0.5) * 2;
        for (let x = 0; x < W; x++) {
          const u = x / W;
          const n = fbm(u, v);
          const f = fine(u * 2.2, v * 2.2);
          const basalt = n < 0.44 ? (0.44 - n) * 2.1 : 0;
          const o = (y * W + x) * 4;
          if (absLat > 0.89 + (f - 0.5) * 0.05) {
            d[o] = 246; d[o + 1] = 236; d[o + 2] = 230; d[o + 3] = 255;
          } else {
            const r = 188 + f * 48 - basalt * 98;
            const gr = 82 + f * 38 - basalt * 52;
            const b = 46 + f * 20 - basalt * 28;
            d[o] = Math.max(40, Math.min(245, r));
            d[o + 1] = Math.max(20, Math.min(180, gr));
            d[o + 2] = Math.max(14, Math.min(120, b));
            d[o + 3] = 255;
          }
        }
      }
      g.putImageData(img, 0, 0);
      // Valles Marineris equatorial rift canyon
      wrapDraw((ox) => {
        g.strokeStyle = 'rgba(54, 16, 10, 0.72)';
        g.lineWidth = 4.2;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(175 + ox, 134);
        g.bezierCurveTo(222 + ox, 124, 272 + ox, 146, 326 + ox, 131);
        g.stroke();
        // Olympus Mons caldera
        g.fillStyle = 'rgba(234, 146, 98, 0.34)';
        g.beginPath();
        g.arc(136 + ox, 106, 16, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(92, 28, 16, 0.55)';
        g.beginPath();
        g.arc(136 + ox, 106, 4.5, 0, Math.PI * 2);
        g.fill();
      });
    } else if (id === 'jupiter') {
      // High-contrast Juno-style belts: slate-blue poles, ivory zones, deep rust/umber bands, turbulent eddies & Great Red Spot
      const fbm = makeFbm(505);
      const palette = [
        [0.00, [88, 102, 118]],  // Polar Juno slate-blue
        [0.10, [142, 126, 112]],
        [0.18, [228, 210, 186]],
        [0.26, [164, 98, 62]],   // North Equatorial Belt
        [0.35, [242, 228, 206]],
        [0.44, [186, 118, 72]],
        [0.52, [246, 236, 218]], // Equatorial Zone
        [0.61, [168, 86, 52]],   // South Equatorial Belt
        [0.70, [232, 214, 190]],
        [0.79, [138, 88, 58]],
        [0.89, [172, 152, 134]],
        [1.00, [78, 92, 110]]
      ];
      const sampleBand = (v) => {
        for (let i = 0; i < palette.length - 1; i++) {
          const [s0, c0] = palette[i], [s1, c1] = palette[i + 1];
          if (v >= s0 && v <= s1) {
            const t = (v - s0) / (s1 - s0);
            return [c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t, c0[2] + (c1[2] - c0[2]) * t];
          }
        }
        return palette[palette.length - 1][1];
      };
      const img = g.createImageData(W, H);
      const d = img.data;
      for (let y = 0; y < H; y++) {
        const v = y / H;
        for (let x = 0; x < W; x++) {
          const u = x / W;
          const turb = (fbm(u * 2.2, v * 3.0) - 0.5) * 0.065;
          const wave = Math.sin(u * Math.PI * 12 + v * 22) * 0.009;
          const vv = Math.max(0, Math.min(1, v + turb + wave));
          const [r, gr, b] = sampleBand(vv);
          const streak = (fbm(u * 4.5, v * 1.4) - 0.5) * 24;
          const o = (y * W + x) * 4;
          d[o] = Math.max(0, Math.min(255, r + streak));
          d[o + 1] = Math.max(0, Math.min(255, gr + streak * 0.85));
          d[o + 2] = Math.max(0, Math.min(255, b + streak * 0.7));
          d[o + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);

      // Iconic Great Red Spot + white storm ovals
      wrapDraw((ox) => {
        g.save();
        g.translate(256 + ox, 158);
        g.fillStyle = 'rgba(248, 234, 214, 0.72)';
        g.beginPath();
        g.ellipse(0, 0, 35, 18.5, 0, 0, Math.PI * 2);
        g.fill();
        const spot = g.createRadialGradient(-4, -2, 2, 0, 0, 29);
        spot.addColorStop(0, '#ee784c');
        spot.addColorStop(0.52, '#c43e22');
        spot.addColorStop(0.86, '#962c18');
        spot.addColorStop(1, 'rgba(130, 44, 24, 0.5)');
        g.fillStyle = spot;
        g.beginPath();
        g.ellipse(0, 0, 29, 14.5, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(255, 206, 168, 0.52)';
        g.lineWidth = 1.6;
        g.beginPath();
        g.ellipse(0, 0, 17, 7.5, 0.08, 0.2, Math.PI * 1.7);
        g.stroke();
        g.restore();

        // Secondary white oval storms
        [[148, 176, 9, 5], [344, 172, 8, 4.5], [192, 96, 10, 5]].forEach(([sx, sy, rx, ry]) => {
          g.fillStyle = 'rgba(248, 240, 226, 0.65)';
          g.beginPath();
          g.ellipse(sx + ox, sy, rx, ry, 0, 0, Math.PI * 2);
          g.fill();
        });
      });
    } else if (id === 'saturn') {
      // Silky, muted champagne-gold & olive-polar atmospheric bands (much smoother than Jupiter)
      const fbm = makeFbm(606);
      const bands = [
        [0.00, [118, 128, 118]], // Subtle polar hexagon tint
        [0.14, [186, 172, 138]],
        [0.28, [224, 206, 164]],
        [0.44, [244, 228, 186]],
        [0.58, [218, 198, 152]],
        [0.74, [196, 176, 134]],
        [0.88, [212, 196, 156]],
        [1.00, [132, 128, 112]]
      ];
      const sample = (v) => {
        for (let i = 0; i < bands.length - 1; i++) {
          const [s0, c0] = bands[i], [s1, c1] = bands[i + 1];
          if (v >= s0 && v <= s1) {
            const t = (v - s0) / (s1 - s0);
            return [c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t, c0[2] + (c1[2] - c0[2]) * t];
          }
        }
        return bands[bands.length - 1][1];
      };
      const img = g.createImageData(W, H);
      const d = img.data;
      for (let y = 0; y < H; y++) {
        const v = y / H;
        for (let x = 0; x < W; x++) {
          const u = x / W;
          const [r, gr, b] = sample(v);
          const haze = (fbm(u * 1.6, v * 2.0) - 0.5) * 10;
          const fineBand = Math.sin(v * Math.PI * 26) * 4;
          const o = (y * W + x) * 4;
          d[o] = Math.max(0, Math.min(255, r + haze + fineBand));
          d[o + 1] = Math.max(0, Math.min(255, gr + haze + fineBand));
          d[o + 2] = Math.max(0, Math.min(255, b + haze * 0.8 + fineBand));
          d[o + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
    } else if (id === 'uranus') {
      // Pale seafoam-mint glacial ice giant with bright seasonal polar hood
      const fbm = makeFbm(707);
      const img = g.createImageData(W, H);
      const d = img.data;
      for (let y = 0; y < H; y++) {
        const v = y / H;
        const northHood = Math.max(0, 1 - v / 0.34);
        for (let x = 0; x < W; x++) {
          const u = x / W;
          const mist = (fbm(u, v) - 0.5) * 12;
          const band = Math.sin(v * Math.PI * 10) * 5;
          const o = (y * W + x) * 4;
          d[o] = Math.min(255, 134 + northHood * 74 + mist + band);
          d[o + 1] = Math.min(255, 224 + northHood * 24 + mist + band);
          d[o + 2] = Math.min(255, 222 + northHood * 26 + mist + band);
          d[o + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
    } else if (id === 'neptune') {
      // Intense royal cobalt-indigo supersonic ice giant with Great Dark Spot & icy methane cirrus streaks
      const fbm = makeFbm(808);
      const img = g.createImageData(W, H);
      const d = img.data;
      for (let y = 0; y < H; y++) {
        const v = y / H;
        for (let x = 0; x < W; x++) {
          const u = x / W;
          const turb = fbm(u * 2.0, v * 2.2);
          const band = Math.sin(v * Math.PI * 14 + turb * 1.4) * 16;
          const o = (y * W + x) * 4;
          d[o] = Math.max(8, Math.min(255, 24 + turb * 28 + band * 0.5));
          d[o + 1] = Math.max(24, Math.min(255, 74 + turb * 56 + band * 0.9));
          d[o + 2] = Math.max(96, Math.min(255, 194 + turb * 46 + band));
          d[o + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
      const rnd = seededRand(819);
      // Great Dark Spot with bright companion cloud
      wrapDraw((ox) => {
        const spot = g.createRadialGradient(224 + ox, 148, 3, 224 + ox, 148, 28);
        spot.addColorStop(0, 'rgba(8, 18, 76, 0.86)');
        spot.addColorStop(0.68, 'rgba(14, 34, 118, 0.62)');
        spot.addColorStop(1, 'rgba(24, 62, 168, 0)');
        g.fillStyle = spot;
        g.beginPath();
        g.ellipse(224 + ox, 148, 29, 15, -0.05, 0, Math.PI * 2);
        g.fill();
        // Bright white companion cirrus right beside dark spot
        g.strokeStyle = 'rgba(232, 246, 255, 0.85)';
        g.lineWidth = 2.6;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(206 + ox, 162);
        g.quadraticCurveTo(232 + ox, 166, 254 + ox, 159);
        g.stroke();
      });
      // Supersonic high-altitude methane cirrus streaks
      for (let i = 0; i < 20; i++) {
        const sx = rnd() * W, sy = 28 + rnd() * (H - 56), len = 18 + rnd() * 54;
        wrapDraw((ox) => {
          g.strokeStyle = `rgba(218, 242, 255, ${(0.35 + rnd() * 0.45).toFixed(2)})`;
          g.lineWidth = 1.1 + rnd() * 1.8;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(sx + ox, sy);
          g.lineTo(sx + ox + len, sy + (rnd() - 0.5) * 3);
          g.stroke();
        });
      }
    }

    const entry = {
      albedo: g.getImageData(0, 0, W, H).data,
      clouds,
      nightLights
    };
    textureCache.set(id, entry);
    return entry;
  }

  function createPlanetStage(canvas, bgCanvas) {
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    const bgCtx = bgCanvas ? bgCanvas.getContext('2d') : null;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

    // Offscreen 3D sphere rasterizer buffer
    const sphereCanvas = document.createElement('canvas');
    sphereCanvas.width = SPHERE_SIZE;
    sphereCanvas.height = SPHERE_SIZE;
    const sphereCtx = sphereCanvas.getContext('2d');
    const sphereImg = sphereCtx.createImageData(SPHERE_SIZE, SPHERE_SIZE);
    const sphereBuf = sphereImg.data;

    let currentPlanet = SOLAR_PLANETS[2]; // Default: Earth
    let active = true;
    let rafId = 0;
    let lastTs = 0;
    let time = 0;
    let dragX = 0, dragY = 0, targetDragX = 0, targetDragY = 0;
    let velSpin = 0;
    let warp = 0;
    let dragging = false;
    let lastPtrX = 0, lastPtrY = 0;
    let w = 280, h = 280, dpr = 1;
    let bgW = 390, bgH = 844;
    let bgStars = [];
    let meteors = [];
    let ringDust = [];

    function buildDust() {
      const rnd = seededRand(9091);
      ringDust = [];
      for (let i = 0; i < 150; i++) {
        ringDust.push({
          a: rnd() * Math.PI * 2,
          r: rnd(),
          speed: 0.12 + rnd() * 0.20,
          size: 0.55 + rnd() * 1.2,
          alpha: 0.20 + rnd() * 0.55
        });
      }
    }

    function buildStarfield() {
      const rnd = seededRand(4242);
      const count = bgW > 760 ? 150 : 96;
      bgStars = [];
      for (let i = 0; i < count; i++) {
        bgStars.push({
          x: rnd() * bgW,
          y: rnd() * bgH,
          r: 0.45 + rnd() * 1.35,
          alpha: 0.18 + rnd() * 0.70,
          phase: rnd() * Math.PI * 2,
          speed: 0.6 + rnd() * 1.6,
          tint: i % 7 === 0
        });
      }
      meteors = [
        { x: bgW * 0.78, y: bgH * 0.12, vx: -240, vy: 110, life: 0, delay: 2.4 },
        { x: bgW * 0.35, y: bgH * 0.08, vx: 210, vy: 120, life: 0, delay: 6.8 }
      ];
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      w = Math.max(200, Math.round(rect.width || 256));
      h = Math.max(200, Math.round(rect.height || 256));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (bgCanvas && bgCtx) {
        const br = bgCanvas.getBoundingClientRect();
        bgW = Math.max(320, Math.round(br.width || window.innerWidth));
        bgH = Math.max(480, Math.round(br.height || window.innerHeight));
        bgCanvas.width = Math.round(bgW * dpr);
        bgCanvas.height = Math.round(bgH * dpr);
        bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        buildStarfield();
      }
    }

    function drawStarfield(t, dt, planet) {
      if (!bgCtx) return;
      bgCtx.clearRect(0, 0, bgW, bgH);
      const [nr, ng, nb] = planet.nebula;

      const neb = bgCtx.createRadialGradient(bgW * 0.5, bgH * 0.34, 12, bgW * 0.5, bgH * 0.34, Math.max(bgW, bgH) * 0.52);
      neb.addColorStop(0, `rgba(${nr}, ${ng}, ${nb}, 0.18)`);
      neb.addColorStop(0.45, `rgba(${nr}, ${ng}, ${nb}, 0.045)`);
      neb.addColorStop(1, 'rgba(0, 0, 0, 0)');
      bgCtx.fillStyle = neb;
      bgCtx.fillRect(0, 0, bgW, bgH);

      for (let i = 0; i < bgStars.length; i++) {
        const s = bgStars[i];
        const tw = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
        const a = s.alpha * tw;
        bgCtx.beginPath();
        bgCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        bgCtx.fillStyle = s.tint
          ? `rgba(${nr}, ${ng}, ${nb}, ${a.toFixed(3)})`
          : `rgba(244, 248, 255, ${a.toFixed(3)})`;
        bgCtx.fill();
      }

      if (!reducedMotion.matches) {
        for (let i = 0; i < meteors.length; i++) {
          const m = meteors[i];
          m.delay -= dt;
          if (m.delay <= 0) {
            m.life += dt;
            const p = m.life / 0.65;
            if (p >= 1) {
              m.life = 0;
              m.delay = 5.0 + Math.random() * 6.0;
              m.x = bgW * (0.2 + Math.random() * 0.7);
              m.y = bgH * (0.06 + Math.random() * 0.24);
            } else {
              const mx = m.x + m.vx * m.life;
              const my = m.y + m.vy * m.life;
              const tx = mx - m.vx * 0.14;
              const ty = my - m.vy * 0.14;
              const alpha = Math.sin(p * Math.PI) * 0.72;
              const grad = bgCtx.createLinearGradient(mx, my, tx, ty);
              grad.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
              grad.addColorStop(0.4, `rgba(${nr}, ${ng}, ${nb}, ${(alpha * 0.5).toFixed(3)})`);
              grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
              bgCtx.strokeStyle = grad;
              bgCtx.lineWidth = 1.5;
              bgCtx.beginPath();
              bgCtx.moveTo(mx, my);
              bgCtx.lineTo(tx, ty);
              bgCtx.stroke();
            }
          }
        }
      }
    }

    // True 3D spherical projection rasterizer
    function renderSphereBuffer(planet, t, tiltAngle) {
      const tex = getPlanetTextures(planet.id);
      const albedo = tex.albedo;
      const clouds = tex.clouds;
      const lights = tex.nightLights;
      const { count, pixIdx, nxArr, nyArr, nzArr, lonArr, vRowArr, alphaArr } = sphereLUT;

      // World-space sunlight from upper-left-front, counter-rotated into planet's tilted local space
      const wLx = -0.66 + dragX * 0.14;
      const wLy = -0.44 + dragY * 0.14;
      const wLz = 0.61;
      const invLen = 1 / Math.hypot(wLx, wLy, wLz);
      const nlx0 = wLx * invLen, nly0 = wLy * invLen, nlz = wLz * invLen;
      const cosT = Math.cos(-tiltAngle), sinT = Math.sin(-tiltAngle);
      const lx = nlx0 * cosT - nly0 * sinT;
      const ly = nlx0 * sinT + nly0 * cosT;

      // Half-vector for ocean specular glint
      const hx0 = lx, hy0 = ly, hz0 = nlz + 1;
      const hInv = 1 / Math.hypot(hx0, hy0, hz0);
      const hx = hx0 * hInv, hy = hy0 * hInv, hz = hz0 * hInv;

      const spin = ((t * planet.spinSpeed * 0.45 + dragX * 0.32) % 1 + 1) % 1;
      const cloudSpin = ((t * planet.spinSpeed * 0.58 + dragX * 0.34 + 0.18) % 1 + 1) % 1;
      const soft = planet.terminatorSoft;
      const amb = planet.ambient;
      const [rr, rg, rb] = planet.rimRGB;
      const rimStr = planet.rimStrength;
      const isEarth = planet.id === 'earth';
      const hasRingShadow = Boolean(planet.ringShadow);

      for (let i = 0; i < count; i++) {
        const nx = nxArr[i], ny = nyArr[i], nz = nzArr[i];
        let u = lonArr[i] + spin;
        u = u - Math.floor(u);
        const tx = (u * TEX_W) | 0;
        const tIdx = vRowArr[i] + tx;
        const to = tIdx * 4;

        let cr = albedo[to];
        let cg = albedo[to + 1];
        let cb = albedo[to + 2];

        // Lambertian lighting with planet-specific atmospheric twilight wrap
        const ndotl = nx * lx + ny * ly + nz * nlz;
        let diff = (ndotl + soft) / (1 + soft);
        if (diff < 0) diff = 0;
        diff = Math.pow(diff, 0.92);
        let light = amb + (1 - amb) * diff;

        // Saturn's curved ring shadow across the sunlit hemisphere
        if (hasRingShadow && ny > 0.10 && ny < 0.34 && ndotl > -0.05) {
          const shBand = Math.sin(((ny - 0.10) / 0.24) * Math.PI);
          light *= 1 - shBand * 0.48;
        }

        let outR = cr * light;
        let outG = cg * light;
        let outB = cb * light;

        if (isEarth) {
          // Ocean-only sunlit specular glint
          if (ndotl > 0 && cb > cg + 16 && cb > cr + 28) {
            const ndoth = nx * hx + ny * hy + nz * hz;
            if (ndoth > 0) {
              const spec = Math.pow(ndoth, 28) * 145;
              outR += spec;
              outG += spec * 0.96;
              outB += spec * 0.90;
            }
          }
          // Warm golden city lights on the dark night side
          if (ndotl < 0.08 && lights) {
            const nl = lights[tIdx];
            if (nl > 0) {
              const nightMask = Math.min(1, (0.08 - ndotl) / 0.24);
              const glow = (nl / 255) * nightMask * 1.15;
              outR += 255 * glow;
              outG += 196 * glow;
              outB += 108 * glow;
            }
          }
          // Independent drifting cloud layer
          if (clouds) {
            let cu = lonArr[i] + cloudSpin;
            cu = cu - Math.floor(cu);
            const cVal = clouds[vRowArr[i] + ((cu * TEX_W) | 0)];
            if (cVal > 0) {
              const ca = (cVal / 255) * 0.86;
              const cl = Math.min(1.06, 0.05 + diff * 1.02);
              outR = outR * (1 - ca) + 248 * cl * ca;
              outG = outG * (1 - ca) + 252 * cl * ca;
              outB = outB * (1 - ca) + 255 * cl * ca;
            }
          }
        }

        // Atmospheric Rayleigh Fresnel scattering concentrated on the sunlit limb
        if (rimStr > 0.01) {
          const fresnel = Math.pow(1 - nz, 3.1) * rimStr * (0.14 + 0.86 * diff);
          outR += rr * fresnel;
          outG += rg * fresnel;
          outB += rb * fresnel;
        }

        const po = pixIdx[i];
        sphereBuf[po] = outR > 255 ? 255 : outR < 0 ? 0 : outR;
        sphereBuf[po + 1] = outG > 255 ? 255 : outG < 0 ? 0 : outG;
        sphereBuf[po + 2] = outB > 255 ? 255 : outB < 0 ? 0 : outB;
        sphereBuf[po + 3] = (alphaArr[i] * 255) | 0;
      }

      sphereCtx.putImageData(sphereImg, 0, 0);
    }

    function drawRings(cx, cy, R, planet, front, t) {
      if (!planet.rings) return;
      const cfg = planet.rings;
      const tilt = cfg.tilt + dragY * 0.18;
      const startA = front ? 0 : Math.PI;
      const endA = front ? Math.PI : Math.PI * 2;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);

      if (cfg.style === 'saturn') {
        // Multi-band photorealistic C, B, Cassini Division, A & F rings
        const bands = [
          { r: 1.31, w: 4.5, col: 'rgba(164, 146, 118, 0.20)' },
          { r: 1.44, w: 9.0, col: 'rgba(232, 210, 168, 0.64)' },
          { r: 1.56, w: 10.5, col: 'rgba(248, 232, 194, 0.78)' },
          { r: 1.67, w: 4.2, col: 'rgba(206, 184, 144, 0.50)' },
          // Dark Cassini Division gap around 1.74
          { r: 1.85, w: 9.5, col: 'rgba(224, 202, 162, 0.56)' },
          { r: 1.98, w: 3.6, col: 'rgba(204, 184, 148, 0.42)' },
          { r: 2.08, w: 1.2, col: 'rgba(255, 246, 224, 0.36)' }
        ];
        bands.forEach((b) => {
          ctx.beginPath();
          ctx.ellipse(0, 0, R * b.r, R * b.r * cfg.flatness, 0, startA, endA);
          ctx.strokeStyle = b.col;
          ctx.lineWidth = b.w * (front ? 1 : 0.88);
          ctx.stroke();
        });
      } else if (cfg.style === 'uranus') {
        // Razor-thin translucent vertical ice rings
        const bands = [
          { r: 1.42, w: 1.0, col: 'rgba(190, 250, 248, 0.36)' },
          { r: 1.56, w: 1.8, col: 'rgba(162, 244, 242, 0.56)' },
          { r: 1.70, w: 0.9, col: 'rgba(220, 255, 252, 0.42)' }
        ];
        bands.forEach((b) => {
          ctx.beginPath();
          ctx.ellipse(0, 0, R * b.r, R * b.r * cfg.flatness, 0, startA, endA);
          ctx.strokeStyle = b.col;
          ctx.lineWidth = b.w;
          ctx.stroke();
        });
      } else {
        ctx.beginPath();
        ctx.ellipse(0, 0, R * 1.52, R * 1.52 * cfg.flatness, 0, startA, endA);
        ctx.strokeStyle = 'rgba(128, 178, 255, 0.26)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      const [nr, ng, nb] = planet.nebula;
      for (let i = 0; i < ringDust.length; i++) {
        const p = ringDust[i];
        const a = p.a + t * p.speed + dragX * 0.8;
        const sinA = Math.sin(a);
        if (front ? sinA < 0 : sinA >= 0) continue;
        const rr = cfg.inner + p.r * (cfg.outer - cfg.inner);
        if (cfg.style === 'saturn' && rr > 1.71 && rr < 1.78) continue;
        const px = Math.cos(a) * R * rr;
        const py = sinA * R * rr * cfg.flatness;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${nr}, ${ng}, ${nb}, ${(p.alpha * (front ? 0.72 : 0.34)).toFixed(3)})`;
        ctx.fill();
      }

      ctx.restore();
    }

    function drawMoons(cx, cy, R, planet, front, t) {
      if (!planet.moons || !planet.moons.length) return;
      for (let i = 0; i < planet.moons.length; i++) {
        const m = planet.moons[i];
        const a = m.phase + t * m.speed;
        const sinA = Math.sin(a);
        const isFront = sinA >= 0;
        if (isFront !== front) continue;
        const tilt = m.tilt + dragY * 0.16;
        const x0 = Math.cos(a) * R * m.orbit;
        const y0 = sinA * R * m.orbit * 0.32;
        const sx = cx + x0 * Math.cos(tilt) - y0 * Math.sin(tilt);
        const sy = cy + x0 * Math.sin(tilt) + y0 * Math.cos(tilt);
        const mr = m.size * (isFront ? 1.05 : 0.78);

        const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, mr * 2.8);
        glow.addColorStop(0, m.glow);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(sx, sy, mr * 2.8, 0, Math.PI * 2);
        ctx.fill();

        const mg = ctx.createRadialGradient(sx - mr * 0.38, sy - mr * 0.38, mr * 0.1, sx, sy, mr);
        mg.addColorStop(0, m.colorA);
        mg.addColorStop(0.65, m.colorB);
        mg.addColorStop(1, '#121620');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(sx, sy, mr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawPlanet(t, dt) {
      const planet = currentPlanet;
      drawStarfield(t, dt, planet);
      ctx.clearRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.5;
      const breath = 1 + Math.sin(t * 1.2) * 0.008 + warp * 0.06;
      const R = Math.min(w, h) * planet.radiusRatio * breath;
      const tilt = planet.tilt + dragY * 0.16;

      // Subtle volumetric atmospheric halo (proportional to planet's real atmosphere)
      const auraR = R * (planet.id === 'mercury' ? 1.42 : 1.78);
      const aura = ctx.createRadialGradient(cx - R * 0.18, cy - R * 0.16, R * 0.85, cx, cy, auraR);
      aura.addColorStop(0, planet.aura);
      aura.addColorStop(0.55, 'rgba(140, 200, 255, 0.03)');
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
      ctx.fill();

      // Subtle solar corona glare on Mercury's sunlit limb (closest to the Sun)
      if (planet.sunFlare) {
        const fx = cx - R * 0.78, fy = cy - R * 0.68;
        const flare = ctx.createRadialGradient(fx, fy, 1, fx, fy, R * 0.85);
        flare.addColorStop(0, 'rgba(255, 252, 240, 0.52)');
        flare.addColorStop(0.28, 'rgba(255, 224, 178, 0.16)');
        flare.addColorStop(1, 'rgba(255, 224, 178, 0)');
        ctx.fillStyle = flare;
        ctx.beginPath();
        ctx.arc(fx, fy, R * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft transition ripple on planet switch
      if (warp > 0.02) {
        const [rr, rg, rb] = planet.rimRGB;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, R * (1.04 + (1 - warp) * 0.62), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${rr}, ${rg}, ${rb}, ${(warp * 0.45).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }

      // Back half of moons & rings
      drawMoons(cx, cy, R, planet, false, t);
      drawRings(cx, cy, R, planet, false, t);

      // Render true 3D sphere into buffer and draw with axial tilt & oblateness
      renderSphereBuffer(planet, t, tilt);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);
      ctx.scale(1, planet.oblate || 1);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(sphereCanvas, -R, -R, R * 2, R * 2);
      ctx.restore();

      // Front half of rings & moons
      drawRings(cx, cy, R, planet, true, t);
      drawMoons(cx, cy, R, planet, true, t);
    }

    function frame(ts) {
      if (!active) return;
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      if (!reducedMotion.matches) {
        time += dt + velSpin;
        velSpin *= 0.92;
        warp *= 0.88;
        dragX += (targetDragX - dragX) * 0.1;
        dragY += (targetDragY - dragY) * 0.1;
      }
      drawPlanet(time, dt);
      rafId = requestAnimationFrame(frame);
    }

    function start() {
      if (rafId) cancelAnimationFrame(rafId);
      active = true;
      lastTs = 0;
      rafId = requestAnimationFrame(frame);
    }

    function stop() {
      active = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    function onPointerDown(e) {
      dragging = true;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
    }
    function onPointerMove(e) {
      const rect = canvas.getBoundingClientRect();
      if (dragging) {
        const dx = e.clientX - lastPtrX;
        const dy = e.clientY - lastPtrY;
        lastPtrX = e.clientX;
        lastPtrY = e.clientY;
        velSpin = Math.max(-0.14, Math.min(0.14, dx * 0.0032));
        targetDragX = Math.max(-1.4, Math.min(1.4, targetDragX + (dx / rect.width) * 1.6));
        targetDragY = Math.max(-0.6, Math.min(0.6, targetDragY + (dy / rect.height) * 1.0));
      } else if (e.pointerType === 'mouse') {
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        targetDragX = nx * 0.28;
        targetDragY = ny * 0.20;
      }
    }
    function onPointerUp() { dragging = false; }
    function onPointerLeave() {
      if (!dragging) {
        targetDragX = 0;
        targetDragY = 0;
      }
    }

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('resize', resize);

    buildDust();
    resize();
    drawPlanet(0, 0.016);
    start();

    return {
      setPlanet(id) {
        const next = SOLAR_PLANETS.find((p) => p.id === id) || SOLAR_PLANETS[2];
        if (next.id !== currentPlanet.id) {
          currentPlanet = next;
          warp = 1;
          velSpin = 0.06;
        }
        if (!active) drawPlanet(time, 0.016);
        return currentPlanet;
      },
      getPlanet() {
        return currentPlanet;
      },
      setActive(isActive) {
        if (isActive) {
          resize();
          start();
        } else {
          stop();
        }
      },
      pulseBoost() {
        warp = 1;
        velSpin = 0.075;
      }
    };
  }

  window.SOLAR_PLANETS = SOLAR_PLANETS;
  window.createPlanetStage = createPlanetStage;
})();
