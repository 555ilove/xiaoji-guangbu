const backend = require('./backend');
const store = require('./store');

function updatedTime(entry) {
  const value = Date.parse(entry && entry.updatedAt);
  return Number.isFinite(value) ? value : 0;
}

function attachmentName(attachment) {
  const path = String(attachment.filePath || '');
  return path.split('/').pop() || (attachment.type === 'video' ? 'attachment.mp4' : 'attachment.jpg');
}

async function uploadAttachment(attachment) {
  if (attachment.mediaId || !attachment.filePath) {
    return {
      mediaId: attachment.mediaId || '',
      type: attachment.type || 'image',
      name: attachment.name || attachmentName(attachment),
      size: Number(attachment.size) || 0,
      video: Boolean(attachment.video || attachment.type === 'video')
    };
  }
  const media = await backend.upload(attachment.filePath);
  return {
    ...attachment,
    mediaId: media.id,
    mediaUrl: media.url,
    type: media.video ? 'video' : attachment.type || 'image',
    name: attachment.name || attachmentName(attachment),
    size: Number(media.size || attachment.size) || 0,
    video: Boolean(media.video),
    filePath: attachment.filePath
  };
}

async function serverPayload(entry) {
  const payload = {
    ...entry,
    clientId: entry.clientRef || entry.id,
    sample: false
  };
  delete payload.id;
  delete payload.serverId;
  delete payload.user;
  delete payload.createdAt;
  delete payload.updatedAt;
  if (entry.kind === 'moment') {
    const attachments = [];
    for (const attachment of entry.attachments || []) {
      attachments.push(await uploadAttachment(attachment));
    }
    payload.attachments = attachments;
  }
  return payload;
}

function downloadFile(url) {
  return new Promise((resolve, reject) => {
    const fileUrl = backend.absoluteUrl(url);
    const request = String(fileUrl).startsWith('cloud://')
      ? wx.cloud.downloadFile({ fileID: fileUrl })
      : null;
    if (request) {
      request.then(result => {
        wx.saveFile({
          tempFilePath: result.tempFilePath,
          success(saved) {
            resolve(saved.savedFilePath);
          },
          fail: reject
        });
      }).catch(reject);
      return;
    }
    wx.downloadFile({
      url: fileUrl,
      success(result) {
        if (result.statusCode < 200 || result.statusCode >= 300) {
          reject(new Error(`附件下载失败（${result.statusCode}）`));
          return;
        }
        wx.saveFile({
          tempFilePath: result.tempFilePath,
          success(saved) {
            resolve(saved.savedFilePath);
          },
          fail: reject
        });
      },
      fail: reject
    });
  });
}

async function localAttachment(attachment, previous) {
  const matching = (previous && previous.attachments || [])
    .find(item => item.mediaId && item.mediaId === attachment.mediaId);
  if (matching && matching.filePath) return { ...attachment, filePath: matching.filePath };
  if (attachment.mediaUrl) {
    try {
      return {
        ...attachment,
        filePath: await downloadFile(attachment.mediaUrl),
        mediaUrl: backend.absoluteUrl(attachment.mediaUrl)
      };
    } catch (error) {
      return { ...attachment, mediaUrl: backend.absoluteUrl(attachment.mediaUrl) };
    }
  }
  return attachment;
}

async function localEntry(remote, previous) {
  const value = {
    ...remote,
    id: remote.id,
    serverId: remote.id,
    clientRef: remote.clientRef || remote.id,
    sample: remote.user === false || Boolean(remote.sample),
    mediaUrl: backend.absoluteUrl(remote.mediaUrl || '')
  };
  delete value.user;
  delete value.deletedAt;
  if (remote.kind === 'moment') {
    value.attachments = [];
    for (const attachment of remote.attachments || []) {
      value.attachments.push(await localAttachment({
        ...attachment,
        mediaUrl: backend.absoluteUrl(attachment.mediaUrl || '')
      }, previous));
    }
  }
  return value;
}

async function pushEntry(entry, remoteMatch) {
  const payload = await serverPayload(entry);
  if (remoteMatch) {
    const result = await backend.updateEntry(remoteMatch.id, payload);
    return result.entry;
  }
  const result = await backend.createEntry(payload);
  return result.entry;
}

async function syncNow() {
  if (!backend.enabled()) throw new Error('尚未配置后端地址');
  const session = await backend.login();
  const permissions = await backend.ledgerAccess();
  const canSyncLedger = Boolean(permissions.ledgerAdmin);
  const profile = store.getProfile();
  const me = await backend.updateMe({ nickname: profile.name, planet: profile.planet });
  let before = await backend.entries();
  const queue = store.getSyncQueue();
  if (queue.clearAll) {
    await backend.clearAll();
    before = { entries: [] };
  } else {
    for (const deletion of queue.deletes) {
      if (deletion.kind === 'ledger' && !canSyncLedger) continue;
      const remote = (before.entries || []).find(item => (
        item.id === deletion.serverId
        || item.clientRef === deletion.clientRef
      ));
      if (remote) await backend.removeEntry(remote.id);
    }
  }
  const localEntries = store.getEntries();
  const remoteByRef = new Map();
  for (const entry of before.entries || []) {
    if (entry.user === false) continue;
    remoteByRef.set(entry.clientRef || entry.id, entry);
  }

  let uploaded = 0;
  for (const entry of localEntries) {
    if (entry.sample || (entry.kind === 'ledger' && !canSyncLedger)) continue;
    const ref = entry.clientRef || entry.id;
    const remote = remoteByRef.get(ref)
      || (entry.serverId ? (before.entries || []).find(item => item.id === entry.serverId) : null);
    if (remote && updatedTime(remote) >= updatedTime(entry)) continue;
    const saved = await pushEntry(entry, remote);
    entry.serverId = saved.id;
    entry.clientRef = saved.clientRef || ref;
    uploaded += 1;
  }

  const active = await backend.entries();
  const deleted = await backend.deletedEntries();
  const localByRef = new Map(
    localEntries
      .filter(entry => !entry.sample && (entry.kind !== 'ledger' || canSyncLedger))
      .map(entry => [entry.clientRef || entry.id, entry])
  );
  const deletedRefs = new Set(
    (deleted.entries || []).map(entry => entry.clientRef || entry.id)
  );

  for (const remote of active.entries || []) {
    if (remote.user === false || (remote.kind === 'ledger' && !canSyncLedger)) continue;
    const ref = remote.clientRef || remote.id;
    if (deletedRefs.has(ref)) continue;
    const previous = localByRef.get(ref);
    if (previous && updatedTime(previous) > updatedTime(remote)) continue;
    localByRef.set(ref, await localEntry(remote, previous));
  }

  for (const remote of deleted.entries || []) {
    if (remote.kind === 'ledger' && !canSyncLedger) continue;
    const ref = remote.clientRef || remote.id;
    const previous = localByRef.get(ref);
    if (previous && updatedTime(previous) > updatedTime(remote)) continue;
    localByRef.delete(ref);
  }

  const samples = [
    ...new Map(
      localEntries
        .filter(entry => entry.sample)
        .map(entry => [entry.clientRef || entry.id, entry])
    ).values()
  ];
  const localLedgers = canSyncLedger
    ? []
    : localEntries.filter(entry => entry.kind === 'ledger');
  store.replaceAll([...samples, ...localLedgers, ...localByRef.values()]);
  store.clearSyncQueue();
  store.saveProfile({
    ...profile,
    name: me.user && me.user.nickname || session.user && session.user.nickname || profile.name
  });
  return {
    uploaded,
    downloaded: localByRef.size,
    deleted: deletedRefs.size,
    ledgerAdmin: canSyncLedger,
    syncedAt: new Date().toISOString()
  };
}

module.exports = {
  syncNow,
  updatedTime
};
