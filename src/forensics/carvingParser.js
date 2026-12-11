const zlib = require('node:zlib');

const SIGNATURES = [
  { name: 'JPEG', magic: Buffer.from([0xff, 0xd8, 0xff]), desc: 'JPEG image data, JFIF/Exif standard', ext: 'jpg', footer: Buffer.from([0xff, 0xd9]) },
  { name: 'PNG', magic: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), desc: 'PNG image', ext: 'png', footer: Buffer.from([0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]) },
  { name: 'GIF89a', magic: Buffer.from('GIF89a', 'ascii'), desc: 'GIF image data, version "89a"', ext: 'gif', footer: Buffer.from([0x00, 0x3b]) },
  { name: 'PDF', magic: Buffer.from('%PDF-', 'ascii'), desc: 'PDF document', ext: 'pdf', footer: Buffer.from('%%EOF', 'ascii') },
  { name: 'ZIP', magic: Buffer.from([0x50, 0x4b, 0x03, 0x04]), desc: 'Zip archive data', ext: 'zip', footer: Buffer.from([0x50, 0x4b, 0x05, 0x06]) },
  { name: 'GZIP', magic: Buffer.from([0x1f, 0x8b, 0x08]), desc: 'gzip compressed data', ext: 'gz', footer: null },
  { name: 'ELF', magic: Buffer.from([0x7f, 0x45, 0x4c, 0x46]), desc: 'ELF executable/binary', ext: 'elf', footer: null },
  { name: 'SQLITE', magic: Buffer.from('SQLite format 3\0', 'ascii'), desc: 'SQLite 3.x database', ext: 'sqlite', footer: null },
];

function scanBinwalk(buffer) {
  const hits = [];
  for (const sig of SIGNATURES) {
    let pos = 0;
    while (pos < buffer.length) {
      const idx = buffer.indexOf(sig.magic, pos);
      if (idx === -1) break;
      let extra = sig.desc;
      if (sig.name === 'ZIP' && idx + 30 <= buffer.length) {
        const fnLen = buffer.readUInt16LE(idx + 26);
        if (fnLen > 0 && fnLen < 256 && idx + 30 + fnLen <= buffer.length) {
          const fname = buffer.subarray(idx + 30, idx + 30 + fnLen).toString('utf8');
          if (/^[\x20-\x7e]+$/.test(fname)) {
            extra += `, name: "${fname}"`;
          }
        }
      }
      hits.push({
        offset: idx,
        hexOffset: '0x' + idx.toString(16).toUpperCase(),
        type: sig.name,
        ext: sig.ext,
        description: extra,
        footer: sig.footer,
      });
      pos = idx + sig.magic.length;
    }
  }
  hits.sort((a, b) => a.offset - b.offset);
  return hits;
}

function carveEmbeddedFiles(buffer) {
  const hits = scanBinwalk(buffer);
  const carved = [];
  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    if (h.offset === 0 && i === 0 && hits.length === 1) continue; // only root file itself
    let end = buffer.length;
    if (h.footer) {
      const fIdx = buffer.indexOf(h.footer, h.offset + 4);
      if (fIdx !== -1) {
        end = fIdx + h.footer.length;
        if (h.type === 'ZIP' && end + 18 <= buffer.length) {
          const commentLen = buffer.readUInt16LE(end + 14);
          end = Math.min(buffer.length, end + 16 + commentLen);
        }
      }
    }
    const slice = buffer.subarray(h.offset, end);
    carved.push({
      offset: h.offset,
      hexOffset: h.hexOffset,
      type: h.type,
      ext: h.ext,
      filename: `${h.offset.toString(16).toUpperCase()}.${h.ext}`,
      data: slice,
    });
  }
  return carved;
}

function parseZipEntries(buffer) {
  // Parse ZIP local file headers or Central Directory
  const entries = [];
  let pos = 0;
  while (pos + 30 <= buffer.length) {
    const idx = buffer.indexOf(Buffer.from([0x50, 0x4b, 0x03, 0x04]), pos);
    if (idx === -1 || idx + 30 > buffer.length) break;
    const compression = buffer.readUInt16LE(idx + 8);
    const compSize = buffer.readUInt32LE(idx + 18);
    const uncompSize = buffer.readUInt32LE(idx + 22);
    const fnLen = buffer.readUInt16LE(idx + 26);
    const exLen = buffer.readUInt16LE(idx + 28);
    const dataStart = idx + 30 + fnLen + exLen;
    if (dataStart > buffer.length) break;
    const name = buffer.subarray(idx + 30, idx + 30 + fnLen).toString('utf8');
    const compData = compSize > 0 && dataStart + compSize <= buffer.length
      ? buffer.subarray(dataStart, dataStart + compSize)
      : Buffer.alloc(0);

    let extracted = null;
    if (compression === 0) {
      extracted = compData;
    } else if (compression === 8 && compData.length > 0) {
      try {
        extracted = zlib.inflateRawSync(compData);
      } catch {
        extracted = null;
      }
    }

    entries.push({
      name,
      compression,
      compSize,
      uncompSize: extracted ? extracted.length : uncompSize,
      data: extracted,
    });
    pos = dataStart + Math.max(compSize, 1);
  }
  return entries;
}

function inspectSteghide(buffer, filename, passphrase = null) {
  // Inspect real trailing data / custom CyberQuest stego container / PNG LSB / JPEG comment
  const isJpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng = buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isBmp = buffer.length >= 2 && buffer[0] === 0x42 && buffer[1] === 0x4d;

  if (!isJpeg && !isPng && !isBmp) {
    return {
      supported: false,
      message: `steghide: the file format of "${filename}" is not supported (supports JPEG, PNG, BMP).`,
    };
  }

  // 1. Check for explicit CQSTEG marker (used if instructor/tool embeds passphrase-protected stego or appended payload)
  const marker = Buffer.from('CQSTEG:', 'ascii');
  const mIdx = buffer.indexOf(marker);
  if (mIdx !== -1) {
    const payloadStr = buffer.subarray(mIdx + marker.length).toString('utf8');
    try {
      const parsed = JSON.parse(payloadStr);
      if (parsed.passphrase && passphrase !== parsed.passphrase) {
        return {
          supported: true,
          hasEmbedded: true,
          locked: true,
          embeddedName: parsed.filename || 'secret.txt',
          size: Buffer.from(parsed.content || '', 'utf8').length,
          message: passphrase === null
            ? `embedded file "${parsed.filename || 'secret.txt'}" (${Buffer.from(parsed.content || '', 'utf8').length} bytes), passphrase protected.`
            : 'steghide: could not extract any data with that passphrase!',
        };
      }
      return {
        supported: true,
        hasEmbedded: true,
        locked: false,
        embeddedName: parsed.filename || 'secret.txt',
        content: Buffer.from(parsed.content || '', 'utf8'),
        message: `embedded file "${parsed.filename || 'secret.txt'}" found (${Buffer.from(parsed.content || '', 'utf8').length} bytes).`,
      };
    } catch {
      // ignore malformed
    }
  }

  // 2. Check trailing bytes after JPEG EOI (FF D9) or PNG IEND
  if (isJpeg) {
    const eoi = buffer.lastIndexOf(Buffer.from([0xff, 0xd9]));
    if (eoi !== -1 && eoi + 2 < buffer.length) {
      const trailing = buffer.subarray(eoi + 2);
      const printable = trailing.toString('utf8').replace(/\0+$/g, '').trim();
      if (trailing.length > 0) {
        return {
          supported: true,
          hasEmbedded: true,
          locked: false,
          embeddedName: 'extracted_trailing.txt',
          content: trailing,
          message: `Found ${trailing.length} trailing bytes after JPEG EOI marker (0xFFD9)${printable ? `: preview "${printable.slice(0, 60)}"` : ''}.`,
        };
      }
    }
  }

  if (isPng) {
    const iend = buffer.indexOf(Buffer.from([0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]));
    if (iend !== -1 && iend + 8 < buffer.length) {
      const trailing = buffer.subarray(iend + 8);
      if (trailing.length > 0) {
        return {
          supported: true,
          hasEmbedded: true,
          locked: false,
          embeddedName: 'extracted_trailing.txt',
          content: trailing,
          message: `Found ${trailing.length} trailing bytes after PNG IEND chunk.`,
        };
      }
    }
    // Also check PNG tEXt/zTXt chunk hint
    const textChunkIdx = buffer.indexOf(Buffer.from('tEXt', 'ascii'));
    if (textChunkIdx !== -1) {
      return {
        supported: true,
        hasEmbedded: false,
        message: `"${filename}": No steghide container found. Tip: PNG metadata chunks (tEXt) are present — try \`exiftool ${filename}\` or \`strings ${filename}\`.`,
      };
    }
  }

  // 3. Check BMP LSB stego (if pixel array has LSB ASCII text terminated by \0\0\0)
  if (isBmp && buffer.length > 54) {
    const dataOffset = buffer.readUInt32LE(10);
    if (dataOffset < buffer.length) {
      const pixels = buffer.subarray(dataOffset);
      let bits = '';
      let out = '';
      for (let i = 0; i < Math.min(pixels.length, 4096); i++) {
        bits += (pixels[i] & 1).toString();
        if (bits.length === 8) {
          const code = parseInt(bits, 2);
          bits = '';
          if (code === 0) break;
          if ((code >= 0x20 && code <= 0x7e) || code === 0x0a) {
            out += String.fromCharCode(code);
          } else {
            out = '';
            break;
          }
        }
      }
      if (out.length >= 6) {
        return {
          supported: true,
          hasEmbedded: true,
          locked: false,
          embeddedName: 'lsb_secret.txt',
          content: Buffer.from(out, 'utf8'),
          message: `Detected LSB-encoded ASCII payload in BMP pixels (${out.length} bytes).`,
        };
      }
    }
  }

  return {
    supported: true,
    hasEmbedded: false,
    message: `"${filename}": capacity ~${Math.floor(buffer.length / 16)} bytes. No embedded steghide data detected.`,
  };
}

module.exports = {
  scanBinwalk,
  carveEmbeddedFiles,
  parseZipEntries,
  inspectSteghide,
};
