(function (FMX) {
'use strict';

var $ = FMX.$, $$ = FMX.$$, esc = FMX.esc, icon = FMX.icon;
var P = FMX.pages, U = FMX.ui;
var main = document.getElementById('main');
var cleanup = null;

function report(err) {
  var box = document.getElementById('diag');
  if (!box) return;
  box.style.display = 'block';
  box.textContent += '\napp.js crashed: ' + (err && err.message ? err.message : err) +
    (err && err.stack ? '\n' + err.stack : '');
}

/* ---------------- theme ---------------- */
function applyTheme(t) { document.documentElement.dataset.theme = t === 'light' ? 'light' : 'dark'; }

function updateThemeButton() {
  var button = document.getElementById('themeBtn');
  if (!button) return;
  var dark = FMX.prefs.get('theme') === 'dark';
  var label = dark ? 'Switch to light theme' : 'Switch to dark theme';
  button.innerHTML = icon(dark ? 'sun' : 'moon', 17);
  button.title = label;
  button.setAttribute('aria-label', label);
}

/* ---------------- header ---------------- */
function renderHeader() {
  var wl = FMX.watchlist.all().length;
  var dark = FMX.prefs.get('theme') === 'dark';
  var themeLabel = dark ? 'Switch to light theme' : 'Switch to dark theme';

  $('#hdr').innerHTML = '<div class="hdr__in">' +
    '<a class="brand" href="#/">' +
      '<img class="brand__mark" src="assets/logo-mark.svg" alt="" aria-hidden="true">' +
      '<span class="brand__txt">' +
        '<span class="brand__name">Film<em>X</em></span>' +
      '</span>' +
    '</a>' +
    '<nav class="hdr__nav" id="nav">' +
      '<a class="nlink" href="#/">Home</a>' +
      '<a class="nlink" href="#/movies">Movies</a>' +
      '<a class="nlink" href="#/tv">TV shows</a>' +
      '<a class="nlink" href="#/genre/action">Genres</a>' +
      '<a class="nlink" href="#/watchlist">Watchlist' + (wl ? '<span class="nlink__badge">' + wl + '</span>' : '') + '</a>' +
      '<a class="nlink" href="#/continue">Continue</a>' +
      (FMX.isAppSurface ? '' : '<a class="nlink" href="#/downloads">Downloads</a>') +
      '<a class="nlink" href="#/suggest">Feedback</a>' +
      '<a class="nlink" href="#/about">About</a>' +
      '<a class="nlink" href="#/settings">Settings</a>' +
    '</nav>' +
    '<span class="hdr__spacer"></span>' +
    '<div class="hdr__tools">' +
      '<a class="searchbtn" href="#/search">' + icon('search', 15) + '<span>Search titles</span></a>' +
      '<button class="btn btn--icon" id="themeBtn" title="' + themeLabel + '" aria-label="' + themeLabel + '">' +
        icon(dark ? 'sun' : 'moon', 17) + '</button>' +
        '<button class="btn btn--icon hdr__burger" id="burger" title="Menu" aria-label="Menu" ' +
          'aria-haspopup="true" aria-expanded="false" aria-controls="fxDrawer">' +
        icon('menu', 18) + '</button>' +
    '</div>' +
  '</div>';

  var tb = $('#themeBtn');
  if (tb) tb.onclick = function () {
    var next = FMX.prefs.get('theme') === 'dark' ? 'light' : 'dark';
    FMX.prefs.set('theme', next);
    updateThemeButton();
  };

  var nav = $('#nav');
  if (nav) nav.addEventListener('click', function () { nav.classList.remove('open'); });
}

/* ---------------- footer ---------------- */
function renderFooter() {
  $('#ftr').innerHTML = '<div class="wrap"><div class="ftr__grid">' +
    '<div>' +
      '<img src="assets/logo.svg" alt="FilmX" style="width:210px;height:auto;margin-bottom:10px" ' +
        'onerror="this.style.display=\'none\'">' +
      '<p class="small dim" style="max-width:34ch">Fast, free, clutter-free movie discovery.</p>' +
      '<div class="ftr__badges"><span class="pill">No account</span><span class="pill">PWA ready</span>' +
      '<span class="pill">Offline catalogue</span></div>' +
    '</div>' +
    '<div><h4>Browse</h4>' +
      '<a href="#/">Home</a><a href="#/movies">Movies</a><a href="#/tv">TV shows</a>' +
      '<a href="#/watchlist">Watchlist</a><a href="#/continue">Continue watching</a>' +
    '</div>' +
    '<div><h4>Genres</h4>' +
      ['action', 'scifi', 'comedy', 'horror', 'animation', 'crime'].map(function (g) {
        return '<a href="#/genre/' + g + '">' + g.charAt(0).toUpperCase() + g.slice(1) + '</a>';
      }).join('') +
    '</div>' +
    '<div><h4>More</h4>' +
      '<a href="#/about">About FilmX</a><a href="#/settings">Settings</a><a href="#/search">Search</a>' +
      (FMX.isAppSurface ? '' : '<a href="#/downloads">Apps and downloads</a>') +
      '<a href="https://www.omdbapi.com/" target="_blank" rel="noopener">OMDb API</a>' +
      '<a href="https://www.imdb.com/" target="_blank" rel="noopener">IMDb</a>' +
    '</div>' +
  '</div>' +
  '<div class="ftr__bot">' +
    '<span>&copy; ' + new Date().getFullYear() + ' ' + esc(FMX.CONFIG.site) + '</span>' +
    '<span>Metadata via OMDb &middot; trailers and watch options via third parties</span>' +
  '</div></div>';
}

/* ---------------- router ---------------- */
var ROUTES = [
  ['/',           function () { return P.home(main); }],
  ['/movies',     function () { return P.browse(main, { type: 'movie' }); }],
  ['/tv',         function () { return P.browse(main, { type: 'series' }); }],
  ['/genre/:g',   function (p) { return P.browse(main, { genre: p.params.g }); }],
  ['/list/:l',    function (p) { return P.browse(main, { list: p.params.l }); }],
  ['/row/:i',     function (p) { return P.browse(main, { rowIndex: +p.params.i }); }],
  ['/title/:id',  function (p) { return P.detail(main, p.params.id); }],
  ['/watch/:id',  function (p) { return P.watch(main, p.params.id, p.query); }],
  ['/watchlist',  function () { return P.watchlist(main); }],
  ['/continue',   function () { return P.continueWatching(main); }],
  ['/suggest',    function () { return P.suggest ? P.suggest(main) : P.notFound(main); }],
  ['/downloads', function () {
    if (FMX.isNativeApp) { location.hash = '/'; return; }
    return P.downloads(main);
  }],
  ['/search',     function (p) { return P.search(main, p.query); }],
  ['/about',      function () { return P.about(main); }],
  ['/settings',   function () { return P.settings(main); }]
];

function parseHash() {
  var raw = location.hash.replace(/^#/, '') || '/';
  var parts = raw.split('?');
  var query = {};
  (parts[1] || '').split('&').forEach(function (kv) {
    if (!kv) return;
    var i = kv.indexOf('=');
    var k = i < 0 ? kv : kv.slice(0, i);
    var v = i < 0 ? '' : kv.slice(i + 1);
    try { query[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) {}
  });
  return { path: parts[0] || '/', query: query };
}

function matchRoute(path) {
  for (var i = 0; i < ROUTES.length; i++) {
    var pattern = ROUTES[i][0];
    var keys = [];
    var re = new RegExp('^' + pattern.replace(/\/:([A-Za-z0-9_]+)/g, function (_, k) {
      keys.push(k); return '/([^/]+)';
    }) + '$');
    var m = path.match(re);
    if (!m) continue;
    var params = {};
    keys.forEach(function (k, n) { params[k] = decodeURIComponent(m[n + 1]); });
    return { handler: ROUTES[i][1], params: params };
  }
  return null;
}

function titleFor(path) {
  var map = {
    '/': FMX.CONFIG.site + ' \u2014 ' + FMX.CONFIG.tagline,
    '/movies': 'Movies \u2014 ' + FMX.CONFIG.site,
    '/tv': 'TV shows \u2014 ' + FMX.CONFIG.site,
    '/watchlist': 'Watchlist \u2014 ' + FMX.CONFIG.site,
    '/continue': 'Continue watching \u2014 ' + FMX.CONFIG.site,
    '/suggest': 'Feedback \u2014 ' + FMX.CONFIG.site,
    '/downloads': 'Apps and downloads \u2014 ' + FMX.CONFIG.site,
    '/about': 'About \u2014 ' + FMX.CONFIG.site,
    '/settings': 'Settings \u2014 ' + FMX.CONFIG.site
  };
  return map[path] || (FMX.CONFIG.site + ' \u2014 ' + FMX.CONFIG.tagline);
}

function markActive() {
  var path = parseHash().path;
  $$('#nav .nlink, #tabbar [data-tab]').forEach(function (a) {
    var href = (a.getAttribute('href') || '').replace('#', '');
    var active = href === path || (href !== '/' && path.indexOf(href) === 0);
    a.classList.toggle('is-on', active);
    if (a.hasAttribute('data-tab')) {
      if (active) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
  });
}

function go() {
  var parsed = parseHash();
  var hit = matchRoute(parsed.path);

  if (cleanup) { try { cleanup(); } catch (e) {} cleanup = null; }
  if (U && U.closeModal) U.closeModal();
  if (main) main.innerHTML = '';
  markActive();

  if (!hit) {
    P.notFound(main);
    document.title = 'Not found \u2014 ' + FMX.CONFIG.site;
    window.scrollTo(0, 0);
    return;
  }

  var out;
  try { out = hit.handler({ params: hit.params, query: parsed.query }); }
  catch (e) { report(e); return; }

  if (out && typeof out.then === 'function') {
    out.then(function (fn) { if (typeof fn === 'function') cleanup = fn; })
       .catch(function (e) { report(e); });
  } else if (typeof out === 'function') {
    cleanup = out;
  }

  if (parsed.path !== '/search') document.title = titleFor(parsed.path);
  window.scrollTo(0, 0);
}

/* ---------------- global watchlist toggle ---------------- */
function wireWatchlist() {
  FMX.delegate(document, '[data-wl]', 'click', function (e, el) {
    e.preventDefault();
    e.stopPropagation();

    var id = el.getAttribute('data-wl');
    if (FMX.watchlist.has(id)) {
      FMX.watchlist.remove(id);
      U.toast('Removed from watchlist');
    } else {
      var d = (FMX.titles && FMX.titles[id]) || {};
      FMX.watchlist.add({
        id: id,
        Title: d.Title || 'Saved title',
        Year: d.Year || '',
        Type: d.Type || 'movie',
        Poster: d.Poster || ''
      });
      U.toast('Added to watchlist');
    }

    var on = FMX.watchlist.has(id);
    $$('[data-wl="' + id + '"]').forEach(function (b) {
      b.classList.toggle('is-on', on);
      b.classList.toggle('btn--on', on);
      var lbl = b.querySelector('span');
      if (lbl) lbl.textContent = on ? 'In watchlist' : 'Add to watchlist';
      if (b.classList.contains('ibtn')) b.innerHTML = icon(on ? 'check' : 'plus', 14);
    });

    renderHeader();
    markActive();
  });
}

function startNativeUpdateCheck(updater) {
  function showOptionalUpdate(update) {
    var installsInApp = typeof updater.downloadAndInstall === 'function';
    var overlay = document.createElement('section');
    overlay.className = 'fmx-update-lock';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'fmxUpdateTitle');
    overlay.innerHTML =
      '<div class="fmx-update-card"><div class="fmx-update-mark">F</div>' +
      '<p class="fmx-update-eyebrow">OPTIONAL UPDATE</p>' +
      '<h1 id="fmxUpdateTitle">FilmX ' + esc(update.versionName) + '</h1>' +
      '<p class="fmx-update-copy">' +
      (installsInApp
        ? 'FilmX downloads the update privately. Android will ask you to confirm the installation.'
        : 'An update is available. You can keep using FilmX and install it later.') +
      '</p>' +
      '<h2 class="fmx-update-notes-title">What’s new</h2>' +
      '<div class="fmx-update-notes"></div>' +
      '<p class="fmx-update-details" role="status"></p>' +
      '<div class="fmx-update-progress" role="progressbar" aria-label="Update download progress" ' +
      'aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden><span></span></div>' +
      '<div class="fmx-update-actions">' +
      '<button class="btn fmx-update-later" type="button">Later</button>' +
      '<button class="btn btn--pri fmx-update-download" type="button">' +
      (installsInApp ? 'Install update' : 'Download update') +
      '</button></div></div>';
    var notes = overlay.querySelector('.fmx-update-notes');
    notes.textContent = String(update.releaseNotes || '').trim() || 'Bug fixes and improvements.';
    var details = overlay.querySelector('.fmx-update-details');
    var progress = overlay.querySelector('.fmx-update-progress');
    var progressBar = progress.querySelector('span');
    var downloadButton = overlay.querySelector('.fmx-update-download');
    var progressListener = null;
    function close() {
      overlay.remove();
      document.body.style.overflow = '';
      if (progressListener && typeof progressListener.remove === 'function') {
        var listener = progressListener;
        progressListener = null;
        try {
          Promise.resolve(listener.remove()).catch(function (error) {
            console.warn('[FilmX] Could not stop listening for update progress:', error);
          });
        } catch (error) {
          console.warn('[FilmX] Could not stop listening for update progress:', error);
        }
      }
    }
    overlay.querySelector('.fmx-update-later').onclick = close;
    if (installsInApp && typeof updater.addListener === 'function') {
      try {
        var registration = updater.addListener('downloadProgress', function (progressInfo) {
          if (!overlay.isConnected) return;
          if (progressInfo && progressInfo.percent >= 0) {
            var percent = Math.max(0, Math.min(100, Math.floor(progressInfo.percent)));
            progressBar.style.width = percent + '%';
            progress.setAttribute('aria-valuenow', String(percent));
            progress.classList.remove('is-indeterminate');
            details.textContent = 'Downloading update… ' + percent + '%';
          } else {
            progress.classList.add('is-indeterminate');
            details.textContent = 'Downloading update…';
          }
        });
        Promise.resolve(registration).then(function (listener) {
          progressListener = listener;
          if (!overlay.isConnected) close();
        }).catch(function (error) {
          console.warn('[FilmX] Could not listen for update progress:', error);
        });
      } catch (error) {
        console.warn('[FilmX] Could not listen for update progress:', error);
      }
    }
    downloadButton.onclick = function () {
      downloadButton.disabled = true;
      progress.hidden = false;
      progressBar.style.width = '0%';
      progress.setAttribute('aria-valuenow', '0');
      progress.classList.remove('is-indeterminate');
      details.textContent = installsInApp
        ? 'Downloading update to private FilmX storage…'
        : 'Opening the official FilmX download…';
      var install = installsInApp
        ? updater.downloadAndInstall({ apkUrl: update.apkUrl, sha256: update.sha256 })
        : updater.openUpdate({ apkUrl: update.apkUrl });
      install.then(close).catch(function (error) {
        downloadButton.disabled = false;
        progress.hidden = true;
        details.textContent = error && error.message ?
          error.message : 'Could not open the update download. Try again later.';
      });
    };
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';
    overlay.querySelector('.fmx-update-later').focus();
  }

  updater.checkForUpdate().then(function (update) {
    if (update && update.available) showOptionalUpdate(update);
  }).catch(function (error) {
    console.warn('[FilmX] Automatic update check failed. The update server must return valid JSON.', error);
    U.toast('Update check failed. ' + (error && error.message ? error.message : 'Please try again later.'), 'err', 6000);
  });
}

/* ---------------- start ---------------- */
function start() {
  applyTheme(FMX.prefs.get('theme'));
  FMX.busOn('prefs', function (p) { applyTheme(p.theme); updateThemeButton(); });
  FMX.busOn('watchlist', renderHeader);
  FMX.busOn('api:state', function (offline) {
    if (offline) U.toast('Switched to offline catalogue', 'warn', 3200);
  });
  FMX.busOn('api:badkey', function () { U.toast('OMDb rejected the API key', 'err', 4000); });
  FMX.busOn('api:limit', function () { U.toast('Daily OMDb request limit reached', 'warn', 4000); });

  renderHeader();
  renderFooter();
  wireWatchlist();

  if (FMX.isNativeApp && window.Capacitor && window.Capacitor.Plugins &&
      window.Capacitor.Plugins.FilmXUpdater) {
    startNativeUpdateCheck(window.Capacitor.Plugins.FilmXUpdater);
  }

  FMX.installPrompt = null;
  FMX.on(window, 'beforeinstallprompt', function (e) {
    e.preventDefault();
    FMX.installPrompt = e;
    var installButton = document.getElementById('installFilmX');
    if (installButton) installButton.hidden = false;
  });
  FMX.on(document, 'click', function (e) {
    var button = e.target.closest && e.target.closest('#installFilmX');
    if (!button || !FMX.installPrompt) return;
    FMX.installPrompt.prompt();
    FMX.installPrompt.userChoice.then(function () {
      FMX.installPrompt = null;
      button.hidden = true;
    }).catch(function (err) {
      console.warn('[FilmX] Install prompt failed:', err);
    });
  });

  FMX.on(window, 'keydown', function (e) {
    if (e.target.matches('input,select,textarea')) return;
    if (e.key === '/') { e.preventDefault(); location.hash = '/search'; }
    if (e.key === 'Escape' && parseHash().path !== '/') history.back();
  });

  window.addEventListener('hashchange', go);

  if (!location.hash) {
    try { history.replaceState(null, '', '#/'); } catch (err) { location.hash = '/'; }
  }
  go();

  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0 &&
      !(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }

  FMX.booted = true;
}

try { start(); } catch (err) { report(err); }

})(window.FMX = window.FMX || {});