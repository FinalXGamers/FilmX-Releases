(function (FMX) {
'use strict';

var fails = 0, reqs = 0;
FMX.net = { get offline() { return fails >= 2; }, get reqs() { return reqs; }, reset: function () { fails = 0; } };

function base() {
  return (FMX.CONFIG && FMX.CONFIG.tmdb) || 'https://api.themoviedb.org/3/';
}

function hasKey() { return !!(FMX.TMDB_KEY && FMX.TMDB_KEY()); }

function tmdb(path, params) {
  var url = new URL(base() + path);
  url.searchParams.set('api_key', FMX.TMDB_KEY());
  url.searchParams.set('language', 'en-US');
  Object.keys(params || {}).forEach(function (k) {
    if (params[k] != null && params[k] !== '') url.searchParams.set(k, params[k]);
  });
  var ck = 'tmdb:' + url.pathname + '?' + url.searchParams.toString();
  var hit = FMX.cache && FMX.cache.get(ck);
  if (hit) return Promise.resolve(hit);
  return fetch(url.toString()).then(function (r) {
    if (!r.ok) throw new Error('TMDB ' + r.status);
    return r.json();
  }).then(function (d) {
    reqs++; fails = 0;
    if (FMX.cache) FMX.cache.set(ck, d, FMX.CONFIG.cacheTTL);
    return d;
  }).catch(function (e) {
    fails++; FMX.emit('api:state', FMX.net.offline); throw e;
  });
}

function img(p, s) {
  if (!p) return '';
  return ((FMX.CONFIG && FMX.CONFIG.tmdbImg) || 'https://image.tmdb.org/t/p/') + s + p;
}

function slug(kind, id) { return 'tmdb-' + (kind === 'tv' ? 'tv' : 'mv') + '-' + id; }

FMX.parseSlug = function (id) {
  var m = String(id || '').match(/^tmdb-(?:(tv|mv)-)?(\d+)$/);
  if (!m) return null;
  return { kind: m[1] === 'tv' ? 'tv' : m[1] === 'mv' ? 'movie' : null, id: +m[2] };
};

function norm(m, kind) {
  if (!m) return null;
  var isTV = kind === 'tv';
  var imdb = (m.external_ids && m.external_ids.imdb_id) || m.imdb_id || null;
  return {
    imdbID: imdb || slug(kind, m.id), tmdbID: m.id, _noImdb: !imdb,
    Title: m.title || m.name || 'Untitled',
    Year: String((m.release_date || m.first_air_date || '').slice(0, 4)),
    Type: isTV ? 'series' : 'movie',
    Poster: img(m.poster_path, 'w500') || 'N/A',
    Backdrop: img(m.backdrop_path, 'w1280'),
    Plot: m.overview || '',
    Genre: (m.genres || []).map(function (g) { return g.name; }).join(', '),
    Runtime: m.runtime ? m.runtime + ' min'
      : (m.episode_run_time && m.episode_run_time[0] ? m.episode_run_time[0] + ' min' : ''),
    imdbRating: m.vote_average ? m.vote_average.toFixed(1) : '',
    imdbVotes: m.vote_count ? String(m.vote_count) : '',
    Actors: (m.credits && m.credits.cast ? m.credits.cast.slice(0, 8).map(function (c) { return c.name; }).join(', ') : ''),
    Director: (m.credits && m.credits.crew ? ((m.credits.crew.filter(function (c) { return c.job === 'Director'; })[0] || {}).name || '') : ''),
    Released: m.release_date || m.first_air_date || '',
    Language: (m.spoken_languages || []).map(function (l) { return l.english_name || l.name; }).join(', '),
    Country: (m.production_countries || []).map(function (c) { return c.name; }).join(', '),
    BoxOffice: m.revenue ? '$' + m.revenue.toLocaleString() : '',
    totalSeasons: m.number_of_seasons || null,
    nextRelease: m.next_episode_to_air && m.next_episode_to_air.air_date
      ? m.next_episode_to_air.air_date
      : m.release_date || m.first_air_date || '',
    nextReleaseName: m.next_episode_to_air && m.next_episode_to_air.name
      ? m.next_episode_to_air.name
      : '',
    _tmdb: true
  };
}

var GENRE_IDS = {
  action: 28, adventure: 12, animation: 16, comedy: 35, crime: 80, documentary: 99,
  drama: 18, family: 10751, fantasy: 14, horror: 27, kids: 10751, mystery: 9648,
  romance: 10749, scifi: 878, thriller: 53, war: 10707, western: 37
};

var SORTS = {
  rating: 'vote_average.desc', 'year-new': 'primary_release_date.desc',
  'year-old': 'primary_release_date.asc', az: 'original_title.asc', default: 'popularity.desc'
};

function decadeRange(d) {
  if (!d) return {};
  if (d === 'classic') return { to: '1980-12-31' };
  var s = parseInt(d, 10);
  return s ? { from: s + '-01-01', to: (s + 9) + '-12-31' } : {};
}

FMX.trending = function (kind, page) {
  if (!hasKey()) return Promise.reject(new Error('no key'));
  var k = kind === 'series' ? 'tv' : 'movie';
  return tmdb('trending/' + k + '/week', { page: page || 1 }).then(function (d) {
    return { results: (d.results || []).map(function (m) { return norm(m, k); }).filter(Boolean) };
  });
};

FMX.discover = function (o) {
  o = o || {};
  if (!hasKey()) return Promise.reject(new Error('no key'));
  var isTV = o.type === 'series';
  var kind = isTV ? 'tv' : 'movie';
  var params = { page: o.page || 1, sort_by: SORTS[o.sort] || SORTS.default, 'vote_count.gte': 40 };

  if (o.genre && GENRE_IDS[o.genre]) params.with_genres = GENRE_IDS[o.genre];
  if (o.genre === 'kids') params.with_genres = isTV ? 10762 : 10751;
  if (o.minRating) {
    params['vote_average.gte'] = o.minRating;
    params['vote_count.gte'] = Math.max(40, Math.round(o.minRating * 60));
  }

  var r = decadeRange(o.decade);
  var gte = isTV ? 'first_air_date.gte' : 'primary_release_date.gte';
  var lte = isTV ? 'first_air_date.lte' : 'primary_release_date.lte';
  if (r.from) params[gte] = r.from;
  if (r.to) params[lte] = r.to;

  if (o.recent && !o.decade) {
    var now = new Date(), back = new Date(now.getTime() - 63072000000);
    params[gte] = back.toISOString().slice(0, 10);
    params[lte] = now.toISOString().slice(0, 10);
    params.sort_by = 'popularity.desc';
    params['vote_count.gte'] = 15;
  }

  return tmdb('discover/' + kind, params).then(function (d) {
    return {
      results: (d.results || []).map(function (m) { return norm(m, kind); }).filter(Boolean),
      total: Math.min(d.total_results || 0, 500),
      pages: Math.min(d.total_pages || 1, 25), offline: false
    };
  });
};

FMX.searchTitles = function (q, opts) {
  opts = opts || {};
  var pages = Math.min(Math.max(opts.pages || 1, 1), 10);
  if (!hasKey() || !q) return localSearch(q, opts);
  var kind = opts.type === 'series' ? 'tv' : opts.type === 'movie' ? 'movie' : 'multi';
  var all = [], total = 0;

  function page(n) {
    return tmdb('search/' + kind, { query: q, page: n, include_adult: 'false' }).then(function (d) {
      total = Math.max(total, d.total_results || 0);
      (d.results || []).forEach(function (m) {
        var k = m.media_type === 'tv' ? 'tv' : m.media_type === 'movie' ? 'movie' : (m.first_air_date ? 'tv' : 'movie');
        if (kind !== 'multi' && k !== kind) return;
        if (m.media_type && m.media_type !== 'movie' && m.media_type !== 'tv') return;
        var n2 = norm(m, k);
        if (n2) all.push(n2);
      });
      if (n < pages) return page(n + 1);
    });
  }

  return page(1).then(function () {
    var seen = {};
    all = all.filter(function (d) { if (!d.tmdbID || seen[d.tmdbID]) return false; seen[d.tmdbID] = 1; return true; });
    if (opts.minRating) all = all.filter(function (d) { return parseFloat(d.imdbRating || 0) >= opts.minRating; });
    if (opts.sort === 'rating') all.sort(function (a, b) { return parseFloat(b.imdbRating || 0) - parseFloat(a.imdbRating || 0); });
    else if (opts.sort === 'year-new') all.sort(function (a, b) { return (+b.Year || 0) - (+a.Year || 0); });
    else if (opts.sort === 'az') all.sort(function (a, b) { return a.Title.localeCompare(b.Title); });
    return { results: all, total: total, offline: false, pages: pages };
  }).catch(function () { return localSearch(q, opts); });
};

function localSearch(q, opts) {
  opts = opts || {};
  var n = String(q || '').toLowerCase();
  var res = (FMX.ALL_IDS || []).filter(function (id) {
    var s = FMX.SEED[id];
    if (!s) return false;
    if (opts.type && s[2] !== opts.type) return false;
    return !n || s[0].toLowerCase().indexOf(n) > -1;
  }).map(function (id) { return FMX.seedStub(id); });
  return Promise.resolve({ results: res, total: res.length, offline: true, pages: 1 });
}

function omdbCall(p) {
  var u = new URL(FMX.CONFIG.omdb);
  u.searchParams.set('apikey', FMX.OMDB_KEY());
  Object.keys(p).forEach(function (k) { if (p[k] != null && p[k] !== '') u.searchParams.set(k, p[k]); });
  return fetch(u.toString()).then(function (r) { return r.json(); });
}

function fallbackTitle(id) {
  if (!FMX.OMDB_KEY()) return Promise.resolve(FMX.seedDetail(id));
  return omdbCall({ i: id, plot: 'full' }).then(function (d) {
    if (d && d.Response === 'True') return d;
    throw new Error('not found');
  }).catch(function () { return FMX.seedDetail(id); });
}

function fill(out, kind) {
  if (/^tt\d+$/.test(out.imdbID || '')) { out._noImdb = false; return out; }
  return tmdb(kind + '/' + out.tmdbID + '/external_ids').then(function (ex) {
    if (ex && ex.imdb_id) { out.imdbID = ex.imdb_id; out._noImdb = false; }
    else out._noImdb = true;
    return out;
  }).catch(function () { out._noImdb = true; return out; });
}

FMX.getTitle = function (id) {
  var imdbId = /^tt\d+$/.test(id) ? id : null;
  var parsed = FMX.parseSlug(id);
  var tmdbId = parsed ? parsed.id : (/^\d+$/.test(id) ? +id : null);
  var hint = parsed ? parsed.kind : null;

  if (!hasKey()) return imdbId ? fallbackTitle(imdbId) : Promise.resolve(FMX.seedDetail(id));

  if (imdbId) {
    return tmdb('find/' + imdbId, { external_source: 'imdb_id' }).then(function (r) {
      var movie = (r.movie_results || [])[0], tv = (r.tv_results || [])[0];
      if (!movie && !tv) throw new Error('not found');
      var kind = movie ? 'movie' : 'tv', chosen = movie || tv;
      return tmdb(kind + '/' + chosen.id, { append_to_response: 'credits,external_ids' }).then(function (full) {
        var out = norm(full, kind);
        out.imdbID = imdbId; out._noImdb = false;
        return out;
      });
    }).catch(function () { return fallbackTitle(imdbId); });
  }

  if (!tmdbId) return Promise.resolve(FMX.seedDetail(id));

  function one(kind) {
    return tmdb(kind + '/' + tmdbId, { append_to_response: 'credits,external_ids' })
      .then(function (full) { return fill(norm(full, kind), kind); });
  }

  if (hint) return one(hint).catch(function () { return FMX.seedDetail(id); });
  return one('movie').catch(function () { return one('tv'); }).catch(function () { return FMX.seedDetail(id); });
};

FMX.getMany = function (ids, limit) {
  limit = limit || 6;
  var out = new Array(ids.length), i = 0;
  var workers = Math.min(limit, ids.length) || 1, run = [];
  for (var w = 0; w < workers; w++) {
    run.push((function () {
      var step = function () {
        var n = i++;
        if (n >= ids.length) return Promise.resolve();
        return FMX.getTitle(ids[n]).then(function (d) { out[n] = d; return step(); });
      };
      return step();
    })());
  }
  return Promise.all(run).then(function () { return out; });
};

FMX.api = {
  titleRecommendations: function (title) {
    if (!title || !title.tmdbID || !hasKey()) return Promise.resolve([]);
    var kind = title.Type === 'series' ? 'tv' : 'movie';
    return tmdb(kind + '/' + title.tmdbID + '/recommendations', { page: 1 })
      .then(function (result) {
        return (result.results || []).map(function (item) { return norm(item, kind); })
          .filter(Boolean).slice(0, 8);
      });
  },
  titleExtras: function (title, region) {
    if (!title || !title.tmdbID || !hasKey()) return Promise.resolve({});
    var kind = title.Type === 'series' ? 'tv' : 'movie';
    var id = title.tmdbID;
    var ratingPath = kind === 'tv' ? 'tv/' + id + '/content_ratings' : 'movie/' + id + '/release_dates';
    return Promise.all([
      tmdb(kind + '/' + id + '/videos').catch(function () { return { results: [] }; }),
      tmdb(kind + '/' + id + '/recommendations', { page: 1 }).catch(function () { return { results: [] }; }),
      tmdb(kind + '/' + id + '/watch/providers').catch(function () { return { results: {} }; }),
      tmdb(ratingPath).catch(function () { return { results: [] }; })
    ]).then(function (results) {
      var videos = (results[0].results || []).filter(function (video) {
        return video.site === 'YouTube' && (video.type === 'Trailer' || video.type === 'Teaser');
      }).sort(function (a, b) { return Number(b.official) - Number(a.official); });
      var providers = results[2].results || {};
      var country = String(region || 'US').toUpperCase();
      var ratingCountry = (results[3].results || []).filter(function (item) {
        return item.iso_3166_1 === country;
      })[0];
      var contentRating = '';
      if (ratingCountry && kind === 'tv') {
        contentRating = ratingCountry.rating || '';
      } else if (ratingCountry && ratingCountry.release_dates) {
        var certifiedRelease = ratingCountry.release_dates.filter(function (release) {
          return !!release.certification;
        })[0];
        contentRating = certifiedRelease ? certifiedRelease.certification : '';
      }
      return {
        trailerUrl: videos.length ? 'https://www.youtube.com/watch?v=' +
          encodeURIComponent(videos[0].key) : '',
        recommendations: (results[1].results || []).map(function (item) {
          return norm(item, kind);
        }).filter(Boolean).slice(0, 8),
        providers: providers[country] || null,
        contentRating: contentRating
      };
    });
  },
  season: function (imdbId, season, showRuntime) {
    var parsed = FMX.parseSlug(imdbId);
    var resolve = parsed ? Promise.resolve({ tv_results: [{ id: parsed.id }] })
      : tmdb('find/' + imdbId, { external_source: 'imdb_id' });

    return resolve.then(function (r) {
      var tv = (r.tv_results || [])[0];
      if (!tv) throw new Error('not found');
      return tmdb('tv/' + tv.id + '/season/' + season);
    }).then(function (d) {
      return {
        Episodes: (d.episodes || []).map(function (e) {
          var mins = e.runtime || showRuntime || null;
          return {
            Episode: e.episode_number,
            Title: e.name || 'Episode ' + e.episode_number,
            Runtime: mins ? mins + ' min' : '',
            Air: e.air_date || '',
            Still: e.still_path ? FMX.CONFIG.tmdbImg + 'w300' + e.still_path : '',
            imdbRating: e.vote_average ? e.vote_average.toFixed(1) : '',
            Plot: e.overview || ''
          };
        })
      };
    });
  }
};

})(window.FMX = window.FMX || {});