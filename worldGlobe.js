// worldGlobe.js - Interactive 3D Rotating Coffee Origin Globe (100% Client-Side Canvas 2D, Zero External Libs)
// Highlights countries where you have logged coffee Grains in warm KohiLog terracotta/matcha and leaves the rest muted warm gray.

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CoffeeWorldGlobe = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Simplified geographic land polygons ([lng, lat] pairs) for crisp 3D orthographic rendering
  // Tagged with region/country codes so coffee-producing countries highlight distinctly!
  const LAND_POLYGONS = [
    // North America (non-origin background)
    { code: 'NA', pts: [[-165,65],[-140,70],[-110,68],[-80,62],[-65,45],[-75,35],[-82,25],[-97,26],[-105,20],[-115,32],[-125,48],[-140,60],[-165,65]] },
    // Greenland
    { code: 'GL', pts: [[-52,60],[-20,70],[-22,82],[-55,80],[-52,60]] },
    // Mexico (Coffee Origin)
    { code: 'MX', pts: [[-116,32],[-104,29],[-97,26],[-87,21],[-92,15],[-104,19],[-110,24],[-116,32]] },
    // Central America (Guatemala, Honduras, El Salvador, Costa Rica, Panama)
    { code: 'GT', pts: [[-92,17],[-88.5,16],[-89.5,13.8],[-92.2,14.5],[-92,17]] },
    { code: 'HN', pts: [[-89,15.8],[-83.5,15],[-85,13],[-88.5,13.5],[-89,15.8]] },
    { code: 'CR', pts: [[-85.8,11],[-82.7,9.6],[-83.2,8.3],[-85.5,9.8],[-85.8,11]] },
    { code: 'PA', pts: [[-82.8,9.5],[-77.5,8.5],[-78,7.3],[-82.5,8.2],[-82.8,9.5]] },
    // South America (distinct coffee origin countries + southern background)
    { code: 'CO', pts: [[-78,9],[-72,11.8],[-67,4],[-70,-3],[-76,-0.5],[-78.5,2],[-78,9]] },
    { code: 'EC', pts: [[-80.5,1.2],[-75.5,-0.5],[-78.5,-4.8],[-80.8,-2.5],[-80.5,1.2]] },
    { code: 'PE', pts: [[-81,-4],[-75,-1],[-70,-9],[-69,-17],[-75,-15],[-81,-6],[-81,-4]] },
    { code: 'BO', pts: [[-69.5,-10],[-60,-14],[-58,-20],[-66,-22],[-69.5,-17],[-69.5,-10]] },
    { code: 'BR', pts: [[-70,2],[-52,4],[-35,-6],[-38,-18],[-48,-28],[-57,-30],[-60,-18],[-68,-10],[-70,2]] },
    { code: 'SA_S', pts: [[-72,-18],[-57,-30],[-58,-40],[-67,-55],[-74,-50],[-72,-30],[-72,-18]] },
    // Europe (background)
    { code: 'EU', pts: [[-9,37],[3,43],[15,40],[28,41],[35,55],[25,68],[8,62],[0,51],[-9,43],[-9,37]] },
    { code: 'UK', pts: [[-6,50],[2,51],[0,58],[-6,57],[-6,50]] },
    // Africa (North/West/South background + highlighted East African Coffee Belt)
    { code: 'AF_N', pts: [[-17,15],[-6,36],[11,37],[32,31],[36,20],[32,12],[18,4],[9,4],[-8,5],[-17,15]] },
    { code: 'ET', pts: [[34,14],[41,14],[47,8],[42,4],[35,5],[34,14]] },
    { code: 'KE', pts: [[34.5,4.5],[41,4],[41,-4],[34,-1],[34.5,4.5]] },
    { code: 'UG', pts: [[29.5,3.8],[34.5,4],[34,-1],[29.5,-1.2],[29.5,3.8]] },
    { code: 'RW', pts: [[28.8,-1.1],[30.9,-1.2],[30.8,-2.9],[28.9,-2.8],[28.8,-1.1]] },
    { code: 'BI', pts: [[29,-2.5],[30.8,-2.5],[30.5,-4.4],[29.2,-4.4],[29,-2.5]] },
    { code: 'TZ', pts: [[30,-1.5],[40,-4.5],[40,-11],[31,-10],[30,-1.5]] },
    { code: 'AF_S', pts: [[12,-5],[31,-10],[39,-11],[35,-26],[20,-35],[14,-22],[12,-5]] },
    { code: 'MG', pts: [[44,-16],[50,-12],[49,-25],[44,-25],[44,-16]] },
    // Arabian Peninsula & Yemen
    { code: 'ME', pts: [[35,30],[50,30],[59,22],[52,16],[43,18],[35,30]] },
    { code: 'YE', pts: [[43,17.5],[53,16.5],[45,12.5],[43,14],[43,17.5]] },
    // Asia (Russia/China/SE Asia background + India & Indonesia origins)
    { code: 'AS', pts: [[38,68],[90,74],[145,68],[140,42],[120,22],[100,14],[90,24],[68,26],[52,38],[38,68]] },
    { code: 'IN', pts: [[68,24],[88,23],[80,8],[73,16],[68,24]] },
    { code: 'VN', pts: [[103,22],[109,16],[106,9],[103,14],[103,22]] },
    { code: 'ID', pts: [[95,5],[118,2],[132,-5],[120,-9],[105,-7],[95,5]] },
    { code: 'PG', pts: [[141,-2],[151,-6],[147,-10],[141,-8],[141,-2]] },
    { code: 'JP', pts: [[130,31],[141,36],[145,44],[139,40],[130,31]] },
    // Australia
    { code: 'AU', pts: [[114,-22],[132,-12],[153,-26],[146,-38],[115,-34],[114,-22]] }
  ];

  // Coffee-producing origin catalog (matching grain.origin text -> code, flag, name, center lat/lng)
  const ORIGIN_COUNTRIES = [
    { code: 'ET', flag: '🇪🇹', name: 'Ethiopia', lat: 9.0, lng: 39.5, aliases: ['ethiopia', 'ethiopie', 'éthiopie', 'yirgacheffe', 'sidamo', 'guji', 'gedeb', 'harrar', 'worka'] },
    { code: 'CO', flag: '🇨🇴', name: 'Colombia', lat: 4.5, lng: -74.0, aliases: ['colombia', 'colombie', 'huila', 'cauca', 'tolima', 'narino', 'nariño', 'quindio', 'antioquia'] },
    { code: 'KE', flag: '🇰🇪', name: 'Kenya', lat: -0.2, lng: 37.9, aliases: ['kenya', 'nyeri', 'kirinyaga', 'kiambu', 'muranga'] },
    { code: 'BR', flag: '🇧🇷', name: 'Brazil', lat: -14.2, lng: -49.0, aliases: ['brazil', 'brésil', 'bresil', 'brasil', 'minas gerais', 'cerrado', 'mogiana', 'sul de minas'] },
    { code: 'CR', flag: '🇨🇷', name: 'Costa Rica', lat: 9.9, lng: -84.0, aliases: ['costa rica', 'tarrazu', 'tarrazú', 'west valley'] },
    { code: 'GT', flag: '🇬🇹', name: 'Guatemala', lat: 15.5, lng: -90.2, aliases: ['guatemala', 'antigua', 'huehuetenango', 'acatenango'] },
    { code: 'PA', flag: '🇵🇦', name: 'Panama', lat: 8.6, lng: -80.8, aliases: ['panama', 'boquete', 'volcan', 'volcán'] },
    { code: 'RW', flag: '🇷🇼', name: 'Rwanda', lat: -1.9, lng: 29.9, aliases: ['rwanda', 'nyamasheke', 'huye'] },
    { code: 'BI', flag: '🇧🇮', name: 'Burundi', lat: -3.4, lng: 29.9, aliases: ['burundi', 'kayanza', 'ngozi'] },
    { code: 'PE', flag: '🇵🇪', name: 'Peru', lat: -9.2, lng: -75.0, aliases: ['peru', 'pérou', 'perou', 'cajamarca', 'cusco'] },
    { code: 'HN', flag: '🇭🇳', name: 'Honduras', lat: 14.8, lng: -86.5, aliases: ['honduras', 'copan', 'marcala'] },
    { code: 'MX', flag: '🇲🇽', name: 'Mexico', lat: 19.4, lng: -99.1, aliases: ['mexico', 'mexique', 'chiapas', 'oaxaca', 'veracruz'] },
    { code: 'EC', flag: '🇪🇨', name: 'Ecuador', lat: -1.8, lng: -78.2, aliases: ['ecuador', 'équateur', 'equateur', 'loja', 'pichincha'] },
    { code: 'BO', flag: '🇧🇴', name: 'Bolivia', lat: -16.3, lng: -64.5, aliases: ['bolivia', 'bolivie', 'caranavi', 'yungas'] },
    { code: 'TZ', flag: '🇹🇿', name: 'Tanzania', lat: -6.3, lng: 34.9, aliases: ['tanzania', 'tanzanie', 'kilimanjaro', 'mbeya'] },
    { code: 'UG', flag: '🇺🇬', name: 'Uganda', lat: 1.3, lng: 32.3, aliases: ['uganda', 'ouganda', 'rwenzori', 'elgon'] },
    { code: 'ID', flag: '🇮🇩', name: 'Indonesia', lat: -2.5, lng: 115.0, aliases: ['indonesia', 'indonésie', 'indonesie', 'sumatra', 'java', 'flores', 'sulawesi', 'bali'] },
    { code: 'IN', flag: '🇮🇳', name: 'India', lat: 14.5, lng: 76.5, aliases: ['india', 'inde', 'chikmagalur', 'coorg', 'malabar'] },
    { code: 'YE', flag: '🇾🇪', name: 'Yemen', lat: 15.4, lng: 45.2, aliases: ['yemen', 'yémen', 'mokha', 'haraz'] },
    { code: 'VN', flag: '🇻🇳', name: 'Vietnam', lat: 14.0, lng: 108.0, aliases: ['vietnam', 'da lat', 'dalat'] },
    { code: 'PG', flag: '🇵🇬', name: 'Papua New Guinea', lat: -6.3, lng: 145.5, aliases: ['papua new guinea', 'papouasie', 'png'] }
  ];

  function resolveGrainOriginCountry(grain) {
    if (!grain) return null;
    const text = [grain.origin, grain.name, ...(grain.tags || [])].filter(Boolean).join(' ').toLowerCase();
    if (!text) return null;
    for (const c of ORIGIN_COUNTRIES) {
      if (c.aliases.some(a => text.includes(a))) return c;
    }
    return null;
  }

  function summarizeOrigins(grains = []) {
    const map = new Map();
    grains.forEach(g => {
      const info = resolveGrainOriginCountry(g);
      if (!info) return;
      const existing = map.get(info.code);
      if (existing) {
        existing.count += 1;
        existing.grains.push(g);
      } else {
        map.set(info.code, {
          code: info.code,
          flag: info.flag,
          name: info.name,
          lat: info.lat,
          lng: info.lng,
          count: 1,
          grains: [g]
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }

  /**
   * 3D Orthographic Sphere Controller for a <canvas> element.
   * Supports drag-to-rotate (mouse + touch), smooth target rotation on country click, and gentle idle spin!
   */
  class GlobeRenderer {
    constructor(canvas, onSelectOrigin) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.onSelectOrigin = onSelectOrigin || (() => {});
      this.rotLng = 18; // degrees (centers nicely on Africa/Europe/Americas)
      this.rotLat = 8;
      this.targetLng = null;
      this.targetLat = null;
      this.activeCode = null;
      this.origins = [];
      this.highlightedCodes = new Set();
      this.dragging = false;
      this.lastX = 0;
      this.lastY = 0;
      this.rafId = null;
      this.autoSpin = true;
      this.projectedPins = [];

      this._bindEvents();
    }

    setOrigins(origins = [], activeCode = null) {
      this.origins = origins;
      this.activeCode = activeCode;
      this.highlightedCodes = new Set(origins.map(o => o.code));
      if (activeCode) {
        const match = origins.find(o => o.code === activeCode);
        if (match) this.focusOn(match.lat, match.lng);
      } else if (origins.length > 0 && this.targetLng === null) {
        // Aim gently toward the top origin
        this.rotLng = origins[0].lng;
        this.rotLat = Math.max(-25, Math.min(25, origins[0].lat));
      }
      this.draw();
    }

    focusOn(lat, lng) {
      this.targetLat = Math.max(-45, Math.min(45, lat));
      this.targetLng = lng;
      this.autoSpin = false;
    }

    start() {
      if (this.rafId) return;
      const tick = () => {
        if (!this.dragging) {
          if (this.targetLng !== null && this.targetLat !== null) {
            let dLng = ((this.targetLng - this.rotLng + 540) % 360) - 180;
            const dLat = this.targetLat - this.rotLat;
            this.rotLng += dLng * 0.14;
            this.rotLat += dLat * 0.14;
            if (Math.abs(dLng) < 0.3 && Math.abs(dLat) < 0.3) {
              this.rotLng = this.targetLng;
              this.rotLat = this.targetLat;
              this.targetLng = null;
              this.targetLat = null;
            }
          } else if (this.autoSpin) {
            this.rotLng = (this.rotLng + 0.18) % 360;
          }
        }
        this.draw();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    stop() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    project(lng, lat, cx, cy, R) {
      const rad = Math.PI / 180;
      const lam = (lng - this.rotLng) * rad;
      const phi = lat * rad;
      const phi0 = this.rotLat * rad;

      const cosPhi = Math.cos(phi);
      const sinPhi = Math.sin(phi);
      const cosPhi0 = Math.cos(phi0);
      const sinPhi0 = Math.sin(phi0);

      const x = R * cosPhi * Math.sin(lam);
      const y = -R * (cosPhi0 * sinPhi - sinPhi0 * cosPhi * Math.cos(lam));
      const z = sinPhi0 * sinPhi + cosPhi0 * cosPhi * Math.cos(lam);
      return { x: cx + x, y: cy + y, z };
    }

    draw() {
      const canvas = this.canvas;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 340;
      const cssH = canvas.clientHeight || 300;
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      const ctx = this.ctx;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cssW, cssH);

      const cx = cssW / 2;
      const cy = cssH / 2 + 6;
      const R = Math.min(cssW, cssH) * 0.42;

      // Soft warm neo-brutalist drop shadow behind globe
      ctx.beginPath();
      ctx.arc(cx + 6, cy + 7, R, 0, Math.PI * 2);
      ctx.fillStyle = '#2D231E';
      ctx.fill();

      // Ocean Sphere with subtle 3D shading
      const oceanGrad = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R);
      oceanGrad.addColorStop(0, '#F5FAF9');
      oceanGrad.addColorStop(0.65, '#E3EFF0');
      oceanGrad.addColorStop(1, '#CFE1E3');

      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = oceanGrad;
      ctx.fill();

      // Clip interior to globe sphere
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R - 1, 0, Math.PI * 2);
      ctx.clip();

      // Subtle latitude/longitude graticule (including Coffee Belt ±23.5°!)
      ctx.strokeStyle = 'rgba(45, 35, 30, 0.08)';
      ctx.lineWidth = 1;
      [-23.5, 0, 23.5].forEach(lat => {
        ctx.beginPath();
        let started = false;
        for (let lng = -180; lng <= 180; lng += 6) {
          const p = this.project(lng, lat, cx, cy, R);
          if (p.z > 0) {
            if (!started) { ctx.moveTo(p.x, p.y); started = true; }
            else ctx.lineTo(p.x, p.y);
          } else {
            started = false;
          }
        }
        ctx.strokeStyle = lat === 0 ? 'rgba(224, 122, 95, 0.25)' : 'rgba(224, 122, 95, 0.14)';
        ctx.setLineDash(lat === 0 ? [] : [4, 4]);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // Render land polygons: Highlighted Coffee Origin Countries in Terracotta / Matcha, rest in warm gray!
      LAND_POLYGONS.forEach(poly => {
        const isOwned = this.highlightedCodes.has(poly.code);
        const isActive = this.activeCode && this.activeCode === poly.code;

        // Check if at least one point is on the front hemisphere
        const projPts = poly.pts.map(([lng, lat]) => this.project(lng, lat, cx, cy, R));
        const visibleCount = projPts.filter(p => p.z > -0.15).length;
        if (visibleCount < 2) return;

        ctx.beginPath();
        projPts.forEach((p, idx) => {
          // Clamp slightly behind horizon to sphere rim so continents wrap cleanly around the 3D limb
          let px = p.x;
          let py = p.y;
          if (p.z < 0) {
            const dx = px - cx;
            const dy = py - cy;
            const len = Math.hypot(dx, dy) || 1;
            px = cx + (dx / len) * R;
            py = cy + (dy / len) * R;
          }
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();

        if (isActive) {
          ctx.fillStyle = '#E07A5F';
          ctx.strokeStyle = '#2D231E';
          ctx.lineWidth = 2;
        } else if (isOwned) {
          ctx.fillStyle = '#81B29A';
          ctx.strokeStyle = '#2D231E';
          ctx.lineWidth = 1.6;
        } else {
          ctx.fillStyle = '#DDD6CE';
          ctx.strokeStyle = '#BEB4A9';
          ctx.lineWidth = 1;
        }
        ctx.fill();
        ctx.stroke();
      });

      // Render interactive pins on owned coffee origin countries (front hemisphere)
      this.projectedPins = [];
      this.origins.forEach(origin => {
        const p = this.project(origin.lng, origin.lat, cx, cy, R);
        if (p.z <= 0.05) return;
        const isActive = this.activeCode === origin.code;
        this.projectedPins.push({ origin, x: p.x, y: p.y });

        // Soft pulse halo
        ctx.beginPath();
        ctx.arc(p.x, p.y, isActive ? 16 : 12, 0, Math.PI * 2);
        ctx.fillStyle = isActive ? 'rgba(224, 122, 95, 0.35)' : 'rgba(224, 122, 95, 0.22)';
        ctx.fill();

        // Crisp bean pin dot
        ctx.beginPath();
        ctx.arc(p.x, p.y, isActive ? 8 : 6.5, 0, Math.PI * 2);
        ctx.fillStyle = isActive ? '#E07A5F' : '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = '#2D231E';
        ctx.stroke();

        // Small flag + count tag right above pin
        const label = `${origin.flag} ${origin.count}`;
        ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
        const tw = ctx.measureText(label).width + 12;
        const bx = p.x - tw / 2;
        const by = p.y - 26;
        ctx.fillStyle = isActive ? '#2D231E' : 'rgba(255, 253, 248, 0.95)';
        ctx.strokeStyle = '#2D231E';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(bx, by, tw, 18, 9);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isActive ? '#FFFFFF' : '#251D18';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, p.x, by + 9.5);
      });

      ctx.restore();

      // Crisp Neo-Brutalist Globe Outer Outline
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = '#2D231E';
      ctx.stroke();

      ctx.restore();
    }

    _bindEvents() {
      const c = this.canvas;
      let startX = 0;
      let startY = 0;
      let moved = false;

      const onDown = (clientX, clientY) => {
        this.dragging = true;
        this.autoSpin = false;
        this.targetLng = null;
        this.targetLat = null;
        this.lastX = clientX;
        this.lastY = clientY;
        startX = clientX;
        startY = clientY;
        moved = false;
      };

      const onMove = (clientX, clientY) => {
        if (!this.dragging) return;
        const dx = clientX - this.lastX;
        const dy = clientY - this.lastY;
        if (Math.hypot(clientX - startX, clientY - startY) > 6) moved = true;
        this.rotLng -= dx * 0.45;
        this.rotLat = Math.max(-60, Math.min(60, this.rotLat + dy * 0.45));
        this.lastX = clientX;
        this.lastY = clientY;
      };

      const onUp = (clientX, clientY) => {
        if (!this.dragging) return;
        this.dragging = false;
        if (!moved) {
          const rect = c.getBoundingClientRect();
          const x = clientX - rect.left;
          const y = clientY - rect.top;
          const hit = this.projectedPins.find(pin => Math.hypot(pin.x - x, pin.y - y) < 26);
          if (hit) this.onSelectOrigin(hit.origin.code);
        }
      };

      c.addEventListener('mousedown', (e) => onDown(e.clientX, e.clientY));
      window.addEventListener('mousemove', (e) => onMove(e.clientX, e.clientY));
      window.addEventListener('mouseup', (e) => onUp(e.clientX, e.clientY));

      c.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) {
          e.stopPropagation();
          onDown(e.touches[0].clientX, e.touches[0].clientY);
        }
      }, { passive: true });
      c.addEventListener('touchmove', (e) => {
        if (this.dragging && e.touches.length === 1) {
          e.preventDefault();
          e.stopPropagation();
          onMove(e.touches[0].clientX, e.touches[0].clientY);
        }
      }, { passive: false });
      c.addEventListener('touchend', (e) => {
        if (this.dragging && e.changedTouches.length > 0) {
          e.stopPropagation();
          onUp(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
        }
      }, { passive: true });
    }
  }

  return {
    ORIGIN_COUNTRIES,
    resolveGrainOriginCountry,
    summarizeOrigins,
    GlobeRenderer
  };
}));
