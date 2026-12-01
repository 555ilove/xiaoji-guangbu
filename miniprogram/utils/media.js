function chooseMedia(count) {
  return new Promise((resolve, reject) => {
    wx.chooseMedia({
      count,
      mediaType: ['image', 'video'],
      sourceType: ['album', 'camera'],
      sizeType: ['compressed'],
      success(result) {
        resolve(result.tempFiles || []);
      },
      fail(error) {
        if (error.errMsg && error.errMsg.includes('cancel')) resolve([]);
        else reject(error);
      }
    });
  });
}

function saveOneFile(file) {
  return new Promise((resolve, reject) => {
    wx.saveFile({
      tempFilePath: file.tempFilePath || file.filePath,
      success(result) {
        const rawType = file.fileType || file.type || 'image';
        resolve({
          filePath: result.savedFilePath,
          type: String(rawType).startsWith('video') ? 'video' : 'image',
          size: file.size || 0,
          duration: file.duration || 0
        });
      },
      fail: reject
    });
  });
}

async function persistAttachments(attachments) {
  const saved = [];
  for (const attachment of attachments || []) {
    if (attachment.filePath && !attachment.tempFilePath) {
      saved.push(attachment);
    } else if (attachment.tempFilePath) {
      saved.push(await saveOneFile(attachment));
    }
  }
  return saved;
}

function removeFiles(attachments) {
  for (const attachment of attachments || []) {
    if (!attachment.filePath) continue;
    wx.removeSavedFile({
      filePath: attachment.filePath,
      fail() {}
    });
  }
}

function previewImages(attachments, current) {
  const urls = (attachments || [])
    .filter(item => item.type !== 'video')
    .map(item => item.filePath || item.mediaUrl)
    .filter(Boolean);
  if (!urls.length) return;
  wx.previewImage({ urls, current });
}

module.exports = {
  chooseMedia,
  persistAttachments,
  removeFiles,
  previewImages
};
