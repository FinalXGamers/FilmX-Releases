(function (FMX) {
'use strict';

var NS = 'fmx:';
function read(k, fb) { try { var r = localStorage.getItem(NS + k); return r == null ? fb : JSON.parse(r); } catch (e) { return fb; } }
function write(k, v) { try { localStorage.setItem(NS + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
function drop(k) { try { localStorage.removeItem(NS + k); } catch (e) {} }

var defaultRegion = 'US';
try {
  var localeRegion = (navigator.language || '').match(/-([a-z]{2})(?:-|$)/i);
  if (localeRegion) defaultRegion = localeRegion[1].toUpperCase();
} catch (e) {}

var handlers = {};
function busOn(evt, fn) { (handlers[evt] = handlers[evt] || []).push(fn); return function () { handlers[evt] = handlers[evt].filter(function (f) { return f !== fn; }); }; }
function emit(evt, data) { (handlers[evt] || []).forEach(function (fn) { try { fn(data); } catch (e) { console.error(e); } }); }

var PREF_DEFAULTS = {
  theme: 'dark',
  server: 'vidsrccc',
  subLang: 'en',
  subOn: true,
  subOffset: 0,
  rememberProgress: true,
  watchRegion: defaultRegion,
  shareUsage: false,
  blockPopups: false,
  hideOfflineNotice: false
};

var prefs = {
  all: function () {
    var p = read('prefs', {}), out = {}, k;
    for (k in PREF_DEFAULTS) out[k] = PREF_DEFAULTS[k];
    for (k in p) out[k] = p[k];
    return out;
  },
  get: function (k) { return prefs.all()[k]; },
  set: function (k, v) { var p = prefs.all(); p[k] = v; write('prefs', p); emit('prefs', p); },
  reset: function () { drop('prefs'); emit('prefs', prefs.all()); }
};

var DEFAULT_COLLECTION = { id: 'watch-later', name: 'Watch later' };
var collections = {
  all: function () {
    var items = read('collections', []);
    if (!items.some(function (item) { return item.id === DEFAULT_COLLECTION.id; })) {
      items.unshift(DEFAULT_COLLECTION);
    }
    return items;
  },
  add: function (name) {
    var clean = String(name || '').trim().slice(0, 32);
    if (!clean) return null;
    var id = 'list-' + Date.now().toString(36);
    var items = collections.all();
    items.push({ id: id, name: clean });
    write('collections', items);
    emit('collections', items);
    return id;
  },
  remove: function (id) {
    if (id === DEFAULT_COLLECTION.id) return false;
    var items = collections.all().filter(function (item) { return item.id !== id; });
    write('collections', items);
    watchlist.all().forEach(function (item) {
      if (item.collectionId === id) watchlist.assign(item.id, DEFAULT_COLLECTION.id);
    });
    emit('collections', items);
    return true;
  }
};

var watchlist = {
  all: function () { return read('watchlist', []); },
  has: function (id) { return watchlist.all().some(function (x) { return x.id === id; }); },
  add: function (rec) {
    var l = watchlist.all().filter(function (x) { return x.id !== rec.id; });
    l.unshift(Object.assign({}, rec, { added: Date.now(), collectionId: rec.collectionId || DEFAULT_COLLECTION.id }));
    write('watchlist', l); emit('watchlist', l); return l;
  },
  assign: function (id, collectionId) {
    var valid = collections.all().some(function (item) { return item.id === collectionId; });
    if (!valid) return false;
    var items = watchlist.all().map(function (item) {
      return item.id === id ? Object.assign({}, item, { collectionId: collectionId }) : item;
    });
    write('watchlist', items);
    emit('watchlist', items);
    return true;
  },
  remove: function (id) {
    var l = watchlist.all().filter(function (x) { return x.id !== id; });
    write('watchlist', l); emit('watchlist', l); return l;
  },
  clear: function () { write('watchlist', []); emit('watchlist', []); }
};

var progress = {
  all: function () { return read('progress', {}); },
  get: function (id) { return progress.all()[id] || null; },
  set: function (id, patch) {
    var all = progress.all();
    all[id] = Object.assign({}, all[id] || {}, patch, { updated: Date.now() });
    write('progress', all); emit('progress', all); return all[id];
  },
  clear: function (id) { var a = progress.all(); delete a[id]; write('progress', a); emit('progress', a); },
  clearAll: function () { write('progress', {}); emit('progress', {}); },
  watching: function () {
    return Object.keys(progress.all())
      .map(function (id) { return Object.assign({ id: id }, progress.all()[id]); })
      .filter(function (p) { return p.pct > 1 && p.pct < 96; })
      .sort(function (a, b) { return b.updated - a.updated; });
  },
  finished: function () {
    return Object.keys(progress.all())
      .map(function (id) { return Object.assign({ id: id }, progress.all()[id]); })
      .filter(function (p) { return p.pct >= 96; })
      .sort(function (a, b) { return b.updated - a.updated; });
  }
};

var recent = {
  all: function () { return read('recent', []); },
  history: function () {
    var items = recent.all().slice(), seen = {};
    items.forEach(function (item) { if (item && item.id) seen[item.id] = true; });
    var allProgress = progress.all();
    Object.keys(allProgress).forEach(function (id) {
      if (seen[id]) return;
      items.push(Object.assign({ id: id, at: allProgress[id].updated || 0, plays: 1 }, allProgress[id]));
    });
    return items.sort(function (a, b) { return (+b.at || +b.updated || 0) - (+a.at || +a.updated || 0); });
  },
  continuing: function () {
    if (!prefs.get('rememberProgress')) return [];
    return recent.history().filter(function (item) {
      var p = progress.get(item.id);
      return !(p && (p.completed || p.pct >= 96));
    }).slice(0, 30);
  },
  push: function (rec) {
    var all = recent.all();
    var previous = all.filter(function (x) { return x.id === rec.id; })[0] || {};
    var l = all.filter(function (x) { return x.id !== rec.id; });
    l.unshift(Object.assign({}, previous, rec, {
      at: Date.now(),
      plays: (Number(previous.plays) || 0) + 1
    }));
    write('recent', l.slice(0, 30));
  },
  clear: function () { write('recent', []); emit('recent', []); }
};

var reminders = {
  all: function () {
    return read('reminders', []).slice().sort(function (a, b) {
      return String(a.releaseDate).localeCompare(String(b.releaseDate));
    });
  },
  has: function (id) { return reminders.all().some(function (item) { return item.id === id; }); },
  add: function (record) {
    var items = reminders.all().filter(function (item) { return item.id !== record.id; });
    items.push(Object.assign({}, record, { notified: false }));
    write('reminders', items);
    emit('reminders', items);
    return items;
  },
  remove: function (id) {
    var items = reminders.all().filter(function (item) { return item.id !== id; });
    write('reminders', items);
    emit('reminders', items);
    return items;
  },
  due: function () {
    var today = new Date().toISOString().slice(0, 10);
    return reminders.all().filter(function (item) {
      return !item.notified && item.releaseDate <= today;
    });
  },
  markNotified: function (ids) {
    var selected = {};
    ids.forEach(function (id) { selected[id] = true; });
    var items = reminders.all().map(function (item) {
      return selected[item.id] ? Object.assign({}, item, { notified: true }) : item;
    });
    write('reminders', items);
    emit('reminders', items);
  },
  clear: function () { write('reminders', []); emit('reminders', []); }
};

var hiddenRecommendations = {
  all: function () {
    var ids = read('hiddenRecommendations', []);
    return Array.isArray(ids) ? ids.filter(function (id) { return typeof id === 'string'; }) : [];
  },
  has: function (id) { return hiddenRecommendations.all().indexOf(String(id)) !== -1; },
  add: function (id) {
    id = String(id || '');
    if (!id || hiddenRecommendations.has(id)) return;
    var ids = hiddenRecommendations.all();
    ids.push(id);
    write('hiddenRecommendations', ids);
    emit('hiddenRecommendations', ids);
  },
  clear: function () {
    write('hiddenRecommendations', []);
    emit('hiddenRecommendations', []);
  }
};

var subsStore = {
  get: function (id) { return read('subs:' + id, null); },
  set: function (id, payload) { return write('subs:' + id, payload); },
  clear: function (id) { drop('subs:' + id); },
  list: function () {
    var out = [];
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k && k.indexOf(NS + 'subs:') === 0) out.push(k.slice((NS + 'subs:').length));
    }
    return out;
  }
};

var cache = {
  _all: function () { return read('cache', {}); },
  get: function (key) {
    var all = cache._all(), hit = all[key];
    if (!hit) return null;
    if (Date.now() - hit.t > hit.ttl) { delete all[key]; write('cache', all); return null; }
    return hit.d;
  },
  set: function (key, d, ttl) {
    var all = cache._all();
    all[key] = { t: Date.now(), ttl: ttl, d: d };
    if (!write('cache', all)) {
      var keys = Object.keys(all);
      keys.slice(0, Math.floor(keys.length / 2)).forEach(function (k) { delete all[k]; });
      write('cache', all);
    }
  },
  size: function () { return Object.keys(cache._all()).length; },
  clear: function () { write('cache', {}); emit('cache', 0); }
};

function wipeAll() {
  try {
    for (var i = localStorage.length - 1; i >= 0; i--) {
      var key = localStorage.key(i);
      if (key && key.indexOf(NS) === 0) localStorage.removeItem(key);
    }
  } catch (error) {
    console.error('[FilmX] Unable to clear local data:', error);
    return false;
  }
  emit('wipe');
  return true;
}

FMX.prefs = prefs;
FMX.collections = collections;
FMX.watchlist = watchlist;
FMX.progress = progress;
FMX.recent = recent;
FMX.reminders = reminders;
FMX.hiddenRecommendations = hiddenRecommendations;
FMX.subsStore = subsStore;
FMX.cache = cache;
FMX.wipeAll = wipeAll;
FMX.busOn = busOn;
FMX.emit = emit;
FMX.trackActivity = function (event, title) {
  if (!prefs.get('shareUsage')) return Promise.resolve(false);
  if (!FMX.CONFIG || !FMX.CONFIG.activityEndpoint) {
    console.warn('[FilmX] Anonymous activity is enabled, but no activity endpoint is configured.');
    return Promise.resolve(false);
  }
  var body = {
    event: event,
    mediaId: title && title.imdbID,
    mediaType: title && title.Type === 'series' ? 'tv' : 'movie',
    title: title && title.Title
  };
  return fetch(FMX.CONFIG.activityEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
    body: JSON.stringify(body)
  }).then(function (response) {
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return true;
  }).catch(function (error) {
    console.warn('[FilmX] Anonymous activity was not recorded:', error);
    return false;
  });
};

})(window.FMX = window.FMX || {});