// locationResolver.js - 5-Level Client-Side Coffee Place Resolution Cascade
// Level 0: Local History (<= 50 m, instant, offline)
// Level 1: Photo EXIF GPS + DateTimeOriginal -> fallback Live GPS -> Overpass (80 m -> 200 m)
// Level 2: Single-field Photon search (geo-biased, debounced by UI)
// Level 3: Client-side Maps URL parser (Google !3d!4d priority, Apple, OSM, short-link notice)
// Level 4: Manual & city-only fallback (geocoded city_center or "To refine" status, never blocks save)

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(
      require('./exifService.js'),
      require('./osmService.js'),
      require('./mapsUrlParser.js')
    );
  } else {
    root.LocationResolver = factory(root.ExifService, root.OsmService, root.MapsUrlParser);
  }
}(typeof self !== 'undefined' ? self : this, function (ExifService, OsmService, MapsUrlParser) {
  'use strict';

  const LOCAL_CACHE_RADIUS_M = 50;

  function normalizeStr(s) {
    return String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  /**
   * Level 0: Match coordinates against saved KohiLog places (<= 50 m, instant & offline).
   */
  function findLocalHistoryMatches(lat, lng, existingPlaces = [], maxMeters = LOCAL_CACHE_RADIUS_M) {
    if (lat == null || lng == null || !Array.isArray(existingPlaces)) return [];
    const matches = [];
    const seen = new Set();

    existingPlaces.forEach(place => {
      if (!place || place.entryType !== 'place') return;
      if (place.lat == null || place.lng == null) return;
      const dist = OsmService.haversineMeters(lat, lng, place.lat, place.lng);
      if (dist <= maxMeters) {
        const key = normalizeStr(place.name);
        if (seen.has(key)) return;
        seen.add(key);
        matches.push({
          id: place.id,
          name: place.name,
          address: place.location || '',
          city: place.city || extractCityFromLocation(place.location),
          country: place.country || '',
          lat: Number(place.lat),
          lng: Number(place.lng),
          distance: dist,
          mapsUrl: place.mapsUrl || '',
          externalId: place.externalId || null,
          tags: place.tags || [],
          locationSource: 'cache',
          locationPrecision: place.locationPrecision || 'exact',
          isRevisit: true
        });
      }
    });

    matches.sort((a, b) => a.distance - b.distance);
    return matches;
  }

  function extractCityFromLocation(location) {
    if (!location) return '';
    const parts = String(location).split(',').map(p => p.trim()).filter(Boolean);
    if (parts.length === 0) return '';
    // Pick last non-country segment, stripping postal code
    for (let i = parts.length - 1; i >= 0; i--) {
      const cleaned = parts[i].replace(/^\d{4,6}\s+/, '').trim();
      if (cleaned && !/^(france|switzerland|suisse|schweiz|uk|usa|united states|germany|italy|spain|netherlands|belgium|japan)$/i.test(cleaned)) {
        return cleaned;
      }
    }
    return parts[0];
  }

  /**
   * Compute "First time" metadata: is this café new in local history, and how many cafés exist in its city?
   */
  function computeFirstTimeMeta(candidate, existingPlaces = []) {
    if (!candidate || !candidate.name) return { isNewPlace: false, cityPlaceCount: 0, city: '' };
    const places = (existingPlaces || []).filter(p => p && p.entryType === 'place');
    const normName = normalizeStr(candidate.name);
    const alreadyExists = Boolean(candidate.isRevisit) || places.some(p => {
      if (candidate.externalId && p.externalId && p.externalId === candidate.externalId) return true;
      if (normalizeStr(p.name) === normName) return true;
      return false;
    });

    const city = (candidate.city || extractCityFromLocation(candidate.address) || '').trim();
    const normCity = normalizeStr(city);
    const cityPlaceCount = normCity
      ? places.filter(p => normalizeStr(p.city || extractCityFromLocation(p.location)) === normCity).length
      : 0;

    return {
      isNewPlace: !alreadyExists,
      city,
      cityPlaceCount,
      nextCityNumber: cityPlaceCount + 1
    };
  }

  /**
   * Get browser live GPS with short timeout and clean null fallback on refusal/error.
   */
  function getCurrentGpsPosition(timeoutMs = 5000) {
    return new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        resolve({ coords: null, denied: false, unavailable: true });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({
          coords: { lat: pos.coords.latitude, lng: pos.coords.longitude },
          denied: false,
          unavailable: false
        }),
        (err) => resolve({
          coords: null,
          denied: Boolean(err && err.code === 1),
          unavailable: true
        }),
        { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60000 }
      );
    });
  }

  /**
   * Run Level 0 + Level 1 cascade:
   *  1) Extract EXIF (GPS + DateTimeOriginal) if photoFile provided
   *  2) Fallback to live GPS if no EXIF GPS (unless allowGps === false)
   *  3) Level 0: check local saved places <= 50 m (prioritized!)
   *  4) Query Overpass (80 m -> 200 m) + Photon reverse geocode for city/country
   *  5) Return primary suggestion + up to 3 alternatives + metadata
   */
  async function resolveFromPhotoOrGps(options = {}) {
    const {
      photoFile = null,
      existingPlaces = [],
      allowGps = true,
      explicitCoords = null,
      signal = null,
      // Injectable dependencies for deterministic unit tests
      exifExtractor = ExifService ? ExifService.extract : null,
      gpsProvider = getCurrentGpsPosition,
      overpassQuery = OsmService ? OsmService.queryOverpassCafes : null,
      reverseGeocoder = OsmService ? OsmService.reverseGeocode : null
    } = options;

    let coords = explicitCoords ? { lat: explicitCoords.lat, lng: explicitCoords.lng } : null;
    let coordSource = explicitCoords ? 'gps' : null;
    let exifDateStr = null;
    let exifTimeStr = null;
    let gpsDenied = false;

    // Step 1A: Try EXIF from photo
    if (photoFile && exifExtractor) {
      const exif = await exifExtractor(photoFile);
      if (exif) {
        if (exif.dateStr) {
          exifDateStr = exif.dateStr;
          exifTimeStr = exif.timeStr || null;
        }
        if (exif.lat != null && exif.lng != null) {
          coords = { lat: exif.lat, lng: exif.lng };
          coordSource = 'exif';
        }
      }
    }

    // Step 1B: Fallback to live GPS if no EXIF GPS
    if (!coords && allowGps && gpsProvider) {
      const gpsRes = await gpsProvider(5000);
      if (gpsRes && gpsRes.coords) {
        coords = gpsRes.coords;
        coordSource = 'gps';
      } else if (gpsRes && gpsRes.denied) {
        gpsDenied = true;
      }
    }

    if (!coords) {
      return {
        primary: null,
        alternatives: [],
        coords: null,
        coordSource: null,
        exifDateStr,
        exifTimeStr,
        gpsDenied,
        reverseAddress: null
      };
    }

    // Level 0: Local history <= 50 m (instant, offline, highest priority!)
    const localMatches = findLocalHistoryMatches(coords.lat, coords.lng, existingPlaces, LOCAL_CACHE_RADIUS_M);

    // Level 1: Overpass (80 m -> 200 m) + Photon reverse geocode in parallel
    let osmMatches = [];
    let rev = null;
    if (!(signal && signal.aborted)) {
      const [osmRes, revRes] = await Promise.allSettled([
        overpassQuery ? overpassQuery(coords.lat, coords.lng, { initialRadius: 80, expandedRadius: 200, signal }) : [],
        reverseGeocoder ? reverseGeocoder(coords.lat, coords.lng, { signal }) : null
      ]);
      if (osmRes.status === 'fulfilled' && Array.isArray(osmRes.value)) osmMatches = osmRes.value;
      if (revRes.status === 'fulfilled' && revRes.value) rev = revRes.value;
    }

    // Enrich OSM candidates with coordSource ('exif' or 'gps') and city/country fallback from reverse geocode
    const enrichedOsm = osmMatches.map(item => Object.assign({}, item, {
      city: item.city || (rev && rev.city) || '',
      country: item.country || (rev && rev.country) || '',
      address: item.address || (rev && rev.address) || '',
      locationSource: coordSource || 'gps',
      locationPrecision: 'exact',
      isRevisit: false
    }));

    // Merge: Level 0 local cache FIRST, then deduplicated Overpass matches
    const merged = [];
    const seenKeys = new Set();
    const pushDedup = (item) => {
      const key = normalizeStr(item.name);
      if (!key || seenKeys.has(key)) return;
      seenKeys.add(key);
      merged.push(Object.assign({}, item, {
        firstTimeMeta: computeFirstTimeMeta(item, existingPlaces)
      }));
    };

    localMatches.forEach(pushDedup);
    enrichedOsm.forEach(pushDedup);

    return {
      primary: merged[0] || null,
      alternatives: merged.slice(1, 4),
      allCandidates: merged,
      coords,
      coordSource,
      exifDateStr,
      exifTimeStr,
      gpsDenied,
      reverseAddress: rev
    };
  }

  /**
   * Level 3: Resolve a pasted Google/Apple/OSM Maps URL purely client-side.
   */
  function resolveFromMapsUrl(url, existingPlaces = []) {
    if (!MapsUrlParser) return null;
    const parsed = MapsUrlParser.parse(url);
    if (!parsed) return null;
    if (parsed.isShortLink) return parsed;

    // Check if coordinates match an existing local place <= 50 m
    let localMatch = null;
    if (parsed.lat != null && parsed.lng != null) {
      const local = findLocalHistoryMatches(parsed.lat, parsed.lng, existingPlaces, LOCAL_CACHE_RADIUS_M);
      if (local.length > 0) localMatch = local[0];
    }

    const city = extractCityFromLocation(parsed.address) || (localMatch ? localMatch.city : '');
    const candidate = Object.assign({}, parsed, {
      name: parsed.name || (localMatch ? localMatch.name : ''),
      city,
      country: localMatch ? localMatch.country : '',
      firstTimeMeta: computeFirstTimeMeta({ name: parsed.name, city, externalId: parsed.externalId }, existingPlaces)
    });
    return candidate;
  }

  /**
   * Level 4: Manual / city-only fallback (geocodes city center if possible, never blocks saving!).
   */
  async function resolveManualFallback({ name = '', city = '', address = '' }, options = {}) {
    const cleanName = String(name || '').trim();
    const cleanCity = String(city || '').trim() || extractCityFromLocation(address);
    const geocoder = options.cityGeocoder || (OsmService ? OsmService.geocodeCityCenter : null);

    let geo = null;
    if (cleanCity && geocoder && !(options.signal && options.signal.aborted)) {
      geo = await geocoder(cleanCity, { signal: options.signal }).catch(() => null);
    }

    return {
      name: cleanName || cleanCity,
      city: (geo && geo.city) || cleanCity,
      country: (geo && geo.country) || '',
      address: address || (geo && geo.address) || cleanCity,
      lat: geo ? geo.lat : null,
      lng: geo ? geo.lng : null,
      locationSource: 'manual',
      locationPrecision: geo ? 'city_center' : 'approx',
      needsRefinement: !geo
    };
  }

  return {
    LOCAL_CACHE_RADIUS_M,
    findLocalHistoryMatches,
    extractCityFromLocation,
    computeFirstTimeMeta,
    getCurrentGpsPosition,
    resolveFromPhotoOrGps,
    resolveFromMapsUrl,
    resolveManualFallback
  };
}));
