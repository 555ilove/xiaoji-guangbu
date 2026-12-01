export function parseMultipart(bodyBuffer, contentType) {
  const match = /boundary=(?:"([^"]+)"|([^;\s]+))/i.exec(contentType || '');
  if (!match) return { fields: {}, files: [] };
  const boundary = match[1] || match[2];
  const delim = Buffer.from(`--${boundary}`);
  const fields = {};
  const files = [];

  let pos = bodyBuffer.indexOf(delim);
  while (pos !== -1) {
    pos += delim.length;
    if (bodyBuffer[pos] === 0x2d && bodyBuffer[pos + 1] === 0x2d) break; // --
    if (bodyBuffer[pos] === 0x0d && bodyBuffer[pos + 1] === 0x0a) pos += 2;

    const next = bodyBuffer.indexOf(delim, pos);
    if (next === -1) break;

    let partEnd = next;
    if (bodyBuffer[partEnd - 2] === 0x0d && bodyBuffer[partEnd - 1] === 0x0a) {
      partEnd -= 2;
    }

    const headerSep = bodyBuffer.indexOf(Buffer.from('\r\n\r\n'), pos);
    if (headerSep !== -1 && headerSep < partEnd) {
      const headerText = bodyBuffer.subarray(pos, headerSep).toString('utf8');
      const content = bodyBuffer.subarray(headerSep + 4, partEnd);
      const nameMatch = /name="([^"]+)"/i.exec(headerText);
      const fileMatch = /filename="([^"]*)"/i.exec(headerText);
      const typeMatch = /content-type:\s*([^\r\n]+)/i.exec(headerText);
      const fieldName = nameMatch ? nameMatch[1] : '';
      if (fileMatch) {
        files.push({
          field: fieldName,
          filename: fileMatch[1],
          mimeType: (typeMatch ? typeMatch[1] : 'application/octet-stream').trim(),
          buffer: content
        });
      } else if (fieldName) {
        fields[fieldName] = content.toString('utf8');
      }
    }
    pos = next;
  }
  return { fields, files };
}
