// db.js - Resilient IndexedDB storage for KohiLog (handles photos, cutouts, and offline entries)
const DB_NAME = 'CoffeeDiaryDB';
const DB_VERSION = 1;
const STORE_NAME = 'coffees';

class CoffeeDB {
  constructor() {
    this.db = null;
    this.memoryFallback = null;
    this.initPromise = this.init();
  }

  async init() {
    if (typeof indexedDB === 'undefined') {
      this.memoryFallback = [];
      return null;
    }

    return new Promise((resolve) => {
      let settled = false;
      const fallback = (reason) => {
        if (settled) return;
        settled = true;
        console.warn('IndexedDB unavailable, using in-memory fallback:', reason);
        this.memoryFallback = this.memoryFallback || [];
        resolve(null);
      };

      const timeoutId = setTimeout(() => fallback('timeout'), 2000);

      try {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
          const db = event.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            store.createIndex('date', 'date', { unique: false });
            store.createIndex('rating', 'rating', { unique: false });
            store.createIndex('cafeName', 'cafeName', { unique: false });
            store.createIndex('favorite', 'favorite', { unique: false });
          }
        };

        request.onsuccess = (event) => {
          if (settled) return;
          settled = true;
          clearTimeout(timeoutId);
          this.db = event.target.result;
          resolve(this.db);
        };

        request.onerror = (event) => {
          clearTimeout(timeoutId);
          fallback(event.target.error);
        };

        request.onblocked = () => {
          clearTimeout(timeoutId);
          fallback('blocked');
        };
      } catch (err) {
        clearTimeout(timeoutId);
        fallback(err);
      }
    });
  }

  /**
   * Soft backwards-compatible migration for existing entries.
   * Ensures city, country, locationSource, locationPrecision, externalId, and ordered photos[] exist.
   */
  migrateEntry(raw) {
    if (!raw || typeof raw !== 'object') return raw;
    const entry = Object.assign({}, raw);

    // 1. Ordered deduplicated photos[] (photos[0] is always the cover photo!)
    const photoList = [];
    const seenPhotos = new Set();
    const addPhoto = (src) => {
      if (typeof src === 'string' && src.trim() && !seenPhotos.has(src)) {
        seenPhotos.add(src);
        photoList.push(src);
      }
    };
    if (Array.isArray(entry.photos)) {
      entry.photos.forEach(addPhoto);
    }
    if (entry.photo) addPhoto(entry.photo);
    entry.photos = photoList;
    if (photoList.length > 0 && !entry.photo) {
      entry.photo = photoList[0];
    }

    // 1b. Grain dial-in shots history
    if (entry.entryType === 'bag' && !Array.isArray(entry.shots)) {
      entry.shots = [];
    }

    // 2. Place-specific structured location metadata
    if (entry.entryType === 'place') {
      if (!entry.city && entry.location) {
        const parts = String(entry.location).split(',').map(p => p.trim()).filter(Boolean);
        for (let i = parts.length - 1; i >= 0; i--) {
          const clean = parts[i].replace(/^\d{4,6}\s+/, '').trim();
          if (clean && !/^(france|switzerland|suisse|schweiz|uk|usa|germany|italy|spain|netherlands|belgium|japan)$/i.test(clean)) {
            entry.city = clean;
            break;
          }
        }
      }
      if (entry.city == null) entry.city = '';
      if (entry.country == null) entry.country = '';

      if (!entry.locationSource) {
        if (entry.mapsUrl) entry.locationSource = 'maps_url';
        else entry.locationSource = 'manual';
      }
      if (!entry.locationPrecision) {
        if (entry.lat != null && entry.lng != null) entry.locationPrecision = 'exact';
        else if (entry.city) entry.locationPrecision = 'city_center';
        else entry.locationPrecision = 'approx';
      }
    }

    return entry;
  }

  async getAll() {
    await this.initPromise;
    if (!this.db) return (this.memoryFallback || []).map(item => this.migrateEntry(item));
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction([STORE_NAME], 'readonly');
      const request = tx.objectStore(STORE_NAME).getAll();
      request.onsuccess = () => resolve((request.result || []).map(item => this.migrateEntry(item)));
      request.onerror = () => reject(request.error);
    });
  }

  async getById(id) {
    await this.initPromise;
    if (!this.db) return (this.memoryFallback || []).find(item => item.id === id) || null;
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction([STORE_NAME], 'readonly');
      const request = tx.objectStore(STORE_NAME).get(id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  _wrapStorageError(err) {
    const isQuota = Boolean(
      err && (
        err.name === 'QuotaExceededError' ||
        err.code === 22 ||
        /quota/i.test(String(err.message || ''))
      )
    );
    if (isQuota) {
      const quotaErr = new Error('Local storage quota exceeded. Export a JSON backup and remove older photos.');
      quotaErr.code = 'QUOTA_EXCEEDED';
      return quotaErr;
    }
    return err || new Error('IndexedDB write failed');
  }

  async save(coffee) {
    await this.initPromise;
    if (!this.db) {
      this.memoryFallback = this.memoryFallback || [];
      const idx = this.memoryFallback.findIndex(item => item.id === coffee.id);
      if (idx >= 0) this.memoryFallback[idx] = coffee;
      else this.memoryFallback.unshift(coffee);
      return coffee;
    }
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction([STORE_NAME], 'readwrite');
      const request = tx.objectStore(STORE_NAME).put(coffee);
      request.onsuccess = () => resolve(coffee);
      request.onerror = () => reject(this._wrapStorageError(request.error));
      tx.onabort = () => reject(this._wrapStorageError(tx.error || request.error));
    });
  }

  async delete(id) {
    await this.initPromise;
    if (!this.db) {
      this.memoryFallback = (this.memoryFallback || []).filter(item => item.id !== id);
      return true;
    }
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction([STORE_NAME], 'readwrite');
      const request = tx.objectStore(STORE_NAME).delete(id);
      request.onsuccess = () => resolve(true);
      request.onerror = () => reject(request.error);
    });
  }

  async clearAll() {
    await this.initPromise;
    if (!this.db) {
      this.memoryFallback = [];
      return true;
    }
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction([STORE_NAME], 'readwrite');
      const request = tx.objectStore(STORE_NAME).clear();
      request.onsuccess = () => resolve(true);
      request.onerror = () => reject(request.error);
    });
  }

  async bulkAdd(coffees) {
    await this.initPromise;
    if (!this.db) {
      this.memoryFallback = this.memoryFallback || [];
      coffees.forEach(item => {
        const idx = this.memoryFallback.findIndex(x => x.id === item.id);
        if (idx >= 0) this.memoryFallback[idx] = item;
        else this.memoryFallback.push(item);
      });
      return true;
    }
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction([STORE_NAME], 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      coffees.forEach(item => store.put(item));
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(this._wrapStorageError(tx.error));
      tx.onabort = () => reject(this._wrapStorageError(tx.error));
    });
  }

  async getStorageInfo() {
    try {
      if (navigator.storage && navigator.storage.estimate) {
        const { usage = 0, quota = 0 } = await navigator.storage.estimate();
        const percent = quota > 0 ? Math.min(100, Math.round((usage / quota) * 100)) : 0;
        return { usage, quota, percent };
      }
    } catch (e) {
      // Ignore estimate errors
    }
    return null;
  }
}

window.coffeeDB = new CoffeeDB();
