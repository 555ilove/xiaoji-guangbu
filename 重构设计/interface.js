'use strict';
const sheet=$('#sheet'),body=$('#dialogbody');sheet.setAttribute('aria-labelledby','dialoglabel');
const setCount=r=>(r.exercises||[]).reduce((n,e)=>n+e.sets.length,0);
const detail=r=>{
 if(r.kind==='movie')return [r.format,r.status,r.episode&&`第 ${r.episode}${r.totalEpisodes?` / ${r.totalEpisodes}`:''} 集`,r.nextAirAt&&'有待更新'].filter(Boolean).join(' · ');
 if(r.kind==='gym'){
  const metrics=r.summary||(typeof workoutMetrics==='function'?workoutMetrics(r):{});
  return [r.minutes&&r.minutes+' 分钟',metrics.volume&&`${metrics.volume} kg 容量`,r.exercises?.length&&`${r.exercises.length} 个动作 · ${setCount(r)} 组`,r.avgHeartRate&&`${r.avgHeartRate} bpm`,r.intensity].filter(Boolean).join(' · ');
 }
 return [r.momentType,r.location,r.sub].filter(Boolean).join(' · ')||'私人手记';
};
const coverMap={walk:'assets/river.jpg',cinema:'assets/cinema.jpg',lift:'assets/gym.jpg',food:'assets/food.jpg',show:'assets/anime.jpg',run:'assets/run.jpg'};
const coverSrc=r=>r.url&&!r.video?r.url:r.kind==='movie'&&r.catalog?.coverUrl?r.catalog.coverUrl:coverMap[r.id]||(r.media==='river'?'assets/river.jpg':'');
const entryAttachments=r=>Array.isArray(r.attachments)&&r.attachments.length?r.attachments:r.url?[{url:r.url,video:r.video}]:[];
const media=(r,full=false)=>{
  const attachments=entryAttachments(r).filter(item=>item.url);
  if(attachments.length){
    if(full&&attachments.length>1){
      return `<div class="moment-gallery" data-count="${attachments.length}">${attachments.map((item,index)=>`<figure class="${index===0&&attachments.length%3===1?'gallery-wide':''}">${item.video?`<video controls playsinline preload="metadata" src="${esc(item.url)}"></video>`:`<img alt="生活瞬间照片 ${index+1}" src="${esc(item.url)}" loading="lazy">`}</figure>`).join('')}</div>`;
    }
    const item=attachments[0];
    return item.video?`<video ${full?'controls':'muted'} playsinline preload="metadata" src="${esc(item.url)}"></video>`:`<img alt="本次记录的照片" src="${esc(item.url)}">`;
  }
  const src=coverSrc(r);
  return src?`<img alt="${esc(r.title)}" src="${esc(src)}">`:'';
};
const artType=r=>r.id==='food'?'soup':r.id==='run'?'track':r.id==='lift'?'weights':r.id==='show'?'anime':r.id==='cinema'?'cinema':r.url||r.media?'water':'excerpt';
const catalogPoster=r=>r.kind==='movie'&&r.catalog&&typeof posterMarkup==='function'?posterMarkup(r.catalog):'';
const landscape=(r)=>{
  const m=media(r);
  if(m)return `<div class="art ${artType(r)}" aria-hidden="true">${m}</div>`;
  const poster=catalogPoster(r);
  if(poster)return `<div class="art movie-scene" aria-hidden="true"><div class="movie-scene-poster">${poster}<span>${esc(r.status||'想看')}</span></div></div>`;
  return `<div class="art ${artType(r)}" aria-hidden="true">${m||`<span class="excerptline">${esc(r.note||r.title)}</span>`}</div>`;
};
let page='home',selected='walk',libQuery='',watchFilter='all',moodFilter='all';const wide=matchMedia('(min-width: 760px)');
const USER_KEY='rizhi_user_name',THEME_KEY='rizhi_theme',BG_KEY='rizhi_welcome_bg',WEATHER_KEY='rizhi_weather_preset',CITY_KEY='rizhi_weather_city',PLANET_KEY='rizhi_planet';
let planetCtrl=null;
const readUserName=()=>{try{return (localStorage.getItem(USER_KEY)||'').trim()}catch{return ''}};
const saveUserName=v=>{try{localStorage.setItem(USER_KEY,v)}catch{}};
const readPref=(k,def)=>{try{return localStorage.getItem(k)||def}catch{return def}};
const savePref=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const themes=[
  {id:'cyan',label:'极光青',color:'#66d4ff'},
  {id:'amber',label:'暖阳琥珀',color:'#f5b971'},
  {id:'emerald',label:'翡翠青',color:'#5eead4'},
  {id:'rose',label:'暮光樱红',color:'#fb7185'}
];
const welcomeBgs=[
  {id:'river',label:'暮色江畔',src:'assets/river.jpg'},
  {id:'cinema',label:'影院微光',src:'assets/cinema.jpg'},
  {id:'anime',label:'深夜窗景',src:'assets/anime.jpg'},
  {id:'run',label:'晨跑小径',src:'assets/run.jpg'}
];
const weatherPresets={
  sunny:{
    id:'sunny',label:'晴朗微风',short:'晴',temp:18,feels:17,low:12,high:21,humidity:48,wind:'东南风 2 级',aqi:'32 优',uv:'中等',
    tip:'傍晚江风清透，适合出门散步或慢跑 5 公里。',
    hourly:[{t:'现在',temp:18,icon:'sunny'},{t:'15:00',temp:21,icon:'sunny'},{t:'18:00',temp:17,icon:'cloudy'},{t:'21:00',temp:14,icon:'night'},{t:'00:00',temp:12,icon:'night'}]
  },
  cloudy:{
    id:'cloudy',label:'多云间阴',short:'多云',temp:16,feels:15,low:11,high:19,humidity:58,wind:'北风 3 级',aqi:'41 优',uv:'较弱',
    tip:'云层柔和不晒，户外通勤与室内力量训练都很舒服。',
    hourly:[{t:'现在',temp:16,icon:'cloudy'},{t:'15:00',temp:19,icon:'cloudy'},{t:'18:00',temp:15,icon:'cloudy'},{t:'21:00',temp:13,icon:'night'},{t:'00:00',temp:11,icon:'night'}]
  },
  rain:{
    id:'rain',label:'细雨微凉',short:'小雨',temp:13,feels:11,low:9,high:15,humidity:82,wind:'东北风 3 级',aqi:'24 优',uv:'弱',
    tip:'雨声适合窝在房间看一场电影，出门记得带伞。',
    hourly:[{t:'现在',temp:13,icon:'rain'},{t:'15:00',temp:14,icon:'rain'},{t:'18:00',temp:12,icon:'rain'},{t:'21:00',temp:10,icon:'cloudy'},{t:'00:00',temp:9,icon:'night'}]
  },
  night:{
    id:'night',label:'晴夜星朗',short:'晴夜',temp:14,feels:13,low:9,high:19,humidity:52,wind:'微风 1 级',aqi:'28 优',uv:'无',
    tip:'夜空通透，适合写下今天的一页手记再早点休息。',
    hourly:[{t:'现在',temp:14,icon:'night'},{t:'22:00',temp:12,icon:'night'},{t:'00:00',temp:11,icon:'night'},{t:'03:00',temp:9,icon:'night'},{t:'06:00',temp:10,icon:'sunny'}]
  }
};
function weatherIconSvg(kind,size=20){
  const s=`width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"`;
  if(kind==='sunny')return `<svg ${s}><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2"></path><path d="M12 20v2"></path><path d="m4.93 4.93 1.41 1.41"></path><path d="m17.66 17.66 1.41 1.41"></path><path d="M2 12h2"></path><path d="M20 12h2"></path><path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path></svg>`;
  if(kind==='cloudy')return `<svg ${s}><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"></path></svg>`;
  if(kind==='rain')return `<svg ${s}><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"></path><path d="M8 19v2"></path><path d="M12 19v2"></path><path d="M16 19v2"></path></svg>`;
  return `<svg ${s}><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path><path d="M19 3v4"></path><path d="M21 5h-4"></path></svg>`;
}
function currentWeather(){
  const id=readPref(WEATHER_KEY,'sunny');
  const preset=weatherPresets[id]||weatherPresets.sunny;
  const city=readPref(CITY_KEY,'武汉').trim()||'武汉';
  return {...preset,city};
}
function renderWeatherUI(){
  const w=currentWeather();
  const wIc=$('#welcomeWeatherIcon'),wTxt=$('#welcomeWeatherText');
  if(wIc)wIc.innerHTML=weatherIconSvg(w.id,15);
  if(wTxt)wTxt.textContent=`${w.city} · ${w.short} ${w.temp}°`;
  const mIc=$('#weatherMainIcon'),mTemp=$('#weatherTemp'),mCond=$('#weatherCond'),mCity=$('#weatherCity'),mRange=$('#weatherRange'),mSub=$('#weatherSub'),strip=$('#weatherStrip');
  if(mIc)mIc.innerHTML=weatherIconSvg(w.id,24);
  if(mTemp)mTemp.textContent=`${w.temp}°`;
  if(mCond)mCond.textContent=w.label;
  if(mCity)mCity.textContent=w.city;
  if(mRange)mRange.textContent=`${w.low}° / ${w.high}°`;
  if(mSub)mSub.textContent=`湿度 ${w.humidity}% · AQI ${w.aqi}`;
  if(strip)strip.dataset.weather=w.id;
}
function openWeatherPanel(){
  const w=currentWeather();
  open('今日天气',`
    <div class="weather-modal-hero" data-weather="${esc(w.id)}">
      <div class="weather-modal-top">
        <div class="weather-modal-badge">${weatherIconSvg(w.id,30)}</div>
        <div>
          <div class="weather-modal-temp-row"><strong>${w.temp}°</strong><span>${esc(w.label)}</span></div>
          <p class="small">${esc(w.city)} · 体感 ${w.feels}° · 今日 ${w.low}° / ${w.high}°</p>
        </div>
      </div>
      <p class="weather-modal-tip">${esc(w.tip)}</p>
    </div>
    <div class="weather-kpi-grid">
      <div class="weather-kpi"><small>湿度</small><b>${w.humidity}%</b></div>
      <div class="weather-kpi"><small>风力</small><b>${esc(w.wind)}</b></div>
      <div class="weather-kpi"><small>空气质量</small><b>${esc(w.aqi)}</b></div>
      <div class="weather-kpi"><small>紫外线</small><b>${esc(w.uv)}</b></div>
    </div>
    <div class="space-section">
      <span class="space-label">逐时段预报</span>
      <div class="weather-hourly">${w.hourly.map(h=>`<div class="weather-hour"><span>${esc(h.t)}</span>${weatherIconSvg(h.icon,18)}<b>${h.temp}°</b></div>`).join('')}</div>
    </div>
    <div class="space-section">
      <label class="formfield">显示城市<input id="weatherCityInput" maxlength="12" value="${esc(w.city)}" placeholder="输入城市名，如 武汉 / 上海"></label>
    </div>
    <div class="space-section">
      <span class="space-label">切换演示天气（后续接入实时天气接口）</span>
      <div class="weather-preset-row" role="group" aria-label="演示天气切换">${Object.values(weatherPresets).map(p=>`<button type="button" class="weather-preset-btn" data-weather-pick="${p.id}" aria-pressed="${w.id===p.id}">${weatherIconSvg(p.id,15)}<span>${p.short}</span></button>`).join('')}</div>
    </div>
  `);
  const cityInput=$('#weatherCityInput');
  if(cityInput){
    cityInput.oninput=()=>{
      savePref(CITY_KEY,cityInput.value.trim()||'武汉');
      renderWeatherUI();
    };
  }
  body.querySelectorAll('[data-weather-pick]').forEach(btn=>btn.onclick=()=>{
    savePref(WEATHER_KEY,btn.dataset.weatherPick);
    renderWeatherUI();
    openWeatherPanel();
    say(`已切换天气预览：${weatherPresets[btn.dataset.weatherPick].label}`);
  });
}
function say(msg,action=null){
  const toast=$('#toast');
  if(!toast)return;
  toast.replaceChildren();
  toast.append(document.createTextNode(msg));
  if(action&&action.label&&typeof action.onAction==='function'){
    const btn=document.createElement('button');
    btn.type='button';
    btn.className='toast-undo';
    btn.textContent=action.label;
    btn.onclick=()=>{clearTimeout(toast._t);toast.hidden=true;action.onAction()};
    toast.append(btn);
  }
  toast.hidden=false;
  toast.style.animation='none';
  void toast.offsetWidth;
  toast.style.animation='';
  clearTimeout(toast._t);
  toast._t=setTimeout(()=>toast.hidden=true,action?.duration||2300);
}
function formatBytes(b){
  if(!b||b<1024)return `${b||0} B`;
  if(b<1048576)return `${(b/1024).toFixed(1)} KB`;
  return `${(b/1048576).toFixed(2)} MB`;
}
function syncSlider(container,active){
  if(!container)return;
  const slider=container.querySelector('.seg-slider');
  if(!slider)return;
  if(!active||!active.offsetWidth){slider.style.opacity='0';return}
  slider.style.opacity='1';
  slider.style.width=active.offsetWidth+'px';
  slider.style.transform=`translateX(${active.offsetLeft}px)`;
}
function syncAllSliders(){
  const top=$('.topnav'),dock=$('.dock-tabs'),lib=$('#libfilters'),kind=$('.kind-seg');
  syncSlider(top,top?.querySelector('[aria-current="page"]'));
  syncSlider(dock,dock?.querySelector('[aria-current="page"]'));
  syncSlider(lib,lib?.querySelector('[aria-pressed="true"]'));
  syncSlider(kind,kind?.querySelector('[aria-pressed="true"]'));
}
function applyPrefs(){
  const theme=readPref(THEME_KEY,'cyan');
  if(theme==='cyan')document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme',theme);
  const bgId=readPref(BG_KEY,'river');
  const bg=welcomeBgs.find(x=>x.id===bgId)||welcomeBgs[0];
  const wbg=$('.welcome-bg');
  if(wbg)wbg.style.backgroundImage=`url("${bg.src}")`;
}
function applyUserNameUI(raw){
  const name=(raw||'').trim()||'旅人';
  const first=[...name][0]||'旅';
  const preview=$('#welcomeNamePreview'),initial=$('#welcomeInitial');
  const desktopName=$('#userNameText'),desktopAv=$('#userAvatar'),mobileName=$('#userNameTextMobile'),mobileAv=$('#userAvatarMobile');
  if(preview)preview.textContent=name;
  if(initial)initial.textContent=first;
  if(desktopName)desktopName.textContent=name;
  if(desktopAv)desktopAv.textContent=first;
  if(mobileName)mobileName.textContent=name;
  if(mobileAv)mobileAv.textContent=first;
}
function selectPlanet(id,announce=false){
  const list=window.SOLAR_PLANETS||[];
  if(!list.length)return;
  const p=list.find(x=>x.id===id)||list[2]||list[0];
  savePref(PLANET_KEY,p.id);
  if(planetCtrl)planetCtrl.setPlanet(p.id);
  const tag=$('#planetTag');
  if(tag)tag.textContent=`${p.name} · ${p.tag}`;
  const dock=$('#planetDock');
  if(dock){
    dock.querySelectorAll('[data-planet-id]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.planetId===p.id)));
  }
  if(announce)say(`已切换至 ${p.name} · ${p.tag}`);
}
function stepPlanet(delta){
  const list=window.SOLAR_PLANETS||[];
  if(!list.length)return;
  const cur=readPref(PLANET_KEY,'earth');
  const idx=Math.max(0,list.findIndex(x=>x.id===cur));
  const next=list[(idx+delta+list.length)%list.length];
  selectPlanet(next.id,false);
}
function renderPlanetDock(){
  const dock=$('#planetDock'),list=window.SOLAR_PLANETS||[];
  if(!dock||!list.length)return;
  const cur=readPref(PLANET_KEY,'earth');
  dock.innerHTML=list.map(p=>`<button type="button" class="planet-dot" data-planet-id="${p.id}" aria-pressed="${p.id===cur}" aria-label="${p.name} · ${p.tag}" title="${p.name} · ${p.tag}" style="--dot-col:${p.dot};--dot-aura:${p.aura}"></button>`).join('');
  dock.querySelectorAll('[data-planet-id]').forEach(btn=>btn.addEventListener('click',()=>selectPlanet(btn.dataset.planetId,false)));
  const prev=$('#planetPrev'),next=$('#planetNext');
  if(prev)prev.onclick=()=>stepPlanet(-1);
  if(next)next.onclick=()=>stepPlanet(1);
}
function greetingByHour(h){if(h<6)return '夜深了';if(h<11)return '早上好';if(h<14)return '中午好';if(h<18)return '下午好';return '晚上好'}
function lockSpace(){
  closeSheet();
  const gate=$('#welcomeGate'),input=$('#welcomeNameInput');
  if(!gate)return;
  if(input)input.value=readUserName();
  gate.classList.remove('is-hidden');
  document.body.classList.add('gate-open');
  if(planetCtrl)planetCtrl.setActive(true);
}
async function openSpacePanel(){
  const name=readUserName()||'旅人';
  const first=[...name][0]||'旅';
  const curTheme=readPref(THEME_KEY,'cyan');
  const curBg=readPref(BG_KEY,'river');
  const movieN=entries.filter(r=>r.kind==='movie').length;
  const gymSets=entries.filter(r=>r.kind==='gym').reduce((n,r)=>n+setCount(r),0);
  const st=window.JournalStorage?await JournalStorage.getStats(entries):{count:entries.length,sampleCount:entries.filter(r=>!r.user).length,mediaCount:0,totalBytes:0,engine:'Local'};
  open('个人空间与偏好',`
    <div class="space-head">
      <div class="space-avatar" id="spaceAvatarPreview">${esc(first)}</div>
      <div>
        <strong style="font-size:18px;display:block" id="spaceNamePreview">${esc(name)}</strong>
        <span class="small">共 ${entries.length} 篇手记 · ${movieN} 部观影 · ${gymSets} 组训练</span>
      </div>
    </div>
    <div class="space-section">
      <label class="formfield">你的称呼<input id="spaceNameInput" maxlength="16" value="${esc(name)}" placeholder="输入你的称呼"></label>
    </div>
    <div class="space-section">
      <span class="space-label">强调光色</span>
      <div class="swatch-row" role="group" aria-label="强调光色">${themes.map(t=>`<button type="button" class="swatch-btn" data-theme-pick="${t.id}" aria-pressed="${curTheme===t.id}" title="${t.label}" style="background:${t.color}"></button>`).join('')}</div>
    </div>
    <div class="space-section">
      <span class="space-label">欢迎页氛围封面</span>
      <div class="bg-grid" role="group" aria-label="欢迎页封面">${welcomeBgs.map(b=>`<button type="button" class="bg-opt" data-bg-pick="${b.id}" aria-pressed="${curBg===b.id}" title="${b.label}"><img src="${b.src}" alt="${b.label}"></button>`).join('')}</div>
    </div>
    <div class="space-section">
      <span class="space-label">本地数据与备份</span>
      <div class="space-storage">
        <div class="space-storage-meta">
          <span>引擎：<b>${esc(st.engine)}</b> · 附件 ${st.mediaCount} 份</span>
          <span>已用 <b>${formatBytes(st.totalBytes)}</b></span>
        </div>
        <div class="backup-actions">
          <button type="button" class="backup-btn primary-soft" id="exportBackupBtn">导出 JSON 备份</button>
          <button type="button" class="backup-btn" id="importBackupBtn">导入备份文件</button>
          ${st.sampleCount?`<button type="button" class="backup-btn subtle-danger" id="clearSamplesBtn">清除示例手记（${st.sampleCount} 篇）</button>`:''}
        </div>
        <input type="file" id="importBackupInput" accept="application/json,.json" hidden>
        <div id="importPreviewBox"></div>
      </div>
    </div>
    <button type="button" class="space-lock" id="lockSpaceBtn">锁定并返回欢迎页</button>
  `);
  const inp=$('#spaceNameInput');
  inp.oninput=()=>{
    const v=inp.value.trim()||'旅人';
    saveUserName(v);
    applyUserNameUI(v);
    const sp=$('#spaceNamePreview'),sa=$('#spaceAvatarPreview'),wi=$('#welcomeNameInput');
    if(sp)sp.textContent=v;
    if(sa)sa.textContent=[...v][0]||'旅';
    if(wi)wi.value=inp.value;
  };
  body.querySelectorAll('[data-theme-pick]').forEach(btn=>btn.onclick=()=>{
    savePref(THEME_KEY,btn.dataset.themePick);
    applyPrefs();
    body.querySelectorAll('[data-theme-pick]').forEach(x=>x.setAttribute('aria-pressed',String(x===btn)));
    say(`已切换为「${btn.title}」光色`);
  });
  body.querySelectorAll('[data-bg-pick]').forEach(btn=>btn.onclick=()=>{
    savePref(BG_KEY,btn.dataset.bgPick);
    applyPrefs();
    body.querySelectorAll('[data-bg-pick]').forEach(x=>x.setAttribute('aria-pressed',String(x===btn)));
    say(`欢迎页封面已设为「${btn.title}」`);
  });
  $('#exportBackupBtn').onclick=async()=>{
    if(!window.JournalStorage)return;
    const prefs={userName:readUserName(),theme:readPref(THEME_KEY,'cyan'),welcomeBg:readPref(BG_KEY,'river'),planet:readPref(PLANET_KEY,'earth')};
    const payload=await JournalStorage.exportBackup(entries,prefs);
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;
    a.download=`日子有迹-备份-${todayStr()}.json`;
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
    say(`已导出 ${payload.entries.length} 篇手记备份`);
  };
  const importInput=$('#importBackupInput');
  $('#importBackupBtn').onclick=()=>importInput.click();
  importInput.onchange=async()=>{
    const file=importInput.files?.[0];
    if(!file||!window.JournalStorage)return;
    try{
      const parsed=await JournalStorage.parseBackupFile(file);
      const box=$('#importPreviewBox');
      box.innerHTML=`<div class="import-preview">
        <span>检测到 <b>${parsed.entries.length}</b> 篇手记（导出于 ${esc((parsed.exportedAt||'').slice(0,10)||'未知日期')}）</span>
        <div class="backup-actions">
          <button type="button" class="backup-btn primary-soft" id="doMergeImport">合并导入</button>
          <button type="button" class="backup-btn subtle-danger" style="grid-column:auto" id="doReplaceImport">覆盖现有</button>
        </div>
      </div>`;
      const runImport=async mode=>{
        const res=await JournalStorage.applyBackup(parsed,entries,mode);
        entries=res.entries;
        if(res.prefs){
          if(res.prefs.userName){saveUserName(res.prefs.userName);applyUserNameUI(res.prefs.userName)}
          if(res.prefs.theme)savePref(THEME_KEY,res.prefs.theme);
          if(res.prefs.welcomeBg)savePref(BG_KEY,res.prefs.welcomeBg);
          if(res.prefs.planet)selectPlanet(res.prefs.planet);
          applyPrefs();
        }
        today();if(page==='library')library();
        closeSheet();
        say(mode==='replace'?`已覆盖恢复 ${res.total} 篇手记`:`已导入：新增 ${res.added} 篇，更新 ${res.updated} 篇`);
      };
      $('#doMergeImport').onclick=()=>runImport('merge');
      $('#doReplaceImport').onclick=()=>runImport('replace');
    }catch(err){
      say(err?.message||'备份文件解析失败');
    }
    importInput.value='';
  };
  const clearBtn=$('#clearSamplesBtn');
  if(clearBtn){
    let armed=false;
    clearBtn.onclick=async()=>{
      if(!armed){armed=true;clearBtn.textContent='再次点击确认清除示例手记';return}
      entries=entries.filter(r=>r.user);
      if(window.JournalStorage)await JournalStorage.replaceAll(entries);
      today();if(page==='library')library();
      closeSheet();
      say('已清除所有示例手记，空间已归零');
    };
  }
  $('#lockSpaceBtn').onclick=lockSpace;
}
function initWelcome(){
  const gate=$('#welcomeGate'),form=$('#welcomeForm'),input=$('#welcomeNameInput');
  if(!gate||!form||!input)return;
  const greet=$('#welcomeGreeting'),clock=$('#welcomeClock');
  const now=new Date();
  const weekdays=['星期日','星期一','星期二','星期三','星期四','星期五','星期六'];
  if(greet)greet.textContent=greetingByHour(now.getHours());
  if(clock)clock.textContent=`${now.getMonth()+1} 月 ${now.getDate()} 日 · ${weekdays[now.getDay()]}`;
  if(!planetCtrl&&window.createPlanetStage){
    planetCtrl=window.createPlanetStage($('#planetCanvas'),$('#welcomeStarsCanvas'));
  }
  const saved=readUserName();
  if(saved)input.value=saved;
  applyUserNameUI(saved);
  renderPlanetDock();
  selectPlanet(readPref(PLANET_KEY,'earth'));
  applyPrefs();
  renderWeatherUI();
  document.body.classList.add('gate-open');
  input.addEventListener('input',()=>applyUserNameUI(input.value));
  form.addEventListener('submit',e=>{
    e.preventDefault();
    const name=input.value.trim()||'旅人';
    saveUserName(name);
    applyUserNameUI(name);
    if(planetCtrl){planetCtrl.pulseBoost();setTimeout(()=>planetCtrl.setActive(false),520)}
    gate.classList.add('is-hidden');
    document.body.classList.remove('gate-open');
    document.body.classList.remove('app-entering');
    void document.body.offsetWidth;
    document.body.classList.add('app-entering');
    setTimeout(()=>document.body.classList.remove('app-entering'),950);
    requestAnimationFrame(syncAllSliders);
    say(`欢迎回来，${name}`);
  });
  const wChip=$('#welcomeWeatherChip'),wBtn=$('#weatherDetailBtn'),wStrip=$('#weatherStrip');
  if(wChip)wChip.addEventListener('click',openWeatherPanel);
  if(wBtn)wBtn.addEventListener('click',e=>{e.stopPropagation();openWeatherPanel()});
  if(wStrip)wStrip.addEventListener('click',openWeatherPanel);
  const chip=$('#userChip'),chipM=$('#userChipMobile');
  if(chip)chip.addEventListener('click',openSpacePanel);
  if(chipM)chipM.addEventListener('click',openSpacePanel);
}
function homeItems(){
  const sorted=[...entries].sort((a,b)=>(String(b.date||'')+String(b.time||'')).localeCompare(String(a.date||'')+String(a.time||'')));
  return wide.matches?sorted.slice(0,3):sorted.slice(0,8);
}
function choose(id,animate=false){const r=entries.find(x=>x.id===id);if(!r)return;
 const changed=selected!==id;selected=id;
 const scenery=$('.scenery');
 if(animate&&changed&&scenery.firstElementChild){
   scenery.querySelectorAll('.art-exit').forEach(el=>el.remove());
   const prev=scenery.firstElementChild;
   prev.classList.remove('art-enter');
   prev.classList.add('art-exit');
   scenery.insertAdjacentHTML('beforeend',landscape(r));
   const next=scenery.lastElementChild;
   next.classList.add('art-enter');
   setTimeout(()=>{if(prev.parentNode===scenery)prev.remove();next.classList.remove('art-enter')},600);
   const copy=$('.stagecontent');
   if(copy){copy.classList.remove('stage-copy-swap');void copy.offsetWidth;copy.classList.add('stage-copy-swap')}
 }else{scenery.innerHTML=landscape(r)}
 const amb=$('#ambientLayer'),src=coverSrc(r);
 if(amb)amb.style.backgroundImage=src?`url("${src}")`:'none';
 $('#featureTag').textContent=`${types[r.kind]} · ${r.date.slice(5).replace('-',' 月 ')} 日 ${r.time}`;
 $('#featureTitle').textContent=r.title;$('#featureNote').textContent=r.note||detail(r);
 const meta=$('#featureMeta');if(meta)meta.textContent=detail(r);
 document.querySelectorAll('.tile').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pick===id)));
 const cards=homeItems();$('#position').textContent=String(cards.findIndex(x=>x.id===id)+1).padStart(2,'0')+' / '+String(cards.length).padStart(2,'0');
}
function timeRow(r,i){
  const thumb=media(r)||catalogPoster(r);
  return `<button class="timerow" data-id="${esc(r.id)}" style="--i:${i}"><span class="row-thumb" aria-hidden="true">${thumb||types[r.kind].slice(0,2)}</span><time>${esc(r.time)}</time><span class="row-copy"><small>${types[r.kind]}</small><strong>${esc(r.title)}</strong><em>${esc(detail(r))}</em></span><i aria-hidden="true">›</i></button>`;
}
function renderWatchAlert(){
  const host=$('#watchAlert');
  if(!host)return;
  const now=Date.now();
  const upcoming=entries.filter(r=>r.kind==='movie'&&r.reminder&&r.nextAirAt&&['在看','追更中'].includes(r.status||''))
    .map(r=>({r,time:new Date(r.nextAirAt).getTime()}))
    .filter(x=>Number.isFinite(x.time)&&x.time>=now-12*60*60*1000&&x.time<=now+7*24*60*60*1000)
    .sort((a,b)=>a.time-b.time);
  if(!upcoming.length){host.hidden=true;host.innerHTML='';return}
  const first=upcoming[0],date=new Date(first.time);
  const dayStart=new Date();dayStart.setHours(0,0,0,0);
  const diff=Math.floor((new Date(date).setHours(0,0,0,0)-dayStart.getTime())/86400000);
  const dayLabel=diff<=0?'今天':diff===1?'明天':`${diff} 天后`;
  const timeLabel=new Intl.DateTimeFormat('zh-CN',{hour:'2-digit',minute:'2-digit'}).format(date);
  const extra=upcoming.length>1?`<span class="watch-alert-extra">另有 ${upcoming.length-1} 部待更新</span>`:'';
  host.innerHTML=`<button type="button" data-id="${esc(first.r.id)}"><span class="watch-alert-icon" aria-hidden="true"></span><span class="watch-alert-copy"><small>追更提醒</small><strong>${esc(first.r.title)}${first.r.nextEpisode?` · 第 ${esc(first.r.nextEpisode)} 集`:''}</strong></span><span class="watch-alert-date"><b>${dayLabel}</b><small>${timeLabel}</small></span>${extra}<i aria-hidden="true">›</i></button>`;
  host.hidden=false;
}
function today(){const cards=homeItems();$('#shelf').innerHTML=cards.map((r,i)=>`<button class="tile" data-pick="${esc(r.id)}" style="--i:${i}" aria-label="预览：${esc(r.title)}">${landscape(r)}<span class="tilecap"><small>${types[r.kind]}</small><strong>${esc(r.title)}</strong></span></button>`).join('');
 renderWatchAlert();
 const preferred=(entries.find(r=>r.user)||cards[0])?.id;
 const current=cards.some(r=>r.id===selected)?selected:cards.some(r=>r.id===preferred)?preferred:cards[0]?.id;
 if(current){
   $('#featureOpen').hidden=false;
   choose(current,false);
 }else{
   selected='';
   $('.scenery').innerHTML='<div class="art excerpt" aria-hidden="true"><span class="excerptline">今天还没有写下任何一页</span></div>';
   const amb=$('#ambientLayer');if(amb)amb.style.backgroundImage='none';
   $('#featureTag').textContent='私人放映室 · 已清空';
   $('#featureTitle').textContent='写下你的第一页手记';
   $('#featureNote').textContent='点右上角「记一笔」，记录今天的生活瞬间、观影或训练。';
   const meta=$('#featureMeta');if(meta)meta.textContent='';
   $('#featureOpen').hidden=true;
   $('#position').textContent='00 / 00';
 }
}
function library(){
  const all={all:'全部',...types};
  $('#libfilters').innerHTML='<span class="seg-slider" aria-hidden="true"></span>'+Object.entries(all).map(([k,v])=>`<button aria-pressed="${filter===k}" data-filter="${k}">${v}</button>`).join('');
  const watchFilters=$('#libWatchFilters');
  const watchStatuses=['想看','待看','追更中','已看完','重看','搁置'];
  const normalizedWatch=r=>({'看完':'已看完','在看':'追更中'}[r.status]||r.status||'想看');
  const availableWatch=new Set(entries.filter(r=>r.kind==='movie').map(normalizedWatch));
  const showWatch=filter==='all'||filter==='movie';
  const moodOptions=[['calm','平静'],['happy','开心'],['tired','疲惫'],['low','低落'],['hopeful','期待'],['nostalgic','怀念']];
  const showMood=filter==='moment';
  if(watchFilters){
    watchFilters.hidden=!showWatch&&!showMood;
    watchFilters.innerHTML=showMood
      ? `<span>此刻心情</span><button type="button" data-mood-filter="all" aria-pressed="${moodFilter==='all'}">全部</button>${moodOptions.map(([id,label])=>`<button type="button" data-mood-filter="${id}" aria-pressed="${moodFilter===id}">${label} ${entries.filter(r=>r.kind==='moment'&&r.mood===id).length}</button>`).join('')}`
      : showWatch
        ? `<span>观影状态</span>${['全部',...watchStatuses.filter(x=>availableWatch.has(x))].map(x=>`<button type="button" data-watch-filter="${x==='全部'?'all':x}" aria-pressed="${watchFilter===(x==='全部'?'all':x)}">${x}${x==='全部'?'':` ${entries.filter(r=>r.kind==='movie'&&normalizedWatch(r)===x).length}`}</button>`).join('')}`
        : '';
  }
  const q=libQuery.trim().toLowerCase();
  const visible=entries.filter(r=>{
    if(filter!=='all'&&r.kind!==filter)return false;
    if(showWatch&&watchFilter!=='all'&&(r.kind!=='movie'||normalizedWatch(r)!==watchFilter))return false;
    if(showMood&&moodFilter!=='all'&&(r.kind!=='moment'||r.mood!==moodFilter))return false;
    if(!q)return true;
    const exText=(r.exercises||[]).map(x=>x.name).join(' ');
    const catalogText=r.catalog?[r.catalog.originalTitle,r.catalog.overview,r.catalog.cast?.join(' '),r.catalog.genres?.join(' ')].filter(Boolean).join(' '):'';
    const momentText=[r.location,r.people,r.weather,r.momentType,Array.isArray(r.tags)?r.tags.join(' '):r.tags].filter(Boolean).join(' ');
    return [r.title,r.note,r.sub,r.info,r.format,r.status,exText,catalogText,momentText,r.trainingPlace].some(v=>String(v||'').toLowerCase().includes(q));
  }).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
  const activeMood=moodOptions.find(([id])=>id===moodFilter)?.[1]||'';
  $('#libcount').textContent=`${all[filter]} · ${visible.length} 条记录${watchFilter!=='all'&&showWatch?` · ${watchFilter}`:''}${moodFilter!=='all'&&showMood?` · ${activeMood}`:''}${q?`（筛选「${libQuery.trim()}」）`:''}`;
  const stats=$('#libStats');
  if(stats){
    const movieCount=entries.filter(r=>r.kind==='movie').length;
    const gymSets=entries.filter(r=>r.kind==='gym').reduce((n,r)=>n+setCount(r),0);
    stats.innerHTML=`<span class="glass-chip stat-chip">共 <b>${entries.length}</b> 篇</span><span class="glass-chip stat-chip">观影 <b>${movieCount}</b> 部</span><span class="glass-chip stat-chip">训练 <b>${gymSets}</b> 组</span>`;
  }
  let rowIdx=0;
  $('#results').innerHTML=[...new Set(visible.map(r=>r.date))].map(d=>`<section class="dateblock"><h2>${esc(d)}</h2><div>${visible.filter(r=>r.date===d).map(r=>timeRow(r,rowIdx++)).join('')}</div></section>`).join('')||`<div class="lib-empty"><b>没有找到匹配的手记</b><span>${q?'试试换个关键词，或清除搜索条件。':'点右上角「记一笔」写下今天的第一页。'}</span></div>`;
  requestAnimationFrame(()=>syncSlider($('#libfilters'),$('#libfilters [aria-pressed="true"]')));
}
function go(where){
  const next=where==='archive'?'library':where;
  const changed=page!==next;
  page=next;
  $('#home').hidden=page!=='home';
  $('#library').hidden=page!=='library';
  const activeEl=page==='home'?$('#home'):$('#library');
  if(changed&&activeEl){activeEl.classList.remove('page-anim');void activeEl.offsetWidth;activeEl.classList.add('page-anim')}
  document.querySelectorAll('[data-page]').forEach(b=>{if(b.dataset.page===page)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
  if(page==='library')library();
  requestAnimationFrame(syncAllSliders);
  window.scrollTo(0,0);
}
function closeSheet(){
  if(!sheet.open||sheet.classList.contains('closing'))return;
  sheet.classList.add('closing');
  setTimeout(()=>{sheet.classList.remove('closing');if(sheet.open)sheet.close()},220);
}
function open(label,html){sheet.classList.remove('closing');$('#dialoglabel').textContent=label;body.innerHTML=html;sheet.classList.toggle('editing',!!$('#entryform'));if(!sheet.open)sheet.showModal();sheet.scrollTop=0}
sheet.addEventListener('close',()=>{sheet.classList.remove('closing');if(!sheet.open)body.replaceChildren()});
sheet.addEventListener('cancel',e=>{e.preventDefault();closeSheet()});
$('#featureOpen').onclick=()=>show(entries.find(x=>x.id===selected));
$('[data-workout]').onclick=()=>write('gym');
const searchInput=$('#libSearchInput'),searchClear=$('#libSearchClear');
if(searchInput){
  searchInput.addEventListener('input',()=>{libQuery=searchInput.value;if(searchClear)searchClear.hidden=!libQuery;library()});
}
if(searchClear){
  searchClear.addEventListener('click',()=>{libQuery='';if(searchInput){searchInput.value='';searchInput.focus()}searchClear.hidden=true;library()});
}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-write'))write();else if(b.dataset.page)go(b.dataset.page);else if(b.dataset.id)show(entries.find(r=>r.id===b.dataset.id));else if(b.dataset.pick)choose(b.dataset.pick,true);else if(b.dataset.filter){filter=b.dataset.filter;if(filter!=='all'&&filter!=='movie')watchFilter='all';if(filter!=='moment')moodFilter='all';library()}else if(b.dataset.watchFilter){watchFilter=b.dataset.watchFilter;library()}else if(b.dataset.moodFilter){moodFilter=b.dataset.moodFilter;library()}else if(b.classList.contains('close'))closeSheet()});
$('#shelf').addEventListener('focusin',e=>{if(e.target.dataset.pick)choose(e.target.dataset.pick,true)});
$('#shelf').addEventListener('keydown',e=>{const buttons=[...$('#shelf').children],i=buttons.indexOf(e.target);if(i<0)return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();buttons[Math.min(buttons.length-1,Math.max(0,i+(e.key==='ArrowRight'?1:-1)))].focus()}else if(e.key==='Enter'){e.preventDefault();show(entries.find(r=>r.id===selected))}});
wide.addEventListener('change',()=>{today();requestAnimationFrame(syncAllSliders)});
window.addEventListener('resize',()=>requestAnimationFrame(syncAllSliders));
async function boot(){
  const now=new Date(),weekdays=['星期日','星期一','星期二','星期三','星期四','星期五','星期六'];
  const pk=$('.phone-kicker');
  if(pk)pk.textContent=`${now.getMonth()+1} 月 ${now.getDate()} 日 · ${weekdays[now.getDay()]}`;
  if(window.JournalStorage){
    entries=await JournalStorage.init(seeds);
  }
  today();
  go('home');
  initWelcome();
  requestAnimationFrame(syncAllSliders);
}
boot();
