/* Persistence in IndexedDB: photos (as Blobs, already downscaled) and app settings.
   Falls back to memory only if IndexedDB is not available (the UI shows a notice). */
(function () {
  'use strict';
  var CM = (window.CalendarMaker = window.CalendarMaker || {});
  var DB_NAME = 'calendar-maker';
  var dbPromise = null;
  var persistent = true;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve) {
      try {
        var req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function () {
          var db = req.result;
          if (!db.objectStoreNames.contains('photos')) db.createObjectStore('photos');
          if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings');
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { persistent = false; resolve(null); };
        req.onblocked = function () { persistent = false; resolve(null); };
      } catch (e) {
        persistent = false;
        resolve(null);
      }
    });
    return dbPromise;
  }

  function tx(storeName, mode, fn) {
    return open().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve) {
        var t = db.transaction(storeName, mode);
        var result;
        t.oncomplete = function () { resolve(result); };
        t.onerror = t.onabort = function () { persistent = false; resolve(null); };
        result = fn(t.objectStore(storeName), t);
      }).then(function (r) { return r; });
    });
  }

  function req2(r) { return r; }

  CM.store = {
    isPersistent: function () { return persistent; },
    init: function () { return open().then(function (db) { return !!db; }); },
    getAll: function () {
      /* resolves to { photos: [{key, value}], settings: {} } */
      return open().then(function (db) {
        if (!db) return { photos: [], settings: null };
        return new Promise(function (resolve) {
          var out = { photos: [], settings: null };
          var t = db.transaction(['photos', 'settings'], 'readonly');
          var c = t.objectStore('photos').openCursor();
          c.onsuccess = function () {
            var cur = c.result;
            if (cur) { out.photos.push({ key: cur.key, value: cur.value }); cur.continue(); }
          };
          var s = t.objectStore('settings').get('app');
          s.onsuccess = function () { out.settings = s.result || null; };
          t.oncomplete = function () { resolve(out); };
          t.onerror = t.onabort = function () { persistent = false; resolve(out); };
        });
      });
    },
    putPhoto: function (key, value) {
      return tx('photos', 'readwrite', function (st) { st.put(value, key); return req2(true); });
    },
    deletePhoto: function (key) {
      return tx('photos', 'readwrite', function (st) { st.delete(key); return true; });
    },
    /* several slots changed together (move / swap): one transaction, value null = delete */
    writePhotos: function (changes) {
      return tx('photos', 'readwrite', function (st) {
        changes.forEach(function (c) { if (c.value) st.put(c.value, c.key); else st.delete(c.key); });
        return true;
      });
    },
    putSettings: function (value) {
      return tx('settings', 'readwrite', function (st) { st.put(value, 'app'); return true; });
    },
    clearAll: function () {
      return open().then(function (db) {
        if (!db) return null;
        return new Promise(function (resolve) {
          var t = db.transaction(['photos', 'settings'], 'readwrite');
          t.objectStore('photos').clear();
          t.objectStore('settings').clear();
          t.oncomplete = function () { resolve(true); };
          t.onerror = t.onabort = function () { resolve(false); };
        });
      });
    }
  };
})();
