// bagScanner.js - Modular Coffee Bag Label Scanner & Parser (Local-First)
// Supports:
//  1) Pluggable OCR / Vision API provider via BagScanner.registerProvider(async (dataUrl) => ({ ... }))
//  2) Browser native TextDetector API (when available on Chrome Android / experimental flags)
//  3) Smart coffee-domain parser (Roaster, Name, Origin, Process, Variety, Tasting Notes)

(function (global) {
  'use strict';

  const KNOWN_ORIGINS = [
    'Ethiopia', 'Yirgacheffe', 'Sidamo', 'Guji', 'Gedeb',
    'Colombia', 'Huila', 'Cauca', 'Tolima', 'Nariño', 'Quindio',
    'Kenya', 'Nyeri', 'Kirinyaga', 'Kiambu',
    'Brazil', 'Minas Gerais', 'Cerrado', 'Mogiana',
    'Costa Rica', 'Tarrazu', 'West Valley',
    'Guatemala', 'Antigua', 'Huehuetenango',
    'Panama', 'Boquete', 'Volcan',
    'Rwanda', 'Burundi', 'Peru', 'Honduras', 'El Salvador',
    'Mexico', 'Chiapas', 'Nicaragua', 'Indonesia', 'Sumatra', 'Java',
    'India', 'Yemen', 'Bolivia', 'Ecuador', 'Tanzania', 'Uganda', 'Papua New Guinea'
  ];

  const PROCESS_PATTERNS = [
    { regex: /thermal\s*shock/i, value: 'Thermal Shock' },
    { regex: /co[-\s]?ferment(?:ed|ation)?/i, value: 'Co-fermented' },
    { regex: /anaerob(?:ic|ie).*natural|natural.*anaerob(?:ic|ie)/i, value: 'Anaerobic Natural' },
    { regex: /anaerob(?:ic|ie)/i, value: 'Anaerobic Natural' },
    { regex: /(?:black|red|yellow|white)?\s*honey/i, value: 'Honey' },
    { regex: /washed|lav[ée]|wet\s*process/i, value: 'Washed' },
    { regex: /natural|naturel|dry\s*process/i, value: 'Natural' }
  ];

  const VARIETY_PATTERNS = [
    'Geisha', 'Gesha', 'Pink Bourbon', 'Red Bourbon', 'Yellow Bourbon', 'Bourbon',
    'SL28', 'SL34', 'Heirloom', 'Caturra', 'Catuai', 'Typica', 'Pacamara',
    'Pacas', 'Maragogype', 'Castillo', 'Tabi', 'Sidra', 'Java', 'Laurina',
    'Mundo Novo', 'Ruiru 11', 'Batian', 'Chiroso', 'Wush Wush', 'Dega', 'Kurume'
  ];

  const TASTING_NOTE_KEYWORDS = [
    { regex: /blueberr|myrtill/i, tag: 'Berry' },
    { regex: /strawberr|raspberr|blackberr|berr(?:y|ies)|frambois|frais/i, tag: 'Berry' },
    { regex: /jasmin|floral|blossom|rose|hibiscus|lavender|bergamot|fleur/i, tag: 'Floral' },
    { regex: /peach|apricot|nectarine|plum|mango|passion\s*fruit|p[êe]che|abricot/i, tag: 'Stone Fruit' },
    { regex: /citrus|lemon|lime|orange|grapefruit|yuzu|mandarin|tangerine|citron|agrume/i, tag: 'Citrus' },
    { regex: /chocolat|cocoa|cacao|fudge|brownie/i, tag: 'Chocolate' },
    { regex: /caramel|toffee|butterscotch|honey|maple|panela|brown\s*sugar|miel/i, tag: 'Caramel' },
    { regex: /hazelnut|almond|walnut|pecan|peanut|praline|nutty|noisette|amande/i, tag: 'Nutty' },
    { regex: /cinnamon|cardamom|clove|ginger|chai|spic(?:e|ed|y)|cannelle|cardamome/i, tag: 'Spiced' },
    { regex: /fruit(?:y|s)|tropical|cherry|apple|pear|grape|melon|watermelon|lychee/i, tag: 'Fruity' }
  ];

  const KNOWN_ROASTERS = [
    'Kawa', 'Kawa Coffee', 'DAK', 'Dak Coffee Roasters', 'Nomad', 'La Cabra',
    'Tim Wendelboe', 'Friedhats', 'Manhattan Coffee Roasters', 'April Coffee',
    'Coffee Collective', 'Barn', 'The Barn', 'Five Elephant', 'Lomi',
    'Terres de Café', 'Belleville', 'Hexagone', 'Substance', 'Tanat',
    'MAME', 'Stoll', 'Boreals', 'Komet', 'Ko-Lab', 'Onyx', 'Sey',
    'Square Mile', 'Origin Coffee', 'Gardelli', 'Drop Coffee', 'Koppi', 'Morgon'
  ];

  let customProvider = null;

  /**
   * Register an optional custom OCR / Vision API provider.
   * Provider signature: async (imageDataUrl, options) => ({ roaster, name, origin, process, variety, tags, rawText })
   */
  function registerProvider(providerFn) {
    if (typeof providerFn === 'function') {
      customProvider = providerFn;
    }
  }

  /**
   * Parse raw text (from OCR, Vision API, or user-pasted label text) into structured coffee grain fields.
   */
  function parseBagText(rawText) {
    const text = String(rawText || '').trim();
    if (!text) return null;

    const lines = text
      .split(/\r?\n/)
      .map(l => l.trim())
      .filter(l => l.length >= 2);

    const result = {
      roaster: '',
      name: '',
      origin: '',
      process: '',
      variety: '',
      tags: []
    };

    // 1. Detect Roaster (longest match first so "Dak Coffee Roasters" beats "DAK")
    const sortedRoasters = [...KNOWN_ROASTERS].sort((a, b) => b.length - a.length);
    for (const roaster of sortedRoasters) {
      const re = new RegExp(`\\b${escapeRegex(roaster)}\\b`, 'i');
      if (re.test(text)) {
        result.roaster = roaster;
        break;
      }
    }
    if (!result.roaster) {
      const roasterLine = lines.find(l => /roast(?:er|ers|ery|ing)?|torr[ée]fact|coffee\s+co/i.test(l) && l.length <= 42);
      if (roasterLine) result.roaster = cleanLine(roasterLine);
    }

    // 2. Detect Origin (country + region if both present)
    const foundOrigins = [];
    for (const orig of KNOWN_ORIGINS) {
      const re = new RegExp(`\\b${escapeRegex(orig)}\\b`, 'i');
      if (re.test(text)) {
        foundOrigins.push(orig);
      }
    }
    if (foundOrigins.length > 0) {
      result.origin = foundOrigins.slice(0, 2).join(', ');
    }

    // 3. Detect Process
    for (const p of PROCESS_PATTERNS) {
      if (p.regex.test(text)) {
        result.process = p.value;
        break;
      }
    }

    // 4. Detect Variety
    const foundVarieties = [];
    for (const v of VARIETY_PATTERNS) {
      const re = new RegExp(`\\b${escapeRegex(v)}\\b`, 'i');
      if (re.test(text)) foundVarieties.push(v);
    }
    if (foundVarieties.length > 0) {
      result.variety = foundVarieties.slice(0, 2).join(' / ');
    }

    // 5. Detect Tasting Notes -> Grain tags
    const tagSet = new Set();
    for (const kw of TASTING_NOTE_KEYWORDS) {
      if (kw.regex.test(text)) tagSet.add(kw.tag);
    }
    result.tags = Array.from(tagSet);

    // 6. Infer Coffee Name from remaining prominent line (skip roaster, origin, process & metadata lines)
    const skipPattern = /^(origin|process|variety|varietal|altitude|elevation|roast|notes|tasting|producer|farm|region|country|net\s*wt|\d+\s*g\b|\d{3,4}\s*m\b)/i;
    const candidateLines = lines.filter(l => {
      if (l.length < 3 || l.length > 48) return false;
      const lower = l.toLowerCase();
      if (result.roaster && (lower === result.roaster.toLowerCase() || lower.includes(result.roaster.toLowerCase()))) return false;
      if (result.process && lower === result.process.toLowerCase()) return false;
      if (result.origin && result.origin.toLowerCase().split(',').every(part => lower.includes(part.trim()))) return false;
      if (skipPattern.test(l)) return false;
      return true;
    });

    if (candidateLines.length > 0) {
      // If roaster wasn't detected and there are >= 2 lines, first line is often roaster, second is coffee name
      if (!result.roaster && candidateLines.length >= 2) {
        result.roaster = cleanLine(candidateLines[0]);
        result.name = cleanLine(candidateLines[1]);
      } else {
        result.name = cleanLine(candidateLines[0]);
      }
    }

    return result;
  }

  /**
   * Scan an image DataURL using:
   *  1) Custom Vision/OCR provider if registered
   *  2) Native browser TextDetector API (Shape Detection API) if available
   *  3) Graceful fallback signalling manual/paste-text mode (zero external API keys required!)
   */
  async function scanImage(imageDataUrl, options = {}) {
    if (!imageDataUrl) {
      return { ok: false, reason: 'no_image', fields: null };
    }

    // Strategy 1: Custom Vision / OCR provider (e.g. local Tesseract or optional cloud Vision API)
    if (customProvider) {
      try {
        const providerResult = await customProvider(imageDataUrl, options);
        if (providerResult) {
          const parsed = providerResult.rawText
            ? Object.assign({}, parseBagText(providerResult.rawText), providerResult)
            : providerResult;
          return { ok: true, source: 'provider', fields: parsed };
        }
      } catch (err) {
        console.warn('BagScanner custom provider failed:', err);
      }
    }

    // Strategy 2: Native browser TextDetector API (available on Chrome Android with Shape Detection)
    if (typeof global.TextDetector === 'function') {
      try {
        const img = await loadImage(imageDataUrl);
        const detector = new global.TextDetector();
        const blocks = await detector.detect(img);
        if (Array.isArray(blocks) && blocks.length > 0) {
          const rawText = blocks.map(b => b.rawValue).filter(Boolean).join('\n');
          const fields = parseBagText(rawText);
          if (fields && hasAnyField(fields)) {
            return { ok: true, source: 'native-ocr', rawText, fields };
          }
        }
      } catch (err) {
        console.warn('Native TextDetector unavailable or failed:', err);
      }
    }

    // Strategy 3: Fallback — browser doesn't expose built-in OCR yet; prompt quick paste/manual edit
    return {
      ok: false,
      reason: 'ocr_unavailable',
      fields: null
    };
  }

  function hasAnyField(fields) {
    if (!fields) return false;
    return Boolean(
      fields.roaster || fields.name || fields.origin || fields.process ||
      fields.variety || (fields.tags && fields.tags.length > 0)
    );
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  function cleanLine(str) {
    return String(str || '').replace(/[•|·]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function escapeRegex(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  global.BagScanner = {
    registerProvider,
    parseBagText,
    scanImage
  };
})(window);
