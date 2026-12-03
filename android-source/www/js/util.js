(function (FMX) {
'use strict';

var $  = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

var esc = function (s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c];
  });
};

var clamp = function (n, a, b) { return Math.min(Math.max(n, a), b); };
var pad2  = function (n) { return String(n).padStart(2, '0'); };

function fmtTime(sec) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  var s = Math.floor(sec % 60), m = Math.floor(sec / 60) % 60, h = Math.floor(sec / 3600);
  return h ? h + ':' + pad2(m) + ':' + pad2(s) : m + ':' + pad2(s);
}
function parseTime(str) {
  var p = String(str).trim().split(':').map(Number).filter(function (n) { return !isNaN(n); });
  if (!p.length) return 0;
  return p.reduce(function (a, n) { return a * 60 + n; }, 0);
}

var yearOf    = function (d) { var y = String((d && d.Year) || '').slice(0,4); return /^\d{4}$/.test(y) ? y : '—'; };
var runtimeOf = function (d) { return d && d.Runtime && d.Runtime !== 'N/A' ? d.Runtime : ''; };
var ratingOf  = function (d) { return d && d.imdbRating && d.imdbRating !== 'N/A' ? d.imdbRating : ''; };
var plural    = function (n, s, p) { return n + ' ' + (n === 1 ? s : (p || s + 's')); };

function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function uid() { return Math.random().toString(36).slice(2, 10); }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
function fmtNum(n) { return new Intl.NumberFormat().format(Number(n) || 0); }

function debounce(fn, ms) {
  var t; return function () {
    var a = arguments, self = this;
    clearTimeout(t); t = setTimeout(function () { fn.apply(self, a); }, ms || 300);
  };
}

function on(target, evt, fn) { target.addEventListener(evt, fn); return function () { target.removeEventListener(evt, fn); }; }

function delegate(root, sel, evt, handler) {
  return on(root, evt, function (e) {
    var hit = e.target.closest ? e.target.closest(sel) : null;
    if (hit && root.contains(hit)) handler(e, hit);
  });
}

function copy(text) {
  if (navigator.clipboard) return navigator.clipboard.writeText(text).then(function () { return true; }, fallback);
  return Promise.resolve(fallback());
  function fallback() {
    var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta);
    ta.select(); try { document.execCommand('copy'); } catch (e) {} ta.remove(); return true;
  }
}

function download(filename, text) {
  var url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  var a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
}

var PATHS = {
  play:'<path d="M7 4l13 8-13 8z"/>', pause:'<path d="M7 4h4v16H7zM14 4h4v16h-4z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  close:'<path d="M6 6l12 12M18 6L6 18"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  star:'<path d="M12 2l3 6.5 7 .9-5 4.8 1.2 7L12 18l-6.2 3.2L7 14.2l-5-4.8 7-.9z"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/>',
  share:'<path d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7"/><path d="M12 3v12M8 7l4-4 4 4"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
  moon:'<path d="M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z"/>',
  back:'<path d="M15 6l-6 6 6 6"/>',
  trash:'<path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/>',
  external:'<path d="M14 4h6v6M20 4l-8 8M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>',
  captions:'<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M9 10.5a2.5 2.5 0 100 3M17 10.5a2.5 2.5 0 100 3"/>',
  film:'<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M8 4v16M16 4v16M3 9h5M3 15h5M16 9h5M16 15h5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  wifiOff:'<path d="M2 8.5a16 16 0 0120 0M5 12a11 11 0 0114 0M8.5 15.5a6 6 0 017 0"/><path d="M12 19h.01"/>',
  bookmark:'<path d="M6 3h12v18l-6-4.2L6 21z"/>',
  refresh:'<path d="M20 12a8 8 0 11-2.3-5.7"/><path d="M20 4v5h-5"/>',
  download:'<path d="M12 3v12M8 11l4 4 4-4M4 19h16"/>',
  upload:'<path d="M12 21V9M8 13l4-4 4 4M4 5h16"/>',
  sparkle:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
  warn:'<path d="M12 9v4M12 17h.01M10.3 3.9L2.4 17.5A2 2 0 004.1 20.5h15.8a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/>',
  ok:'<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/>',
  next:'<path d="M5 5l10 7-10 7zM17 5v14"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3"/>',
  monitor:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
  phone:'<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
  message:'<path d="M21 11.5a8.4 8.4 0 01-9 8.4 8.8 8.8 0 01-4-.9L3 21l1.8-4.3A8.3 8.3 0 013 11.5a9 9 0 0118 0z"/><path d="M8 11h8m-8 4h5"/>',
  send:'<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/><path d="m9 12 2 2 4-4"/>'
};

function icon(name, size) {
  size = size || 16;
  return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" ' +
         'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (PATHS[name] || '') + '</svg>';
}

FMX.$ = $; FMX.$$ = $$; FMX.esc = esc; FMX.clamp = clamp; FMX.fmtTime = fmtTime; FMX.parseTime = parseTime;
FMX.yearOf = yearOf; FMX.runtimeOf = runtimeOf; FMX.ratingOf = ratingOf; FMX.plural = plural;
FMX.hashStr = hashStr; FMX.uid = uid; FMX.pick = pick; FMX.fmtNum = fmtNum;
FMX.debounce = debounce; FMX.on = on; FMX.delegate = delegate; FMX.copy = copy; FMX.download = download;
FMX.icon = icon;

})(window.FMX = window.FMX || {});