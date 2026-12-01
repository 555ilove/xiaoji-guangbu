const $=s=>document.querySelector(s),types={moment:'生活瞬间',movie:'观影手记',gym:'训练日志'};
function todayStr(){const n=new Date();return `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`}
const day=todayStr();
const seeds=[
 {id:'walk',kind:'moment',date:'2026-11-28',time:'17:42',title:'在江边，多站了一会儿。',note:'风已经有点冷了。刚想走，桥上过了一列小车，水面又亮了一下。',media:'river',sub:'散步回来的路上'},
 {id:'cinema',kind:'movie',date:'2026-11-28',time:'21:30',title:'海街日记',note:'这次最想记住的，是她们挤在厨房里做饭的样子。',format:'电影',status:'重看',stars:'5',info:'2015 · 日本 · 电影\n导演：是枝裕和\n片长：约 128 分钟'},
 {id:'lift',kind:'gym',date:'2026-11-28',time:'18:20',title:'下肢力量',minutes:'38',intensity:'有点累',exercises:[{name:'杠铃深蹲',load:'总重量',sets:[{kg:20,reps:10},{kg:30,reps:8},{kg:30,reps:7}]},{name:'徒手深蹲',load:'自重',sets:[{kg:null,reps:12},{kg:null,reps:10}]}],note:'最后一组慢了点，但比上次稳。'},
 {id:'show',kind:'movie',date:'2026-11-26',time:'20:10',title:'葬送的芙莉莲',format:'番剧',status:'在看',episode:'8',note:'片尾响起来的时候，还不太舍得关掉。'},
 {id:'run',kind:'gym',date:'2026-11-24',time:'07:10',title:'绕公园慢跑',minutes:'26',intensity:'轻松',note:'桂花已经快闻不到了。'},
 {id:'food',kind:'moment',date:'2026-11-22',time:'13:06',title:'把周日留给一锅汤',note:'冰箱里的番茄和土豆，慢慢煮成了一个下午。'}
];let entries=[...seeds],filter='all',serial=0,lastDeleted=null;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const movieStatuses=['想看','待看','追更中','已看完','重看','搁置'];
const momentMoods=[
 {id:'calm',label:'平静',tone:'#87c9ba'},
 {id:'happy',label:'开心',tone:'#f3c96f'},
 {id:'tired',label:'疲惫',tone:'#9ba9be'},
 {id:'low',label:'低落',tone:'#8195c9'},
 {id:'hopeful',label:'期待',tone:'#77cce9'},
 {id:'nostalgic',label:'怀念',tone:'#d6a17b'}
];
const momentTypes=['日常','散步','美食','旅行','相聚','纪念'];
const normalizeMovieStatus=v=>({'看完':'已看完','在看':'追更中'}[v]||v||'想看');
const isEpisodicFormat=format=>format==='剧集'||format==='番剧';
const safePosterColor=(value,fallback)=>typeof value==='string'&&/^#[0-9a-f]{3,8}$/i.test(value)?value:fallback;
function posterMarkup(item,extraClass=''){
  const title=item?.title||'作品封面';
  const type=item?.format||'';
  const mark=item?.posterMark||'';
  const [a,b]=Array.isArray(item?.tone)?item.tone:[];
  const colorA=safePosterColor(a,'#43576b');
  const colorB=safePosterColor(b,'#141c27');
  const cover=String(item?.coverUrl||'');
  const image=/^(https?:\/\/|data:image\/|assets\/)/.test(cover)
    ?`<img src="${esc(cover)}" alt="${esc(title)}封面" loading="lazy">`
    :'';
  return `<div class="catalog-poster ${extraClass}" style="--poster-a:${colorA};--poster-b:${colorB}" aria-hidden="true">${image}<span class="catalog-poster-copy"><small>${esc(type)}</small><strong>${esc(title)}</strong><i>${esc(mark)}</i></span></div>`;
}
function recordCatalog(r){
  const source=r?.catalog&&typeof r.catalog==='object'?r.catalog:{};
  return {
    ...source,
    catalogId:source.catalogId||r?.catalogId||'',
    title:source.title||r?.title||'',
    originalTitle:source.originalTitle||'',
    format:source.format||r?.format||'电影',
    year:source.year||'',
    region:source.region||'',
    genres:Array.isArray(source.genres)?source.genres:[],
    runtime:source.runtime||'',
    totalEpisodes:source.totalEpisodes||r?.totalEpisodes||'',
    airStatus:source.airStatus||'',
    cast:Array.isArray(source.cast)?source.cast:[],
    overview:source.overview||'',
    externalRating:source.externalRating||'',
    ratingSource:source.ratingSource||'',
    coverUrl:source.coverUrl||'',
    tone:source.tone,
    posterMark:source.posterMark||''
  };
}
function airTimeText(value){
  if(!value)return '';
  const date=new Date(value);
  if(Number.isNaN(date.getTime()))return value;
  return new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit'}).format(date);
}
function movieDetailHtml(r){
  const item=recordCatalog(r),episodic=isEpisodicFormat(r.format),next=airTimeText(r.nextAirAt);
  const facts=[item.year,item.region,item.runtime,episodic&&r.totalEpisodes&&`全 ${r.totalEpisodes} 集`].filter(Boolean);
  const catalogBlock=(item.overview||item.cast.length||item.genres.length||item.externalRating)?`<details class="catalog-detail-more"><summary>作品资料</summary>${item.genres.length?`<div class="catalog-tags">${item.genres.map(x=>`<span>${esc(x)}</span>`).join('')}</div>`:''}${item.overview?`<p>${esc(item.overview)}</p>`:''}${item.cast.length?`<div class="catalog-cast"><b>主要演职员</b><span>${item.cast.map(esc).join(' · ')}</span></div>`:''}${item.externalRating?`<div class="catalog-rating-source">${esc(item.ratingSource||'外部评分')} <b>${esc(item.externalRating)}</b><span>资料仅为目录快照</span></div>`:''}</details>`:'';
  return `<section class="movie-detail-card">
    <div class="movie-detail-hero">${posterMarkup(item,'movie-detail-poster')}<div class="movie-detail-copy"><span class="catalog-kicker">${esc(item.format||r.format||'影视')}${item.year?` · ${esc(item.year)}`:''}</span>${item.originalTitle?`<p class="catalog-original">${esc(item.originalTitle)}</p>`:''}<div class="movie-detail-facts">${facts.map(x=>`<span>${esc(x)}</span>`).join('')}</div><div class="movie-detail-status"><span>${esc(normalizeMovieStatus(r.status))}</span>${episodic&&r.episode?`<b>看到第 ${esc(r.episode)} 集</b>`:''}</div></div></div>
    ${episodic&&next?`<div class="next-air-callout"><span class="next-air-dot" aria-hidden="true"></span><div><small>下一集${r.nextEpisode?` · 第 ${esc(r.nextEpisode)} 集`:''}</small><strong>${esc(next)}</strong></div><span class="reminder-state">${r.reminder?'提醒已开启':'未开启提醒'}</span></div>`:''}
    ${catalogBlock}
    ${r.stars?`<div class="my-rating-line"><span>我的评分</span><b>${'★'.repeat(Number(r.stars))}</b></div>`:''}
  </section>`;
}
function momentDetailHtml(r){
 const mood=momentMoods.find(item=>item.id===r.mood);
 const details=[
  r.location&&{label:'地点',value:r.location},
  r.people&&{label:'一起',value:r.people},
  r.weather&&{label:'天气',value:r.weather},
  r.momentType&&{label:'回忆',value:r.momentType}
 ].filter(Boolean);
 const tags=Array.isArray(r.tags)?r.tags:[];
 if(!mood&&!details.length&&!tags.length&&!r.favorite)return '';
 return `<section class="moment-detail-card">
   <div class="moment-detail-top">${mood?`<span class="moment-mood-pill" style="--mood:${mood.tone}"><i></i>${esc(mood.label)}</span>`:''}${r.favorite?'<span class="moment-kept">珍藏此刻</span>':''}</div>
   ${details.length?`<div class="moment-detail-grid">${details.map(item=>`<div><span>${esc(item.label)}</span><b>${esc(item.value)}</b></div>`).join('')}</div>`:''}
   ${tags.length?`<div class="catalog-tags moment-detail-tags">${tags.map(tag=>`<span>${esc(tag)}</span>`).join('')}</div>`:''}
 </section>`;
}
function workoutDetail(r){
  const metrics=r.summary||workoutMetrics(r);
  const cardio=(r.distance||r.avgHeartRate||r.calories||r.cardioType)?`<div class="cardio-summary">${r.cardioType?`<span><small>类型</small><b>${esc(r.cardioType)}</b></span>`:''}${r.distance?`<span><small>距离</small><b>${esc(r.distance)} km</b></span>`:''}${r.avgHeartRate?`<span><small>平均心率</small><b>${esc(r.avgHeartRate)} bpm</b></span>`:''}${r.calories?`<span><small>消耗</small><b>${esc(r.calories)} kcal</b></span>`:''}</div>`:'';
  if(!r.exercises?.length)return `<div class="gymstats"><span><b>${esc(r.minutes||'—')}</b>分钟</span><span><b>${esc(r.sessionRpe||r.intensity||'—')}</b>${r.sessionRpe?'RPE':'体感'}</span><span><b>${esc(r.avgHeartRate||'—')}</b>${r.avgHeartRate?'心率':'记录'}</span></div>${cardio}<div class="spec">${esc(detail(r))}</div>`;
  const blocks=r.exercises.map((x,i)=>{
    const currentBest=(x.sets||[]).reduce((best,set)=>{
      const kg=Number(set.kg)||0,reps=Number(set.reps)||0;
      return kg>0&&reps>0?Math.max(best,kg*(1+reps/30)):best;
    },0);
    const previousBest=exerciseBest1RM(x.name,r.id);
    const isPR=currentBest>0&&previousBest>0&&currentBest>previousBest;
    return `<section class="liftblock"><div class="exbar"><h4>${esc(x.name)}</h4><span class="exercise-badges">${isPR?'<b class="pr-badge">PR</b>':''}<span class="tiny">EX. ${String(i+1).padStart(2,'0')}</span></span></div><span class="small">${esc(x.load)}${x.load==='单只哑铃'?' · 按每只重量记录':''}${x.rest?` · 休息 ${esc(x.rest)} 秒`:''}</span>${x.note?`<p class="exercise-note">${esc(x.note)}</p>`:''}<table aria-label="${esc(x.name)}逐组明细"><thead><tr><th>组序</th><th>类型</th><th>负重</th><th>完成</th><th>RPE</th></tr></thead><tbody>${x.sets.map((s,j)=>`<tr><td>第 ${j+1} 组</td><td>${esc(s.type||'正式')}</td><td>${x.load==='自重'?'自重':esc(s.kg)+' kg'}</td><td>${esc(s.reps)} 次</td><td>${esc(s.rpe||'—')}</td></tr>`).join('')}</tbody></table></section>`;
  }).join('');
  return `<div class="gymstats"><span><b>${esc(r.minutes||'—')}</b>分钟</span><span><b>${metrics.volume>=1000?(metrics.volume/1000).toFixed(1)+'k':metrics.volume}</b>容量 kg</span><span><b>${metrics.sets}</b>实际组数</span><span><b>${metrics.top1rm||'—'}</b>估算 1RM</span></div>${cardio}<div class="training-detail-meta">${r.sessionRpe?`<span>训练 RPE ${esc(r.sessionRpe)}</span>`:''}${r.bodyWeight?`<span>体重 ${esc(r.bodyWeight)} kg</span>`:''}${r.sleepHours?`<span>睡眠 ${esc(r.sleepHours)} 小时</span>`:''}${r.trainingPlace?`<span>${esc(r.trainingPlace)}</span>`:''}</div>${blocks}${r.intensity?`<div class="small">整场体感 · ${esc(r.intensity)}</div>`:''}`;
}
function show(r){
  if(!r)return;
  let extra='';
  if(r.kind==='moment')extra=momentDetailHtml(r);
  if(r.kind==='movie')extra=movieDetailHtml(r);
  if(r.kind==='gym')extra=workoutDetail(r);
  const canEp=r.kind==='movie'&&isEpisodicFormat(r.format)&&['在看','追更中'].includes(r.status||'')&&(!r.totalEpisodes||Number(r.episode||0)<Number(r.totalEpisodes));
  const actions=`<div class="detail-actions">${canEp?'<button type="button" class="btn-ep" id="epPlusBtn">＋1 集</button>':''}<button type="button" id="editEntryBtn">编辑手记</button><button type="button" class="btn-danger" id="delEntryBtn">删除</button></div>`;
  open(types[r.kind],`<span class="tiny">${esc(r.date)}　${esc(r.time)}</span><h3>${esc(r.title)}</h3>${media(r)?`<div class="detailmedia">${media(r,true)}</div>`:''}${extra}${r.note?`<p class="note">${esc(r.note)}</p>`:''}<p class="small">${r.user?'已安全保存在本机浏览器':'示例手记 · 可在个人空间中清除'}</p>${actions}${r.kind==='gym'?'<button class="logcta" id="writegym">＋ 记我的训练</button>':''}`);
  if(r.kind==='gym')$('#writegym').onclick=()=>write('gym');
  if(canEp)$('#epPlusBtn').onclick=async()=>{
    r.episode=String((Number(r.episode)||0)+1);
    if(r.totalEpisodes&&Number(r.episode)>=Number(r.totalEpisodes))r.status='已看完';
    r.updatedAt=new Date().toISOString();
    if(window.JournalStorage)await JournalStorage.saveEntry(r,null,entries);
    today();if(page==='library')library();
    show(r);
    say(r.status==='已看完'?`已看完「${r.title}」`:`已更新至第 ${r.episode} 集`);
  };
  $('#editEntryBtn').onclick=()=>write(r.kind,r);
  const delBtn=$('#delEntryBtn');
  let armedTimer=null;
  delBtn.onclick=async()=>{
    if(!delBtn.classList.contains('armed')){
      delBtn.classList.add('armed');
      delBtn.textContent='确认删除？';
      clearTimeout(armedTimer);
      armedTimer=setTimeout(()=>{delBtn.classList.remove('armed');delBtn.textContent='删除'},3200);
      return;
    }
    clearTimeout(armedTimer);
    const idx=entries.findIndex(x=>x.id===r.id);
    const removed=r;
    entries=entries.filter(x=>x.id!==r.id);
    let savedMedia={savedBlob:null,savedBlobs:[]};
    if(window.JournalStorage)savedMedia=await JournalStorage.deleteEntry(removed,entries,true);
    lastDeleted={entry:removed,index:idx,media:savedMedia};
    closeSheet();
    today();if(page==='library')library();
    say(`已删除「${removed.title}」`,{
      label:'撤销',
      duration:5000,
      onAction:async()=>{
        if(!lastDeleted||lastDeleted.entry.id!==removed.id)return;
        const restore=lastDeleted;
        lastDeleted=null;
        const pos=Math.min(Math.max(0,restore.index),entries.length);
        entries.splice(pos,0,restore.entry);
        if(window.JournalStorage){
          const blobs=restore.media?.savedBlobs||[];
          await JournalStorage.saveEntry(restore.entry,blobs.length?blobs:restore.media?.savedBlob||null,entries);
        }
        today();if(page==='library')library();
        say(`已恢复「${restore.entry.title}」`);
      }
    });
  };
}
const field=(label,name,attrs='')=>`<label class="formfield">${label}<input name="${name}" ${attrs}></label>`;
const sel=(label,name,opts)=>`<label class="formfield">${label}<select name="${name}">${opts.map(x=>`<option>${x}</option>`).join('')}</select></label>`;
const text=(label,name,ph)=>`<label class="formfield">${label}<textarea name="${name}" maxlength="1200" placeholder="${ph}"></textarea></label>`;
const presets={
 chest:{label:'胸部',moves:[['器械推胸','总重量'],['上斜哑铃卧推','单只哑铃'],['蝴蝶机夹胸','总重量']]},
 back:{label:'背部',moves:[['高位下拉','总重量'],['坐姿划船','总重量'],['单臂哑铃划船','单只哑铃']]},
 legs:{label:'下肢',moves:[['腿举','总重量'],['坐姿腿弯举','总重量'],['徒手深蹲','自重']]},
 shoulders:{label:'肩部',moves:[['哑铃肩推','单只哑铃'],['侧平举','单只哑铃'],['面拉','总重量']]},
 arms:{label:'手臂',moves:[['绳索下压','总重量'],['哑铃弯举','单只哑铃'],['锤式弯举','单只哑铃']]}
};
const setKinds=['正式','热身','递减','力竭'];
function previousExercise(name){
 const key=String(name||'').trim().toLowerCase();
 if(!key)return null;
 const sorted=[...entries].filter(r=>r.kind==='gym'&&Array.isArray(r.exercises)).sort((a,b)=>(String(b.date||'')+String(b.time||'')).localeCompare(String(a.date||'')+String(a.time||'')));
 for(const workout of sorted){
  const exercise=workout.exercises.find(item=>String(item.name||'').trim().toLowerCase()===key&&item.sets?.length);
  if(exercise)return {exercise,workout};
 }
 return null;
}
function previousExerciseText(name){
 const found=previousExercise(name);
 if(!found)return '还没有同动作历史';
 const set=found.exercise.sets[found.exercise.sets.length-1];
 return `上次 ${found.workout.date.slice(5)} · ${set.kg==null?'自重':set.kg+' kg'} × ${set.reps} 次`;
}
function setVolume(exercise,set){
 if(!set?.reps)return 0;
 const kg=Number(set.kg)||0;
 const multiplier=exercise.load==='单只哑铃'?2:1;
 return kg*multiplier*Number(set.reps||0);
}
function workoutMetrics(workout){
 let volume=0,sets=0,reps=0,top1rm=0;
 for(const exercise of workout.exercises||[]){
  for(const set of exercise.sets||[]){
   sets++;
   reps+=Number(set.reps)||0;
   volume+=setVolume(exercise,set);
   const kg=Number(set.kg)||0,rep=Number(set.reps)||0;
   if(kg>0&&rep>0)top1rm=Math.max(top1rm,kg*(1+rep/30));
  }
 }
 return {volume:Math.round(volume),sets,reps,top1rm:top1rm?Math.round(top1rm*10)/10:0};
}
function exerciseBest1RM(name,excludeId=''){
 const key=String(name||'').trim().toLowerCase();
 return entries.filter(r=>r.kind==='gym'&&r.id!==excludeId).reduce((best,workout)=>{
  for(const exercise of workout.exercises||[]){
   if(String(exercise.name||'').trim().toLowerCase()!==key)continue;
   for(const set of exercise.sets||[]){
    const kg=Number(set.kg)||0,reps=Number(set.reps)||0;
    if(kg>0&&reps>0)best=Math.max(best,kg*(1+reps/30));
   }
  }
  return best;
 },0);
}
function addExercise(focus=false,prefill=null,meta=null){
 const box=document.createElement('details');box.className='exercise';box.open=focus||!$('#exlist').children.length;box.innerHTML=`<summary><b class="exnum"></b><strong class="movetitle"></strong><small class="excount"></small></summary><p class="exercise-history"></p><details class="moveconfig"><summary>动作、负重与休息</summary><label class="formfield">动作名称<input class="exname" list="moves" required pattern=".*\\S.*" maxlength="60" placeholder="例如：器械推胸"></label><div class="pair"><label class="formfield">负重记法<select class="load"><option>总重量</option><option>单只哑铃</option><option>自重</option><option>助力重量</option><option>器械重量</option></select></label><label class="formfield">组间休息<input class="rest" type="number" min="0" max="900" step="5" inputmode="numeric" value="${esc(meta?.rest||90)}" placeholder="秒"></label></div><label class="formfield">动作备注<input class="exnote" maxlength="160" value="${esc(meta?.note||'')}" placeholder="例如：节奏 3-1-1"></label><button type="button" class="rmex">移除动作</button></details><div class="setlabels"><span>组</span><span>类型</span><span>重量 kg</span><span>次数</span><span>RPE</span><span></span></div><div class="sets"></div><button type="button" class="addset">＋ 再记一组</button>`;box.querySelector('.moveconfig').open=!prefill;
 $('#exlist').append(box);
 const load=box.querySelector('.load'),sets=box.querySelector('.sets');
 if(prefill){box.querySelector('.exname').value=prefill[0];load.value=prefill[1];box.dataset.optional='yes'}
 const exname=box.querySelector('.exname'),history=box.querySelector('.exercise-history');
 function paintPrevious(){history.textContent=previousExerciseText(exname.value);history.classList.toggle('has-history',Boolean(previousExercise(exname.value)))}
 exname.addEventListener('input',paintPrevious);paintPrevious();
 function refresh(){let rows=[...sets.children];rows.forEach((row,i)=>{row.firstElementChild.textContent=i+1;row.querySelector('.delset').disabled=rows.length===1;let kg=row.querySelector('.kg');kg.disabled=load.value==='自重';kg.placeholder=kg.disabled?'自重':'kg';kg.setAttribute('aria-label',`第 ${i+1} 组重量 kg`);row.querySelector('.reps').setAttribute('aria-label',`第 ${i+1} 组次数`);row.querySelector('.rpe').setAttribute('aria-label',`第 ${i+1} 组 RPE`)});box.querySelector('.setlabels').children[2].textContent=load.value==='单只哑铃'?'每只 kg':load.value==='自重'?'自重':'重量 kg'}
 function addSet(move=false){let last=sets.lastElementChild,row=document.createElement('div');row.className='setline';row.innerHTML=`<span></span><button type="button" class="setkind" title="点击切换组类型">正式</button><input class="kg" type="number" min="0" step="any" inputmode="decimal" required><input class="reps" type="number" min="1" step="1" inputmode="numeric" placeholder="次" required><input class="rpe" type="number" min="1" max="10" step="0.5" inputmode="decimal" placeholder="—"><button type="button" class="delset" aria-label="移除此组">×</button>`;if(last){row.querySelector('.kg').value=last.querySelector('.kg').value;row.querySelector('.reps').value=last.querySelector('.reps').value;row.querySelector('.rpe').value=last.querySelector('.rpe').value}row.querySelector('.setkind').onclick=e=>{const current=e.currentTarget.dataset.kind||'正式';const next=setKinds[(setKinds.indexOf(current)+1)%setKinds.length];e.currentTarget.dataset.kind=next;e.currentTarget.textContent=next;e.currentTarget.classList.toggle('warm',next==='热身');e.currentTarget.classList.toggle('hard',next==='力竭'||next==='递减')};row.querySelector('.delset').onclick=()=>{row.remove();refresh()};sets.append(row);refresh();if(move){let target=row.querySelector('.reps');target.focus();target.select()}}
 load.onchange=()=>{if(load.value==='自重')sets.querySelectorAll('.kg').forEach(k=>k.value='');refresh()};
 box.querySelector('.addset').onclick=()=>addSet(true);box.querySelector('.rmex').onclick=()=>{box.remove();numberExercises()};addSet();numberExercises();if(focus)box.querySelector('.exname').focus()
}
function numberExercises(){let boxes=[...document.querySelectorAll('#exlist .exercise')];boxes.forEach((b,i)=>{b.querySelector('.exnum').textContent=String(i+1).padStart(2,'0');b.querySelector('.rmex').disabled=boxes.length===1});refreshSave()}
function refreshSave(){
 const form=$('#entryform');if(!form)return;
 let total=0;
 const workout={exercises:[]};
 for(const b of form.querySelectorAll('.exercise')){
  const name=b.querySelector('.exname').value.trim(),load=b.querySelector('.load').value;
  b.querySelector('.movetitle').textContent=name||'自定义动作';
  const rows=[...b.querySelectorAll('.setline')];
  const sets=rows.filter(row=>{
   const kg=row.querySelector('.kg'),rep=row.querySelector('.reps');
   return name&&rep.value!==''&&rep.validity.valid&&(kg.disabled||kg.value!==''&&kg.validity.valid);
  }).map(row=>({kg:row.querySelector('.kg').disabled?null:Number(row.querySelector('.kg').value)||0,reps:Number(row.querySelector('.reps').value)||0}));
  const count=sets.length;
  b.querySelector('.excount').textContent=count?`${count} 组`:'';
  total+=count;
  if(sets.length)workout.exercises.push({load,sets});
 }
 const metrics=workoutMetrics(workout);
 if($('#metricSets'))$('#metricSets').textContent=metrics.sets;
 if($('#metricVolume'))$('#metricVolume').textContent=metrics.volume>=1000?`${(metrics.volume/1000).toFixed(1)}k`:String(metrics.volume);
 if($('#metricReps'))$('#metricReps').textContent=metrics.reps;
 const gym=form.elements.kind.value==='gym',isEdit=form.dataset.editing==='1';
 form.querySelector('.submit').textContent=gym?(form.elements.gymMode?.value==='逐组记录'?`保存训练 · 已记 ${total} 组`:'保存训练'):(isEdit?'保存修改':'放进手记');
}
function workoutEditor(){
 const names=new Set(['杠铃深蹲','哑铃卧推','俯卧撑','罗马尼亚硬拉','引体向上','平板支撑',...Object.values(presets).flatMap(p=>p.moves.map(m=>m[0]))]);
 return `<div class="training-mode-row">${sel('记录方式','gymMode',['逐组记录','有氧记录','仅记时长与感受'])}</div><div class="session-metrics" id="sessionMetrics" aria-label="本次训练实时统计"><span><small>动作容量</small><b id="metricVolume">0</b><em>kg</em></span><span><small>完成组数</small><b id="metricSets">0</b><em>组</em></span><span><small>总次数</small><b id="metricReps">0</b><em>次</em></span></div><div id="strength"><p class="gym-preset-label">今天练哪里？</p><div class="gym-picks" role="group" aria-label="训练预制模板">${Object.entries(presets).map(([k,v])=>`<button type="button" data-preset="${k}" aria-pressed="false">${v.label}</button>`).join('')}</div><p class="small" id="presetHint" aria-live="polite">选模板带入常用动作，也可以从空白开始。</p><datalist id="moves">${[...names].map(x=>`<option value="${x}"></option>`).join('')}</datalist><div id="exlist"></div><button type="button" class="newex">＋ 添加动作</button></div><div id="cardioFields" hidden><div class="pair">${field('距离（公里）','distance','type="number" min="0" step="0.01" inputmode="decimal"')}${field('平均心率（次/分）','avgHeartRate','type="number" min="30" max="240" inputmode="numeric"')}</div><div class="pair">${field('消耗（千卡，可选）','calories','type="number" min="0" inputmode="numeric"')}${sel('有氧类型','cardioType',['未记录','跑步','骑行','游泳','快走','力量循环'])}</div></div><div class="pair">${field('时长（分钟，可选）','minutes','type="number" min="1" max="1440"')}${sel('整场体感','intensity',['未记录','轻松','适中','有点累','很累'])}</div><details class="training-more"><summary>更多训练状态</summary><div class="pair">${field('训练 RPE（1–10）','sessionRpe','type="number" min="1" max="10" step="0.5" inputmode="decimal"')}${field('体重（kg，可选）','bodyWeight','type="number" min="20" max="400" step="0.1" inputmode="decimal"')}</div><div class="pair">${field('昨晚睡眠（小时）','sleepHours','type="number" min="0" max="24" step="0.5" inputmode="decimal"')}${field('训练地点','trainingPlace','maxlength="80" placeholder="例如：家中、健身房"')}</div></details>`}
function wirePresets(){
 const drafts=new Map(),area=$('#strength'),list=$('#exlist'),title=$('#entrytitle');let current='';
 $('.gym-picks').onclick=e=>{const btn=e.target.closest('[data-preset]');if(!btn)return;
  const key=btn.dataset.preset===current?'':btn.dataset.preset;
  const fragment=document.createDocumentFragment();while(list.firstChild)fragment.append(list.firstChild);
  drafts.set(current,{fragment,title:title.value});current=key;area.dataset.preset=key;
  const cached=drafts.get(key),p=presets[key];
  if(cached){list.append(cached.fragment);title.value=cached.title;numberExercises()}else{title.value=p.label+'训练';for(const m of p.moves)addExercise(false,m)}
  for(const b of area.querySelectorAll('.gym-picks button'))b.setAttribute('aria-pressed',String(b.dataset.preset===key));
  $('#presetHint').textContent=key?'只填今天做过的组，没做的动作会自动略过。再点已选模板可返回自定义。':'选模板带入常用动作，也可以从空白开始。';
  syncOptional();refreshSave();$('#entry-scroll').scrollTop=0
 };
 function syncOptional(){list.querySelectorAll('[data-optional] .setline').forEach(row=>{const kg=row.querySelector('.kg'),reps=row.querySelector('.reps'),started=reps.value!==''||(!kg.disabled&&kg.value!=='');kg.required=started&&!kg.disabled;reps.required=started})}
 list.addEventListener('input',syncOptional);list.addEventListener('click',syncOptional);list.addEventListener('change',syncOptional);
}
function movieStatusButtons(status,episodic){
 const options=episodic?movieStatuses:movieStatuses.filter(x=>x!=='追更中');
 return options.map(x=>`<button type="button" data-movie-status="${x}" aria-pressed="${x===status}">${x}</button>`).join('');
}
function catalogResultHtml(item){
 const facts=[item.year,item.region,item.format].filter(Boolean).join(' · ');
 return `<button type="button" class="catalog-result" data-catalog-id="${esc(item.catalogId)}" role="option">${posterMarkup(item,'catalog-result-poster')}<span class="catalog-result-copy"><strong>${esc(item.title)}</strong><small>${esc(item.originalTitle||facts)}</small><em>${esc(facts)}</em></span><i aria-hidden="true">＋</i></button>`;
}
function movieEditorHtml(editing){
 const item=editing?.catalog&&typeof editing.catalog==='object'?editing.catalog:null;
 const format=editing?.format||item?.format||'电影';
 const status=normalizeMovieStatus(editing?.status);
 const reminder=Boolean(editing?.reminder);
 const source=window.MovieCatalog?.isRemote?'在线目录':'演示资料';
 return `<div class="movie-editor" id="movieEditor">
   <div class="catalog-search-wrap">
     <label class="catalog-search" for="catalogSearchInput">
       <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg>
       <input id="catalogSearchInput" type="search" placeholder="搜索电影、剧集或番剧名称" autocomplete="off" aria-label="搜索影视作品">
       <span class="catalog-source">${source}</span>
     </label>
     <div id="catalogResults" class="catalog-results" role="listbox" aria-label="影视搜索结果" hidden></div>
   </div>
   <div id="catalogSelected" class="catalog-selected" hidden></div>
   <div id="catalogEmpty" class="catalog-empty"><span class="catalog-empty-mark" aria-hidden="true">◎</span><div><strong>输入作品名称，自动填入资料</strong><small>也可以直接在左侧手填片名；网络目录接入前使用演示资料。</small></div></div>
   <input type="hidden" name="catalogJson" id="catalogJson" value="${esc(item?JSON.stringify(item):'')}">
   <input type="hidden" name="status" id="movieStatus" value="${esc(status)}">
   <input type="hidden" name="reminder" id="movieReminder" value="${reminder?'1':'0'}">
   <div class="movie-controls">
     <label class="movie-format-control"><span>作品类型</span><select name="format">${['电影','剧集','番剧','纪录片'].map(x=>`<option${x===format?' selected':''}>${x}</option>`).join('')}</select></label>
     <div class="movie-status-control"><span>观看状态</span><div class="movie-status-chips" id="movieStatusChips">${movieStatusButtons(status,isEpisodicFormat(format))}</div></div>
   </div>
   <section class="movie-follow-panel" id="movieFollow" hidden>
     <div class="movie-follow-head"><span>追更进度</span><small id="nextAirShort">${esc(airTimeText(editing?.nextAirAt)||'更新时间待同步')}</small></div>
     <div class="episode-progress">
       <button type="button" data-progress-step="-1" aria-label="减少一集">−</button>
       <label>看到第<input name="episode" type="number" min="0" max="99999" value="${esc(editing?.episode||'')}" inputmode="numeric">集</label>
       <span>/</span>
       <label>全<input name="totalEpisodes" type="number" min="0" max="99999" value="${esc(editing?.totalEpisodes||item?.totalEpisodes||'')}" inputmode="numeric">集</label>
       <button type="button" data-progress-step="1" aria-label="增加一集">＋</button>
     </div>
     <input type="hidden" name="nextEpisode" value="${esc(editing?.nextEpisode||item?.nextEpisode||'')}">
     <label class="catalog-date-field">下一集更新<input name="nextAirAt" type="datetime-local" value="${esc(editing?.nextAirAt||item?.nextAirAt||'')}"></label>
     <button type="button" class="reminder-toggle" id="movieReminderToggle" aria-pressed="${reminder?'true':'false'}"><span class="switch-track" aria-hidden="true"><i></i></span><span>更新时提醒我</span></button>
   </section>
   <div class="movie-personal-row"><span>我的评分</span><input type="hidden" name="stars" value="${esc(editing?.stars||'未评分')}"><div class="star-picker" role="group" aria-label="我的评分">${[1,2,3,4,5].map(n=>`<button type="button" data-star="${n}" aria-label="${n} 星">★</button>`).join('')}</div></div>
   <details class="movie-extra-fold"><summary>封面与作品资料</summary><label class="formfield">自定义封面（可选）<input name="file" type="file" accept="image/*"></label><p class="hintbox">网络封面将在目录接口接通后自动缓存；上传自定义封面可以覆盖默认封面。</p></details>
 </div>`;
}
function wireMovieEditor(form,editing){
 const search=form.querySelector('#catalogSearchInput');
 const results=form.querySelector('#catalogResults');
 const selected=form.querySelector('#catalogSelected');
 const empty=form.querySelector('#catalogEmpty');
 const statusChips=form.querySelector('#movieStatusChips');
 const follow=form.querySelector('#movieFollow');
 const reminderToggle=form.querySelector('#movieReminderToggle');
 const nextAirShort=form.querySelector('#nextAirShort');
 const ratingPicker=form.querySelector('.star-picker');
 const ratingInput=form.elements.stars;
 let catalogItem=editing?.catalog&&typeof editing.catalog==='object'?{...editing.catalog}:null;
 let currentResults=[];
 let searchTimer=0;
 let searchSerial=0;
 function paintRating(value){
   const num=Number(value)||0;
   ratingPicker.querySelectorAll('button').forEach(b=>b.classList.toggle('on',Number(b.dataset.star)<=num));
 }
 function paintItem(){
   form._catalogItem=catalogItem;
   form.elements.catalogJson.value=catalogItem?JSON.stringify(catalogItem):'';
   if(!catalogItem){
     selected.hidden=true;
     selected.innerHTML='';
     empty.hidden=false;
     return;
   }
   empty.hidden=true;
   selected.hidden=false;
   const facts=[catalogItem.year,catalogItem.region,catalogItem.runtime,catalogItem.airStatus].filter(Boolean);
   const next=catalogItem.nextAirAt?airTimeText(catalogItem.nextAirAt):'';
   selected.innerHTML=`<div class="catalog-work-card">
     <div class="catalog-work-poster">${posterMarkup(catalogItem)}</div>
     <div class="catalog-work-copy"><span class="catalog-kicker">${esc(catalogItem.providerLabel||'作品资料')} · ${esc(catalogItem.format||'影视')}</span><strong class="catalog-work-title">${esc(catalogItem.title)}</strong>${catalogItem.originalTitle?`<p class="catalog-original">${esc(catalogItem.originalTitle)}</p>`:''}<div class="catalog-facts">${facts.map(x=>`<span>${esc(x)}</span>`).join('')}</div><div class="catalog-work-actions"><span class="catalog-matched"><i aria-hidden="true"></i>已匹配</span><button type="button" data-change-catalog>更换作品</button></div></div>
   </div>
   ${catalogItem.overview||catalogItem.cast?.length||catalogItem.genres?.length||next?`<details class="catalog-work-more"><summary>查看自动获取的作品资料</summary>${catalogItem.genres?.length?`<div class="catalog-tags">${catalogItem.genres.map(x=>`<span>${esc(x)}</span>`).join('')}</div>`:''}${catalogItem.overview?`<p>${esc(catalogItem.overview)}</p>`:''}${catalogItem.cast?.length?`<div class="catalog-cast"><b>主要演职员</b><span>${catalogItem.cast.map(esc).join(' · ')}</span></div>`:''}${next?`<div class="catalog-next-source"><b>下一集</b><span>${esc(next)}</span></div>`:''}</details>`:''}`;
 }
 function paintControls(){
   const format=form.elements.format.value;
   const episodic=isEpisodicFormat(format);
   let status=normalizeMovieStatus(form.elements.status.value);
   if(!episodic&&status==='追更中')status='想看';
   form.elements.status.value=status;
   statusChips.innerHTML=movieStatusButtons(status,episodic);
   const following=episodic&&status==='追更中';
   follow.hidden=!following;
   if(following){
     const next=airTimeText(form.elements.nextAirAt?.value);
     if(nextAirShort)nextAirShort.textContent=next||'更新时间待同步';
   }
   reminderToggle.setAttribute('aria-pressed',String(form.elements.reminder.value==='1'));
 }
 function fillFromItem(item){
   if(!item)return;
   catalogItem={...item};
   form.elements.title.value=item.title||form.elements.title.value;
   form.elements.format.value=item.format||({movie:'电影',series:'剧集',anime:'番剧'}[item.type]||'电影');
   if(form.elements.totalEpisodes&&item.totalEpisodes)form.elements.totalEpisodes.value=item.totalEpisodes;
   if(form.elements.nextEpisode)form.elements.nextEpisode.value=item.nextEpisode||'';
   if(form.elements.nextAirAt&&item.nextAirAt)form.elements.nextAirAt.value=item.nextAirAt;
   paintItem();
   paintControls();
 }
 function showSuggestions(){
   currentResults=window.MovieCatalog?.suggestions?.()||[];
   if(!currentResults.length){results.hidden=true;return}
   results.innerHTML=`<div class="catalog-results-label">演示目录 · 可直接选择</div>${currentResults.map(catalogResultHtml).join('')}`;
   results.hidden=false;
 }
 function showResults(items,message=''){
   currentResults=items||[];
   results.innerHTML=currentResults.length
     ? `<div class="catalog-results-label">找到 ${currentResults.length} 个匹配作品</div>${currentResults.map(catalogResultHtml).join('')}`
     : `<div class="catalog-no-results">${esc(message||'没有找到对应作品，可以在左侧直接手填片名。')}</div>`;
   results.hidden=false;
 }
 search.addEventListener('focus',()=>{if(!search.value.trim())showSuggestions()});
 search.addEventListener('input',()=>{
   const query=search.value.trim();
   clearTimeout(searchTimer);
   searchSerial++;
   if(!query){showSuggestions();return}
   if(query.length<2){showResults([],'再输入一个字即可搜索。');return}
   results.hidden=false;
   results.innerHTML='<div class="catalog-searching"><i></i>正在查找作品资料</div>';
   const serial=searchSerial;
   searchTimer=setTimeout(async()=>{
     const items=await window.MovieCatalog?.search(query)||[];
     if(serial!==searchSerial)return;
     showResults(items);
   },180);
 });
 search.addEventListener('keydown',e=>{if(e.key==='Escape'){results.hidden=true;search.blur()}});
 search.addEventListener('blur',()=>setTimeout(()=>{results.hidden=true},160));
 results.addEventListener('click',e=>{
   const button=e.target.closest('[data-catalog-id]');
   if(!button)return;
   const item=currentResults.find(x=>x.catalogId===button.dataset.catalogId);
   if(!item)return;
   fillFromItem(item);
   results.hidden=true;
   search.value='';
   say('已匹配作品资料');
 });
 statusChips.addEventListener('click',e=>{
   const button=e.target.closest('[data-movie-status]');
   if(!button)return;
   form.elements.status.value=button.dataset.movieStatus;
   paintControls();
 });
 form.elements.format.addEventListener('change',paintControls);
 form.elements.nextAirAt?.addEventListener('change',paintControls);
 selected.addEventListener('click',e=>{
   if(!e.target.closest('[data-change-catalog]'))return;
   catalogItem=null;
   form.elements.catalogJson.value='';
   form._catalogItem=null;
   paintItem();
   search.focus();
 });
 follow.addEventListener('click',e=>{
   const step=e.target.closest('[data-progress-step]');
   if(step&&form.elements.episode){
     const delta=Number(step.dataset.progressStep)||0;
     const total=Number(form.elements.totalEpisodes?.value)||Infinity;
     const next=Math.max(0,Math.min(total,(Number(form.elements.episode.value)||0)+delta));
     form.elements.episode.value=String(next);
     form.elements.episode.dispatchEvent(new Event('input',{bubbles:true}));
   }
 });
 reminderToggle.addEventListener('click',()=>{
   const next=form.elements.reminder.value!=='1';
   form.elements.reminder.value=next?'1':'0';
   paintControls();
 });
 if(ratingInput.value&&ratingInput.value!=='未评分')paintRating(ratingInput.value);
 ratingPicker.addEventListener('click',e=>{
   const button=e.target.closest('[data-star]');
   if(!button)return;
   const next=ratingInput.value===button.dataset.star?'未评分':button.dataset.star;
   ratingInput.value=next;
   paintRating(next);
 });
 paintItem();
 paintControls();
}
function weatherSnapshot(){
 const condition=$('#weatherCond')?.textContent?.trim()||'';
 const temp=$('#weatherTemp')?.textContent?.trim()||'';
 return [condition,temp].filter(Boolean).join(' · ');
}
function momentEditorHtml(editing){
 const mood=editing?.mood||'calm';
 const momentType=editing?.momentType||'日常';
 const tags=Array.isArray(editing?.tags)?editing.tags.join('，'):(editing?.tags||'');
 const favorite=Boolean(editing?.favorite);
 const weather=editing?.weather||weatherSnapshot();
 const attachments=Array.isArray(editing?.attachments)?editing.attachments.filter(item=>item.url):[];
 return `<div class="moment-editor" id="momentEditor">
   <div class="moment-capture-row">
     <label class="moment-upload">
       <input id="momentFiles" name="momentFiles" type="file" accept="image/*,video/*" multiple>
       <span class="moment-upload-mark" aria-hidden="true">＋</span>
       <span><b>加入照片或视频</b><small>最多 9 份 · 可稍后补充</small></span>
     </label>
     <span class="moment-media-count" id="momentMediaCount">${attachments.length?`${attachments.length} 份回忆`:'还没有附件'}</span>
   </div>
   <div class="moment-media-preview" id="momentMediaPreview">${attachments.map((item,index)=>`<figure>${item.video?`<video muted playsinline preload="metadata" src="${esc(item.url)}"></video>`:`<img src="${esc(item.url)}" alt="已保存的生活照片 ${index+1}" loading="lazy">`}</figure>`).join('')}</div>
   <div class="moment-choice-block"><span>此刻像什么</span><div class="moment-mood-grid" id="momentMoodGrid"><input type="hidden" name="mood" value="${esc(mood)}">${momentMoods.map(item=>`<button type="button" data-moment-mood="${item.id}" aria-pressed="${mood===item.id}" style="--mood:${item.tone}"><i></i>${item.label}</button>`).join('')}</div></div>
   <div class="moment-choice-block"><span>归入哪种回忆</span><div class="moment-type-chips" id="momentTypeChips"><input type="hidden" name="momentType" value="${esc(momentType)}">${momentTypes.map(item=>`<button type="button" data-moment-type="${item}" aria-pressed="${momentType===item}">${item}</button>`).join('')}</div></div>
   <div class="pair moment-context-fields">
     <label class="formfield">地点<input name="location" maxlength="80" placeholder="例如：江边、家中" value="${esc(editing?.location||'')}"></label>
     <label class="formfield">和谁一起<input name="people" maxlength="80" placeholder="可选" value="${esc(editing?.people||'')}"></label>
   </div>
   <label class="formfield">标签<input name="tags" maxlength="120" placeholder="用空格或逗号分开，例如：晚风 散步 秋天" value="${esc(tags)}"></label>
   <div class="moment-context-line">
     <button type="button" class="moment-weather-chip" id="momentWeatherChip" aria-pressed="${Boolean(weather)}"><span>天气</span><b>${esc(weather||'记录此刻天气')}</b></button>
     <input type="hidden" name="weather" id="momentWeather" value="${esc(weather)}">
     <button type="button" class="moment-favorite" id="momentFavorite" aria-pressed="${favorite?'true':'false'}"><span>☆</span>珍藏此刻</button>
     <input type="hidden" name="favorite" id="momentFavoriteValue" value="${favorite?'1':'0'}">
   </div>
   <button type="button" class="moment-remove-media" id="momentRemoveMedia" ${attachments.length?'':'hidden'}>移除已保存的附件</button>
 </div>`;
}
function wireMomentEditor(form,editing){
 const fileInput=form.querySelector('#momentFiles');
 const preview=form.querySelector('#momentMediaPreview');
 const count=form.querySelector('#momentMediaCount');
 const removeButton=form.querySelector('#momentRemoveMedia');
 const moodGrid=form.querySelector('#momentMoodGrid');
 const typeChips=form.querySelector('#momentTypeChips');
 const weatherButton=form.querySelector('#momentWeatherChip');
 const weatherInput=form.querySelector('#momentWeather');
 const favoriteButton=form.querySelector('#momentFavorite');
 const favoriteInput=form.querySelector('#momentFavoriteValue');
 let previewUrls=[];
 let removeExisting=false;
 form._momentFiles=[];
 function releasePreviews(){previewUrls.forEach(url=>{try{URL.revokeObjectURL(url)}catch{}});previewUrls=[]}
 function paintFiles(files){
   releasePreviews();
   const selected=[...files].slice(0,9);
   form._momentFiles=selected;
   preview.innerHTML=selected.map((file,index)=>{
     const url=URL.createObjectURL(file);previewUrls.push(url);
     return `<figure>${file.type.startsWith('video/')?`<video muted playsinline preload="metadata" src="${url}"></video>`:`<img src="${url}" alt="待保存照片 ${index+1}">`}<span>${index+1}</span></figure>`;
   }).join('');
   count.textContent=selected.length?`已选择 ${selected.length} 份`:(removeExisting?'附件已移除':'还没有附件');
   if(selected.length)removeButton.hidden=true;
 }
 fileInput.addEventListener('change',()=>{
   if(fileInput.files.length>9)say('一次最多放入 9 份照片或视频');
   paintFiles(fileInput.files);
 });
 removeButton.addEventListener('click',()=>{
   removeExisting=true;
   form._removeExistingMomentMedia=true;
   preview.innerHTML='';
   count.textContent='附件已移除';
   removeButton.hidden=true;
   fileInput.value='';
 });
 moodGrid.addEventListener('click',e=>{
   const button=e.target.closest('[data-moment-mood]');
   if(!button)return;
   moodGrid.querySelector('input[name=mood]').value=button.dataset.momentMood;
   moodGrid.querySelectorAll('button').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
 });
 typeChips.addEventListener('click',e=>{
   const button=e.target.closest('[data-moment-type]');
   if(!button)return;
   typeChips.querySelector('input[name=momentType]').value=button.dataset.momentType;
   typeChips.querySelectorAll('button').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
 });
 weatherButton.addEventListener('click',()=>{
   const next=weatherInput.value?'':weatherSnapshot();
   weatherInput.value=next;
   weatherButton.querySelector('b').textContent=next||'记录此刻天气';
   weatherButton.setAttribute('aria-pressed',String(Boolean(next)));
 });
 favoriteButton.addEventListener('click',()=>{
   const next=favoriteInput.value!=='1';
   favoriteInput.value=next?'1':'0';
   favoriteButton.setAttribute('aria-pressed',String(next));
 });
 window.addEventListener('beforeunload',releasePreviews,{once:true});
}
function fields(k,editing=null){
 const isGym=k==='gym',meta=$('.metafold');meta.open=!isGym;meta.querySelector('summary').textContent=isGym?'本次训练信息':'手记信息';$('#entryform').classList.toggle('training',isGym);
 let h=k==='moment'?momentEditorHtml(editing):k==='movie'?movieEditorHtml(editing):workoutEditor();
 $('#specific').innerHTML=h;$('#titlelabel').firstChild.textContent=k==='movie'?'片名':k==='gym'?'训练名称（可选）':'为这一刻起个标题';$('#entrytitle').required=k!=='gym';$('#entrytitle').placeholder=k==='movie'?'选择网络作品，或直接填写片名':k==='gym'?'例如：下肢力量':'例如：街角新开了一家花店';
 if(k==='gym'){
  addExercise();wirePresets();$('.newex').onclick=()=>addExercise(true);
  const mode=$('[name=gymMode]'),strength=$('#strength'),cardio=$('#cardioFields'),metrics=$('#sessionMetrics');
  const applyMode=()=>{
   const group=mode.value==='逐组记录',cardioMode=mode.value==='有氧记录';
   strength.hidden=!group;cardio.hidden=!cardioMode;metrics.hidden=!group;
   if(group){strength.removeAttribute('inert');strength.querySelectorAll('[data-suspended]').forEach(el=>{el.disabled=false;delete el.dataset.suspended})}
   else{strength.setAttribute('inert','');strength.querySelectorAll('input:not(:disabled),select:not(:disabled)').forEach(el=>{el.dataset.suspended='';el.disabled=true})}
   refreshSave();
  };
  mode.addEventListener('change',applyMode);applyMode();
 }
 if(k==='moment')wireMomentEditor($('#entryform'),editing);
 if(k==='movie')wireMovieEditor($('#entryform'),editing);
 if(isGym){const mode=$('[name=gymMode]').closest('label'),fold=document.createElement('details');fold.className='modefold';fold.innerHTML='<summary>更改记录方式</summary>';$('#specific').append(fold);fold.append(mode)}
 refreshSave();
}
function write(initial='moment',editing=null){
 const now=new Date(),time=[now.getHours(),now.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':');
 const curDay=todayStr();
 const initKind=editing?editing.kind:initial;
 const label=editing?'编辑手记':initKind==='gym'?'记录训练':'记一笔';
 open(label,`<form id="entryform" data-editing="${editing?'1':'0'}"><div id="entry-scroll"><div class="entry-meta"><input type="hidden" name="kind" value="${initKind}"><div class="kind-seg glass-pill" role="group" aria-label="记录类型"><span class="seg-slider" aria-hidden="true"></span>${Object.entries(types).map(([k,v])=>`<button type="button" data-kind-pick="${k}" aria-pressed="${k===initKind}">${v}</button>`).join('')}</div><details class="metafold"><summary>手记信息</summary><label id="titlelabel" class="formfield">标题<input name="title" id="entrytitle" required maxlength="80"></label><div class="pair">${field('日期','date',`type="date" value="${editing?.date||curDay}" required`)}${field('时间','time',`type="time" value="${editing?.time||time}" required`)}</div></details></div><div class="entry-work"><div id="specific"></div>${text('留一句话（可选）','note','以后翻到这一天，你想记起什么？')}</div></div><div class="entry-footer"><p class="hintbox">${editing?'修改将即时保存到本机，刷新不丢失。':'内容保存在本机浏览器，支持在个人空间导出备份。'}</p><button class="primary submit" type="submit">${editing?'保存修改':'放进手记'}</button></div></form>`);
 let form=$('#entryform');
 let removeExistingMedia=false;
 const kindSeg=$('.kind-seg');
 const selectKind=k=>{
  form.elements.kind.value=k;
  kindSeg.querySelectorAll('[data-kind-pick]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kindPick===k)));
  fields(k,editing);
  if(editing&&editing.mediaId&&!removeExistingMedia&&k==='movie'){
   const fileInput=form.querySelector('input[type="file"]');
   if(fileInput){
    fileInput.closest('label').insertAdjacentHTML('beforebegin',`<div class="media-current" id="mediaCurrentBar"><span>已保存附件（选择新文件将替换）</span><button type="button" id="removeMediaBtn">移除附件</button></div>`);
    $('#removeMediaBtn').onclick=()=>{removeExistingMedia=true;$('#mediaCurrentBar')?.remove()};
   }
  }
  requestAnimationFrame(()=>syncSlider(kindSeg,kindSeg.querySelector('[aria-pressed="true"]')));
 };
 kindSeg.onclick=e=>{const b=e.target.closest('[data-kind-pick]');if(!b)return;selectKind(b.dataset.kindPick)};
 selectKind(initKind);
 if(editing){
  form.elements.title.value=editing.title||'';
  form.elements.note.value=editing.note||'';
  if(editing.kind==='movie'){
   if(editing.format)form.elements.format.value=editing.format;
   if(editing.status)form.elements.status.value=normalizeMovieStatus(editing.status);
   if(editing.episode&&form.elements.episode)form.elements.episode.value=editing.episode;
   if(editing.totalEpisodes&&form.elements.totalEpisodes)form.elements.totalEpisodes.value=editing.totalEpisodes;
   if(editing.nextAirAt&&form.elements.nextAirAt)form.elements.nextAirAt.value=editing.nextAirAt;
   if(editing.nextEpisode&&form.elements.nextEpisode)form.elements.nextEpisode.value=editing.nextEpisode;
   if(editing.reminder)form.elements.reminder.value='1';
   if(editing.stars){form.elements.stars.value=editing.stars;const num=Number(editing.stars)||0;$('.star-picker')?.querySelectorAll('button').forEach(b=>b.classList.toggle('on',Number(b.dataset.star)<=num))}
   form.elements.format.dispatchEvent(new Event('change',{bubbles:true}));
  }else if(editing.kind==='gym'){
   if(editing.gymMode&&form.elements.gymMode)form.elements.gymMode.value=editing.gymMode;
   if(editing.minutes)form.elements.minutes.value=editing.minutes;
   if(editing.intensity)form.elements.intensity.value=editing.intensity;
   for(const key of ['distance','avgHeartRate','calories','cardioType','sessionRpe','bodyWeight','sleepHours','trainingPlace']){
    if(editing[key]&&form.elements[key])form.elements[key].value=editing[key];
   }
   if(editing.exercises?.length){
    $('#exlist').replaceChildren();
    for(const ex of editing.exercises){
     addExercise(false,[ex.name,ex.load],ex);
     const box=$('#exlist').lastElementChild;
     delete box.dataset.optional;
     const sets=box.querySelector('.sets');
     sets.replaceChildren();
     for(const s of ex.sets){
      box.querySelector('.addset').click();
      const row=sets.lastElementChild;
      if(s.kg!=null)row.querySelector('.kg').value=s.kg;
      row.querySelector('.reps').value=s.reps;
      if(s.rpe)row.querySelector('.rpe').value=s.rpe;
      if(s.type&&s.type!=='正式'){
       const kind=row.querySelector('.setkind');kind.dataset.kind=s.type;kind.textContent=s.type;kind.classList.toggle('warm',s.type==='热身');kind.classList.toggle('hard',s.type==='力竭'||s.type==='递减');
      }
     }
    }
    numberExercises();
   }
   form.elements.gymMode?.dispatchEvent(new Event('change',{bubbles:true}));
  }
 }
 for(const event of ['input','change','click'])form.addEventListener(event,refreshSave);
 form.addEventListener('invalid',e=>{for(let p=e.target.parentElement;p&&p!==form;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true},true);
 form.onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(form));if(!d.title.trim()&&d.kind!=='gym'){form.elements.title.setCustomValidity('请写一个标题');form.elements.title.reportValidity();form.elements.title.oninput=()=>form.elements.title.setCustomValidity('');return}const newId='u_'+Date.now().toString(36)+'_'+(++serial);let r={...(editing||{}),...d,id:editing?editing.id:newId,title:d.title.trim()||'今日训练',user:editing?editing.user:true,updatedAt:new Date().toISOString()};
 if(!editing)r.createdAt=r.updatedAt;
 if(d.kind==='movie'){
  const catalogJson=d.catalogJson;
  delete r.catalogJson;
  if(catalogJson){
   try{r.catalog=JSON.parse(catalogJson)}catch{}
  }
  r.status=normalizeMovieStatus(d.status);
  r.reminder=d.reminder==='1';
  if(!r.reminder)delete r.reminder;
  for(const key of ['episode','totalEpisodes','nextEpisode','nextAirAt']){if(!r[key])delete r[key]}
 }
 if(d.kind==='moment'){
  r.tags=String(d.tags||'').split(/[,，、\s]+/).map(x=>x.trim()).filter(Boolean).slice(0,12);
  if(!r.tags.length)delete r.tags;
  r.favorite=d.favorite==='1';
  if(!r.favorite)delete r.favorite;
  for(const key of ['location','people','weather','mood','momentType']){if(!r[key])delete r[key]}
  delete r.momentFiles;
 }
 if(d.kind==='gym'&&d.gymMode==='逐组记录'){
  r.template=$('#strength').dataset.preset||null;
  r.exercises=[...form.querySelectorAll('.exercise')].map(b=>{
   const load=b.querySelector('.load').value;
   return {
    name:b.querySelector('.exname').value.trim(),
    load,
    rest:Number(b.querySelector('.rest').value)||0,
    note:b.querySelector('.exnote').value.trim(),
    sets:[...b.querySelectorAll('.setline')].filter(row=>row.querySelector('.reps').value!=='').map(row=>({
     kg:load==='自重'?null:Number(row.querySelector('.kg').value),
     reps:Number(row.querySelector('.reps').value),
     rpe:row.querySelector('.rpe').value?Number(row.querySelector('.rpe').value):null,
     type:row.querySelector('.setkind').dataset.kind||'正式'
    }))
   };
  }).filter(x=>x.name&&x.sets.length);
  if(!r.exercises.length){const first=form.querySelector('.reps');first.closest('.exercise').open=true;first.focus();first.setCustomValidity('至少记录一组实际完成的训练');first.reportValidity();first.setCustomValidity('');return}
  r.summary=workoutMetrics(r);
 }else if(d.kind==='gym'){
  delete r.exercises;
  delete r.summary;
 }
 if(d.kind==='gym'){
  for(const key of ['distance','avgHeartRate','calories','sessionRpe','bodyWeight','sleepHours']){if(r[key]===''||r[key]==null)delete r[key]}
  if(r.cardioType==='未记录')delete r.cardioType;
  if(!r.trainingPlace)delete r.trainingPlace;
 }
 if(r.intensity==='未记录')delete r.intensity;if(r.stars==='未评分')delete r.stars;
 const fileObj=d.file&&d.file.size?d.file:null;
 const momentFiles=Array.isArray(form._momentFiles)?form._momentFiles:[];
 delete r.file;
 if(editing){const idx=entries.findIndex(x=>x.id===editing.id);if(idx>=0)entries[idx]=r}else{entries.unshift(r)}
 if(window.JournalStorage){
  if(removeExistingMedia&&!fileObj)await JournalStorage.removeMedia(r,entries);
  else if(form._removeExistingMomentMedia&&!momentFiles.length)await JournalStorage.removeMedia(r,entries);
  else await JournalStorage.saveEntry(r,momentFiles.length?momentFiles:fileObj,entries);
 }else{
  const fallbackFile=momentFiles[0]||fileObj;
  if(fallbackFile){r.url=URL.createObjectURL(fallbackFile);r.video=fallbackFile.type.startsWith('video/')}
  if((removeExistingMedia||form._removeExistingMomentMedia)&&!fallbackFile){delete r.mediaId;delete r.url;delete r.video;delete r.attachments}
 }
 closeSheet();filter='all';today();if(!editing)go('archive');else if(page==='library')library();
 say(editing?'手记已更新并保存':'已保存到本机手记')}}
