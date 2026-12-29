// exifService.js - Client-side EXIF GPS & DateTimeOriginal extraction (Zero backend)
// Uses window.exifr (supports JPEG + HEIC) when loaded, with a built-in pure-JS JPEG EXIF fallback for 100% offline support.

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ExifService = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function formatDateParts(dateObj) {
    if (!(dateObj instanceof Date) || isNaN(dateObj.getTime())) return { dateStr: null, timeStr: null };
    return {
      dateStr: `${dateObj.getFullYear()}-${pad2(dateObj.getMonth() + 1)}-${pad2(dateObj.getDate())}`,
      timeStr: `${pad2(dateObj.getHours())}:${pad2(dateObj.getMinutes())}`
    };
  }

  function parseExifDateString(str) {
    if (!str) return null;
    if (str instanceof Date) return isNaN(str.getTime()) ? null : str;
    const m = String(str).trim().match(/^(\d{4})[:\-](\d{2})[:\-](\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
    if (!m) return null;
    const d = new Date(
      parseInt(m[1], 10),
      parseInt(m[2], 10) - 1,
      parseInt(m[3], 10),
      m[4] ? parseInt(m[4], 10) : 12,
      m[5] ? parseInt(m[5], 10) : 0,
      m[6] ? parseInt(m[6], 10) : 0
    );
    return isNaN(d.getTime()) ? null : d;
  }

  function dmsToDecimal(dms, ref) {
    if (!Array.isArray(dms) || dms.length < 3) return null;
    const deg = Number(dms[0]);
    const min = Number(dms[1]);
    const sec = Number(dms[2]);
    if ([deg, min, sec].some(v => isNaN(v))) return null;
    let dec = deg + min / 60 + sec / 3600;
    if (ref === 'S' || ref === 'W') dec = -Math.abs(dec);
    return Math.round(dec * 1e6) / 1e6;
  }

  /**
   * Pure-JS JPEG APP1/EXIF parser (offline fallback, works directly on ArrayBuffer).
   * Extracts GPSLatitude, GPSLongitude, GPSLatitudeRef, GPSLongitudeRef, DateTimeOriginal.
   */
  function parseJpegExifBuffer(buffer) {
    try {
      const view = new DataView(buffer);
      if (view.byteLength < 12 || view.getUint16(0, false) !== 0xFFD8) return null;

      let offset = 2;
      while (offset + 4 < view.byteLength) {
        const marker = view.getUint16(offset, false);
        offset += 2;
        if (marker === 0xFFE1) {
          // APP1 segment
          const segLength = view.getUint16(offset, false);
          if (offset + segLength > view.byteLength) break;
          // Check "Exif\0\0"
          if (view.getUint32(offset + 2, false) === 0x45786966 && view.getUint16(offset + 6, false) === 0x0000) {
            return parseTiffHeader(view, offset + 8);
          }
          offset += segLength;
        } else if ((marker & 0xFF00) !== 0xFF00) {
          break;
        } else if (marker === 0xFFDA || marker === 0xFFD9) {
          break;
        } else {
          const segLength = view.getUint16(offset, false);
          offset += segLength;
        }
      }
    } catch (e) {
      // Malformed or stripped JPEG
    }
    return null;
  }

  function readAscii(view, start, count) {
    let out = '';
    const end = Math.min(view.byteLength, start + count);
    for (let i = start; i < end; i++) {
      const ch = view.getUint8(i);
      if (ch === 0) break;
      out += String.fromCharCode(ch);
    }
    return out;
  }

  function readRational(view, offset, littleEndian) {
    if (offset + 8 > view.byteLength) return NaN;
    const num = view.getUint32(offset, littleEndian);
    const den = view.getUint32(offset + 4, littleEndian);
    return den ? num / den : 0;
  }

  function parseTiffHeader(view, tiffStart) {
    if (tiffStart + 8 > view.byteLength) return null;
    const byteOrder = view.getUint16(tiffStart, false);
    const littleEndian = byteOrder === 0x4949; // 'II'
    if (!littleEndian && byteOrder !== 0x4D4D) return null; // 'MM'
    if (view.getUint16(tiffStart + 2, littleEndian) !== 0x002A) return null;

    const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
    const ifd0Pos = tiffStart + firstIfdOffset;
    if (ifd0Pos + 2 > view.byteLength) return null;

    let exifIfdOffset = null;
    let gpsIfdOffset = null;
    let dateTimeStr = null;

    const ifd0Count = view.getUint16(ifd0Pos, littleEndian);
    for (let i = 0; i < ifd0Count; i++) {
      const entry = ifd0Pos + 2 + i * 12;
      if (entry + 12 > view.byteLength) break;
      const tag = view.getUint16(entry, littleEndian);
      const count = view.getUint32(entry + 4, littleEndian);
      const valOffset = view.getUint32(entry + 8, littleEndian);
      if (tag === 0x8769) exifIfdOffset = valOffset;
      else if (tag === 0x8825) gpsIfdOffset = valOffset;
      else if (tag === 0x0132 && !dateTimeStr) {
        dateTimeStr = readAscii(view, tiffStart + valOffset, count);
      }
    }

    // Parse Exif SubIFD for DateTimeOriginal (0x9003)
    if (exifIfdOffset != null) {
      const exifPos = tiffStart + exifIfdOffset;
      if (exifPos + 2 <= view.byteLength) {
        const count = view.getUint16(exifPos, littleEndian);
        for (let i = 0; i < count; i++) {
          const entry = exifPos + 2 + i * 12;
          if (entry + 12 > view.byteLength) break;
          const tag = view.getUint16(entry, littleEndian);
          const len = view.getUint32(entry + 4, littleEndian);
          const valOffset = view.getUint32(entry + 8, littleEndian);
          if (tag === 0x9003 || (tag === 0x9004 && !dateTimeStr)) {
            dateTimeStr = readAscii(view, tiffStart + valOffset, len);
          }
        }
      }
    }

    // Parse GPS SubIFD
    let latRef = 'N';
    let lngRef = 'E';
    let latDms = null;
    let lngDms = null;

    if (gpsIfdOffset != null) {
      const gpsPos = tiffStart + gpsIfdOffset;
      if (gpsPos + 2 <= view.byteLength) {
        const count = view.getUint16(gpsPos, littleEndian);
        for (let i = 0; i < count; i++) {
          const entry = gpsPos + 2 + i * 12;
          if (entry + 12 > view.byteLength) break;
          const tag = view.getUint16(entry, littleEndian);
          const valCount = view.getUint32(entry + 4, littleEndian);
          const valOffset = view.getUint32(entry + 8, littleEndian);

          if (tag === 0x0001) {
            latRef = String.fromCharCode(view.getUint8(entry + 8)).toUpperCase();
          } else if (tag === 0x0003) {
            lngRef = String.fromCharCode(view.getUint8(entry + 8)).toUpperCase();
          } else if (tag === 0x0002 && valCount >= 3) {
            const p = tiffStart + valOffset;
            latDms = [
              readRational(view, p, littleEndian),
              readRational(view, p + 8, littleEndian),
              readRational(view, p + 16, littleEndian)
            ];
          } else if (tag === 0x0004 && valCount >= 3) {
            const p = tiffStart + valOffset;
            lngDms = [
              readRational(view, p, littleEndian),
              readRational(view, p + 8, littleEndian),
              readRational(view, p + 16, littleEndian)
            ];
          }
        }
      }
    }

    const lat = dmsToDecimal(latDms, latRef);
    const lng = dmsToDecimal(lngDms, lngRef);
    const dateObj = parseExifDateString(dateTimeStr);
    const { dateStr, timeStr } = formatDateParts(dateObj);

    if (lat == null && lng == null && !dateObj) return null;
    return {
      lat: (lat != null && Math.abs(lat) <= 90) ? lat : null,
      lng: (lng != null && Math.abs(lng) <= 180) ? lng : null,
      dateTimeOriginal: dateObj,
      dateStr,
      timeStr
    };
  }

  /**
   * Extract GPS coordinates + DateTimeOriginal from a File/Blob/ArrayBuffer.
   * Uses exifr if available (handles HEIC/JPEG/TIFF), then falls back to pure-JS JPEG EXIF parser.
   */
  async function extract(input) {
    if (!input) return null;

    // Strategy 1: window.exifr (supports JPEG & HEIC on mobile browsers)
    if (typeof self !== 'undefined' && self.exifr && typeof self.exifr.parse === 'function') {
      try {
        const parsed = await self.exifr.parse(input, {
          gps: true,
          exif: ['DateTimeOriginal', 'CreateDate']
        });
        if (parsed) {
          const lat = typeof parsed.latitude === 'number' && !isNaN(parsed.latitude)
            ? Math.round(parsed.latitude * 1e6) / 1e6 : null;
          const lng = typeof parsed.longitude === 'number' && !isNaN(parsed.longitude)
            ? Math.round(parsed.longitude * 1e6) / 1e6 : null;
          const dateObj = parseExifDateString(parsed.DateTimeOriginal || parsed.CreateDate);
          const { dateStr, timeStr } = formatDateParts(dateObj);
          if (lat != null || lng != null || dateObj) {
            return { lat, lng, dateTimeOriginal: dateObj, dateStr, timeStr, source: 'exif' };
          }
        }
      } catch (err) {
        // Fallback silently to built-in JPEG parser
      }
    }

    // Strategy 2: Built-in pure-JS JPEG EXIF parser (works 100% offline)
    try {
      let buffer = null;
      if (input instanceof ArrayBuffer) {
        buffer = input;
      } else if (typeof input.arrayBuffer === 'function') {
        buffer = await input.arrayBuffer();
      }
      if (!buffer) return null;
      const res = parseJpegExifBuffer(buffer);
      if (res) {
        return Object.assign({ source: 'exif' }, res);
      }
    } catch (err) {
      // Ignore silently
    }

    return null;
  }

  return {
    extract,
    parseJpegExifBuffer,
    dmsToDecimal,
    parseExifDateString
  };
}));
