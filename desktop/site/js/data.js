(function (FMX) {
'use strict';

FMX.isDesktopApp = true;

FMX.CONFIG = {
  site: 'FilmX',
  author: 'FinalXGamers',
  tagline: 'Free movie and TV discovery',
  version: '3.0.6',
  androidDownload: 'https://github.com/FinalXGamers/FilmX-Releases/releases/download/v1.10.6/FilmX.apk',
  feedbackEndpoint: 'https://filmx.great-site.net/feedback.php',

  tmdb: 'https://api.themoviedb.org/3/',
  tmdbImg: 'https://image.tmdb.org/t/p/',
  tmdbProxy: 'api.php',
  tmdbKey: '1e8f960cfd31b6ff2529c78a0d6d084c',

  omdb: 'https://www.omdbapi.com/',
  omdbKey: '',

  cacheTTL: 1000 * 60 * 60 * 6,
  perPage: 20,

  GENRES: {
    action:     { name: 'Action',      ids: [] },
    adventure:  { name: 'Adventure',   ids: [] },
    animation:  { name: 'Animation',   ids: [] },
    comedy:     { name: 'Comedy',      ids: [] },
    crime:      { name: 'Crime',       ids: [] },
    documentary:{ name: 'Documentary', ids: [] },
    drama:      { name: 'Drama',       ids: [] },
    family:     { name: 'Family',      ids: [] },
    fantasy:    { name: 'Fantasy',     ids: [] },
    horror:     { name: 'Horror',      ids: [] },
    kids:       { name: 'Kids',        ids: [] },
    mystery:    { name: 'Mystery',     ids: [] },
    romance:    { name: 'Romance',     ids: [] },
    scifi:      { name: 'Sci-Fi',      ids: [] },
    thriller:   { name: 'Thriller',    ids: [] },
    war:        { name: 'War',         ids: [] },
    western:    { name: 'Western',     ids: [] }
  },

  servers: [
    { id:'embedwave', name:'EmbedWave', need:'tmdb',
      movie:i=>'https://embedwave.cc/embed/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://embedwave.cc/embed/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'vidlink', name:'VidLink', need:'tmdb',
      movie:i=>'https://vidlink.pro/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://vidlink.pro/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'vidfast', name:'VidFast', need:'tmdb',
      movie:i=>'https://vidfast.pro/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://vidfast.pro/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'vidcore', name:'VidCore', need:'tmdb',
      movie:i=>'https://vidcore.org/embed/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://vidcore.org/embed/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'cinesrc', name:'CineSrc', need:'tmdb',
      movie:i=>'https://cinesrc.st/embed/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://cinesrc.st/embed/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'vidking', name:'VidKing', need:'tmdb',
      movie:i=>'https://www.vidking.net/embed/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://www.vidking.net/embed/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'vidsrcsh', name:'VidSrc SH', need:'tmdb',
      movie:i=>'https://vidsrc.sh/embed/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://vidsrc.sh/embed/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'vidsrcto', name:'VidSrc TO', need:'tmdb',
      movie:i=>'https://vidsrc.to/embed/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://vidsrc.to/embed/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'vidsrcme', name:'VidSrc ME', need:'tmdb',
      movie:i=>'https://vidsrc.me/embed/movie?tmdb='+i.tmdb,
      tv:(i,s,e)=>'https://vidsrc.me/embed/tv?tmdb='+i.tmdb+'&season='+s+'&episode='+e },
    { id:'multiembed', name:'SuperEmbed', need:'tmdb',
      movie:i=>'https://multiembed.mov/?video_id='+i.tmdb+'&tmdb=1',
      tv:(i,s,e)=>'https://multiembed.mov/?video_id='+i.tmdb+'&tmdb=1&s='+s+'&e='+e },
    { id:'primesrc', name:'PrimeSrc', need:'tmdb',
      movie:i=>'https://primesrc.me/embed/movie?tmdb='+i.tmdb,
      tv:(i,s,e)=>'https://primesrc.me/embed/tv?tmdb='+i.tmdb+'&season='+s+'&episode='+e },
    { id:'embedmaster', name:'EmbedMaster', need:'tmdb',
      movie:i=>'https://embedmaster.link/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://embedmaster.link/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'vidnext', name:'VidNext', need:'tmdb',
      movie:i=>'https://vidnext.pro/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://vidnext.pro/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'vidzee', name:'VidZee', need:'tmdb',
      movie:i=>'https://player.vidzee.wtf/embed/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://player.vidzee.wtf/embed/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'videasy', name:'Videasy', need:'tmdb',
      movie:i=>'https://player.videasy.net/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://player.videasy.net/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'vidsrccc', name:'VidSrc CC', need:'tmdb',
      movie:i=>'https://vidsrc.cc/v2/embed/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://vidsrc.cc/v2/embed/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'vidsrcpro', name:'VidSrc Pro', need:'tmdb',
      movie:i=>'https://vidsrc.pro/embed/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://vidsrc.pro/embed/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'embedsu', name:'EmbedSU', need:'tmdb',
      movie:i=>'https://embed.su/embed/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://embed.su/embed/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'111movies', name:'111Movies', need:'tmdb',
      movie:i=>'https://111movies.com/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://111movies.com/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'vidbinge', name:'VidBinge', need:'tmdb',
      movie:i=>'https://vidbinge.com/embed/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://vidbinge.com/embed/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'vidora', name:'Vidora', need:'tmdb',
      movie:i=>'https://vidora.su/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://vidora.su/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'vidbolt', name:'VidBolt', need:'tmdb',
      movie:i=>'https://vidbolt.xyz/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://vidbolt.xyz/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'vidsrc2ru', name:'VidSrc RU', need:'tmdb',
      movie:i=>'https://vidsrc2.ru/embed/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://vidsrc2.ru/embed/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'vidsrcir', name:'VidSrc IR', need:'tmdb',
      movie:i=>'https://vidsrc.ir/embed/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://vidsrc.ir/embed/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'vidsrcbuzz', name:'VidSrc BUZZ', need:'tmdb',
      movie:i=>'https://vidsrc.buzz/embed/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://vidsrc.buzz/embed/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'vidsrcmov', name:'VidSrc MOV', need:'tmdb',
      movie:i=>'https://vidsrc.mov/embed/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://vidsrc.mov/embed/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'twoembed', name:'2Embed', need:'tmdb',
      movie:i=>'https://www.2embed.cc/embed/'+i.tmdb,
      tv:(i,s,e)=>'https://www.2embed.cc/embedtv/'+i.tmdb+'&s='+s+'&e='+e },
    { id:'vidapi', name:'VidAPI', need:'tmdb',
      movie:i=>'https://vidapi.xyz/embed/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://vidapi.xyz/embed/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'braflix', name:'Braflix', need:'tmdb',
      movie:i=>'https://braflix.dev/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://braflix.dev/tv/'+i.tmdb+'/'+s+'/'+e },
    { id:'viduki', name:'Viduki', need:'tmdb',
      movie:i=>'https://www.viduki.net/embed/movie/'+i.tmdb,
      tv:(i,s,e)=>'https://www.viduki.net/embed/tv/'+i.tmdb+'/'+s+'/'+e }
  ]
};

FMX.GENRES = FMX.CONFIG.GENRES;
FMX.LISTS = FMX.CONFIG.LISTS || {};

FMX.TMDB_KEY = function () {
  try { return localStorage.getItem('fmx:tmdbkey') || FMX.CONFIG.tmdbKey; }
  catch (e) { return FMX.CONFIG.tmdbKey; }
};
FMX.OMDB_KEY = function () {
  try { return localStorage.getItem('fmx:apikey') || FMX.CONFIG.omdbKey; }
  catch (e) { return FMX.CONFIG.omdbKey; }
};

FMX.SEED = {
  tt0111161: ['The Shawshank Redemption', 1994, 'movie'],
  tt0068646: ['The Godfather', 1972, 'movie'],
  tt0468569: ['The Dark Knight', 2008, 'movie'],
  tt0109830: ['Forrest Gump', 1994, 'movie'],
  tt1375666: ['Inception', 2010, 'movie'],
  tt0133093: ['The Matrix', 1999, 'movie'],
  tt0110912: ['Pulp Fiction', 1994, 'movie'],
  tt0167260: ['The Lord of the Rings: The Return of the King', 2003, 'movie'],
  tt0120737: ['The Lord of the Rings: The Fellowship of the Ring', 2001, 'movie'],
  tt0172495: ['Gladiator', 2000, 'movie'],
  tt0816692: ['Interstellar', 2014, 'movie'],
  tt4154796: ['Avengers: Endgame', 2019, 'movie'],
  tt0848228: ['The Avengers', 2012, 'movie'],
  tt7286456: ['Joker', 2019, 'movie'],
  tt6751668: ['Parasite', 2019, 'movie'],
  tt2582802: ['Whiplash', 2014, 'movie'],
  tt1853728: ['Django Unchained', 2012, 'movie'],
  tt0361748: ['Inglourious Basterds', 2009, 'movie'],
  tt0993846: ['The Wolf of Wall Street', 2013, 'movie'],
  tt0407887: ['The Departed', 2006, 'movie'],
  tt0114369: ['Se7en', 1995, 'movie'],
  tt0102926: ['The Silence of the Lambs', 1991, 'movie'],
  tt0110413: ['Leon: The Professional', 1994, 'movie'],
  tt0209144: ['Memento', 2000, 'movie'],
  tt0482571: ['The Prestige', 2006, 'movie'],
  tt1130884: ['Shutter Island', 2010, 'movie'],
  tt0120689: ['The Green Mile', 1999, 'movie'],
  tt0118799: ['Life Is Beautiful', 1997, 'movie'],
  tt0253474: ['The Pianist', 2002, 'movie'],
  tt0180093: ['Requiem for a Dream', 2000, 'movie'],
  tt0114814: ['The Usual Suspects', 1995, 'movie'],
  tt0080684: ['The Empire Strikes Back', 1980, 'movie'],
  tt0076759: ['Star Wars', 1977, 'movie'],
  tt0038650: ['Its a Wonderful Life', 1946, 'movie'],
  tt0112697: ['Aladdin', 1992, 'movie'],
  tt0107688: ['The Nightmare Before Christmas', 1993, 'movie'],
  tt0910970: ['WALL-E', 2008, 'movie'],
  tt0435761: ['Toy Story 3', 2010, 'movie'],
  tt2380307: ['Coco', 2017, 'movie'],
  tt0110357: ['The Lion King', 1994, 'movie'],

  tt0944947: ['Game of Thrones', 2011, 'series'],
  tt0903747: ['Breaking Bad', 2008, 'series'],
  tt0108778: ['Friends', 1994, 'series'],
  tt0386676: ['The Office', 2005, 'series'],
  tt0773262: ['Dexter', 2006, 'series'],
  tt1520211: ['The Walking Dead', 2010, 'series'],
  tt4574334: ['Stranger Things', 2016, 'series'],
  tt2467372: ['Brooklyn Nine-Nine', 2013, 'series'],
  tt0141842: ['The Sopranos', 1999, 'series'],
  tt0472954: ['Its Always Sunny in Philadelphia', 2005, 'series'],
  tt2861424: ['Rick and Morty', 2013, 'series'],
  tt0409591: ['Naruto', 2002, 'series'],
  tt0388629: ['One Piece', 1999, 'series'],
  tt12343534: ['Jujutsu Kaisen', 2020, 'series'],
  tt11126994: ['Attack on Titan', 2013, 'series']
};

FMX.ALL_IDS = Object.keys(FMX.SEED);
FMX.MOVIE_IDS = FMX.ALL_IDS.filter(function (id) { return FMX.SEED[id][2] === 'movie'; });
FMX.TV_IDS = FMX.ALL_IDS.filter(function (id) { return FMX.SEED[id][2] === 'series'; });

FMX.seedStub = function (id) {
  var s = FMX.SEED[id];
  if (!s) return null;
  return {
    imdbID: id, tmdbID: null, Title: s[0], Year: String(s[1]), Type: s[2],
    Poster: 'N/A', Backdrop: '', Plot: '', Genre: '', Runtime: '',
    imdbRating: '', imdbVotes: '', _seed: true
  };
};

FMX.seedDetail = function (id) {
  var stub = FMX.seedStub(id);
  if (!stub) return null;
  stub.Plot = 'Offline entry. Add a key to load the full synopsis.';
  return stub;
};

})(window.FMX = window.FMX || {});