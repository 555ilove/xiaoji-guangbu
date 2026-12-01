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

function compressImage(filePath) {
  if (!wx.compressImage) return Promise.resolve(filePath);
  return new Promise(resolve => {
    wx.compressImage({
      src: filePath,
      quality: 72,
      success(result) {
        resolve(result.tempFilePath || filePath);
      },
      fail() {
        resolve(filePath);
      }
    });
  });
}

async function saveOneFile(file) {
  const rawType = file.fileType || file.type || 'image';
  const isVideo = String(rawType).startsWith('video');
  const source = isVideo
    ? file.tempFilePath || file.filePath
    : await compressImage(file.tempFilePath || file.filePath);
  return new Promise((resolve, reject) => {
    wx.saveFile({
      tempFilePath: source,
      success(result) {
        resolve({
          filePath: result.savedFilePath,
          type: isVideo ? 'video' : 'image',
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

function storageSummary() {
  if (!wx.getSavedFileList) return Promise.resolve({ count: 0, bytes: 0 });
  return new Promise(resolve => {
    wx.getSavedFileList({
      success(result) {
        const files = result.fileList || [];
        resolve({
          count: files.length,
          bytes: files.reduce((total, item) => total + (Number(item.size) || 0), 0)
        });
      },
      fail() {
        resolve({ count: 0, bytes: 0 });
      }
    });
  });
}

module.exports = {
  chooseMedia,
  persistAttachments,
  removeFiles,
  previewImages,
  storageSummary
};
