(function (FMX) {
'use strict';

var NS = 'fmx:';
function read(k, fb) { try { var r = localStorage.getItem(NS + k); return r == null ? fb : JSON.parse(r); } catch (e) { return fb; } }
function write(k, v) { try { localStorage.setItem(NS + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
function drop(k) { try { localStorage.removeItem(NS + k); } catch (e) {} }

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

var watchlist = {
  all: function () { return read('watchlist', []); },
  has: function (id) { return watchlist.all().some(function (x) { return x.id === id; }); },
  add: function (rec) {
    var l = watchlist.all().filter(function (x) { return x.id !== rec.id; });
    l.unshift(Object.assign({}, rec, { added: Date.now() }));
    write('watchlist', l); emit('watchlist', l); return l;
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
FMX.watchlist = watchlist;
FMX.progress = progress;
FMX.recent = recent;
FMX.subsStore = subsStore;
FMX.cache = cache;
FMX.wipeAll = wipeAll;
FMX.busOn = busOn;
FMX.emit = emit;

})(window.FMX = window.FMX || {});