// osmService.js - Client-side OpenStreetMap services (Overpass + Photon, zero API keys, zero Nominatim autocomplete)

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.OsmService = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function haversineMeters(lat1, lng1, lat2, lng2) {
    if ([lat1, lng1, lat2, lng2].some(v => v == null || isNaN(Number(v)))) return Infinity;
    const R = 6371000;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  function formatDistance(meters) {
    if (meters == null || !isFinite(meters)) return '';
    if (meters < 1000) return `~${Math.max(1, Math.round(meters))} m`;
    return `~${(Math.round(meters / 100) / 10).toFixed(1)} km`;
  }

  function normalizeToken(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[-_'’.,/]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function buildQueryVariants(rawQuery) {
    const trimmed = String(rawQuery || '').trim();
    const variants = [];
    const push = (v) => {
      const clean = v.replace(/\s+/g, ' ').trim();
      if (clean.length >= 2 && !variants.some(x => x.toLowerCase() === clean.toLowerCase())) {
        variants.push(clean);
      }
    };
    push(trimmed);
    if (/[-_'’]/.test(trimmed)) {
      push(trimmed.replace(/[-_'’]+/g, ' '));
      push(trimmed.replace(/[-_'’]+/g, ''));
    }
    const noAccents = trimmed.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (noAccents !== trimmed) {
      push(noAccents);
      if (/[-_'’]/.test(noAccents)) push(noAccents.replace(/[-_'’]+/g, ' '));
    }
    return variants;
  }

  function formatPhotonAddress(props) {
    if (!props) return '';
    const streetLine = [props.housenumber, props.street].filter(Boolean).join(' ').trim();
    const city = props.city || props.town || props.village || props.locality || '';
    const cityLine = [props.postcode, city].filter(Boolean).join(' ').trim();
    const parts = [];
    if (streetLine) parts.push(streetLine);
    else if (props.district) parts.push(props.district);
    if (cityLine) parts.push(cityLine);
    else if (props.state) parts.push(props.state);
    if (parts.length === 0 && props.country) parts.push(props.country);
    return parts.join(', ');
  }

  async function fetchWithTimeout(url, options = {}, timeoutMs = 6000) {
    if (typeof fetch !== 'function') return null;
    const ctrl = new AbortController();
    const externalSignal = options.signal;
    const onAbort = () => ctrl.abort();
    if (externalSignal) {
      if (externalSignal.aborted) return null;
      externalSignal.addEventListener('abort', onAbort, { once: true });
    }
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const resp = await fetch(url, Object.assign({}, options, { signal: ctrl.signal }));
      return resp;
    } catch (e) {
      return null;
    } finally {
      clearTimeout(timer);
      if (externalSignal) externalSignal.removeEventListener('abort', onAbort);
    }
  }

  /**
   * Query Overpass API for amenity=cafe and shop=coffee (node, way, relation with out center).
   * Starts at initialRadius (80 m) and expands to expandedRadius (200 m) if 0 results.
   */
  async function queryOverpassCafes(lat, lng, options = {}) {
    const initialRadius = options.initialRadius || 80;
    const expandedRadius = options.expandedRadius || 200;
    const timeoutMs = options.timeoutMs || 6000;
    const signal = options.signal;

    const runRadius = async (radius) => {
      const ql = `[out:json][timeout:6];(node["amenity"="cafe"](around:${radius},${lat},${lng});way["amenity"="cafe"](around:${radius},${lat},${lng});relation["amenity"="cafe"](around:${radius},${lat},${lng});node["shop"="coffee"](around:${radius},${lat},${lng});way["shop"="coffee"](around:${radius},${lat},${lng});relation["shop"="coffee"](around:${radius},${lat},${lng}););out center 15;`;
      const resp = await fetchWithTimeout('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(ql)}`,
        signal
      }, timeoutMs);
      if (!resp || !resp.ok) return [];
      const data = await resp.json().catch(() => null);
      if (!data || !Array.isArray(data.elements)) return [];

      const items = [];
      const seen = new Set();
      data.elements.forEach(el => {
        const tags = el.tags || {};
        const name = (tags.name || tags.brand || '').trim();
        if (!name) return;
        const pLat = el.lat != null ? Number(el.lat) : (el.center && Number(el.center.lat));
        const pLng = el.lon != null ? Number(el.lon) : (el.center && Number(el.center.lon));
        if (pLat == null || pLng == null || isNaN(pLat) || isNaN(pLng)) return;

        const key = normalizeToken(name);
        if (seen.has(key)) return;
        seen.add(key);

        const street = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ').trim();
        const city = (tags['addr:city'] || tags['addr:town'] || tags['addr:village'] || '').trim();
        const country = (tags['addr:country'] || '').trim();
        const cityLine = [tags['addr:postcode'], city].filter(Boolean).join(' ').trim();
        const address = [street, cityLine].filter(Boolean).join(', ');

        const suggestedTags = ['Specialty'];
        if (tags.outdoor_seating === 'yes') suggestedTags.push('Terrace');
        if (tags.internet_access === 'wlan' || tags.internet_access === 'yes') suggestedTags.push('Wi-Fi');
        if (tags.shop === 'coffee' || /roast|torr[ée]fact/i.test(name)) suggestedTags.push('Roaster');

        items.push({
          name,
          address,
          city,
          country,
          lat: pLat,
          lng: pLng,
          distance: haversineMeters(lat, lng, pLat, pLng),
          externalId: `osm:${el.type}/${el.id}`,
          locationPrecision: 'exact',
          tags: suggestedTags,
          isCafe: true
        });
      });

      items.sort((a, b) => a.distance - b.distance);
      return items;
    };

    let list = await runRadius(initialRadius);
    if (list.length === 0 && expandedRadius > initialRadius && !(signal && signal.aborted)) {
      list = await runRadius(expandedRadius);
    }
    return list;
  }

  /**
   * Reverse geocode a coordinate via Photon (lightweight, zero API key, fast city/country resolution).
   */
  async function reverseGeocode(lat, lng, options = {}) {
    const url = `https://photon.komoot.io/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&limit=1`;
    const resp = await fetchWithTimeout(url, { signal: options.signal }, options.timeoutMs || 5000);
    if (!resp || !resp.ok) return null;
    const data = await resp.json().catch(() => null);
    const feat = data && Array.isArray(data.features) ? data.features[0] : null;
    if (!feat) return null;
    const p = feat.properties || {};
    return {
      name: p.name || null,
      address: formatPhotonAddress(p),
      city: p.city || p.town || p.village || p.locality || p.county || '',
      country: p.country || '',
      lat: Number(lat),
      lng: Number(lng)
    };
  }

  const TIMEZONE_REGION_CENTERS = {
    'Europe/Zurich': { lat: 46.5197, lng: 6.6323, label: 'Switzerland' },
    'Europe/Rome': { lat: 45.4642, lng: 9.1900, label: 'Italy' },
    'Europe/Paris': { lat: 48.8566, lng: 2.3522, label: 'France' },
    'Europe/Copenhagen': { lat: 55.6761, lng: 12.5683, label: 'Denmark' },
    'Europe/Amsterdam': { lat: 52.3676, lng: 4.9041, label: 'Netherlands' },
    'Europe/Brussels': { lat: 50.8503, lng: 4.3517, label: 'Belgium' },
    'Europe/Berlin': { lat: 52.5200, lng: 13.4050, label: 'Germany' },
    'Europe/Vienna': { lat: 48.2082, lng: 16.3738, label: 'Austria' },
    'Europe/London': { lat: 51.5074, lng: -0.1278, label: 'UK' },
    'Europe/Madrid': { lat: 40.4168, lng: -3.7038, label: 'Spain' },
    'Europe/Lisbon': { lat: 38.7223, lng: -9.1393, label: 'Portugal' },
    'Europe/Stockholm': { lat: 59.3293, lng: 18.0686, label: 'Sweden' },
    'Europe/Oslo': { lat: 59.9139, lng: 10.7522, label: 'Norway' },
    'Asia/Tokyo': { lat: 35.6762, lng: 139.6503, label: 'Japan' },
    'Asia/Seoul': { lat: 37.5665, lng: 126.9780, label: 'South Korea' },
    'Australia/Melbourne': { lat: -37.8136, lng: 144.9631, label: 'Australia' },
    'Australia/Sydney': { lat: -33.8688, lng: 151.2093, label: 'Australia' }
  };

  /**
   * Infer a gentle regional center from the browser's timezone (0 permissions, 100% offline)
   * so users in Switzerland / Italy / Europe don't get US cafés ranked first!
   */
  function getTimezoneBiasCoords() {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz && TIMEZONE_REGION_CENTERS[tz]) return TIMEZONE_REGION_CENTERS[tz];
      if (tz && tz.startsWith('Europe/')) return { lat: 46.8, lng: 7.5, label: 'Europe' };
    } catch (e) {}
    return null;
  }

  /**
   * Single-field search ("Name or city...") via Photon ONLY (no Nominatim on typing!).
   * Supports lat/lon geographic bias (explicit GPS -> fallback timezone region), hyphen/accent normalization, and city centers.
   */
  async function searchPhoton(query, options = {}) {
    const trimmed = String(query || '').trim();
    if (trimmed.length < 2) return [];

    const tzBias = (options.lat == null || options.lng == null) ? getTimezoneBiasCoords() : null;
    const lat = options.lat != null ? options.lat : (tzBias ? tzBias.lat : null);
    const lng = options.lng != null ? options.lng : (tzBias ? tzBias.lng : null);
    const { lastKnownCity = '', limit = 6, signal, timeoutMs = 5500 } = options;
    const geoParams = (lat != null && lng != null)
      ? `&lat=${Number(lat).toFixed(5)}&lon=${Number(lng).toFixed(5)}&location_bias_scale=0.35`
      : '';

    const results = [];
    const seen = new Set();

    const ingest = (data) => {
      if (!data || !Array.isArray(data.features)) return;
      data.features.forEach(feat => {
        const p = feat.properties || {};
        const coords = (feat.geometry && feat.geometry.coordinates) || [];
        const pLng = Number(coords[0]);
        const pLat = Number(coords[1]);
        const name = (p.name || p.city || p.street || '').trim();
        if (!name || isNaN(pLat) || isNaN(pLng)) return;

        const key = `${normalizeToken(name)}|${pLat.toFixed(3)}|${pLng.toFixed(3)}`;
        if (seen.has(key)) return;
        seen.add(key);

        const osmVal = (p.osm_value || '').toLowerCase();
        const osmKey = (p.osm_key || '').toLowerCase();
        const isCityLike = osmKey === 'place' && ['city', 'town', 'village', 'suburb', 'borough', 'municipality'].includes(osmVal);
        const isCafe = ['cafe', 'coffee', 'bakery', 'tea', 'roaster'].includes(osmVal)
          || /coffee|caf[ée]|roast|espresso|torr[ée]fact/i.test(name);

        let category = 'Place';
        if (isCityLike) category = 'City';
        else if (osmVal === 'cafe' || osmVal === 'coffee') category = 'Café';
        else if (osmVal === 'bakery') category = 'Bakery / Café';
        else if (osmKey === 'shop') category = 'Shop';

        const city = isCityLike ? name : (p.city || p.town || p.village || p.locality || '');
        const country = p.country || '';
        const address = isCityLike ? [name, country].filter(Boolean).join(', ') : formatPhotonAddress(p);
        const externalId = (p.osm_type && p.osm_id)
          ? `osm:${({ N: 'node', W: 'way', R: 'relation' }[p.osm_type] || p.osm_type)}/${p.osm_id}`
          : null;

        const tags = [];
        if (isCafe) tags.push('Specialty');
        if (p.district) tags.push(p.district);

        results.push({
          name,
          address,
          city,
          country,
          lat: pLat,
          lng: pLng,
          distance: (lat != null && lng != null) ? haversineMeters(lat, lng, pLat, pLng) : null,
          category,
          isCafe,
          isCityLike,
          externalId,
          locationSource: 'search',
          locationPrecision: isCityLike ? 'city_center' : 'exact',
          tags
        });
      });
    };

    const queryUrl = async (url) => {
      const resp = await fetchWithTimeout(url, { signal }, timeoutMs);
      if (resp && resp.ok) ingest(await resp.json().catch(() => null));
    };

    const variants = buildQueryVariants(trimmed);
    const q0 = variants[0];

    await Promise.allSettled([
      queryUrl(`https://photon.komoot.io/api/?q=${encodeURIComponent(q0)}&osm_tag=amenity:cafe&limit=5${geoParams}`),
      queryUrl(`https://photon.komoot.io/api/?q=${encodeURIComponent(q0)}&limit=${limit}${geoParams}`)
    ]);

    // Fallback with normalized hyphen/accent variants & recent city bias if few hits
    if (results.length < 3 && !(signal && signal.aborted)) {
      const extras = [];
      variants.slice(1, 3).forEach(v => {
        extras.push(queryUrl(`https://photon.komoot.io/api/?q=${encodeURIComponent(v)}&limit=5${geoParams}`));
      });
      if (lastKnownCity && !trimmed.toLowerCase().includes(lastKnownCity.toLowerCase()) && !/,/.test(trimmed)) {
        extras.push(queryUrl(`https://photon.komoot.io/api/?q=${encodeURIComponent(`${q0} ${lastKnownCity}`)}&limit=4${geoParams}`));
      }
      if (extras.length > 0) await Promise.allSettled(extras);
    }

    const normQ = normalizeToken(trimmed);
    const score = (item) => {
      let s = item.isCafe ? 45 : (item.isCityLike ? 15 : 5);
      const normName = normalizeToken(item.name);
      if (normName === normQ) s += 50;
      else if (normName.startsWith(normQ) || normName.includes(normQ)) s += 30;
      if (item.distance != null && isFinite(item.distance)) {
        const km = item.distance / 1000;
        if (km < 25) s += 45;
        else if (km < 150) s += 32;
        else if (km < 600) s += 20;
        else if (km < 1500) s += 8;
        else if (km > 3500) s -= 35; // Penalize other continents (e.g. US results when user is in CH/IT/EU)
      }
      return s;
    };

    results.sort((a, b) => score(b) - score(a));
    return results.slice(0, limit);
  }

  /**
   * Level 4 helper: geocode city-only input via Photon and mark locationPrecision: 'city_center'.
   */
  async function geocodeCityCenter(cityQuery, options = {}) {
    const clean = String(cityQuery || '').trim();
    if (clean.length < 2) return null;
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(clean)}&osm_tag=place&limit=1`;
    const resp = await fetchWithTimeout(url, { signal: options.signal }, options.timeoutMs || 5000);
    if (!resp || !resp.ok) return null;
    const data = await resp.json().catch(() => null);
    const feat = data && Array.isArray(data.features) ? data.features[0] : null;
    if (!feat) return null;
    const p = feat.properties || {};
    const coords = (feat.geometry && feat.geometry.coordinates) || [];
    const lng = Number(coords[0]);
    const lat = Number(coords[1]);
    if (isNaN(lat) || isNaN(lng)) return null;
    const city = p.city || p.name || clean;
    const country = p.country || '';
    return {
      city,
      country,
      address: [city, country].filter(Boolean).join(', '),
      lat,
      lng,
      locationSource: 'manual',
      locationPrecision: 'city_center'
    };
  }

  return {
    haversineMeters,
    formatDistance,
    normalizeToken,
    buildQueryVariants,
    getTimezoneBiasCoords,
    queryOverpassCafes,
    reverseGeocode,
    searchPhoton,
    geocodeCityCenter
  };
}));
