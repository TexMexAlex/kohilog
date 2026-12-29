// shareCardGenerator.js - 100% Client-Side Canvas 2D PNG Share Card Generator (1080x1350, 4:5)
// Designed for crisp WhatsApp & mobile sharing in KohiLog's warm neo-brutalist editorial style.

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ShareCardGenerator = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CARD_WIDTH = 1080;
  const CARD_HEIGHT = 1350;

  // KohiLog design tokens
  const PALETTE = {
    bg: '#FAF7F2',
    bgSubtle: '#F4EFEB',
    cardBg: '#FFFFFF',
    border: '#2D231E',
    textMain: '#251D18',
    textMuted: '#7E7068',
    primary: '#E07A5F',
    primaryLight: '#FDF0EC',
    honey: '#F2CC8F',
    honeyLight: '#FCF5EB',
    matcha: '#81B29A',
    matchaLight: '#EDF5F1'
  };

  /**
   * Create a clean ASCII slug for the PNG download filename (e.g. "Café Kitsuné — Paris" -> "cafe-kitsune-paris").
   */
  function slugifyFilename(name) {
    const base = String(name || 'place')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
    return `kohilog-${base || 'place'}.png`;
  }

  /**
   * Wrap text into at most `maxLines` lines, adding an ellipsis (…) if truncated.
   * Accepts any `measureWidth(str)` function so it is 100% unit-testable without Canvas.
   */
  function wrapLinesWithEllipsis(measureWidth, text, maxWidth, maxLines = 2) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    const words = clean.split(' ');
    const lines = [];
    let current = '';

    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const test = current ? `${current} ${word}` : word;
      if (measureWidth(test) <= maxWidth) {
        current = test;
      } else {
        if (current) {
          lines.push(current);
          current = word;
        } else {
          // Single very long word — hard truncate with ellipsis
          lines.push(truncateSingleLine(measureWidth, word, maxWidth));
          current = '';
        }

        if (lines.length === maxLines) {
          // We still have remaining words -> ensure last line has ellipsis
          lines[maxLines - 1] = truncateSingleLine(measureWidth, `${lines[maxLines - 1]} ${current} ${words.slice(i + 1).join(' ')}`.trim(), maxWidth);
          return lines;
        }
      }
    }

    if (current) {
      if (lines.length < maxLines) {
        lines.push(measureWidth(current) <= maxWidth ? current : truncateSingleLine(measureWidth, current, maxWidth));
      } else {
        lines[maxLines - 1] = truncateSingleLine(measureWidth, `${lines[maxLines - 1]} ${current}`, maxWidth);
      }
    }
    return lines.slice(0, maxLines);
  }

  function truncateSingleLine(measureWidth, text, maxWidth) {
    const clean = String(text || '').trim();
    if (measureWidth(clean) <= maxWidth) return clean;
    let lo = 0;
    let hi = clean.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      const candidate = clean.slice(0, mid).trimEnd() + '…';
      if (measureWidth(candidate) <= maxWidth) lo = mid;
      else hi = mid - 1;
    }
    return (clean.slice(0, Math.max(1, lo)).trimEnd()) + '…';
  }

  /**
   * Prepare tags for visual balance: deduplicate, cap to `maxVisible`, and append `+N` badge if overflow.
   */
  function formatTagPills(tags = [], maxVisible = 4) {
    if (!Array.isArray(tags) || tags.length === 0) return [];
    const unique = [];
    const seen = new Set();
    tags.forEach(t => {
      const clean = String(t || '').replace(/^#/, '').trim();
      const key = clean.toLowerCase();
      if (clean && !seen.has(key)) {
        seen.add(key);
        unique.push(clean.length > 18 ? clean.slice(0, 17).trimEnd() + '…' : clean);
      }
    });
    if (unique.length <= maxVisible) return unique;
    const overflow = unique.length - maxVisible;
    return [...unique.slice(0, maxVisible), `+${overflow}`];
  }

  /**
   * Format concise location subtitle ("City, Country" or cleaned address).
   */
  function formatLocationSubtitle(place) {
    if (!place) return '';
    const cityCountry = [place.city, place.country].filter(Boolean).join(', ');
    if (cityCountry) return cityCountry;
    if (place.location) return String(place.location).trim();
    return '';
  }

  function formatVisitDate(dateStr) {
    if (!dateStr) return '';
    try {
      const parts = String(dateStr).split('-');
      if (parts.length === 3) {
        const d = new Date(parts[0], parts[1] - 1, parts[2]);
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      }
      return String(dateStr);
    } catch (e) {
      return String(dateStr);
    }
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function normalizeSvgDataUrlForCanvas(src) {
    if (!src || !src.startsWith('data:image/svg+xml')) return src;
    try {
      const commaIdx = src.indexOf(',');
      if (commaIdx === -1) return src;
      const prefix = src.slice(0, commaIdx + 1);
      const isBase64 = /;base64/i.test(prefix);
      let svgText = isBase64 ? atob(src.slice(commaIdx + 1)) : decodeURIComponent(src.slice(commaIdx + 1));

      // Replace percentage width/height with crisp pixel dimensions from viewBox so Canvas cover cropping is exact
      const vbMatch = svgText.match(/viewBox=["']\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
      if (vbMatch) {
        const w = Math.round(parseFloat(vbMatch[1]) * 2);
        const h = Math.round(parseFloat(vbMatch[2]) * 2);
        svgText = svgText
          .replace(/(<svg[^>]*?)\swidth=["'][^"']*["']/i, `$1 width="${w}"`)
          .replace(/(<svg[^>]*?)\sheight=["'][^"']*["']/i, `$1 height="${h}"`);
        if (!/<svg[^>]*\swidth=/i.test(svgText)) {
          svgText = svgText.replace(/<svg/i, `<svg width="${w}" height="${h}"`);
        }
        return 'data:image/svg+xml;utf8,' + encodeURIComponent(svgText);
      }
    } catch (e) {}
    return src;
  }

  function loadImageForCanvas(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const finalSrc = normalizeSvgDataUrlForCanvas(src);
      const img = new Image();
      if (!finalSrc.startsWith('data:') && !finalSrc.startsWith('blob:')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = finalSrc;
    });
  }

  function drawCoverImage(ctx, img, x, y, w, h) {
    const imgRatio = img.width / img.height;
    const boxRatio = w / h;
    let sx = 0, sy = 0, sw = img.width, sh = img.height;

    if (imgRatio > boxRatio) {
      sw = img.height * boxRatio;
      sx = (img.width - sw) / 2;
    } else {
      sh = img.width / boxRatio;
      sy = (img.height - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }

  function drawGraphicPlaceholder(ctx, x, y, w, h, placeName) {
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, '#FDF3E7');
    grad.addColorStop(0.55, '#F9E6D2');
    grad.addColorStop(1, '#F3DFC8');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    // Subtle warm polka dots / architectural arcs
    ctx.save();
    ctx.strokeStyle = 'rgba(224, 122, 95, 0.16)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x + w * 0.18, y + h * 0.25, 110, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + w * 0.85, y + h * 0.78, 145, 0, Math.PI * 2);
    ctx.stroke();

    // Cute centered Moka coffee cup emblem
    const cx = x + w / 2;
    const cy = y + h * 0.44;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = PALETTE.border;
    ctx.lineWidth = 6;
    drawRoundedRect(ctx, cx - 84, cy - 60, 168, 128, 34);
    ctx.fill();
    ctx.stroke();

    // Handle
    ctx.beginPath();
    ctx.arc(cx + 88, cy + 2, 34, -Math.PI / 2, Math.PI / 2);
    ctx.strokeStyle = PALETTE.border;
    ctx.lineWidth = 10;
    ctx.stroke();

    // Saucer
    ctx.beginPath();
    ctx.ellipse(cx, cy + 78, 108, 16, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#EADBC8';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.stroke();

    // Kawaii face
    ctx.fillStyle = PALETTE.border;
    ctx.beginPath();
    ctx.arc(cx - 32, cy - 4, 8, 0, Math.PI * 2);
    ctx.arc(cx + 32, cy - 4, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFAAA6';
    ctx.beginPath();
    ctx.ellipse(cx - 52, cy + 12, 11, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 52, cy + 12, 11, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy + 10, 14, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.strokeStyle = PALETTE.border;
    ctx.lineWidth = 5;
    ctx.stroke();

    // Steam waves
    ctx.strokeStyle = PALETTE.primary;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    [-22, 22].forEach(dx => {
      ctx.beginPath();
      ctx.moveTo(cx + dx, cy - 78);
      ctx.quadraticCurveTo(cx + dx - 12, cy - 102, cx + dx, cy - 124);
      ctx.stroke();
    });

    // Highlighted café label on placeholder
    ctx.font = '700 44px Fredoka, sans-serif';
    ctx.fillStyle = PALETTE.textMain;
    ctx.textAlign = 'center';
    const lines = wrapLinesWithEllipsis(s => ctx.measureText(s).width, placeName || 'Specialty Coffee', w - 120, 2);
    lines.forEach((line, idx) => {
      ctx.fillText(line, cx, cy + 150 + idx * 54);
    });
    ctx.restore();
  }

  /**
   * Generate a crisp 1080x1350 PNG Blob + ObjectURL for a visited Place.
   */
  async function generatePng(place, options = {}) {
    // Wait for custom KohiLog fonts before drawing!
    if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
      try { await document.fonts.ready; } catch (e) {}
    }

    const canvas = document.createElement('canvas');
    canvas.width = CARD_WIDTH;
    canvas.height = CARD_HEIGHT;
    const ctx = canvas.getContext('2d');

    // 1. Warm Cream Outer Canvas Backdrop
    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

    // Subtle warm paper corner glow
    const bgGrad = ctx.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT);
    bgGrad.addColorStop(0, '#FAF7F2');
    bgGrad.addColorStop(1, '#F3ECE2');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

    // 2. Main Editorial Neo-Brutalist Card Container
    const pad = 54;
    const cardX = pad;
    const cardY = pad;
    const cardW = CARD_WIDTH - pad * 2;
    const cardH = CARD_HEIGHT - pad * 2;
    const cardRadius = 40;

    // Flat espresso offset shadow
    drawRoundedRect(ctx, cardX + 14, cardY + 14, cardW, cardH, cardRadius);
    ctx.fillStyle = PALETTE.border;
    ctx.fill();

    // Card surface
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, cardRadius);
    ctx.fillStyle = PALETTE.cardBg;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = PALETTE.border;
    ctx.stroke();

    // 3. Cover Photo Area (hero proportion — eliminates bottom dead space)
    const photoPad = 28;
    const photoX = cardX + photoPad;
    const photoY = cardY + photoPad;
    const photoW = cardW - photoPad * 2;
    const photoH = 710;
    const photoRadius = 28;

    // Determine first valid cover photo (ignoring empty/null)
    const coverSrc = options.coverPhoto !== undefined
      ? options.coverPhoto
      : (Array.isArray(place.photos) && place.photos.length > 0 ? place.photos[0] : place.photo);

    const img = coverSrc ? await loadImageForCanvas(coverSrc) : null;

    ctx.save();
    drawRoundedRect(ctx, photoX, photoY, photoW, photoH, photoRadius);
    ctx.clip();
    if (img && img.width > 0 && img.height > 0) {
      drawCoverImage(ctx, img, photoX, photoY, photoW, photoH);
      // Soft subtle bottom vignette so badges pop cleanly
      const vig = ctx.createLinearGradient(0, photoY + photoH - 140, 0, photoY + photoH);
      vig.addColorStop(0, 'rgba(37, 29, 24, 0)');
      vig.addColorStop(1, 'rgba(37, 29, 24, 0.22)');
      ctx.fillStyle = vig;
      ctx.fillRect(photoX, photoY + photoH - 140, photoW, 140);
    } else {
      drawGraphicPlaceholder(ctx, photoX, photoY, photoW, photoH, place.name);
    }
    ctx.restore();

    // Crisp border around photo
    drawRoundedRect(ctx, photoX, photoY, photoW, photoH, photoRadius);
    ctx.lineWidth = 4;
    ctx.strokeStyle = PALETTE.border;
    ctx.stroke();

    // Floating Rating Pill on cover photo (if rated)
    if (typeof place.rating === 'number' && !isNaN(place.rating)) {
      const ratingText = `★ ${place.rating.toFixed(1)}`;
      ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
      const rw = ctx.measureText(ratingText).width + 44;
      const rh = 58;
      const rx = photoX + 24;
      const ry = photoY + photoH - rh - 24;

      drawRoundedRect(ctx, rx + 4, ry + 4, rw, rh, 99);
      ctx.fillStyle = PALETTE.border;
      ctx.fill();
      drawRoundedRect(ctx, rx, ry, rw, rh, 99);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = PALETTE.border;
      ctx.stroke();

      ctx.fillStyle = PALETTE.textMain;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(ratingText, rx + 22, ry + rh / 2 + 1);
    }

    // Loved badge on top right if favorite
    if (place.favorite) {
      const fx = photoX + photoW - 78;
      const fy = photoY + 24;
      drawRoundedRect(ctx, fx + 4, fy + 4, 56, 56, 28);
      ctx.fillStyle = PALETTE.border;
      ctx.fill();
      drawRoundedRect(ctx, fx, fy, 56, 56, 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = PALETTE.border;
      ctx.stroke();
      ctx.font = '28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('❤️', fx + 28, fy + 30);
    }

    // 4. Content Section (exact top-baseline vertical rhythm — no squished title or odd gaps!)
    const contentX = cardX + 36;
    const contentW = cardW - 72;
    let cursorY = photoY + photoH + 38;

    // 4A. Café Name (max 2 lines with clean ellipsis)
    ctx.font = '700 56px Fredoka, -apple-system, sans-serif';
    ctx.fillStyle = PALETTE.textMain;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const titleLineHeight = 64;
    const titleLines = wrapLinesWithEllipsis(s => ctx.measureText(s).width, place.name || 'Coffee Place', contentW, 2);
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, contentX, cursorY + idx * titleLineHeight);
    });
    cursorY += titleLines.length * titleLineHeight;

    // 4B. Location (tight, cohesive 14px gap below café name)
    const locSubtitle = formatLocationSubtitle(place);
    if (locSubtitle) {
      cursorY += 14;
      ctx.font = '600 30px "Plus Jakarta Sans", -apple-system, sans-serif';
      ctx.fillStyle = PALETTE.textMuted;
      ctx.textBaseline = 'top';
      const locLine = truncateSingleLine(s => ctx.measureText(s).width, `📍 ${locSubtitle}`, contentW);
      ctx.fillText(locLine, contentX, cursorY);
      cursorY += 36;
    }

    // 4C. My Order (only if filled — balanced 28px gap above, 22px below)
    const orderText = String(place.drinksTasted || '').trim();
    if (orderText) {
      cursorY += 28;
      const boxH = 72;
      drawRoundedRect(ctx, contentX, cursorY, contentW, boxH, 20);
      ctx.fillStyle = PALETTE.honeyLight;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = PALETTE.border;
      ctx.stroke();

      ctx.font = '700 26px "Plus Jakarta Sans", -apple-system, sans-serif';
      ctx.fillStyle = PALETTE.textMain;
      ctx.textBaseline = 'middle';
      const orderLine = truncateSingleLine(s => ctx.measureText(s).width, `☕  ${orderText}`, contentW - 44);
      ctx.fillText(orderLine, contentX + 22, cursorY + boxH / 2 + 1);
      ctx.textBaseline = 'top';
      cursorY += boxH + 22;
    } else {
      cursorY += 26;
    }

    // 4D. Tags (balanced pills with +N overflow)
    const pills = formatTagPills(place.tags, 4);
    if (pills.length > 0) {
      ctx.font = '700 24px "Plus Jakarta Sans", -apple-system, sans-serif';
      let pillX = contentX;
      const pillH = 48;
      const pillGap = 14;
      const maxPillRight = contentX + contentW;

      for (let i = 0; i < pills.length; i++) {
        const label = pills[i].startsWith('+') ? pills[i] : `#${pills[i]}`;
        const pw = ctx.measureText(label).width + 34;
        if (pillX + pw > maxPillRight && pillX > contentX) {
          const remaining = pills.length - i;
          const plusLabel = `+${remaining}`;
          const plusW = ctx.measureText(plusLabel).width + 30;
          if (pillX + plusW <= maxPillRight) {
            drawRoundedRect(ctx, pillX, cursorY, plusW, pillH, 99);
            ctx.fillStyle = PALETTE.bgSubtle;
            ctx.fill();
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = PALETTE.border;
            ctx.stroke();
            ctx.fillStyle = PALETTE.textMuted;
            ctx.textBaseline = 'middle';
            ctx.fillText(plusLabel, pillX + 15, cursorY + pillH / 2 + 1);
          }
          break;
        }
        const isOverflow = pills[i].startsWith('+');
        drawRoundedRect(ctx, pillX, cursorY, pw, pillH, 99);
        ctx.fillStyle = isOverflow ? PALETTE.bgSubtle : PALETTE.primaryLight;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = isOverflow ? PALETTE.border : PALETTE.primary;
        ctx.stroke();

        ctx.fillStyle = isOverflow ? PALETTE.textMuted : '#A44A33';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, pillX + 17, cursorY + pillH / 2 + 1);
        pillX += pw + pillGap;
      }
    }

    // 5. Discreet Editorial Footer Signature ("KohiLog" + Visit Date)
    const footerDividerY = cardY + cardH - 92;
    const footerTextY = cardY + cardH - 46;
    ctx.beginPath();
    ctx.moveTo(contentX, footerDividerY);
    ctx.lineTo(contentX + contentW, footerDividerY);
    ctx.strokeStyle = '#E6DDD3';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textBaseline = 'middle';
    ctx.font = '700 28px Fredoka, -apple-system, sans-serif';
    ctx.fillStyle = PALETTE.textMain;
    ctx.textAlign = 'left';
    ctx.fillText('☕ KohiLog', contentX, footerTextY);

    const dateLabel = formatVisitDate(place.date);
    if (dateLabel) {
      ctx.font = '600 24px "Plus Jakarta Sans", -apple-system, sans-serif';
      ctx.fillStyle = PALETTE.textMuted;
      ctx.textAlign = 'right';
      ctx.fillText(dateLabel, contentX + contentW, footerTextY);
      ctx.textAlign = 'left';
    }
    ctx.textBaseline = 'alphabetic';

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    const objectUrl = blob && typeof URL !== 'undefined' ? URL.createObjectURL(blob) : canvas.toDataURL('image/png');
    const filename = slugifyFilename(place.name);

    return { blob, objectUrl, filename, canvas };
  }

  return {
    CARD_WIDTH,
    CARD_HEIGHT,
    slugifyFilename,
    wrapLinesWithEllipsis,
    truncateSingleLine,
    formatTagPills,
    formatLocationSubtitle,
    generatePng
  };
}));
