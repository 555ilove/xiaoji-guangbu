'use strict';
(function(global){
  const DB_NAME='rizhi_journal_db';
  const DB_VER=1;
  const LS_ENTRIES='rizhi_entries_v1';
  const LS_INIT='rizhi_initialized_v1';
  let dbPromise=null;
  const blobCache=new Map();
  const urlCache=new Map();

  function openDB(){
    if(dbPromise)return dbPromise;
    if(typeof indexedDB==='undefined')return Promise.resolve(null);
    dbPromise=new Promise(resolve=>{
      try{
        const req=indexedDB.open(DB_NAME,DB_VER);
        req.onupgradeneeded=e=>{
          const db=e.target.result;
          if(!db.objectStoreNames.contains('entries'))db.createObjectStore('entries',{keyPath:'id'});
          if(!db.objectStoreNames.contains('media'))db.createObjectStore('media',{keyPath:'id'});
          if(!db.objectStoreNames.contains('meta'))db.createObjectStore('meta',{keyPath:'key'});
        };
        req.onsuccess=()=>resolve(req.result);
        req.onerror=()=>resolve(null);
      }catch{
        resolve(null);
      }
    });
    return dbPromise;
  }

  function txDone(tx){
    return new Promise((resolve,reject)=>{
      tx.oncomplete=()=>resolve();
      tx.onerror=()=>reject(tx.error);
      tx.onabort=()=>reject(tx.error);
    });
  }

  function reqVal(req){
    return new Promise((resolve,reject)=>{
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
  }

  function entryMediaIds(entry){
    const ids=new Set();
    if(entry?.mediaId)ids.add(entry.mediaId);
    for(const item of entry?.attachments||[]){
      if(item?.mediaId)ids.add(item.mediaId);
      else if(item?.id)ids.add(item.id);
    }
    return [...ids];
  }

  function stripRuntime(entry){
    const copy={...entry};
    delete copy.url;
    if(Array.isArray(copy.attachments)){
      copy.attachments=copy.attachments.map(item=>{
        const next={...item};
        delete next.url;
        return next;
      });
    }
    return copy;
  }

  function mirrorLocal(list){
    try{
      localStorage.setItem(LS_ENTRIES,JSON.stringify(list.map(stripRuntime)));
      localStorage.setItem(LS_INIT,'1');
    }catch{}
  }

  function readLocalFallback(){
    try{
      const raw=localStorage.getItem(LS_ENTRIES);
      if(!raw)return null;
      const parsed=JSON.parse(raw);
      return Array.isArray(parsed)?parsed:null;
    }catch{
      return null;
    }
  }

  function bindUrl(mediaId,blob){
    if(urlCache.has(mediaId))return urlCache.get(mediaId);
    const u=URL.createObjectURL(blob);
    urlCache.set(mediaId,u);
    blobCache.set(mediaId,blob);
    return u;
  }

  function releaseUrl(mediaId){
    if(!mediaId)return;
    const u=urlCache.get(mediaId);
    if(u){try{URL.revokeObjectURL(u)}catch{}}
    urlCache.delete(mediaId);
    blobCache.delete(mediaId);
  }

  async function hydrateList(rawEntries,db){
    const mediaMap=new Map();
    if(db){
      try{
        const tx=db.transaction('media','readonly');
        const allMedia=await reqVal(tx.objectStore('media').getAll());
        for(const m of allMedia||[])mediaMap.set(m.id,m);
      }catch{}
    }
    return rawEntries.map(item=>{
      const r={...item};
      if(Array.isArray(r.attachments)&&r.attachments.length){
        r.attachments=r.attachments.map(attachment=>{
          const mediaId=attachment.mediaId||attachment.id;
          const mediaRecord=mediaMap.get(mediaId);
          if(!mediaRecord)return {...attachment,mediaId};
          return {...attachment,mediaId,url:bindUrl(mediaId,mediaRecord.blob),video:Boolean(mediaRecord.type&&mediaRecord.type.startsWith('video/'))};
        });
        const first=r.attachments.find(attachment=>attachment.url);
        if(first){
          r.mediaId=first.mediaId;
          r.url=first.url;
          r.video=Boolean(first.video);
        }
      }else if(r.mediaId&&mediaMap.has(r.mediaId)){
        const m=mediaMap.get(r.mediaId);
        r.url=bindUrl(r.mediaId,m.blob);
        r.video=Boolean(r.video||(m.type&&m.type.startsWith('video/')));
        r.attachments=[{mediaId:r.mediaId,type:m.type||'',name:m.name||'',size:m.size||0,video:r.video,url:r.url}];
      }
      return r;
    });
  }

  async function init(seeds){
    const db=await openDB();
    if(db){
      try{
        const tx=db.transaction(['meta','entries'],'readonly');
        const initFlag=await reqVal(tx.objectStore('meta').get('initialized'));
        const existing=await reqVal(tx.objectStore('entries').getAll());
        if(!initFlag&&(!existing||!existing.length)){
          const fallback=readLocalFallback();
          const initialList=fallback||(seeds||[]).map(x=>({...x}));
          const wtx=db.transaction(['meta','entries'],'readwrite');
          const estore=wtx.objectStore('entries');
          for(const item of initialList)estore.put(stripRuntime(item));
          wtx.objectStore('meta').put({key:'initialized',value:true});
          await txDone(wtx);
          mirrorLocal(initialList);
          return hydrateList(initialList,db);
        }
        const hydrated=await hydrateList(existing||[],db);
        mirrorLocal(hydrated);
        return hydrated;
      }catch{}
    }
    const localInit=localStorage.getItem(LS_INIT);
    const fallback=readLocalFallback();
    if(localInit&&fallback)return fallback;
    const initialList=(seeds||[]).map(x=>({...x}));
    mirrorLocal(initialList);
    return initialList;
  }

  async function saveEntry(entry,fileOrBlob=null,allEntries=null){
    const db=await openDB();
    const incoming=Array.isArray(fileOrBlob)?fileOrBlob.filter(Boolean):fileOrBlob?[fileOrBlob]:[];
    const oldIds=entryMediaIds(entry);
    const mediaRecords=[];
    if(incoming.length){
      for(const id of oldIds)releaseUrl(id);
      entry.attachments=[];
      incoming.forEach((blob,index)=>{
        const mediaId='m_'+entry.id+'_'+Date.now()+'_'+index;
        const url=bindUrl(mediaId,blob);
        const video=Boolean(blob.type&&blob.type.startsWith('video/'));
        entry.attachments.push({mediaId,type:blob.type||'',name:blob.name||'',size:blob.size||0,video,url});
        mediaRecords.push({id:mediaId,blob,type:blob.type||'',name:blob.name||'',size:blob.size||0});
      });
      const first=entry.attachments[0];
      entry.mediaId=first.mediaId;
      entry.url=first.url;
      entry.video=first.video;
    }
    if(db){
      try{
        const stores=mediaRecords.length||oldIds.length?['entries','media']:['entries'];
        const tx=db.transaction(stores,'readwrite');
        tx.objectStore('entries').put(stripRuntime(entry));
        if(mediaRecords.length){
          for(const id of oldIds)tx.objectStore('media').delete(id);
          for(const record of mediaRecords)tx.objectStore('media').put(record);
        }
        await txDone(tx);
      }catch{}
    }
    if(allEntries)mirrorLocal(allEntries);
    return entry;
  }

  async function deleteEntry(entry,allEntries=null,keepBlob=false){
    const db=await openDB();
    const mediaIds=entryMediaIds(entry);
    const savedBlobs=[];
    for(const mediaId of mediaIds){
      let savedBlob=blobCache.get(mediaId)||null;
      if(!savedBlob&&db){
        try{
          const rtx=db.transaction('media','readonly');
          const rec=await reqVal(rtx.objectStore('media').get(mediaId));
          if(rec?.blob)savedBlob=rec.blob;
        }catch{}
      }
      if(savedBlob)savedBlobs.push(savedBlob);
    }
    if(db){
      try{
        const stores=mediaIds.length?['entries','media']:['entries'];
        const tx=db.transaction(stores,'readwrite');
        tx.objectStore('entries').delete(entry.id);
        for(const mediaId of mediaIds)tx.objectStore('media').delete(mediaId);
        await txDone(tx);
      }catch{}
    }
    if(!keepBlob)for(const mediaId of mediaIds)releaseUrl(mediaId);
    if(allEntries)mirrorLocal(allEntries);
    return {savedBlob:savedBlobs[0]||null,savedBlobs};
  }

  async function replaceAll(list){
    const db=await openDB();
    if(db){
      try{
        const tx=db.transaction(['entries','meta'],'readwrite');
        const store=tx.objectStore('entries');
        store.clear();
        for(const item of list)store.put(stripRuntime(item));
        tx.objectStore('meta').put({key:'initialized',value:true});
        await txDone(tx);
      }catch{}
    }
    mirrorLocal(list);
  }

  async function removeMedia(entry,allEntries=null){
    const db=await openDB();
    const mediaIds=entryMediaIds(entry);
    if(db&&mediaIds.length){
      try{
        const tx=db.transaction('media','readwrite');
        for(const mediaId of mediaIds)tx.objectStore('media').delete(mediaId);
        await txDone(tx);
      }catch{}
    }
    for(const mediaId of mediaIds)releaseUrl(mediaId);
    delete entry.mediaId;
    delete entry.url;
    delete entry.video;
    delete entry.attachments;
    if(db){
      try{
        const tx=db.transaction('entries','readwrite');
        tx.objectStore('entries').put(stripRuntime(entry));
        await txDone(tx);
      }catch{}
    }
    if(allEntries)mirrorLocal(allEntries);
  }

  function blobToDataUrl(blob){
    return new Promise((resolve,reject)=>{
      const fr=new FileReader();
      fr.onload=()=>resolve(fr.result);
      fr.onerror=()=>reject(fr.error);
      fr.readAsDataURL(blob);
    });
  }

  async function dataUrlToBlob(dataUrl){
    const res=await fetch(dataUrl);
    return res.blob();
  }

  async function exportBackup(allEntries,prefs){
    const db=await openDB();
    const mediaMap=new Map();
    if(db){
      try{
        const tx=db.transaction('media','readonly');
        const allM=await reqVal(tx.objectStore('media').getAll());
        for(const m of allM||[])mediaMap.set(m.id,m);
      }catch{}
    }
    const exportedEntries=[];
    for(const item of allEntries){
      const clean=stripRuntime(item);
      const mediaIds=entryMediaIds(item);
      clean._mediaAttachments=[];
      for(const mediaId of mediaIds){
        const m=mediaMap.get(mediaId);
        const blob=m?.blob||blobCache.get(mediaId);
        if(blob){
          try{
            const dataUrl=await blobToDataUrl(blob);
            const attachment={mediaId,type:blob.type||m?.type||'',dataUrl};
            clean._mediaAttachments.push(attachment);
            if(!clean._mediaDataUrl){
              clean._mediaDataUrl=dataUrl;
              clean._mediaType=attachment.type;
            }
          }catch{}
        }
      }
      if(!clean._mediaAttachments.length)delete clean._mediaAttachments;
      exportedEntries.push(clean);
    }
    return {
      app:'日子有迹',
      version:1,
      exportedAt:new Date().toISOString(),
      prefs:prefs||{},
      entries:exportedEntries
    };
  }

  async function parseBackupFile(file){
    const text=await file.text();
    const data=JSON.parse(text);
    if(!data||!Array.isArray(data.entries))throw new Error('文件格式不正确，未找到手记列表');
    return data;
  }

  async function applyBackup(data,currentEntries,mode='merge'){
    const db=await openDB();
    const incoming=[];
    for(const raw of data.entries){
      if(!raw||typeof raw!=='object'||!raw.id||!raw.kind)continue;
      const item={...raw};
      const mediaPayloads=Array.isArray(item._mediaAttachments)
        ?item._mediaAttachments.filter(entry=>entry&&typeof entry.dataUrl==='string'&&entry.dataUrl.startsWith('data:'))
        :typeof item._mediaDataUrl==='string'&&item._mediaDataUrl.startsWith('data:')
          ?[{mediaId:item.mediaId,type:item._mediaType||'',dataUrl:item._mediaDataUrl}]
          :[];
      delete item._mediaDataUrl;
      delete item._mediaType;
      delete item._mediaAttachments;
      delete item.url;
      item.attachments=[];
      for(let index=0;index<mediaPayloads.length;index++){
        let blob=null;
        try{blob=await dataUrlToBlob(mediaPayloads[index].dataUrl)}catch{}
        if(!blob)continue;
        const mediaId=mediaPayloads[index].mediaId||item.mediaId||('m_'+item.id+'_'+Date.now()+'_'+index);
        const video=Boolean(blob.type&&blob.type.startsWith('video/'));
        item.attachments.push({mediaId,type:blob.type||mediaPayloads[index].type||'',name:'',size:blob.size||0,video,url:bindUrl(mediaId,blob)});
        if(db){
          try{
            const tx=db.transaction('media','readwrite');
            tx.objectStore('media').put({id:mediaId,blob,type:blob.type||'',name:'',size:blob.size||0});
            await txDone(tx);
          }catch{}
        }
      }
      if(item.attachments.length){
        const first=item.attachments[0];
        item.mediaId=first.mediaId;
        item.video=first.video;
        item.url=first.url;
      }else{
        delete item.mediaId;
        delete item.video;
        delete item.url;
        delete item.attachments;
      }
      incoming.push(item);
    }
    let nextList=[];
    let added=0,updated=0;
    if(mode==='replace'){
      nextList=incoming;
      added=incoming.length;
    }else{
      const map=new Map(currentEntries.map(e=>[e.id,e]));
      for(const item of incoming){
        if(map.has(item.id))updated++;else added++;
        map.set(item.id,item);
      }
      nextList=[...map.values()];
    }
    nextList.sort((a,b)=>(String(b.date||'')+String(b.time||'')).localeCompare(String(a.date||'')+String(a.time||'')));
    await replaceAll(nextList);
    return {entries:nextList,added,updated,total:nextList.length,prefs:data.prefs||null};
  }

  async function getStats(allEntries){
    let mediaCount=0,mediaBytes=0;
    const db=await openDB();
    if(db){
      try{
        const tx=db.transaction('media','readonly');
        const allM=await reqVal(tx.objectStore('media').getAll());
        mediaCount=(allM||[]).length;
        mediaBytes=(allM||[]).reduce((n,m)=>n+(m.size||m.blob?.size||0),0);
      }catch{}
    }
    const textBytes=new Blob([JSON.stringify(allEntries.map(stripRuntime))]).size;
    const sampleCount=allEntries.filter(r=>!r.user).length;
    return {
      count:allEntries.length,
      userCount:allEntries.length-sampleCount,
      sampleCount,
      mediaCount,
      totalBytes:textBytes+mediaBytes,
      engine:db?'IndexedDB':'LocalStorage'
    };
  }

  global.JournalStorage={init,saveEntry,deleteEntry,replaceAll,removeMedia,exportBackup,parseBackupFile,applyBackup,getStats};
})(window);
