// sample-data.js - Sample Coffee Places and Grains with Adaptive Bag Label Typography

function buildAdaptiveSvgText(text, options = {}) {
  const {
    x = 200,
    y = 145,
    maxWidth = 186,
    baseFontSize = 19,
    minFontSize = 11,
    fontFamily = "'Fredoka', sans-serif",
    fontWeight = '700',
    fill = '#2D211A'
  } = options;

  const clean = String(text || '').trim();
  const estCharWidth = baseFontSize * 0.62;
  const estWidth = clean.length * estCharWidth;
  let fontSize = baseFontSize;
  let lengthAttr = '';

  if (estWidth > maxWidth && clean.length > 0) {
    fontSize = Math.max(minFontSize, Math.floor((maxWidth / clean.length) / 0.62));
    if (clean.length * fontSize * 0.62 > maxWidth) {
      lengthAttr = ` textLength="${maxWidth}" lengthAdjust="spacingAndGlyphs"`;
    }
  }

  const escaped = clean
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return `<text x="${x}" y="${y}" text-anchor="middle" font-family="${fontFamily}" font-weight="${fontWeight}" font-size="${fontSize}" fill="${fill}"${lengthAttr}>${escaped}</text>`;
}

function createKawaBagStickerSVG() {
  const roasterSvg = buildAdaptiveSvgText('KAWA COFFEE', { y: 145, maxWidth: 184, baseFontSize: 19 });
  const nameSvg = buildAdaptiveSvgText('WORKA SAKARO', { y: 190, maxWidth: 184, baseFontSize: 18, fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: '800', fill: '#B05B3B' });
  const originSvg = buildAdaptiveSvgText('ETHIOPIA • YIRGACHEFFE', { y: 210, maxWidth: 184, baseFontSize: 11.5, fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: '700', fill: '#7E7068' });

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 480" width="100%" height="100%">
    <defs>
      <filter id="stickerShadow" x="-10%" y="-10%" width="120%" height="120%">
        <feDropShadow dx="3" dy="5" stdDeviation="4" flood-color="#2D211A" flood-opacity="0.18" />
      </filter>
      <clipPath id="kawaLabelClip">
        <rect x="103" y="116" width="194" height="248" rx="8"/>
      </clipPath>
    </defs>
    <!-- White Sticker Die-Cut Border -->
    <path d="M 86,40 L 314,40 C 330,40 338,48 340,65 L 348,405 C 350,425 336,440 316,440 L 84,440 C 64,440 50,425 52,405 L 60,65 C 62,48 70,40 86,40 Z"
          fill="#FFFFFF" stroke="#2D211A" stroke-width="4" stroke-linejoin="round" filter="url(#stickerShadow)"/>

    <!-- Pouch Body (Pastel Sage Green) -->
    <path d="M 90,44 L 310,44 C 322,44 330,52 332,65 L 340,402 C 342,418 330,432 314,432 L 86,432 C 70,432 58,418 60,402 L 68,65 C 70,52 78,44 90,44 Z"
          fill="#C8D6AF" stroke="#2D211A" stroke-width="3"/>

    <!-- Heat Seal Top Ridges -->
    <line x1="80" y1="58" x2="320" y2="58" stroke="#A9B890" stroke-width="2" stroke-dasharray="3,3"/>
    <line x1="80" y1="68" x2="320" y2="68" stroke="#A9B890" stroke-width="2" stroke-dasharray="3,3"/>
    <rect x="180" y="50" width="40" height="6" rx="3" fill="#A9B890"/>

    <!-- Roaster Minimalist Label -->
    <rect x="95" y="110" width="210" height="260" rx="12" fill="#FFFDF8" stroke="#2D211A" stroke-width="3"/>
    <g clip-path="url(#kawaLabelClip)">
      ${roasterSvg}
      <line x1="120" y1="158" x2="280" y2="158" stroke="#2D211A" stroke-width="2"/>
      ${nameSvg}
      ${originSvg}

      <!-- Process Pill -->
      <rect x="122" y="226" width="156" height="24" rx="12" fill="#FDF0EC" stroke="#B05B3B" stroke-width="1.5"/>
      <text x="200" y="242" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="700" font-size="10.5" fill="#B05B3B">ANAEROBIC NATURAL</text>

      <!-- Flavor Notes -->
      <rect x="110" y="265" width="85" height="22" rx="6" fill="#F3EBE1"/>
      <text x="152" y="280" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="700" font-size="10" fill="#2D211A">🫐 Blueberry</text>

      <rect x="205" y="265" width="85" height="22" rx="6" fill="#F3EBE1"/>
      <text x="247" y="280" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="700" font-size="10" fill="#2D211A">🌸 Jasmine</text>

      <rect x="110" y="295" width="85" height="22" rx="6" fill="#F3EBE1"/>
      <text x="152" y="310" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="700" font-size="10" fill="#2D211A">🍑 Peach</text>

      <rect x="205" y="295" width="85" height="22" rx="6" fill="#F3EBE1"/>
      <text x="247" y="310" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="700" font-size="10" fill="#2D211A">🍯 Honey</text>

      <text x="200" y="348" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="600" font-size="11" fill="#7E7068">Paris • 250g Whole Bean</text>
    </g>

    <!-- Aroma Valve -->
    <circle cx="200" cy="395" r="9" fill="#FFFDF8" stroke="#2D211A" stroke-width="2"/>
    <circle cx="200" cy="395" r="2.5" fill="#2D211A"/>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function createDakBagStickerSVG() {
  const roasterSvg = buildAdaptiveSvgText('DAK COFFEE ROASTERS', { y: 144, maxWidth: 182, baseFontSize: 18, minFontSize: 12 });
  const nameSvg = buildAdaptiveSvgText('MILKY CAKE', { y: 190, maxWidth: 182, baseFontSize: 20, fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: '800', fill: '#E56B6F' });
  const originSvg = buildAdaptiveSvgText('COLOMBIA • HUILA', { y: 210, maxWidth: 182, baseFontSize: 12, fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: '700', fill: '#7E7068' });

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 480" width="100%" height="100%">
    <defs>
      <filter id="stickerShadow2" x="-10%" y="-10%" width="120%" height="120%">
        <feDropShadow dx="3" dy="5" stdDeviation="4" flood-color="#2D211A" flood-opacity="0.18" />
      </filter>
      <clipPath id="dakLabelClip">
        <rect x="103" y="116" width="194" height="248" rx="10"/>
      </clipPath>
    </defs>
    <!-- White Sticker Die-Cut Border -->
    <path d="M 86,40 L 314,40 C 330,40 338,48 340,65 L 348,405 C 350,425 336,440 316,440 L 84,440 C 64,440 50,425 52,405 L 60,65 C 62,48 70,40 86,40 Z"
          fill="#FFFFFF" stroke="#2D211A" stroke-width="4" stroke-linejoin="round" filter="url(#stickerShadow2)"/>

    <!-- Pouch Body (Pastel Rose / Peach) -->
    <path d="M 90,44 L 310,44 C 322,44 330,52 332,65 L 340,402 C 342,418 330,432 314,432 L 86,432 C 70,432 58,418 60,402 L 68,65 C 70,52 78,44 90,44 Z"
          fill="#FFDFD3" stroke="#2D211A" stroke-width="3"/>

    <line x1="80" y1="58" x2="320" y2="58" stroke="#E8BCAD" stroke-width="2" stroke-dasharray="3,3"/>
    <line x1="80" y1="68" x2="320" y2="68" stroke="#E8BCAD" stroke-width="2" stroke-dasharray="3,3"/>

    <rect x="95" y="110" width="210" height="260" rx="14" fill="#FFFFFF" stroke="#2D211A" stroke-width="3"/>
    <g clip-path="url(#dakLabelClip)">
      ${roasterSvg}
      <line x1="120" y1="156" x2="280" y2="156" stroke="#2D211A" stroke-width="2"/>
      ${nameSvg}
      ${originSvg}

      <rect x="125" y="226" width="150" height="24" rx="12" fill="#FFF2EB" stroke="#E56B6F" stroke-width="1.5"/>
      <text x="200" y="242" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="700" font-size="11" fill="#E56B6F">THERMAL SHOCK</text>

      <rect x="110" y="265" width="85" height="22" rx="6" fill="#FCECE8"/>
      <text x="152" y="280" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="700" font-size="10" fill="#2D211A">🍂 Cinnamon</text>

      <rect x="205" y="265" width="85" height="22" rx="6" fill="#FCECE8"/>
      <text x="247" y="280" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="700" font-size="9.5" fill="#2D211A">🍰 Cardamom</text>

      <rect x="110" y="295" width="85" height="22" rx="6" fill="#FCECE8"/>
      <text x="152" y="310" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="700" font-size="10" fill="#2D211A">✨ Vanilla</text>

      <rect x="205" y="295" width="85" height="22" rx="6" fill="#FCECE8"/>
      <text x="247" y="310" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="700" font-size="10" fill="#2D211A">🥛 Creamy</text>

      <text x="200" y="348" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="600" font-size="11" fill="#7E7068">Amsterdam • 250g Filter</text>
    </g>
    <circle cx="200" cy="395" r="9" fill="#FFFDF8" stroke="#2D211A" stroke-width="2"/>
    <circle cx="200" cy="395" r="2.5" fill="#2D211A"/>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function createCafePlaceKitsuneSVG() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
    <rect width="400" height="300" fill="#FDF7ED" rx="16"/>
    <path d="M 50,260 L 50,110 Q 90,80 130,110 L 130,260 Z" fill="#E8DEC8" stroke="#2D211A" stroke-width="3"/>
    <path d="M 150,260 L 150,110 Q 190,80 230,110 L 230,260 Z" fill="#E8DEC8" stroke="#2D211A" stroke-width="3"/>
    <path d="M 250,260 L 250,110 Q 290,80 330,110 L 330,260 Z" fill="#E8DEC8" stroke="#2D211A" stroke-width="3"/>
    <polygon points="120,120 260,120 275,155 105,155" fill="#E07A5F" stroke="#2D211A" stroke-width="3"/>
    <polygon points="140,120 160,120 155,155 135,155" fill="#FFFDF8"/>
    <polygon points="180,120 200,120 195,155 175,155" fill="#FFFDF8"/>
    <polygon points="220,120 240,120 235,155 215,155" fill="#FFFDF8"/>
    <rect x="145" y="90" width="90" height="25" rx="5" fill="#FFFFFF" stroke="#2D211A" stroke-width="2"/>
    <text x="190" y="107" text-anchor="middle" font-family="'Fredoka', sans-serif" font-weight="700" font-size="11" fill="#2D211A">KITSUNÉ</text>
    <ellipse cx="190" cy="235" rx="35" ry="12" fill="#FFFFFF" stroke="#2D211A" stroke-width="2.5"/>
    <line x1="190" y1="247" x2="190" y2="280" stroke="#2D211A" stroke-width="3"/>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function createCafePlacePartisanSVG() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
    <rect width="400" height="300" fill="#F4EFEB" rx="16"/>
    <rect x="60" y="70" width="280" height="190" rx="6" fill="#2E231C" stroke="#2D211A" stroke-width="3"/>
    <rect x="80" y="110" width="110" height="130" fill="#DCE7E9" stroke="#FFFDF8" stroke-width="2"/>
    <rect x="210" y="110" width="110" height="150" fill="#E6EEF0" stroke="#FFFDF8" stroke-width="2"/>
    <rect x="110" y="80" width="180" height="22" rx="4" fill="#1C1511"/>
    <text x="200" y="96" text-anchor="middle" font-family="'Fredoka', sans-serif" font-weight="700" font-size="13" fill="#F2CC8F">PARTISAN CAFÉ</text>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function createCafePlaceTenBellesSVG() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
    <rect width="400" height="300" fill="#F0F7F6" rx="16"/>
    <rect x="50" y="80" width="300" height="180" rx="8" fill="#3D5A5B" stroke="#2D211A" stroke-width="3"/>
    <polygon points="40,80 360,80 375,120 25,120" fill="#E8B44F" stroke="#2D211A" stroke-width="2.5"/>
    <rect x="90" y="135" width="100" height="110" rx="4" fill="#E6F2F2" stroke="#2D211A" stroke-width="2"/>
    <rect x="210" y="135" width="100" height="125" rx="4" fill="#D5E8E8" stroke="#2D211A" stroke-width="2"/>
    <rect x="130" y="90" width="140" height="24" rx="4" fill="#FFFDF8" stroke="#2D211A" stroke-width="2"/>
    <text x="200" y="107" text-anchor="middle" font-family="'Fredoka', sans-serif" font-weight="700" font-size="13" fill="#3D5A5B">TEN BELLES</text>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function createCafePlaceDreaminSVG() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
    <rect width="400" height="300" fill="#FDF8F2" rx="16"/>
    <rect x="70" y="85" width="260" height="175" rx="6" fill="#4A3B32" stroke="#2D211A" stroke-width="3"/>
    <rect x="95" y="125" width="95" height="120" rx="4" fill="#FFF6EB" stroke="#2D211A" stroke-width="2"/>
    <rect x="210" y="125" width="95" height="135" rx="4" fill="#FFFBF5" stroke="#2D211A" stroke-width="2"/>
    <rect x="120" y="95" width="160" height="22" rx="4" fill="#FFFDF8" stroke="#2D211A" stroke-width="2"/>
    <text x="200" y="111" text-anchor="middle" font-family="'Fredoka', sans-serif" font-weight="700" font-size="12" fill="#B05B3B">DREAMIN MAN</text>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function createCafeCupTableSVG() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
    <rect width="400" height="300" fill="#F9F1E4" rx="16"/>
    <ellipse cx="200" cy="215" rx="135" ry="42" fill="#FFFFFF" stroke="#2D211A" stroke-width="3"/>
    <rect x="135" y="105" width="76" height="90" rx="16" fill="#B8D4B8" stroke="#2D211A" stroke-width="3"/>
    <ellipse cx="173" cy="108" rx="38" ry="10" fill="#81B29A" stroke="#2D211A" stroke-width="3"/>
    <rect x="167" y="65" width="8" height="45" rx="4" fill="#E07A5F" stroke="#2D211A" stroke-width="2" transform="rotate(12 171 88)"/>
    <circle cx="252" cy="182" r="34" fill="#FDF0EC" stroke="#2D211A" stroke-width="3"/>
    <path d="M 238,180 Q 252,162 266,180 Q 252,196 238,180 Z" fill="#D49A6A" stroke="#2D211A" stroke-width="2.5"/>
    <circle cx="247" cy="179" r="2" fill="#2D211A"/>
    <circle cx="257" cy="179" r="2" fill="#2D211A"/>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

const SAMPLE_COFFEES = [
  // 1. GRAIN (Rank #1) - Kawa Coffee Worka Sakaro
  {
    id: 'bag-kawa-worka',
    entryType: 'bag',
    name: 'Worka Sakaro',
    roaster: 'Kawa Coffee',
    cafeName: 'Kawa Coffee (Paris)',
    origin: 'Ethiopia, Yirgacheffe',
    process: 'Anaerobic Natural',
    variety: 'Heirloom / Dega',
    altitude: '2000m - 2200m',
    roastDate: '2026-10-01',
    location: 'Paris, France',
    date: '2026-10-08',
    rating: 5.0,
    tasteRating: 5.0,
    aromaRating: 5.0,
    extraction: {
      method: 'V60 / Pour Over',
      dose: 15,
      water: 250,
      ratio: '1:16.7',
      grind: 'Comandante 22 clicks (Medium-Fine)',
      temp: 92,
      time: '2m40s',
      notes: '45s bloom with 50g water, followed by two 100g pours.'
    },
    brewMethod: 'V60 / Pour Over',
    roast: 'Light',
    price: 16.50,
    currency: '€',
    notes: 'Aromatic bomb! Burst of ripe blueberry, delicate jasmine, and a sweet honey finish. One of my best cups of the year.',
    tags: ['Blueberry', 'Jasmine', 'Peach', 'Honey', 'Floral', 'Fruity'],
    flavorProfile: {
      acidity: 5,
      sweetness: 5,
      body: 3,
      vibe: 5
    },
    favorite: true,
    shots: [
      { id: 'shot-1', date: '2026-10-08', method: 'Double Espresso', grind: '16', dose: 18, yieldG: 36, timeSec: 21, balance: 2 },
      { id: 'shot-2', date: '2026-10-11', method: 'Double Espresso', grind: '13', dose: 18, yieldG: 36, timeSec: 36, balance: 8 },
      { id: 'shot-3', date: '2026-10-14', method: 'Double Espresso', grind: '14.5', dose: 18, yieldG: 38, timeSec: 28, balance: 5 }
    ],
    photo: createKawaBagStickerSVG(),
    cutoutPhoto: createKawaBagStickerSVG(),
    isCutout: true
  },

  // 2. GRAIN (Rank #2) - Dak Coffee Roasters Milky Cake
  {
    id: 'bag-dak-milky-cake',
    entryType: 'bag',
    name: 'Milky Cake',
    roaster: 'Dak Coffee Roasters',
    cafeName: 'Dak Roasters (Amsterdam)',
    origin: 'Colombia, Huila',
    process: 'Thermal Shock',
    variety: 'Castillo',
    altitude: '1750m',
    roastDate: '2026-09-25',
    location: 'Amsterdam, Netherlands',
    date: '2026-09-29',
    rating: 4.9,
    tasteRating: 4.8,
    aromaRating: 5.0,
    extraction: {
      method: 'Aeropress',
      dose: 18,
      water: 200,
      ratio: '1:11.1',
      grind: 'Medium',
      temp: 88,
      time: '2m15s',
      notes: 'Inverted method, 1m30s steep then slow 40s press.'
    },
    brewMethod: 'Aeropress',
    roast: 'Light',
    price: 18.00,
    currency: '€',
    notes: 'Incredible dessert-like profile: warm cinnamon, cardamom cake, and passionfruit with a silky texture.',
    tags: ['Cinnamon', 'Cardamom', 'Vanilla', 'Creamy'],
    flavorProfile: {
      acidity: 3,
      sweetness: 5,
      body: 5,
      vibe: 5
    },
    favorite: true,
    photo: createDakBagStickerSVG(),
    cutoutPhoto: createDakBagStickerSVG(),
    isCutout: true
  },

  // 3. PLACE - Café Kitsuné Palais Royal
  {
    id: 'place-kitsune',
    entryType: 'place',
    name: 'Café Kitsuné — Palais Royal',
    cafeName: 'Café Kitsuné',
    location: '51 Galerie de Montpensier, 75001 Paris',
    city: 'Paris',
    country: 'France',
    locationSource: 'maps_url',
    locationPrecision: 'exact',
    mapsUrl: 'https://www.google.com/maps/place/Caf%C3%A9+Kitsun%C3%A9+Palais+Royal/@48.865362,2.337197,17z',
    lat: 48.865362,
    lng: 2.337197,
    date: '2026-10-10',
    rating: 4.9,
    vibeRating: 5,
    brewMethod: 'Espresso & Filter',
    drinksTasted: 'Iced Matcha Latte, Ethiopian Espresso, Fox Shortbread',
    price: 6.50,
    currency: '€',
    notes: 'Gorgeous terrace under the Palais Royal arcades. Bright floral espresso and iconic fox shortbread. Super peaceful vibe.',
    tags: ['Palais Royal', 'Terrace', 'Specialty', 'Cozy'],
    flavorProfile: {
      vibe: 5
    },
    favorite: true,
    photo: createCafePlaceKitsuneSVG(),
    photos: [createCafePlaceKitsuneSVG(), createCafeCupTableSVG()],
    isCutout: false
  },

  // 4. PLACE - Partisan Café Artisanal
  {
    id: 'place-partisan',
    entryType: 'place',
    name: 'Partisan Café Artisanal',
    cafeName: 'Partisan Café',
    location: '36 Rue de Turbigo, 75003 Paris',
    mapsUrl: 'https://www.google.com/maps/place/Partisan+Caf%C3%A9+Artisanal/@48.865322,2.355182,17z',
    lat: 48.865322,
    lng: 2.355182,
    date: '2026-09-20',
    rating: 4.8,
    vibeRating: 5,
    brewMethod: 'Flat White & Cold Brew',
    drinksTasted: 'Oat Flat White, Grapefruit Cold Brew Tonic',
    price: 6.00,
    currency: '€',
    notes: 'Lively industrial roastery with a huge Giesen roaster in the back. Passionate baristas and spotless latte art.',
    tags: ['Roaster', 'Flat White', 'Terrace'],
    flavorProfile: {
      vibe: 5
    },
    favorite: false,
    photo: createCafePlacePartisanSVG(),
    isCutout: false
  },

  // 5. PLACE - Ten Belles Canal Saint-Martin
  {
    id: 'place-tenbelles',
    entryType: 'place',
    name: 'Ten Belles',
    cafeName: 'Ten Belles',
    location: '10 Rue de la Grange aux Belles, 75010 Paris',
    mapsUrl: 'https://www.google.com/maps/place/Ten+Belles/@48.872627,2.364654,17z',
    lat: 48.872627,
    lng: 2.364654,
    date: '2026-10-02',
    rating: 4.9,
    vibeRating: 5,
    brewMethod: 'V60 & Espresso',
    drinksTasted: 'Kenya V60 Filter, Homemade Cinnamon Roll',
    price: 7.00,
    currency: '€',
    notes: 'One of Paris specialty coffee pioneers right by Canal Saint-Martin. Juicy Kenyan filter and amazing pastries.',
    tags: ['Canal Saint-Martin', 'V60', 'Specialty'],
    flavorProfile: {
      vibe: 5
    },
    favorite: true,
    photo: createCafePlaceTenBellesSVG(),
    isCutout: false
  },

  // 6. PLACE - DREAMIN MAN
  {
    id: 'place-dreaminman',
    entryType: 'place',
    name: 'DREAMIN MAN',
    cafeName: 'DREAMIN MAN',
    location: '140 Rue Amelot, 75011 Paris',
    mapsUrl: 'https://www.google.com/maps/place/DREAMIN+MAN/@48.862412,2.369842,17z',
    lat: 48.862412,
    lng: 2.369842,
    date: '2026-09-28',
    rating: 5.0,
    vibeRating: 5,
    brewMethod: 'Pour Over & Flat White',
    drinksTasted: 'Colombian Geisha Pour Over, Tarte Tatin',
    price: 8.00,
    currency: '€',
    notes: 'Intimate kissaten-inspired micro coffee shop. Every cup is brewed with absolute care. Legendary tarte tatin.',
    tags: ['Oberkampf', 'Kissaten', 'Cozy', 'Specialty'],
    flavorProfile: {
      vibe: 5
    },
    favorite: true,
    photo: createCafePlaceDreaminSVG(),
    isCutout: false
  }
];

// 6 Distinct Cute Kawaii Café Architectural Storefronts (chosen deterministically by café name)
function createCustomPlaceFacadeSVG(name, city) {
  const cleanName = String(name || 'Specialty Coffee').trim();
  const cleanCity = String(city || '').trim();
  let hash = 0;
  for (let i = 0; i < cleanName.length; i++) hash = (hash * 31 + cleanName.charCodeAt(i)) >>> 0;
  const variant = hash % 6;

  const citySvg = cleanCity
    ? buildAdaptiveSvgText(cleanCity.toUpperCase(), {
        x: 200, y: 282, maxWidth: 230, baseFontSize: 10.5, minFontSize: 8.5,
        fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: '800', fill: '#7E7068'
      })
    : '';

  let bodySvg = '';

  if (variant === 0) {
    // 1. Parisian Arched Arcade + Striped Terracotta Awning + Bistro Table
    const sign = buildAdaptiveSvgText(cleanName.toUpperCase(), {
      x: 200, y: 97, maxWidth: 186, baseFontSize: 13.5, minFontSize: 9.5,
      fontFamily: "'Fredoka', sans-serif", fontWeight: '700', fill: '#2D211A'
    });
    bodySvg = `
      <rect width="400" height="300" fill="#FDF7ED" rx="16"/>
      <path d="M 48,256 L 48,112 Q 92,82 136,112 L 136,256 Z" fill="#E8DEC8" stroke="#2D211A" stroke-width="3"/>
      <path d="M 156,256 L 156,112 Q 200,82 244,112 L 244,256 Z" fill="#EFE7D6" stroke="#2D211A" stroke-width="3"/>
      <path d="M 264,256 L 264,112 Q 308,82 352,112 L 352,256 Z" fill="#E8DEC8" stroke="#2D211A" stroke-width="3"/>
      <polygon points="116,118 284,118 298,154 102,154" fill="#E07A5F" stroke="#2D211A" stroke-width="3"/>
      <polygon points="140,118 164,118 158,154 134,154" fill="#FFFDF8"/>
      <polygon points="188,118 212,118 212,154 188,154" fill="#FFFDF8"/>
      <polygon points="236,118 260,118 266,154 242,154" fill="#FFFDF8"/>
      <rect x="96" y="78" width="208" height="28" rx="6" fill="#FFFFFF" stroke="#2D211A" stroke-width="2.4"/>
      ${sign}
      <ellipse cx="200" cy="230" rx="34" ry="11" fill="#FFFFFF" stroke="#2D211A" stroke-width="2.5"/>
      <line x1="200" y1="241" x2="200" y2="264" stroke="#2D211A" stroke-width="3"/>
      <circle cx="200" cy="222" r="7" fill="#E07A5F" stroke="#2D211A" stroke-width="2"/>
    `;
  } else if (variant === 1) {
    // 2. Nordic Slate-Teal Corner Roastery + Honey Canopy + Hanging Plant
    const sign = buildAdaptiveSvgText(cleanName.toUpperCase(), {
      x: 200, y: 103, maxWidth: 196, baseFontSize: 14, minFontSize: 9.5,
      fontFamily: "'Fredoka', sans-serif", fontWeight: '700', fill: '#3D5A5B'
    });
    bodySvg = `
      <rect width="400" height="300" fill="#F0F7F6" rx="16"/>
      <rect x="48" y="78" width="304" height="178" rx="10" fill="#3D5A5B" stroke="#2D211A" stroke-width="3"/>
      <polygon points="36,118 364,118 376,148 24,148" fill="#F2CC8F" stroke="#2D211A" stroke-width="2.6"/>
      <rect x="74" y="160" width="112" height="78" rx="6" fill="#E6F2F2" stroke="#2D211A" stroke-width="2.2"/>
      <line x1="130" y1="160" x2="130" y2="238" stroke="#2D211A" stroke-width="2"/>
      <rect x="214" y="160" width="112" height="96" rx="6" fill="#D5E8E8" stroke="#2D211A" stroke-width="2.2"/>
      <circle cx="295" cy="184" r="14" fill="#81B29A" stroke="#2D211A" stroke-width="2"/>
      <circle cx="282" cy="190" r="10" fill="#6AA085" stroke="#2D211A" stroke-width="2"/>
      <rect x="92" y="84" width="216" height="28" rx="6" fill="#FFFDF8" stroke="#2D211A" stroke-width="2.2"/>
      ${sign}
    `;
  } else if (variant === 2) {
    // 3. Japanese Kissaten Dark Walnut + Warm Shoji Window + Noren Curtain
    const sign = buildAdaptiveSvgText(cleanName.toUpperCase(), {
      x: 200, y: 100, maxWidth: 196, baseFontSize: 13.5, minFontSize: 9.5,
      fontFamily: "'Fredoka', sans-serif", fontWeight: '700', fill: '#B05B3B'
    });
    bodySvg = `
      <rect width="400" height="300" fill="#FAF4EB" rx="16"/>
      <rect x="58" y="76" width="284" height="182" rx="8" fill="#4A3B32" stroke="#2D211A" stroke-width="3"/>
      <rect x="92" y="82" width="216" height="26" rx="6" fill="#FFFDF8" stroke="#2D211A" stroke-width="2.2"/>
      ${sign}
      <rect x="82" y="124" width="106" height="114" rx="5" fill="#FFF3DC" stroke="#2D211A" stroke-width="2.4"/>
      <line x1="135" y1="124" x2="135" y2="238" stroke="#2D211A" stroke-width="2"/>
      <line x1="82" y1="162" x2="188" y2="162" stroke="#2D211A" stroke-width="2"/>
      <line x1="82" y1="200" x2="188" y2="200" stroke="#2D211A" stroke-width="2"/>
      <rect x="212" y="124" width="106" height="134" rx="5" fill="#FFFBF2" stroke="#2D211A" stroke-width="2.4"/>
      <rect x="212" y="124" width="34" height="44" fill="#3D5A5B" stroke="#2D211A" stroke-width="2"/>
      <rect x="248" y="124" width="34" height="44" fill="#3D5A5B" stroke="#2D211A" stroke-width="2"/>
      <rect x="284" y="124" width="34" height="44" fill="#3D5A5B" stroke="#2D211A" stroke-width="2"/>
      <circle cx="135" cy="144" r="10" fill="#F2CC8F" stroke="#2D211A" stroke-width="2"/>
    `;
  } else if (variant === 3) {
    // 4. Italian Espresso Bar Terracotta Stucco + Cream Arch + Potted Olive Tree
    const sign = buildAdaptiveSvgText(cleanName.toUpperCase(), {
      x: 200, y: 102, maxWidth: 196, baseFontSize: 14, minFontSize: 9.5,
      fontFamily: "'Fredoka', sans-serif", fontWeight: '700', fill: '#8C3F28'
    });
    bodySvg = `
      <rect width="400" height="300" fill="#FCF3EC" rx="16"/>
      <rect x="54" y="74" width="292" height="184" rx="12" fill="#E89A7E" stroke="#2D211A" stroke-width="3"/>
      <rect x="92" y="84" width="216" height="28" rx="6" fill="#FFFDF8" stroke="#2D211A" stroke-width="2.4"/>
      ${sign}
      <path d="M 134,258 L 134,166 A 66,46 0 0 1 266,166 L 266,258 Z" fill="#FFF8EE" stroke="#2D211A" stroke-width="3"/>
      <rect x="156" y="206" width="88" height="52" rx="4" fill="#5C4033" stroke="#2D211A" stroke-width="2.4"/>
      <rect x="178" y="190" width="44" height="16" rx="4" fill="#E07A5F" stroke="#2D211A" stroke-width="2"/>
      <!-- Potted olive trees -->
      <rect x="76" y="226" width="26" height="30" rx="4" fill="#B05B3B" stroke="#2D211A" stroke-width="2.2"/>
      <circle cx="89" cy="208" r="18" fill="#81B29A" stroke="#2D211A" stroke-width="2.2"/>
      <rect x="298" y="226" width="26" height="30" rx="4" fill="#B05B3B" stroke="#2D211A" stroke-width="2.2"/>
      <circle cx="311" cy="208" r="18" fill="#81B29A" stroke="#2D211A" stroke-width="2.2"/>
    `;
  } else if (variant === 4) {
    // 5. Botanical Sage Glasshouse Café + Arched Conservatory Roof
    const sign = buildAdaptiveSvgText(cleanName.toUpperCase(), {
      x: 200, y: 112, maxWidth: 194, baseFontSize: 13.5, minFontSize: 9.5,
      fontFamily: "'Fredoka', sans-serif", fontWeight: '700', fill: '#2E604A'
    });
    bodySvg = `
      <rect width="400" height="300" fill="#EEF6F2" rx="16"/>
      <path d="M 60,256 L 60,126 Q 200,48 340,126 L 340,256 Z" fill="#FFFFFF" stroke="#2D211A" stroke-width="3"/>
      <path d="M 60,126 Q 200,48 340,126 L 340,140 L 60,140 Z" fill="#81B29A" stroke="#2D211A" stroke-width="2.5"/>
      <rect x="94" y="94" width="212" height="28" rx="14" fill="#FFFDF8" stroke="#2D211A" stroke-width="2.4"/>
      ${sign}
      <line x1="145" y1="140" x2="145" y2="256" stroke="#2D211A" stroke-width="2.2"/>
      <line x1="255" y1="140" x2="255" y2="256" stroke="#2D211A" stroke-width="2.2"/>
      <circle cx="102" cy="222" r="20" fill="#A5C9B6" stroke="#2D211A" stroke-width="2"/>
      <circle cx="298" cy="218" r="22" fill="#81B29A" stroke="#2D211A" stroke-width="2"/>
      <rect x="174" y="196" width="52" height="60" rx="6" fill="#F2CC8F" stroke="#2D211A" stroke-width="2.4"/>
      <circle cx="216" cy="228" r="3" fill="#2D211A"/>
    `;
  } else {
    // 6. Minimalist Travertine Micro-Bar + Round Porthole Window + Outdoor Bench
    const sign = buildAdaptiveSvgText(cleanName.toUpperCase(), {
      x: 200, y: 102, maxWidth: 196, baseFontSize: 14, minFontSize: 9.5,
      fontFamily: "'Fredoka', sans-serif", fontWeight: '700', fill: '#2D211A'
    });
    bodySvg = `
      <rect width="400" height="300" fill="#F6F1EA" rx="16"/>
      <rect x="52" y="76" width="296" height="180" rx="14" fill="#EFE6DA" stroke="#2D211A" stroke-width="3"/>
      <rect x="92" y="84" width="216" height="28" rx="6" fill="#FFFFFF" stroke="#2D211A" stroke-width="2.4"/>
      ${sign}
      <circle cx="138" cy="182" r="44" fill="#DDEAE9" stroke="#2D211A" stroke-width="3"/>
      <circle cx="138" cy="182" r="14" fill="#FFFDF8" stroke="#2D211A" stroke-width="2"/>
      <text x="138" y="187" text-anchor="middle" font-size="14">☕</text>
      <rect x="224" y="136" width="88" height="120" rx="8" fill="#2E231C" stroke="#2D211A" stroke-width="3"/>
      <rect x="238" y="150" width="60" height="58" rx="4" fill="#F9E8D2" stroke="#FFFDF8" stroke-width="2"/>
      <!-- Outdoor wooden bench -->
      <rect x="82" y="236" width="112" height="12" rx="4" fill="#E07A5F" stroke="#2D211A" stroke-width="2.2"/>
      <line x1="94" y1="248" x2="94" y2="262" stroke="#2D211A" stroke-width="3"/>
      <line x1="182" y1="248" x2="182" y2="262" stroke="#2D211A" stroke-width="3"/>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="800" height="600">
    ${bodySvg}
    ${citySvg}
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function createCustomGrainBagSVG(grain = {}) {
  const roaster = String(grain.roaster || 'Roaster').trim().toUpperCase();
  const name = String(grain.name || 'Coffee Grain').trim().toUpperCase();
  const origin = String(grain.origin || 'Specialty Beans').trim().toUpperCase();
  const process = String(grain.process || 'WHOLE BEAN').trim().toUpperCase();
  const tags = Array.isArray(grain.tags) ? grain.tags.slice(0, 4) : [];

  const palettes = [
    { pouch: '#C8D6AF', ridge: '#A9B890', accent: '#B05B3B', pillBg: '#FDF0EC', noteBg: '#F3EBE1' },
    { pouch: '#FFDFD3', ridge: '#E8BCAD', accent: '#E56B6F', pillBg: '#FFF2EB', noteBg: '#FCECE8' },
    { pouch: '#F3DFC1', ridge: '#D9BE98', accent: '#8C532B', pillBg: '#FCF5EB', noteBg: '#F6EDE0' },
    { pouch: '#D5E5E4', ridge: '#B2CCCA', accent: '#3D5A5B', pillBg: '#EEF7F6', noteBg: '#E6F0EF' }
  ];
  let hash = 0;
  const seed = `${roaster}-${name}`;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  const p = palettes[hash % palettes.length];

  const roasterSvg = buildAdaptiveSvgText(roaster, { y: 144, maxWidth: 182, baseFontSize: 18, minFontSize: 11 });
  const nameSvg = buildAdaptiveSvgText(name, { y: 190, maxWidth: 182, baseFontSize: 18, minFontSize: 11, fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: '800', fill: p.accent });
  const originSvg = buildAdaptiveSvgText(origin, { y: 210, maxWidth: 182, baseFontSize: 11.5, minFontSize: 9, fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: '700', fill: '#7E7068' });
  const processSvg = buildAdaptiveSvgText(process, { y: 242, maxWidth: 146, baseFontSize: 10.5, minFontSize: 8.5, fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: '700', fill: p.accent });

  const noteCoords = [[110, 265, 152, 280], [205, 265, 247, 280], [110, 295, 152, 310], [205, 295, 247, 310]];
  const notesSvg = tags.map((tag, i) => {
    const [rx, ry, tx, ty] = noteCoords[i];
    const cleanTag = String(tag).slice(0, 12);
    return `
      <rect x="${rx}" y="${ry}" width="85" height="22" rx="6" fill="${p.noteBg}"/>
      ${buildAdaptiveSvgText(cleanTag, { x: tx, y: ty, maxWidth: 76, baseFontSize: 10, minFontSize: 8, fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: '700', fill: '#2D211A' })}
    `;
  }).join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 480" width="400" height="480">
    <defs>
      <clipPath id="customBagClip">
        <rect x="103" y="116" width="194" height="248" rx="10"/>
      </clipPath>
    </defs>
    <path d="M 86,40 L 314,40 C 330,40 338,48 340,65 L 348,405 C 350,425 336,440 316,440 L 84,440 C 64,440 50,425 52,405 L 60,65 C 62,48 70,40 86,40 Z"
          fill="#FFFFFF" stroke="#2D211A" stroke-width="4" stroke-linejoin="round"/>
    <path d="M 90,44 L 310,44 C 322,44 330,52 332,65 L 340,402 C 342,418 330,432 314,432 L 86,432 C 70,432 58,418 60,402 L 68,65 C 70,52 78,44 90,44 Z"
          fill="${p.pouch}" stroke="#2D211A" stroke-width="3"/>
    <line x1="80" y1="58" x2="320" y2="58" stroke="${p.ridge}" stroke-width="2" stroke-dasharray="3,3"/>
    <line x1="80" y1="68" x2="320" y2="68" stroke="${p.ridge}" stroke-width="2" stroke-dasharray="3,3"/>
    <rect x="95" y="110" width="210" height="260" rx="14" fill="#FFFDF8" stroke="#2D211A" stroke-width="3"/>
    <g clip-path="url(#customBagClip)">
      ${roasterSvg}
      <line x1="120" y1="156" x2="280" y2="156" stroke="#2D211A" stroke-width="2"/>
      ${nameSvg}
      ${originSvg}
      <rect x="122" y="226" width="156" height="24" rx="12" fill="${p.pillBg}" stroke="${p.accent}" stroke-width="1.5"/>
      ${processSvg}
      ${notesSvg}
      <text x="200" y="348" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="600" font-size="11" fill="#7E7068">KohiLog • Whole Bean</text>
    </g>
    <circle cx="200" cy="395" r="9" fill="#FFFDF8" stroke="#2D211A" stroke-width="2"/>
    <circle cx="200" cy="395" r="2.5" fill="#2D211A"/>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

window.createCustomPlaceFacadeSVG = createCustomPlaceFacadeSVG;
window.createCustomGrainBagSVG = createCustomGrainBagSVG;
window.SAMPLE_COFFEES = SAMPLE_COFFEES;
