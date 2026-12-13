(function (FMX) {
'use strict';

var esc = FMX.esc, icon = FMX.icon;
var U = function () { return FMX.ui; };
var pages = {};

function kv(k, v) { return '<div class="kv"><span>' + esc(k) + '</span><span>' + esc(v || '—') + '</span></div>'; }
function faq(q, a) { return '<details><summary>' + esc(q) + '</summary><div class="acc__bd">' + esc(a) + '</div></details>'; }
function live() { return !!(FMX.TMDB_KEY && FMX.TMDB_KEY()); }
function recommendationCards(items) {
  return (items || []).filter(function (item) {
    return item && !FMX.hiddenRecommendations.has(item.imdbID || item.id);
  }).map(function (item) { return U().card(item, { recommendation: true }); }).join('');
}
function wireRecommendationHides(root) {
  root.querySelectorAll('[data-hide-recommendation]').forEach(function (button) {
    button.onclick = function (event) {
      event.preventDefault();
      event.stopPropagation();
      FMX.hiddenRecommendations.add(button.getAttribute('data-hide-recommendation'));
      var card = button.parentNode;
      var grid = card.parentNode;
      grid.removeChild(card);
      if (!grid.querySelector('.card')) {
        grid.innerHTML = '<p class="small muted">No more recommendations in this row.</p>';
      }
      U().toast('Recommendation hidden');
    };
  });
}
function ctxId(a) {
  if (a == null) return '';
  if (typeof a === 'object') {
    if (a.id) return String(a.id);
    if (a.params) return String(a.params.id || a.params.genre || a.params.q || '');
    return '';
  }
  return String(a);
}

pages.home = function (main) {
  var continueIds = FMX.recent.continuing().slice(0, 8).map(function (p) { return p.id; });
  var recentIds = FMX.recent.all().slice(0, 8).map(function (r) { return r.id; });
  var unmountHero = null;

  main.innerHTML = '<div class="wrap"><div id="heroSlot"></div><div id="contSlot"></div>' +
    '<div id="recentSlot"></div><div id="becauseSlot"></div><div id="rowSlot"></div>' +
    '<section class="sec"><div class="sec__hd"><div><h2>Browse by genre</h2>' +
    '<p class="sec__sub">jump straight to a mood</p></div></div>' +
    '<div class="chips chips--scroll"><a class="chip" href="#/movies">All movies</a>' +
    Object.keys(FMX.GENRES || {}).map(function (k) {
      return '<a class="chip" href="#/genre/' + k + '">' + esc(FMX.GENRES[k].name) + '</a>';
    }).join('') + '<a class="chip" href="#/tv">All TV</a></div></section></div>';

  var slot = document.getElementById('rowSlot');
  var rows = [
    { title: 'Trending this week', sub: 'what everyone is watching', kind: 'movie', mode: 'trending' },
    { title: 'New releases', sub: 'fresh in the last two years', kind: 'movie', mode: 'recent' },
    { title: 'Trending shows', sub: 'series people are bingeing', kind: 'series', mode: 'trending' },
    { title: 'Top rated', sub: 'highest scores', kind: 'movie', mode: 'rating' }
  ];

  slot.innerHTML = rows.map(function (r, i) {
    return '<section class="sec"><div class="sec__hd"><div><h2>' + esc(r.title) + '</h2>' +
      '<p class="sec__sub">' + esc(r.sub) + '</p></div></div>' +
      '<div class="grid" id="row' + i + '">' + U().skelRow(6) + '</div></section>';
  }).join('');

  rows.forEach(function (r, i) {
    var el = document.getElementById('row' + i);
    if (!el) return;
    var run = r.mode === 'trending'
      ? function () { return FMX.trending(r.kind); }
      : function () { return FMX.discover({ type: r.kind, sort: r.mode === 'rating' ? 'rating' : 'default', recent: r.mode === 'recent' }); };
    run().then(function (res) {
      var items = (res.results || []).filter(function (item) {
        return !FMX.hiddenRecommendations.has(item.imdbID || item.id);
      }).slice(0, 12);
      el.innerHTML = items.length ? items.map(U().card).join('') : '<p class="small muted">Nothing to show.</p>';
    }).catch(function () { el.innerHTML = '<p class="small muted">Unavailable right now.</p>'; });
  });

  if (live()) {
    FMX.trending('movie').then(function (res) {
      var items = res.results.slice(0, 5);
      if (!items.length) return;
      var h = document.getElementById('heroSlot');
      h.innerHTML = U().heroHTML();
      unmountHero = U().mountHero(items);
    }).catch(function () {});
  }

  if (continueIds.length) {
    FMX.getMany(continueIds).then(function (items) {
      var s = document.getElementById('contSlot'), list = items.filter(Boolean);
      if (!s || !list.length) return;
      s.innerHTML = '<section class="sec"><div class="sec__hd"><div><h2>Continue watching</h2>' +
        '<p class="sec__sub">pick up where you stopped</p></div>' +
        '<a class="sec__more" href="#/continue">See all</a></div>' +
        '<div class="grid">' + list.map(U().card).join('') + '</div></section>';
    });
  }

  if (recentIds.length) {
    FMX.getMany(recentIds).then(function (items) {
      var s = document.getElementById('recentSlot'), list = items.filter(Boolean);
      if (!s || !list.length) return;
      s.innerHTML = '<section class="sec"><div class="sec__hd"><div><h2>Recently viewed</h2></div></div>' +
        '<div class="grid">' + list.map(U().card).join('') + '</div></section>';
    });
  }

  if (recentIds.length && FMX.api && FMX.api.titleRecommendations) {
    Promise.all(recentIds.slice(0, 2).map(function (id) {
      return FMX.getTitle(id).then(function (source) {
        if (!source || !source.tmdbID) return null;
        return FMX.api.titleRecommendations(source).then(function (items) {
          return { source: source, items: items };
        });
      }).catch(function (error) {
        console.warn('[FilmX] Could not load watch-based recommendations:', error);
        return null;
      });
    })).then(function (groups) {
      var slot = document.getElementById('becauseSlot');
      if (!slot) return;
      var sections = groups.filter(function (group) {
        return group && group.items.some(function (item) {
          return !FMX.hiddenRecommendations.has(item.imdbID || item.id);
        });
      }).map(function (group) {
        var cards = recommendationCards(group.items);
        if (!cards) return '';
        return '<section class="sec"><div class="sec__hd"><div><h2>Because you watched ' +
          esc(group.source.Title) + '</h2><p class="sec__sub">Similar titles picked from your recent plays</p></div></div>' +
          '<div class="grid">' + cards + '</div></section>';
      }).join('');
      slot.innerHTML = sections;
      wireRecommendationHides(slot);
    });
  }

  return function () { if (unmountHero) unmountHero(); };
};

function downloadQr(url, label) {
  return '<div class="download-qr" data-download-qr="' + esc(url) + '" data-qr-label="' +
    esc(label) + '"><span class="small muted">QR code loading…</span></div>';
}

function renderDownloadQrs(root) {
  root.querySelectorAll('[data-download-qr]').forEach(function (container) {
    if (typeof window.qrcode !== 'function') {
      container.textContent = 'QR code unavailable';
      return;
    }
    try {
      var qr = window.qrcode(0, 'M');
      qr.addData(container.getAttribute('data-download-qr'));
      qr.make();
      var label = container.getAttribute('data-qr-label');
      container.innerHTML = qr.createSvgTag(3, 4)
        .replace('<svg ', '<svg role="img" aria-label="' + esc(label) + '" ');
    } catch (error) {
      console.warn('[FilmX] Could not create a download QR code:', error);
      container.textContent = 'QR code unavailable';
    }
  });
}

pages.downloads = function (main) {
  var tvDownload = 'https://github.com/FinalXGamers/FilmX-Releases/releases/download/tv-v1.0.17/FilmX-TV.apk';
  var windowsDownload = 'https://github.com/FinalXGamers/FilmX-Releases/releases/download/desktop-v1.1.9/FilmX-1.1.9-Windows-Setup.exe';
  var macDownload = 'https://github.com/FinalXGamers/FilmX-Releases/releases/download/desktop-v1.1.9/FilmX-1.1.9-macOS.dmg';
  var linuxDownload = 'https://github.com/FinalXGamers/FilmX-Releases/releases/download/desktop-v1.1.9/FilmX-1.1.9-Linux.AppImage';
  main.innerHTML = '<div class="wrap downloads-page">' +
    '<header class="downloads-hero"><span class="downloads-eyebrow">FILMX EVERYWHERE</span>' +
      '<h1>FilmX, on your screen</h1>' +
      '<p class="muted">Install FilmX on your phone, tablet, or computer. Pick your device to get started.</p></header>' +
    '<section class="download-grid" aria-label="FilmX apps">' +
      '<article class="download-card download-card--featured">' +
        '<div class="download-card__top"><div class="download-card__icon download-card__icon--android">' + icon('phone', 24) + '</div>' +
          '<span class="download-card__tag">ANDROID</span></div><h2>FilmX for Android</h2>' +
        '<p>Install the Android app on your phone or tablet. Current version: 1.10.8.</p>' +
        '<a class="btn btn--pri" href="' + esc(FMX.CONFIG.androidDownload) + '" target="_blank" rel="noopener">' + icon('download', 16) + 'Download APK</a>' +
        downloadQr(FMX.CONFIG.androidDownload, 'Android FilmX APK download') +
        '<details class="download-help-steps"><summary>How to install on Android</summary><ol>' +
          '<li>Download the APK, then open it from Downloads.</li>' +
          '<li>If Android asks, allow your browser or file manager to install unknown apps.</li>' +
          '<li>Return to the installer and tap Install.</li></ol></details>' +
        '<span class="download-card__note download-card__note--warning"><strong>Already have FilmX?</strong> Install over your current release. Very old builds signed with the previous debug key must be uninstalled first; uninstalling can erase local app data.</span>' +
        '<span class="download-card__note">Android 7.0 or later · APK installer</span>' +
      '</article>' +
      '<article class="download-card">' +
        '<div class="download-card__top"><div class="download-card__icon">' + icon('monitor', 24) + '</div>' +
          '<span class="download-card__tag">ANDROID TV</span></div><h2>FilmX for Android TV</h2>' +
        '<p>Install the TV edition on Xiaomi TV and other Android TV devices. Current version: 1.0.17. Navigate with your remote.</p>' +
        '<a class="btn btn--secondary" href="' + esc(tvDownload) + '" target="_blank" rel="noopener">' +
          icon('download', 16) + 'Download TV APK</a>' +
        downloadQr(tvDownload, 'Android TV FilmX APK download') +
        '<span class="download-card__note download-card__note--warning"><strong>Already have FilmX TV?</strong> Install over your current release. Very old builds signed with the previous debug key must be uninstalled first; uninstalling can erase local app data.</span>' +
        '<div class="download-install-steps"><span><b>1</b>Download the APK to a USB drive.</span>' +
          '<span><b>2</b>Open it with File Manager on your TV.</span>' +
          '<span><b>3</b>Allow installs for File Manager if prompted.</span></div>' +
        '<span class="download-card__note">Android TV 7.0 or later · Use the remote to navigate</span>' +
      '</article>' +
      '<article class="download-card">' +
        '<div class="download-card__top"><div class="download-card__icon">' + icon('monitor', 24) + '</div>' +
          '<span class="download-card__tag">WINDOWS</span></div><h2>FilmX for Windows</h2>' +
        '<p>Install FilmX as a desktop app with Start Menu and desktop shortcuts. Current version: 1.1.9.</p>' +
        '<a class="btn btn--secondary" href="' + esc(windowsDownload) + '">' +
          icon('download', 16) + 'Download Windows app</a>' +
        downloadQr(windowsDownload, 'Windows FilmX installer download') +
        '<details class="download-help-steps"><summary>How to install on Windows</summary><ol>' +
          '<li>Open the downloaded setup file.</li><li>Follow the FilmX installer prompts.</li>' +
          '<li>Launch FilmX from the Start Menu or desktop shortcut.</li></ol></details>' +
        '<span class="download-card__note">Windows 10 or later · 64-bit installer · Internet required</span>' +
      '</article>' +
      '<article class="download-card">' +
        '<div class="download-card__top"><div class="download-card__icon">' + icon('monitor', 24) + '</div>' +
          '<span class="download-card__tag">MACOS</span></div><h2>FilmX for Mac</h2>' +
        '<p>One universal disk image for Intel and Apple Silicon Macs. Current version: 1.1.9.</p>' +
        '<a class="btn btn--secondary" href="' + esc(macDownload) + '">' +
          icon('download', 16) + 'Download Mac app</a>' +
        downloadQr(macDownload, 'macOS FilmX installer download') +
        '<details class="download-help-steps"><summary>How to install on Mac</summary><ol>' +
          '<li>Open the downloaded disk image.</li><li>Drag FilmX into Applications.</li>' +
          '<li>Eject the disk image, then launch FilmX from Applications.</li></ol></details>' +
        '<span class="download-card__note">macOS 12 or later · Not signed/notarized; macOS may ask you to approve opening it</span>' +
      '</article>' +
      '<article class="download-card">' +
        '<div class="download-card__top"><div class="download-card__icon">' + icon('monitor', 24) + '</div>' +
          '<span class="download-card__tag">LINUX</span></div><h2>FilmX for Linux</h2>' +
        '<p>Run FilmX as a standalone AppImage on most 64-bit Linux distributions. Current version: 1.1.9.</p>' +
        '<a class="btn btn--secondary" href="' + esc(linuxDownload) + '">' +
          icon('download', 16) + 'Download Linux app</a>' +
        downloadQr(linuxDownload, 'Linux FilmX installer download') +
        '<details class="download-help-steps"><summary>How to install on Linux</summary><ol>' +
          '<li>Download the AppImage file.</li><li>Allow it to run as a program in file Properties.</li>' +
          '<li>Open the AppImage to launch FilmX.</li></ol></details>' +
        '<span class="download-card__note">64-bit AppImage · You may need to allow the file to run as an application</span>' +
      '</article>' +
      '<article class="download-card">' +
        '<div class="download-card__top"><div class="download-card__icon">' + icon('phone', 24) + '</div>' +
          '<span class="download-card__tag">IPHONE · IPAD</span></div><h2>Add FilmX to iPhone</h2>' +
        '<p>Install FilmX from Safari for an app-like icon on your Home Screen.</p>' +
        '<div class="download-install-steps"><span><b>1</b>Open FilmX in Safari.</span>' +
          '<span><b>2</b>Tap Share, then <b>Add to Home Screen</b>.</span></div>' +
        '<a class="btn btn--secondary" href="/">Open FilmX</a>' +
        downloadQr('https://filmx.great-site.net/', 'Open FilmX on iPhone or iPad') +
        '<span class="download-card__note">Web app install · No IPA or App Store version is published</span>' +
      '</article>' +
    '</section>' +
    '<section class="download-help"><div class="download-help__icon">' + icon('message', 21) + '</div>' +
      '<div><h2>Need help installing?</h2><p>Tell us which device you use and we’ll help.</p></div>' +
      '<a class="btn btn--secondary" href="#/suggest">Contact FilmX support</a></section>' +
      '<p class="download-card__note" style="text-align:center"><a href="https://github.com/FinalXGamers/FilmX-Releases/releases" target="_blank" rel="noopener">View previous versions and all releases on GitHub</a></p>' +
    '</div>';
  renderDownloadQrs(main);
};

pages.browse = function (main, opts) {
  if (typeof opts === 'string') opts = { genre: opts };
  opts = opts || {};
  var isTV = opts.type === 'series';
  var genreSlug = opts.genre && FMX.GENRES && FMX.GENRES[opts.genre] ? opts.genre : '';
  var state = { page: 1, sort: 'default', minRating: 0, decade: '', acc: [], done: false };

  main.innerHTML = '<div class="wrap"><div class="results-head"><div><h1>' +
    (genreSlug ? esc(FMX.GENRES[genreSlug].name) : isTV ? 'TV shows' : 'Movies') + '</h1>' +
    '<p class="sec__sub" id="count">Loading…</p></div></div>' +
    '<div class="filters">' +
    '<label class="field"><span class="field__lbl">Sort</span><select class="select" id="fSort">' +
    '<option value="default">Most popular</option><option value="rating">Highest rated</option>' +
    '<option value="year-new">Newest</option><option value="year-old">Oldest</option>' +
    '<option value="az">A–Z</option></select></label>' +
    '<label class="field"><span class="field__lbl">Rating</span><select class="select" id="fRating">' +
    '<option value="0">Any</option><option value="6">6+</option><option value="7">7+</option>' +
    '<option value="8">8+</option><option value="8.5">8.5+</option></select></label>' +
    '<label class="field"><span class="field__lbl">Era</span><select class="select" id="fDecade">' +
    '<option value="">Any</option><option value="2020">2020s</option><option value="2010">2010s</option>' +
    '<option value="2000">2000s</option><option value="1990">1990s</option>' +
    '<option value="classic">Before 1980</option></select></label></div>' +
    '<div class="grid" id="results"></div><div class="load-more" id="moreSlot"></div></div>';

  function paint() {
    var box = document.getElementById('results');
    if (!box) return;
    box.innerHTML = state.acc.length ? state.acc.map(U().card).join('')
      : U().emptyBox('Nothing here', 'Loosen the filters and try again.');
    document.getElementById('count').textContent = FMX.plural(state.acc.length, 'title');
    document.getElementById('moreSlot').innerHTML = state.done ? '' : '<button class="btn" id="moreBtn">Load more</button>';
    var mb = document.getElementById('moreBtn');
    if (mb) mb.onclick = function () { state.page++; load(); };
  }

  function load(reset) {
    if (reset) { state.page = 1; state.acc = []; state.done = false; document.getElementById('results').innerHTML = U().skelRow(12); }
    if (!live()) { state.done = true; paint(); return; }
    FMX.discover({
      type: isTV ? 'series' : 'movie', genre: genreSlug, sort: state.sort,
      minRating: state.minRating, decade: state.decade, page: state.page
    }).then(function (res) {
      if (reset) state.acc = [];
      var seen = {};
      state.acc.forEach(function (d) { seen[d.tmdbID] = 1; });
      (res.results || []).forEach(function (d) {
        if (seen[d.tmdbID]) return;
        seen[d.tmdbID] = 1; state.acc.push(d);
      });
      state.done = !res.results.length || state.page >= res.pages;
      paint();
    }).catch(function () { state.done = true; paint(); });
  }

  document.getElementById('fSort').onchange = function (e) { state.sort = e.target.value; load(true); };
  document.getElementById('fRating').onchange = function (e) { state.minRating = parseFloat(e.target.value); load(true); };
  document.getElementById('fDecade').onchange = function (e) { state.decade = e.target.value; load(true); };
  load(true);
};

pages.movies = function (main) { return pages.browse(main, { type: 'movie' }); };
pages.tv = function (main) { return pages.browse(main, { type: 'series' }); };
pages.genre = function (main, a) { return pages.browse(main, { genre: ctxId(a) }); };

pages.detail = function (main, a) {
  var id = ctxId(a);
  main.innerHTML = '<div class="wrap"><p class="muted" style="padding:60px 0">Loading…</p></div>';

  return FMX.getTitle(id).then(function (d) {
    if (!d) { main.innerHTML = '<div class="wrap">' + U().emptyBox('Not found', 'This title is gone.') + '</div>'; return; }
    FMX.trackActivity('title_open', d);
    var isTV = d.Type === 'series';
    var saved = FMX.watchlist.has(d.imdbID);
    var pr = FMX.progress.get(d.imdbID);
    var genres = (d.Genre || '').split(',').map(function (g) { return g.trim(); }).filter(Boolean);
    var reminderDate = d.nextRelease || '';
    var hasReminderDate = /^\d{4}-\d{2}-\d{2}$/.test(reminderDate) &&
      reminderDate >= new Date().toISOString().slice(0, 10);
    var hasReminder = FMX.reminders.has(d.imdbID);

    main.innerHTML = '<div class="wrap"><div class="dtl"><div><div class="dtl__poster">' +
      '<img src="' + esc(d.Poster && d.Poster !== 'N/A' ? d.Poster : U().coverOf(d)) + '" alt="' + esc(d.Title) + '"></div></div>' +
      '<div><h1>' + esc(d.Title) + '</h1>' +
      '<div class="dtl__meta"><span>' + esc(d.Year || '') + '</span>' +
      (d.Runtime ? '<span class="pill">' + esc(d.Runtime) + '</span>' : '') +
      (d.imdbRating ? '<span class="dtl__score">' + icon('star', 12) + esc(d.imdbRating) + ' / 10</span>' : '') +
      '<span class="pill" id="contentRating" hidden></span></div>' +
      '<div class="chips">' + genres.map(function (g) { return '<span class="pill">' + esc(g) + '</span>'; }).join('') + '</div>' +
      '<p class="dtl__plot">' + esc(d.Plot || 'No synopsis yet.') + '</p>' +
      '<div class="dtl__acts">' +
      '<a class="btn btn--pri btn--lg" href="#/watch/' + esc(d.imdbID) + '">' + icon('play', 15) + (pr ? 'Resume' : 'Watch now') + '</a>' +
      '<button class="btn btn--lg' + (saved ? ' btn--on' : '') + '" data-wl="' + esc(d.imdbID) + '">' +
      icon(saved ? 'check' : 'plus', 15) + (saved ? 'In watchlist' : 'Watchlist') + '</button>' +
      '<button class="btn btn--lg" id="shareBtn">' + icon('share', 15) + 'Share</button>' +
      (hasReminderDate ? '<button class="btn btn--lg' + (hasReminder ? ' btn--on' : '') +
        '" id="reminderBtn">' + icon(hasReminder ? 'check' : 'plus', 15) +
        (hasReminder ? 'Reminder set' : 'Remind me') + '</button>' : '') + '</div>' +
      (d.Actors ? '<p class="dtl__plot"><strong>Cast:</strong> ' + esc(d.Actors) + '</p>' : '') +
      '</div></div>' +
      '<div class="dtl__cols"><div>' +
      '<section class="panel" style="margin-bottom:16px"><div class="panel__hd"><h3>Where to watch</h3>' +
      '<label class="provider-region">Country <select id="providerRegion" aria-label="Streaming availability country">' +
      '<option value="US">United States</option><option value="GB">United Kingdom</option>' +
      '<option value="CA">Canada</option><option value="AU">Australia</option>' +
      '<option value="IN">India</option><option value="NZ">New Zealand</option>' +
      '</select></label></div><div class="panel__bd"><div id="providers" class="provider-list">' +
      '<p class="small muted">Loading availability…</p></div>' +
      '<p class="small muted">Availability is provided by JustWatch via TMDB and may change. FilmX links to the provider listings; subscriptions may be required.</p></div></section>' +
      '<section class="panel" style="margin-bottom:16px"><div class="panel__hd"><h3>Trailer</h3></div>' +
      '<div class="panel__bd" id="trailer"><p class="small muted">Looking for an official trailer…</p></div></section>' +
      (isTV ? '<div class="panel" style="margin-bottom:16px"><div class="panel__hd"><h3>Episodes</h3></div>' +
        '<div class="panel__bd" id="epPanel"></div></div>' : '') +
      '<div class="panel"><div class="panel__hd"><h3>Similar titles</h3></div>' +
      '<div class="panel__bd"><div class="grid" id="sim"></div></div></div></div>' +
      '<aside><div class="panel"><div class="panel__hd"><h3>Details</h3></div><div class="panel__bd">' +
      kv('Type', isTV ? 'TV show' : 'Movie') + kv('Released', d.Released) + kv('Language', d.Language) +
      kv('Country', d.Country) + kv('Director', d.Director) + kv('Box office', d.BoxOffice) +
      '</div></div></aside></div></div>';

    var providerRegion = document.getElementById('providerRegion');
    var preferredRegion = String(FMX.prefs.get('watchRegion') || 'US').toUpperCase();
    if (providerRegion && Array.prototype.some.call(providerRegion.options, function (option) {
      return option.value === preferredRegion;
    })) providerRegion.value = preferredRegion;

    document.getElementById('shareBtn').onclick = function () {
      if (navigator.share) { navigator.share({ title: d.Title, url: location.href }).catch(function () {}); return; }
      navigator.clipboard.writeText(location.href).then(function () { U().toast('Link copied'); });
    };

    var reminderButton = document.getElementById('reminderBtn');
    if (reminderButton) reminderButton.onclick = function () {
      if (FMX.reminders.has(d.imdbID)) {
        FMX.reminders.remove(d.imdbID);
        reminderButton.classList.remove('btn--on');
        reminderButton.innerHTML = icon('plus', 15) + 'Remind me';
        U().toast('Release reminder removed');
        return;
      }
      var releaseLabel = isTV && d.nextReleaseName ? d.nextReleaseName : d.Title;
      FMX.reminders.add({
        id: d.imdbID,
        title: d.Title,
        releaseTitle: releaseLabel,
        releaseDate: reminderDate,
        type: d.Type
      });
      reminderButton.classList.add('btn--on');
      reminderButton.innerHTML = icon('check', 15) + 'Reminder set';
      U().toast('Release reminder saved on this device');
    };

    function renderExtras(extras) {
      var providersBox = document.getElementById('providers');
      var trailerBox = document.getElementById('trailer');
      var contentRating = document.getElementById('contentRating');
      var providerData = extras.providers;
      if (contentRating) {
        contentRating.hidden = !extras.contentRating;
        contentRating.textContent = extras.contentRating ? 'Rated ' + extras.contentRating : '';
      }
      if (providersBox) {
        var groups = providerData && providerData.link ? [
          ['Stream', providerData.flatrate],
          ['Free / with ads', providerData.free],
          ['Rent', providerData.rent],
          ['Buy', providerData.buy]
        ].filter(function (group) { return group[1] && group[1].length; }) : [];
        providersBox.innerHTML = groups.length
          ? groups.map(function (group) {
            return '<div class="provider-group"><h4>' + esc(group[0]) + '</h4><div class="chips">' +
              group[1].map(function (provider) {
                return '<span class="pill">' + esc(provider.provider_name) + '</span>';
              }).join('') + '</div></div>';
          }).join('') + '<a class="btn btn--secondary btn--sm" href="' +
            esc(providerData.link) + '" target="_blank" rel="noopener noreferrer">See providers and details</a>'
          : '<p class="small muted">No streaming listings found for this country.</p>';
      }
      if (trailerBox) trailerBox.innerHTML = extras.trailerUrl
        ? '<a class="btn btn--secondary" href="' +
          esc(extras.trailerUrl) +
          '" target="_blank" rel="noopener noreferrer">' + icon('play', 14) + 'Watch official trailer on YouTube</a>'
        : '<p class="small muted">No trailer is available.</p>';
      var recommendations = document.getElementById('sim');
      if (recommendations && extras.recommendations.length) {
        recommendations.innerHTML = recommendationCards(extras.recommendations) ||
          '<p class="small muted">No recommendations match your preferences.</p>';
        wireRecommendationHides(recommendations);
      } else if (recommendations) {
        FMX.discover({ type: d.Type, page: 1 }).then(function (result) {
          if (!recommendations.isConnected) return;
          var fallback = (result.results || []).filter(function (item) {
            return item.tmdbID !== d.tmdbID;
          }).slice(0, 6);
          recommendations.innerHTML = recommendationCards(fallback) ||
            '<p class="small muted">No recommendations match your preferences.</p>';
          wireRecommendationHides(recommendations);
        }).catch(function (error) {
          console.warn('[FilmX] Could not load backup title recommendations:', error);
          recommendations.innerHTML = '<p class="small muted">Recommendations are temporarily unavailable.</p>';
        });
      }
    }

    function loadExtras(region) {
      if (!d.tmdbID || !FMX.api.titleExtras) return;
      FMX.api.titleExtras(d, region).then(function (extras) {
        if (document.getElementById('providerRegion') &&
            document.getElementById('providerRegion').value === region) renderExtras(extras);
      }).catch(function (error) {
        console.warn('[FilmX] Title recommendations and watch options are unavailable:', error);
        var providersBox = document.getElementById('providers');
        if (providersBox) providersBox.innerHTML = '<p class="small muted">Watch options are temporarily unavailable.</p>';
      });
    }
    if (providerRegion) providerRegion.onchange = function () {
      FMX.prefs.set('watchRegion', providerRegion.value);
      loadExtras(providerRegion.value);
    };
    loadExtras(providerRegion ? providerRegion.value : preferredRegion);

    if (isTV && d.tmdbID) {
      var panel = document.getElementById('epPanel');
      panel.innerHTML = '<div class="chips" id="seasonChips"></div><div class="ep-list" id="epList"></div>';
      var total = Math.min(d.totalSeasons || 1, 30);
      document.getElementById('seasonChips').innerHTML = Array.from({ length: total }, function (_, i) {
        return '<button class="chip' + (i === 0 ? ' is-on' : '') + '" data-season="' + (i + 1) + '">S' + (i + 1) + '</button>';
      }).join('');

      var loadSeason = function (s) {
        document.getElementById('epList').innerHTML = '<div class="spinner"></div>';
        FMX.api.season(d.imdbID, s).then(function (data) {
          var eps = data.Episodes || [];
          document.getElementById('epList').innerHTML = eps.length ? eps.map(function (e) {
            return '<a class="ep" href="#/watch/' + esc(d.imdbID) + '?s=' + s + '&e=' + e.Episode + '">' +
              '<span class="ep__body"><span class="ep__t">' + e.Episode + '. ' + esc(e.Title) + '</span>' +
              '<span class="ep__meta">' + esc([e.Runtime, e.Air].filter(Boolean).join(' · ')) + '</span></span></a>';
          }).join('') : '<p class="small muted">No episodes listed.</p>';
        }).catch(function () { document.getElementById('epList').innerHTML = '<p class="small muted">Unavailable.</p>'; });
      };

      panel.querySelectorAll('[data-season]').forEach(function (b) {
        b.onclick = function () {
          panel.querySelectorAll('[data-season]').forEach(function (x) { x.classList.remove('is-on'); });
          b.classList.add('is-on');
          loadSeason(+b.dataset.season);
        };
      });
      loadSeason(1);
    }

    document.title = d.Title + ' (' + (d.Year || '') + ') · FilmX';
  });
};

pages.watch = function (main, a, q) {
  var query = q || (a && a.query) || {};
  var id = ctxId(a);
  var season = +(query.s || 1), episode = +(query.e || 1);
  main.innerHTML = '<div class="wrap"><p class="muted" style="padding:60px 0">Loading player…</p></div>';

  return FMX.getTitle(id).then(function (d) {
    if (!d) { main.innerHTML = '<div class="wrap">' + U().emptyBox('Not found', '') + '</div>'; return; }

    var isTV = d.Type === 'series';
    var hasImdb = /^tt\d+$/.test(d.imdbID);
    var ids = { imdb: hasImdb ? d.imdbID : String(d.tmdbID || ''), tmdb: d.tmdbID };
    var showMins = d.Runtime ? parseInt(d.Runtime, 10) || null : null;

    FMX.recent.push({
      id: d.imdbID, Title: d.Title, Year: d.Year, Type: d.Type,
      Poster: d.Poster, imdbRating: d.imdbRating, Runtime: d.Runtime,
      season: isTV ? season : null, episode: isTV ? episode : null
    });
    FMX.trackActivity('play_click', d);

    var servers = FMX.CONFIG.servers.filter(function (s) { return s.need === 'tmdb' ? !!d.tmdbID : hasImdb; });
    if (!servers.length) servers = FMX.CONFIG.servers;
    if (!servers.length) {
      main.innerHTML = '<div class="wrap">' +
        '<a class="btn btn--ghost btn--sm" href="#/title/' + esc(d.imdbID) + '" style="margin-bottom:14px">' +
        icon('back', 14) + 'Back</a>' +
        '<div class="panel"><div class="panel__bd"><h1>' + esc(d.Title) + '</h1>' +
        '<p class="muted">Embedded playback is unavailable. Open the title details to find licensed viewing options.</p>' +
        '<a class="btn btn--secondary" href="#/title/' + esc(d.imdbID) + '">View legal watch options</a>' +
        '</div></div></div>';
      document.title = d.Title + ' · FilmX';
      return;
    }

    var server = servers.filter(function (s) { return s.id === FMX.prefs.get('server'); })[0] || servers[0];
    var retried = false, loadTimer = null;
    var srcFor = function (s) { return isTV ? s.tv(ids, season, episode) : s.movie(ids); };

    var boxesHTML = servers.map(function (s) {
      return '<div class="srcbox' + (s.id === server.id ? ' is-on' : '') + '" data-fx-trim="1">' +
        '<button type="button" class="srcbox__pick" data-server="' + esc(s.id) + '">' + esc(s.name) + '</button>' +
        (FMX.isAppSurface ? '' :
          '<a class="srcbox__ext" href="' + esc(srcFor(s)) + '" target="_blank" rel="noopener" ' +
          'aria-label="Open ' + esc(s.name) + ' in a new tab">' + icon('external', 12) + '</a>') +
        '</div>';
    }).join('');

    main.innerHTML = '<div class="wrap">' +
      '<a class="btn btn--ghost btn--sm" href="#/title/' + esc(d.imdbID) + '" style="margin-bottom:14px">' + icon('back', 14) + 'Back</a>' +
      '<div class="results-head"><div><h1 style="font-size:clamp(18px,2.6vw,26px)">' + esc(d.Title) + '</h1>' +
      '<p class="sec__sub">' + (isTV ? 'Season ' + season + ' · Episode ' + episode : esc(d.Year || '')) + '</p></div>' +
      '<a class="btn btn--sm" href="#/title/' + esc(d.imdbID) + '">' + icon('info', 13) + 'Details</a></div>' +
      '<div class="player-wrap" id="playerWrap"><div class="player"><div class="frame-host" id="frameHost"></div>' +
      '<button class="fsbtn" id="fsBtn" type="button" aria-label="Fullscreen">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">' +
      '<path d="M4 9V4h5M20 15v5h-5M20 9V4h-5M4 15v5h5"/></svg></button></div></div>' +
      '<div class="banner banner--warn" id="playerWarn" hidden>' + icon('warn', 15) +
      '<span>Source not responding. Pick another box below.</span></div>' +
      '<div class="srcbar">' +
        '<div class="srcbar__hd"><span class="srcbar__lbl">' + servers.length + ' sources · pick one</span>' +
        (FMX.isAppSurface ? '' :
          '<a class="btn btn--sm" id="extBtn" target="_blank" rel="noopener">' + icon('external', 13) + 'New tab</a>') +
        '</div>' +
        '<div class="srcgrid" id="srcGrid" data-fx-trim="1">' + boxesHTML + '</div>' +
      '</div>' +
      (isTV ? '<div class="panel" style="margin-top:16px"><div class="panel__hd"><h3>Episodes</h3></div>' +
        '<div class="panel__bd" id="epPanel"><div class="spinner"></div></div></div>' : '') + '</div>';

    document.title = d.Title + ' (' + (d.Year || '') + ') · FilmX';

    var frameHost = document.getElementById('frameHost');
    var warnEl = document.getElementById('playerWarn');
    var extBtn = document.getElementById('extBtn');
    var wrap = document.getElementById('playerWrap');
    var grid = document.getElementById('srcGrid');

    function markSource() {
      var boxes = grid ? grid.children : [];
      for (var i = 0; i < boxes.length; i++) {
        var pick = boxes[i].querySelector('[data-server]');
        boxes[i].classList.toggle('is-on', !!pick && pick.getAttribute('data-server') === server.id);
      }
    }

    function mountFrame() {
      var url = srcFor(server);
      frameHost.innerHTML = '<iframe id="playerFrame" src="' + esc(url) +
        '" style="width:100%;height:100%;border:0;display:block" ' +
        'allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen title="Video player"></iframe>';
      if (extBtn) extBtn.href = url;
      markSource();
      FMX.prefs.set('server', server.id);
      if (warnEl) warnEl.hidden = true;
      clearTimeout(loadTimer);
      var f = document.getElementById('playerFrame');
      if (f) {
        f.onload = function () { clearTimeout(loadTimer); if (warnEl) warnEl.hidden = true; };
      }
      loadTimer = setTimeout(function () {
        if (!retried) {
          retried = true;
          var i = servers.indexOf(server);
          var n = servers[(i + 1) % servers.length];
          if (n && n.id !== server.id) { server = n; mountFrame(); }
          return;
        }
        if (warnEl) warnEl.hidden = false;
      }, 12000);
    }

    mountFrame();

    if (grid) grid.onclick = function (e) {
      var btn = e.target.closest('[data-server]');
      if (!btn) return;
      var pick = servers.filter(function (s) { return s.id === btn.getAttribute('data-server'); })[0];
      if (!pick || pick.id === server.id) return;
      server = pick;
      retried = false;
      mountFrame();
    };

    function goFull() {
      if (document.fullscreenElement) { document.exitFullscreen(); return; }
      var req = wrap.requestFullscreen || wrap.webkitRequestFullscreen;
      if (!req) return;
      var p = req.call(wrap);
      var updateOrientation = function () {
        if (FMX.isNativeApp && window.Capacitor && window.Capacitor.Plugins &&
            window.Capacitor.Plugins.FilmXOrientation) {
          var plugin = window.Capacitor.Plugins.FilmXOrientation;
          var action = document.fullscreenElement ? plugin.lockLandscape() : plugin.unlockOrientation();
          if (action && action.catch) action.catch(function (error) {
            console.warn('[FilmX] Could not update native screen orientation:', error);
          });
          return;
        }
        try {
          if (screen.orientation) {
            if (document.fullscreenElement && screen.orientation.lock) {
              screen.orientation.lock('portrait').catch(function () {});
            } else if (!document.fullscreenElement && screen.orientation.unlock) {
              screen.orientation.unlock();
            }
          }
        } catch (e) {}
      };
      if (p && p.then) p.then(updateOrientation).catch(updateOrientation); else updateOrientation();
    }
    document.getElementById('fsBtn').onclick = goFull;
    wrap.addEventListener('dblclick', goFull);
    var syncFullscreenOrientation = function () {
      if (!FMX.isNativeApp || !window.Capacitor || !window.Capacitor.Plugins ||
          !window.Capacitor.Plugins.FilmXOrientation) return;
      var plugin = window.Capacitor.Plugins.FilmXOrientation;
      var action = document.fullscreenElement ? plugin.lockLandscape() : plugin.unlockOrientation();
      if (action && action.catch) action.catch(function (error) {
        console.warn('[FilmX] Could not update native screen orientation:', error);
      });
    };
    document.addEventListener('fullscreenchange', syncFullscreenOrientation);

    if (isTV) {
      var panel = document.getElementById('epPanel');
      var total = Math.min(d.totalSeasons || 1, 40);
      panel.innerHTML = '<div class="chips" style="margin-bottom:12px">' +
        Array.from({ length: total }, function (_, i) {
          return '<button class="chip' + (i + 1 === season ? ' is-on' : '') + '" data-season="' + (i + 1) + '">S' + (i + 1) + '</button>';
        }).join('') + '</div><div class="ep-list" id="epList"></div>';

      var loadEpisodes = function (s) {
        var list = document.getElementById('epList');
        list.innerHTML = '<div class="spinner"></div>';
        FMX.api.season(d.imdbID, s, showMins).then(function (data) {
          var eps = data.Episodes || [];
          if (!eps.length) { list.innerHTML = '<p class="small muted">No episode data.</p>'; return; }
          list.innerHTML = eps.map(function (e) {
            var meta = [e.Runtime, e.Air, e.imdbRating ? e.imdbRating + ' / 10' : ''].filter(Boolean).join(' · ');
            return '<a class="ep' + (+e.Episode === episode && s === season ? ' is-on' : '') + '" href="#/watch/' +
              esc(d.imdbID) + '?s=' + s + '&e=' + e.Episode + '">' +
              (e.Still ? '<img class="ep__img" src="' + esc(e.Still) + '" alt="" loading="lazy">' : '') +
              '<span class="ep__body"><span class="ep__t">' + e.Episode + '. ' + esc(e.Title) + '</span>' +
              (meta ? '<span class="ep__meta">' + esc(meta) + '</span>' : '') +
              (e.Plot ? '<span class="ep__plot">' + esc(e.Plot) + '</span>' : '') + '</span></a>';
          }).join('');
        }).catch(function () { list.innerHTML = '<p class="small muted">Episode list unavailable.</p>'; });
      };

      panel.querySelectorAll('[data-season]').forEach(function (b) {
        b.onclick = function () {
          panel.querySelectorAll('[data-season]').forEach(function (x) { x.classList.remove('is-on'); });
          b.classList.add('is-on');
          loadEpisodes(+b.dataset.season);
        };
      });
      loadEpisodes(season);
    }

    return function () {
      clearTimeout(loadTimer);
      document.removeEventListener('fullscreenchange', syncFullscreenOrientation);
      if (FMX.isNativeApp && window.Capacitor && window.Capacitor.Plugins &&
          window.Capacitor.Plugins.FilmXOrientation) {
        window.Capacitor.Plugins.FilmXOrientation.unlockOrientation().catch(function (error) {
          console.warn('[FilmX] Could not restore native screen orientation:', error);
        });
      } else if (screen.orientation && screen.orientation.unlock) {
        screen.orientation.unlock();
      }
    };
  });
};

pages.watchlist = function (main) {
  var items = FMX.watchlist.all();
  var collections = FMX.collections.all();
  var selected = 'all';
  var activeCollection = 'watch-later';

  function renderWatchlist() {
    var visible = items.filter(function (item) {
      return selected === 'all' || item.collectionId === selected ||
        (!item.collectionId && selected === 'watch-later');
    });
    var controls = '<div class="watchlist-tools"><label for="watchlistCollection">Collection</label>' +
      '<select id="watchlistCollection"><option value="all">All saved titles</option>' +
      collections.map(function (collection) {
        return '<option value="' + esc(collection.id) + '">' + esc(collection.name) + '</option>';
      }).join('') + '</select>' +
      '<form id="newCollectionForm"><label for="newCollectionName">New list</label>' +
      '<input id="newCollectionName" maxlength="32" placeholder="e.g. Movie night" required>' +
      '<button class="btn btn--sm btn--secondary" type="submit">Create list</button></form></div>';
    var cards = visible.map(function (item) {
      var selectedCollection = item.collectionId || 'watch-later';
      return '<div class="watchlist-entry">' + U().card(item) +
        '<label class="watchlist-entry__collection">Save in <select data-collection-for="' +
        esc(item.id) + '">' + collections.map(function (collection) {
          return '<option value="' + esc(collection.id) + '"' +
            (collection.id === selectedCollection ? ' selected' : '') + '>' +
            esc(collection.name) + '</option>';
        }).join('') + '</select></label></div>';
    }).join('');
    var selectedList = collections.filter(function (collection) { return collection.id === selected; })[0];
    main.innerHTML = '<div class="wrap"><div class="sec__hd"><div><h1>Your watchlist</h1>' +
      '<p class="sec__sub">' + FMX.plural(visible.length, 'saved title') +
      (selectedList ? ' · ' + esc(selectedList.name) : '') + '</p></div>' +
      (items.length ? '<button class="btn btn--sm btn--danger" id="clearWl">' +
        icon('trash', 13) + 'Clear</button>' : '') + '</div>' + controls +
      (selected !== 'all' && selected !== 'watch-later'
        ? '<button class="btn btn--sm btn--ghost" id="deleteCollection" type="button">Delete this list</button>'
        : '') +
      (visible.length ? '<div class="grid">' + cards + '</div>'
        : '<p class="small muted">No titles in this collection yet.</p>') + '</div>';

    var collectionSelect = document.getElementById('watchlistCollection');
    collectionSelect.value = selected;
    collectionSelect.onchange = function () { selected = collectionSelect.value; renderWatchlist(); };
    document.getElementById('newCollectionForm').onsubmit = function (event) {
      event.preventDefault();
      var name = document.getElementById('newCollectionName').value.trim();
      var id = FMX.collections.add(name);
      if (!id) { U().toast('Enter a name for the new list.'); return; }
      collections = FMX.collections.all();
      selected = id;
      renderWatchlist();
      U().toast('Collection created');
    };
    main.querySelectorAll('[data-collection-for]').forEach(function (select) {
      select.onchange = function () {
        FMX.watchlist.assign(select.getAttribute('data-collection-for'), select.value);
        items = FMX.watchlist.all();
        U().toast('Collection updated');
      };
    });
    var clearButton = document.getElementById('clearWl');
    if (clearButton) clearButton.onclick = function () {
      U().confirm({
        title: 'Clear your watchlist?',
        message: 'Remove all saved titles from your collections on this device?',
        confirmLabel: 'Clear watchlist',
        danger: true
      }).then(function (confirmed) {
        if (!confirmed) return;
        FMX.watchlist.clear();
        items = [];
        renderWatchlist();
      });
    };
    var deleteButton = document.getElementById('deleteCollection');
    if (deleteButton) deleteButton.onclick = function () {
      FMX.collections.remove(selected);
      collections = FMX.collections.all();
      items = FMX.watchlist.all();
      selected = 'all';
      renderWatchlist();
    };
  }

  renderWatchlist();
};

pages.continueWatching = function (main) {
  var w = FMX.recent.continuing();
  if (!w.length) {
    main.innerHTML = '<div class="wrap">' + U().emptyBox('Nothing to continue', 'Open a title to add it here. Playback position is available only when the player provides it.') + '</div>';
    return;
  }
  main.innerHTML = '<div class="wrap"><h1>Continue watching</h1>' +
    '<p class="sec__sub">Recently opened titles appear here. External players may not report exact playback progress.</p>' +
    '<div id="continueGrid" style="margin-top:14px"><div class="spinner"></div></div></div>';

  FMX.getMany(w.map(function (item) { return item.id; })).then(function (titles) {
    if (location.hash.split('?')[0] !== '#/continue') return;
    var grid = document.getElementById('continueGrid');
    if (!grid) return;
    grid.innerHTML = '<div class="continue-grid">' + w.map(function (item, index) {
      var title = titles[index] || {};
      var card = Object.assign({}, title, item, { id: item.id, imdbID: title.imdbID || item.id });
      return '<div class="continue-entry">' + U().card(card) +
        '<p class="continue-entry__meta">' + esc(activityMeta(item)) + '</p></div>';
    }).join('') + '</div>';
  }).catch(function (error) {
    console.warn('[FilmX] Could not load Continue Watching titles:', error);
    var grid = document.getElementById('continueGrid');
    if (!grid) return;
    grid.innerHTML = '<div class="continue-grid">' + w.map(function (item) {
      return '<div class="continue-entry">' + U().card(item) +
        '<p class="continue-entry__meta">' + esc(activityMeta(item)) + '</p></div>';
    }).join('') + '</div>';
  });
};
pages.continue = pages.continueWatching;

function activityMeta(item) {
  var parts = [];
  var plays = Number(item.plays) || 1;
  parts.push('Opened ' + plays + (plays === 1 ? ' time' : ' times'));
  if (item.at) parts.push('Last opened ' + new Date(+item.at).toLocaleString());
  if (item.Type === 'series' && item.season && item.episode) {
    parts.push('Season ' + item.season + ', episode ' + item.episode);
  }
  var progress = FMX.progress.get(item.id);
  if (progress && Number(progress.pct) > 0) {
    parts.push(Math.round(progress.pct) + '% recorded');
  } else {
    parts.push('Playback position not reported');
  }
  return parts.join(' · ');
}

pages.search = function (main, a) {
  var q0 = typeof a === 'string' ? a : (a && (a.q || (a.query && a.query.q))) || '';
  var state = { q: q0, type: '', page: 1, acc: [] };

  main.innerHTML = '<div class="wrap"><h1>Search</h1>' +
    '<div class="filters"><label class="field"><span class="field__lbl">Keyword</span>' +
    '<input class="input" id="sq" value="' + esc(q0) + '" placeholder="Title or keyword"></label>' +
    '<label class="field"><span class="field__lbl">Type</span><select class="select" id="stype">' +
    '<option value="">All</option><option value="movie">Movies</option><option value="series">TV</option></select></label></div>' +
    '<p class="sec__sub" id="scount">—</p><div class="grid" id="sres"></div><div class="load-more" id="smore"></div></div>';

  function run(reset) {
    var box = document.getElementById('sres');
    if (reset) { state.page = 1; state.acc = []; box.innerHTML = U().skelRow(12); }
    if (!state.q) { box.innerHTML = U().emptyBox('Start typing', 'Search movies and shows by name.'); return; }
    FMX.searchTitles(state.q, { type: state.type || undefined, page: state.page }).then(function (res) {
      state.acc = reset ? res.results : state.acc.concat(res.results);
      box.innerHTML = state.acc.length ? state.acc.map(U().card).join('') : U().emptyBox('No matches', 'Try a shorter keyword.');
      document.getElementById('scount').textContent = FMX.plural(state.acc.length, 'result');
      document.getElementById('smore').innerHTML = (!res.offline && state.acc.length < res.total) ? '<button class="btn" id="moreBtn">Load more</button>' : '';
      var mb = document.getElementById('moreBtn');
      if (mb) mb.onclick = function () { state.page++; run(false); };
    }).catch(function () {});
  }

  var t = null;
  document.getElementById('sq').oninput = function (e) {
    state.q = e.target.value.trim();
    clearTimeout(t); t = setTimeout(function () { run(true); }, 420);
  };
  document.getElementById('stype').onchange = function (e) { state.type = e.target.value; run(true); };
  if (state.q) run(true);
};

pages.about = function (main) {
  main.innerHTML = '<div class="wrap about-page"><header class="about-hero">' +
    '<span class="settings-eyebrow">ABOUT FILMX</span><h1>Entertainment discovery, thoughtfully organized.</h1>' +
    '<p>FilmX is an independent movie and television discovery application developed by FinalXGamers.</p></header>' +
    '<div class="settings-grid">' +
      '<section class="panel"><div class="panel__hd"><h2>Service overview</h2></div><div class="panel__bd">' +
        '<p>FilmX helps users explore films and television series, review title information, maintain a personal watchlist, and open available playback providers.</p>' +
        '<p>Catalog details, ratings, and artwork are supplied by public movie and television databases. FilmX links to external viewing providers and official trailers; it does not host full-title video streams.</p>' +
      '</div></section>' +
      '<section class="panel"><div class="panel__hd"><h2>Data and privacy</h2></div><div class="panel__bd">' +
        '<p>No account is required. Preferences, watchlist entries, and viewing activity are stored locally on the device and are not synchronized between devices.</p>' +
        '<p>Because playback occurs in external players, exact viewing duration or playback position may not be available to FilmX. Viewing history records the titles opened and the time of each session.</p>' +
        '<p>When you submit feedback, your message is delivered to the FilmX support team for review. Email is required for suggestions and bug reports, and optional for reviews. Bug reports from FilmX apps include the app edition and version; no device ID is sent.</p>' +
        '<a class="btn btn--secondary" href="#/settings">Open Settings</a>' +
      '</div></section>' +
      '<section class="panel"><div class="panel__hd"><h2>Platforms and support</h2></div><div class="panel__bd">' +
        '<p>FilmX is available through the website and supported mobile and desktop applications. Availability varies by device and release.</p>' +
        '<p>For questions, reports, or suggestions, use the Feedback page. The current application version is ' + esc(FMX.CONFIG.version || '—') + '.</p>' +
        '<a class="btn btn--secondary" href="#/suggest">Contact FilmX Support</a>' +
      '</div></section>' +
    '</div></div>';
};

pages.settings = function (main) {
  var history = FMX.recent.history();
  var totalSessions = history.reduce(function (sum, item) { return sum + (Number(item.plays) || 1); }, 0);
  var reminders = FMX.reminders.all();
  var dueReminders = FMX.reminders.due();
  var hiddenRecommendations = FMX.hiddenRecommendations.all();
  var historyHTML = history.length ? history.map(function (item) {
    var type = item.Type === 'series' ? 'TV series' : 'Movie';
    return '<article class="settings-history__item"><div class="settings-history__icon" aria-hidden="true">' +
      icon('play', 16) + '</div><div class="settings-history__body">' +
      '<h3>' + esc(item.Title || 'Untitled') + '</h3><p>' + esc(type + (item.Year ? ' · ' + item.Year : '')) + '</p>' +
      '<p>' + esc(activityMeta(item)) + '</p></div>' +
      (item.id ? '<a class="btn btn--sm btn--ghost" href="#/title/' + esc(item.id) + '">Details</a>' : '') + '</article>';
  }).join('') : U().emptyBox('No viewing activity yet', 'Titles you open will appear here with their session count and most recent access time.');
  var remindersHTML = reminders.length ? reminders.map(function (item) {
    var message = item.releaseTitle && item.releaseTitle !== item.title
      ? item.title + ' · ' + item.releaseTitle
      : item.title;
    return '<article class="settings-history__item"><div class="settings-history__body">' +
      '<h3>' + esc(message) + '</h3><p>' + esc(item.releaseDate) + '</p></div>' +
      '<a class="btn btn--sm btn--ghost" href="#/title/' + esc(item.id) + '">Details</a>' +
      '<button class="btn btn--sm btn--ghost" type="button" data-remove-reminder="' + esc(item.id) + '">Remove</button></article>';
  }).join('') : '<p class="small muted">No release reminders yet. Open an upcoming title and tap “Remind me”.</p>';

  main.innerHTML = '<div class="wrap settings-page"><header class="settings-hero">' +
    '<span class="settings-eyebrow">YOUR EXPERIENCE</span><h1>Settings</h1>' +
    '<p>Manage your preferences and review local viewing activity.</p></header>' +
    '<div class="settings-grid">' +
      '<section class="panel"><div class="panel__hd"><h2>Preferences</h2></div><div class="panel__bd">' +
        '<label class="switch" for="pTheme"><span>Dark theme</span><input type="checkbox" id="pTheme"></label>' +
        '<label class="switch" for="pRemember"><span>Use viewing activity in Continue Watching</span><input type="checkbox" id="pRemember"></label>' +
        '<label class="switch" for="pShareUsage"><span>Share anonymous title activity to help FilmX improve</span><input type="checkbox" id="pShareUsage"></label>' +
        '<p class="small muted">Opting in shares only title names and whether a title or Play page was opened. It does not identify you or confirm playback. This setting syncs nowhere and can be turned off anytime.</p>' +
        '<label class="settings-region" for="pRegion">Streaming region<select id="pRegion">' +
          '<option value="US">United States</option><option value="GB">United Kingdom</option>' +
          '<option value="CA">Canada</option><option value="AU">Australia</option>' +
          '<option value="IN">India</option><option value="NZ">New Zealand</option></select></label>' +
        '<p class="small muted">Viewing activity is stored on this device. External players may not provide exact playback position.</p>' +
      '</div></section>' +
      '<section class="panel"><div class="panel__hd"><h2>Recommendations</h2></div><div class="panel__bd">' +
        '<p class="small muted">' + FMX.plural(hiddenRecommendations.length, 'hidden title') +
        ' will be left out of FilmX recommendations on this device.</p>' +
        '<button class="btn btn--sm btn--ghost" id="clearHiddenRecommendations"' +
          (hiddenRecommendations.length ? '' : ' disabled') + '>Show hidden titles again</button>' +
      '</div></section>' +
      '<section class="panel settings-history"><div class="panel__hd"><div><h2>Release reminders</h2>' +
        '<p class="sec__sub">' + FMX.plural(reminders.length, 'saved reminder') + '</p></div>' +
        '<button class="btn btn--sm btn--ghost" id="enableNotifications" type="button">Enable notifications</button></div>' +
        '<div class="panel__bd">' +
        (dueReminders.length ? '<p class="reminder-notice" role="status">' +
          FMX.plural(dueReminders.length, 'release reminder') + ' due. Reminders are saved only on this device.</p>' : '') +
        '<div class="settings-history__list" id="reminderList">' + remindersHTML + '</div>' +
        '<p class="small muted">FilmX checks reminders when you open Settings. Browser notifications require permission and may not run while the app is closed.</p></div></section>' +
      '<section class="panel settings-history"><div class="panel__hd"><div><h2>Viewing history</h2>' +
        '<p class="sec__sub">' + FMX.plural(history.length, 'title') + ' · ' + FMX.plural(totalSessions, 'session') + '</p></div>' +
        '<button class="btn btn--sm btn--ghost" id="clearHistory"' + (history.length ? '' : ' disabled') + '>Clear history</button></div>' +
        '<div class="panel__bd"><p class="small muted">FilmX records when a player is opened and how often. Exact watch time and completion are shown only when a player reports them.</p>' +
        '<div class="settings-history__list" id="historyList">' + historyHTML + '</div></div></section>' +
      '<section class="panel settings-danger"><div class="panel__hd"><h2>Local data</h2></div><div class="panel__bd">' +
        '<p class="small muted">Remove FilmX preferences, watchlist, viewing history, playback data, and cached title metadata from this device.</p>' +
        '<button class="btn btn--danger" id="wipe">' + icon('trash', 14) + 'Clear all data</button>' +
      '</div></section>' +
    '</div></div>';

  var pt = document.getElementById('pTheme');
  pt.checked = FMX.prefs.get('theme') === 'dark';
  pt.onchange = function (e) { FMX.prefs.set('theme', e.target.checked ? 'dark' : 'light'); };

  var pr = document.getElementById('pRemember');
  pr.checked = !!FMX.prefs.get('rememberProgress');
  pr.onchange = function (e) { FMX.prefs.set('rememberProgress', e.target.checked); };

  var shareUsage = document.getElementById('pShareUsage');
  shareUsage.checked = !!FMX.prefs.get('shareUsage');
  shareUsage.onchange = function (e) { FMX.prefs.set('shareUsage', e.target.checked); };

  var regionSelect = document.getElementById('pRegion');
  var currentRegion = String(FMX.prefs.get('watchRegion') || 'US').toUpperCase();
  if (Array.prototype.some.call(regionSelect.options, function (option) { return option.value === currentRegion; })) {
    regionSelect.value = currentRegion;
  }
  regionSelect.onchange = function (e) { FMX.prefs.set('watchRegion', e.target.value); };

  var clearHiddenRecommendations = document.getElementById('clearHiddenRecommendations');
  clearHiddenRecommendations.onclick = function () {
    FMX.hiddenRecommendations.clear();
    U().toast('Hidden titles restored to recommendations');
    pages.settings(main);
  };

  var notificationButton = document.getElementById('enableNotifications');
  notificationButton.disabled = !('Notification' in window);
  notificationButton.onclick = function () {
    if (!('Notification' in window)) {
      U().toast('Notifications are unavailable in this browser.');
      return;
    }
    Notification.requestPermission().then(function (permission) {
      if (permission !== 'granted') {
        U().toast('Notifications were not enabled.');
        return;
      }
      if (dueReminders.length) {
        dueReminders.forEach(function (item) {
          new Notification('FilmX release reminder', {
            body: item.releaseTitle && item.releaseTitle !== item.title
              ? item.title + ' · ' + item.releaseTitle
              : item.title
          });
        });
        FMX.reminders.markNotified(dueReminders.map(function (item) { return item.id; }));
        pages.settings(main);
      } else {
        U().toast('Notifications enabled. FilmX checks saved reminders when you open Settings.');
      }
    }).catch(function (error) {
      console.warn('[FilmX] Notification permission request failed:', error);
      U().toast('Could not enable notifications on this device.');
    });
  };

  main.querySelectorAll('[data-remove-reminder]').forEach(function (button) {
    button.onclick = function () {
      FMX.reminders.remove(button.getAttribute('data-remove-reminder'));
      pages.settings(main);
    };
  });

  if ('Notification' in window && Notification.permission === 'granted' && dueReminders.length) {
    dueReminders.forEach(function (item) {
      new Notification('FilmX release reminder', {
        body: item.releaseTitle && item.releaseTitle !== item.title
          ? item.title + ' · ' + item.releaseTitle
          : item.title
      });
    });
    FMX.reminders.markNotified(dueReminders.map(function (item) { return item.id; }));
  }

  var clearHistory = document.getElementById('clearHistory');
  clearHistory.onclick = function () {
    U().confirm({
      title: 'Clear viewing history?',
      message: 'This will remove viewing activity and saved playback progress from this device. Your watchlist and preferences will remain.',
      confirmLabel: 'Clear history',
      danger: true
    }).then(function (confirmed) {
      if (!confirmed) return;
      FMX.recent.clear();
      FMX.progress.clearAll();
      U().toast('Viewing history cleared');
      pages.settings(main);
    });
  };

  document.getElementById('wipe').onclick = function () {
    U().confirm({
      title: 'Clear all data?',
      message: 'This will remove your watchlist, viewing history, playback data, preferences, and cached title metadata from this device. This cannot be undone.',
      confirmLabel: 'Clear all data',
      danger: true
    }).then(function (confirmed) {
      if (!confirmed) return;
      if (!FMX.wipeAll()) {
        U().toast('FilmX could not clear local data. Check this device’s storage permissions.');
        return;
      }
      location.reload();
    });
  };
};

pages.notFound = function (main) {
  main.innerHTML = '<div class="wrap">' + U().emptyBox('Page not found', 'The link may be old.') +
    '<div style="text-align:center;margin-top:14px"><a class="btn btn--pri" href="#/">Home</a></div></div>';
};

FMX.pages = pages;

})(window.FMX = window.FMX || {});