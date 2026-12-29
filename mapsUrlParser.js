// mapsUrlParser.js - Pure client-side URL parser for Google Maps, Apple Maps & OpenStreetMap
// Zero network calls! Detects short links cleanly without failing CORS requests.

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MapsUrlParser = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SHORT_LINK_REGEX = /^https?:\/\/(?:www\.)?(?:maps\.app\.goo\.gl|goo\.gl\/maps|g\.co\/kgs|share\.google|maps\.apple\/p)\b/i;

  function isMapsUrl(str) {
    if (!str) return false;
    return /^https?:\/\/.*(?:google\.[^/]+\/maps|maps\.google\.|maps\.app\.goo\.gl|goo\.gl\/maps|g\.co\/kgs|share\.google|maps\.apple\.com|maps\.apple\/|openstreetmap\.org|osm\.org)/i.test(String(str).trim());
  }

  function isShortMapsUrl(str) {
    if (!str) return false;
    return SHORT_LINK_REGEX.test(String(str).trim());
  }

  function safeDecode(s) {
    try {
      return decodeURIComponent(String(s).replace(/\+/g, ' ')).trim();
    } catch (e) {
      return String(s).replace(/\+/g, ' ').trim();
    }
  }

  function getQueryParam(url, key) {
    const qIdx = url.indexOf('?');
    if (qIdx === -1) return null;
    const hashIdx = url.indexOf('#', qIdx);
    const queryStr = hashIdx === -1 ? url.slice(qIdx + 1) : url.slice(qIdx + 1, hashIdx);
    const re = new RegExp(`(?:^|&)${key}=([^&]*)`, 'i');
    const m = queryStr.match(re);
    return m ? safeDecode(m[1]) : null;
  }

  function isCoordText(s) {
    return /^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?$/.test(String(s || '').trim());
  }

  function splitNameAndAddress(raw) {
    if (!raw) return { name: null, address: null };
    const cleaned = raw.trim();
    if (isCoordText(cleaned)) return { name: null, address: null };
    if (cleaned.includes(',')) {
      const parts = cleaned.split(',').map(p => p.trim()).filter(Boolean);
      if (parts.length >= 2 && /\d/.test(parts.slice(1).join(' '))) {
        return { name: parts[0], address: parts.slice(1).join(', ') };
      }
    }
    return { name: cleaned, address: null };
  }

  /**
   * Parse any full Google Maps, Apple Maps, or OpenStreetMap URL client-side.
   * For Google Maps: ALWAYS prioritizes !3dLAT!4dLNG (exact pin) over @LAT,LNG (viewport center).
   */
  function parse(rawUrl) {
    const url = String(rawUrl || '').trim();
    if (!url || !isMapsUrl(url)) return null;

    if (isShortMapsUrl(url)) {
      return {
        provider: 'short_link',
        isShortLink: true,
        mapsUrl: url,
        name: null,
        address: null,
        lat: null,
        lng: null,
        locationSource: 'maps_url',
        locationPrecision: null,
        shortLinkMessage: 'Short Maps link cannot be expanded offline — open it in Maps, copy the full URL, or search the café name.'
      };
    }

    const decoded = safeDecode(url);
    let provider = 'google';
    let lat = null;
    let lng = null;
    let precision = 'approx';
    let name = null;
    let address = null;
    let externalId = null;

    // 1. Apple Maps (maps.apple.com)
    if (/maps\.apple\.com/i.test(url)) {
      provider = 'apple';
      const ll = getQueryParam(url, 'll') || getQueryParam(url, 'sll') || getQueryParam(url, 'coordinate');
      if (ll) {
        const m = ll.match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
        if (m) {
          lat = parseFloat(m[1]);
          lng = parseFloat(m[2]);
          precision = 'exact';
        }
      }
      const q = getQueryParam(url, 'q') || getQueryParam(url, 'name');
      const addr = getQueryParam(url, 'address');
      if (q && !isCoordText(q)) name = q.trim();
      if (addr) address = addr.trim();
    }
    // 2. OpenStreetMap (openstreetmap.org)
    else if (/openstreetmap\.org|osm\.org/i.test(url)) {
      provider = 'osm';
      const osmIdMatch = url.match(/\/(node|way|relation)\/(\d+)/i);
      if (osmIdMatch) {
        externalId = `osm:${osmIdMatch[1].toLowerCase()}/${osmIdMatch[2]}`;
      }
      const mlatMatch = url.match(/[?&]mlat=(-?\d+\.\d+)/);
      const mlonMatch = url.match(/[?&]mlon=(-?\d+\.\d+)/);
      if (mlatMatch && mlonMatch) {
        lat = parseFloat(mlatMatch[1]);
        lng = parseFloat(mlonMatch[1]);
        precision = 'exact';
      } else {
        const hashMatch = url.match(/#map=\d+\/(-?\d+\.\d+)\/(-?\d+\.\d+)/);
        if (hashMatch) {
          lat = parseFloat(hashMatch[1]);
          lng = parseFloat(hashMatch[2]);
          precision = 'approx';
        }
      }
      const q = getQueryParam(url, 'query');
      if (q && !isCoordText(q)) name = q.trim();
    }
    // 3. Google Maps
    else {
      provider = 'google';

      // Coordinate priority:
      //  a) !3dLAT!4dLNG (exact pin in data payload — take the LAST occurrence if multiple pins/routes!)
      const exactMatches = [...decoded.matchAll(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/g)];
      if (exactMatches.length > 0) {
        const last = exactMatches[exactMatches.length - 1];
        lat = parseFloat(last[1]);
        lng = parseFloat(last[2]);
        precision = 'exact';
      } else {
        //  b) ?q=LAT,LNG or &ll=LAT,LNG or ?destination=LAT,LNG
        const qCoord = decoded.match(/[?&](?:q|ll|destination)=(-?\d+\.\d+),(-?\d+\.\d+)/);
        if (qCoord) {
          lat = parseFloat(qCoord[1]);
          lng = parseFloat(qCoord[2]);
          precision = 'exact';
        } else {
          //  c) @LAT,LNG (viewport center — lower priority than !3d!4d)
          const atMatch = decoded.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
          if (atMatch) {
            lat = parseFloat(atMatch[1]);
            lng = parseFloat(atMatch[2]);
            precision = 'approx';
          }
        }
      }

      // Extract place name from /maps/place/<encoded-name>
      const placeMatch = url.match(/\/maps\/place\/([^/@?#]+)/i);
      if (placeMatch && placeMatch[1]) {
        const split = splitNameAndAddress(safeDecode(placeMatch[1]));
        name = split.name;
        address = split.address;
      } else {
        const searchMatch = url.match(/\/maps\/search\/([^/@?#]+)/i);
        if (searchMatch && searchMatch[1]) {
          const split = splitNameAndAddress(safeDecode(searchMatch[1]));
          name = split.name;
          address = split.address;
        } else {
          try {
            const u = new URL(url);
            const q = u.searchParams.get('q') || u.searchParams.get('query');
            if (q && !isCoordText(q)) {
              const split = splitNameAndAddress(q);
              name = split.name;
              address = split.address;
            }
          } catch (e) {}
        }
      }
    }

    if (lat != null && (isNaN(lat) || Math.abs(lat) > 90)) lat = null;
    if (lng != null && (isNaN(lng) || Math.abs(lng) > 180)) lng = null;

    return {
      provider,
      isShortLink: false,
      mapsUrl: url,
      name,
      address,
      lat,
      lng,
      externalId,
      locationSource: 'maps_url',
      locationPrecision: (lat != null && lng != null) ? precision : null
    };
  }

  /**
   * Build an official Google Maps Search URL that opens the actual café listing page
   * (reviews, hours, photos, directions) rather than dropping a bare coordinate pin.
   */
  function buildGoogleMapsUrl(name, lat, lng, address, city) {
    const cleanName = String(name || '').trim();
    const cleanAddr = String(address || '').trim();
    const cleanCity = String(city || '').trim();

    const parts = [];
    if (cleanName) parts.push(cleanName);
    if (cleanAddr && (!cleanName || !cleanAddr.toLowerCase().includes(cleanName.toLowerCase()))) {
      parts.push(cleanAddr);
    } else if (cleanCity && (!cleanName || !cleanName.toLowerCase().includes(cleanCity.toLowerCase()))) {
      parts.push(cleanCity);
    }

    if (parts.length > 0) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parts.join(', '))}`;
    }
    if (lat != null && lng != null && !isNaN(lat) && !isNaN(lng)) {
      return `https://www.google.com/maps/search/?api=1&query=${Number(lat).toFixed(6)},${Number(lng).toFixed(6)}`;
    }
    return 'https://www.google.com/maps/search/?api=1&query=Specialty+Coffee';
  }

  return {
    isMapsUrl,
    isShortMapsUrl,
    parse,
    buildGoogleMapsUrl
  };
}));
