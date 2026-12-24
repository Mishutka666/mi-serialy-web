// Логика без сети и экрана — та же, что в «MI Сериалы/Src/Core.swift» и Exchange.swift. Менять в паре.
export const GENRE = {Action:'боевик',Adventure:'приключения',Animation:'мультфильм',Biography:'биография',Documentary:'документальный',Anime:'аниме',Children:'детский',Comedy:'комедия',Crime:'криминал',DIY:'своими руками',Drama:'драма',Espionage:'шпионский',Family:'семейный',Fantasy:'фэнтези',Food:'еда',History:'история',Horror:'ужасы',Legal:'юридический',Medical:'медицина',Music:'музыка',Mystery:'детектив',Nature:'природа',Romance:'романтика','Science-Fiction':'фантастика',Sports:'спорт',Supernatural:'мистика',Thriller:'триллер',Travel:'путешествия',War:'военный',Western:'вестерн'};
export const LANG = {English:'английский',Russian:'русский',Korean:'корейский',Japanese:'японский',Spanish:'испанский',French:'французский',German:'немецкий',Turkish:'турецкий',Italian:'итальянский',Danish:'датский',Swedish:'шведский',Norwegian:'норвежский',Chinese:'китайский',Portuguese:'португальский',Polish:'польский',Ukrainian:'украинский',Hindi:'хинди',Dutch:'нидерландский',Hebrew:'иврит',Thai:'тайский',Arabic:'арабский',Finnish:'финский',Icelandic:'исландский',Czech:'чешский'};
/** Жанры Викиданных → наши: если подпись содержит кусочек. Та же таблица в Core.swift; её читает и Tools/filmy.py. */
export const KINO = {"Action":["action","martial arts","superhero","swashbuckler","kung fu","vigilante","buddy cop","ninja","samurai"],"Adventure":["adventure","pirate","treasure","survival","road movie"],"Animation":["animat","anime","cartoon"],"Biography":["biograph"],"Comedy":["comedy","parody","satir","slapstick","mockumentary"],"Crime":["crime","gangster","heist","noir","police","prison","vigilante","mafia"],"Documentary":["documentary"],"Drama":["drama","coming-of-age"],"Espionage":["spy"],"Family":["family","children"],"Fantasy":["fantasy","fairy tale","sword and sorcery"],"History":["histor","medieval","sword-and-sandal","period"],"Horror":["horror","slasher","vampire","zombie","monster","ghost","splatter","werewolf","kaiju","giallo"],"Legal":["trial"],"Music":["music","concert","dance film"],"Mystery":["mystery","detective","giallo"],"Romance":["romance","romantic"],"Science-Fiction":["science fiction","dystopian","cyberpunk","apocalyptic","time-travel","alien","robot"],"Sports":["sport","boxing","football","basketball","baseball"],"Supernatural":["supernatural","ghost","vampire"],"Thriller":["thriller","suspense","neo-noir"],"War":["war film","partisan"],"Western":["western"]};
export const STATUS = {watching:'Смотрю',wish:'Хочу',maybe:'Возможно',done:'Посмотрел',again:'Пересмотреть',dropped:'Бросил',hidden:'Не интересно'};
/** «Возможно» — отложено, как «Хочу», но слабее; «Пересмотреть» — уже видел, как «Посмотрел». */
export const later = st => st === 'wish' || st === 'maybe', seenIt = st => st === 'done' || st === 'again';
export const STARS = ['не то','слабо','нормально','хорошо','в точку'];
export const DAY = 86400000;
export const title = s => s.r || s.n;
export const year = s => (s.p || '').slice(0, 4);
export const genresRu = s => (s.g || []).map(g => GENRE[g] || g);
export const statusRu = s => ({Ended:'завершён',Running:'выходит','To Be Determined':'продолжение не объявлено','In Development':'в разработке'})[s.s] || '';
export const num = r => r.toFixed(1).replace('.', ',');
export function plural(n, a, b, c) { const x = n % 10, y = n % 100; return n + ' ' + (x === 1 && y !== 11 ? a : x >= 2 && x <= 4 && !(y >= 12 && y <= 14) ? b : c); }
export const series = n => plural(n, 'серия', 'серии', 'серий');
export const midnight = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export function day(t, now = Date.now()) {
  const n = Math.round((midnight(t) - midnight(now)) / DAY);
  if (n === 0) return 'сегодня'; if (n === 1) return 'завтра'; if (n === -1) return 'вчера';
  const d = new Date(t), same = d.getFullYear() === new Date(now).getFullYear();
  return d.toLocaleDateString('ru-RU', same ? {weekday: 'short', day: 'numeric', month: 'long'} : {day: 'numeric', month: 'long', year: 'numeric'}).replace(' г.', '');
}

// ---- Библиотека ----
export const isFilm = s => s.i < 0;
/** Всё / сериалы / фильмы: один переключатель на все вкладки. */
export const KIND = {all: 'Всё', shows: 'Сериалы', films: 'Фильмы'};
export const kindFits = (k, s) => k === 'all' || isFilm(s) === (k === 'films');
export const FILM_STATUS = ['wish', 'maybe', 'done', 'again', 'hidden'];
/** Дата премьеры фильма, если известна до дня. */
export const release = s => isFilm(s) && (s.p || '').length === 10 ? stamp(null, s.p) : null;
/** Для календаря: серии сериала или премьера отложенного фильма. */
export const dated = e => !isFilm(e.show) ? e.episodes : later(e.status) && release(e.show) ? [{i: e.show.i, s: 1, n: 1, t: '', a: release(e.show)}] : [];
export const emptyLib = () => ({version: 1, entries: {}, removed: {}, started: false, dirty: 0, savedAt: 0});
export const newEntry = (show, status, now) => ({show, status, stars: null, since: now, t: now, watched: new Set(), log: {}, episodes: [], loaded: 0});
export const aired = (ep, now) => ep.a != null && ep.a <= now;
export const next = (e, now) => e.episodes.find(x => !e.watched.has(x.i) && aired(x, now));
export const unseen = (e, now) => e.episodes.filter(x => !e.watched.has(x.i) && aired(x, now)).length;
export const airedCount = (e, now) => e.episodes.filter(x => aired(x, now)).length;
export const upcoming = (e, now) => e.episodes.filter(x => x.a != null && x.a > now);
export function put(e, id, on, at) {
  if (e.watched.has(id) === on) return;
  if (on) e.watched.add(id); else e.watched.delete(id);
  if (at) e.log[id] = at;
}
export function markAll(e, upTo, at) { for (const x of e.episodes) if (aired(x, upTo)) put(e, x.i, true, at); }
export function through(e, ep, now) { for (const x of e.episodes) if ((x.s < ep.s || (x.s === ep.s && x.n <= ep.n)) && aired(x, now)) put(e, x.i, true, now); }
export function take(e, eps, now) {
  e.episodes = [...eps].sort((a, b) => a.s - b.s || a.n - b.n);
  if (seenIt(e.status) && !e.watched.size) markAll(e, e.since);
  e.loaded = now;
}
export function setStatus(lib, show, st, now, eps) {
  if (!st) { delete lib.entries[show.i]; lib.removed[show.i] = now; return null; }
  delete lib.removed[show.i];
  const e = lib.entries[show.i] || (lib.entries[show.i] = newEntry(show, st, now));
  if (!e.episodes.length && eps) take(e, eps, now);
  if (e.status !== st) e.since = now;
  e.status = st; e.t = now;
  if (st === 'done' || (st === 'again' && !e.watched.size)) markAll(e, now, now);
  return e;
}
/** Завершённый сериал досмотрен — уходит в «Посмотрел». */
export function settle(e, now) {
  if (e.status === 'watching' && e.show.s === 'Ended' && e.episodes.length && unseen(e, now) === 0) { e.status = 'done'; e.since = e.t = now; return true; }
  return false;
}

// ---- Файл обмена с Mac ----
export function toExchange(lib, now) {
  const entries = {};
  for (const [id, e] of Object.entries(lib.entries)) {
    const show = {...e.show}; delete show.d;
    const x = {show, status: e.status, since: e.since, t: e.t, watched: [...e.watched].sort((a, b) => a - b), log: {...e.log}};
    if (e.stars) x.stars = e.stars;
    entries[id] = x;
  }
  // Новые списки старая версия не поймёт — пусть скажет «обновите», а не «файл повреждён».
  const v = Object.values(entries).some(e => e.status === 'maybe' || e.status === 'again') ? 2 : 1;
  return {format: 'mi-serialy', v, saved: now, entries, removed: {...lib.removed}, started: !!lib.started};
}
const maxLog = l => Math.max(0, ...Object.values(l || {}));
export function checkExchange(x) {
  if (!x || x.format !== 'mi-serialy' || typeof x.entries !== 'object') throw new Error('это не файл отметок MI Сериалов');
  if (x.v > 2) throw new Error('файл от более новой версии — обновите страницу');
  for (const [id, i] of Object.entries(x.entries))
    if (!/^-?\d+$/.test(id) || !i.show || i.show.i !== +id || !STATUS[i.status] || !Array.isArray(i.watched) || !Array.isArray(i.show.g)) throw new Error('файл повреждён');
  return x;
}
export function merge(lib, x) {
  for (const [id, i] of Object.entries(x.entries)) {
    const log = i.log || {};
    if (lib.removed[id] && lib.removed[id] >= Math.max(i.t, maxLog(log))) continue;
    const e = lib.entries[id];
    if (!e) {
      lib.entries[id] = {...newEntry(i.show, i.status, i.since), stars: i.stars || null, t: i.t, watched: new Set(i.watched), log: {...log}};
      delete lib.removed[id]; continue;
    }
    if (i.t > e.t || (i.t === e.t && i.status > e.status)) { e.status = i.status; e.stars = i.stars || null; e.since = i.since; e.t = i.t; }
    const theirs = new Set(i.watched);
    for (const ep of new Set([...e.watched, ...theirs])) {
      const a = e.log[ep] || 0, b = log[ep] || 0;
      if (a === b ? true : a > b ? e.watched.has(ep) : theirs.has(ep)) e.watched.add(ep); else e.watched.delete(ep);
    }
    for (const [k, v] of Object.entries(log)) e.log[k] = Math.max(e.log[k] || 0, v);
  }
  for (const [id, r] of Object.entries(x.removed || {})) {
    const e = lib.entries[id];
    if (e) { if (r < Math.max(e.t, maxLog(e.log))) continue; delete lib.entries[id]; }
    lib.removed[id] = Math.max(lib.removed[id] || 0, r);
  }
  if (x.started) lib.started = true;
}

// ---- Разбор TVmaze ----
export function clean(h) {
  if (!h) return null;
  const s = h.replace(/<\/p>\s*<p>/g, '\n\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();
  return s || null;
}
export function toShow(s) {
  const c = s.webChannel || s.network || {};
  const x = {i: s.id, n: s.name, t: s.type, l: s.language, g: s.genres || [], s: s.status, p: s.premiered, e: s.ended, c: c.name, k: c.country && c.country.code, m: s.rating && s.rating.average, v: s.weight, b: s.externals && s.externals.imdb, u: s.image && s.image.medium, a: s.averageRuntime || s.runtime, d: clean(s.summary), o: s.officialSite};
  for (const k in x) if (x[k] == null) delete x[k];
  return x;
}
/** Свежее поверх старого: русское название и ключевые слова не теряются. */
export const over = (fresh, old) => { if (!old) return fresh; const x = {...fresh}; for (const k of isFilm(fresh) ? ['r', 'w', 'z', 'x', 'd', 'u', 'm', 'a', 'c', 'l'] : ['r', 'w', 'x', 'd', 'o', 'u']) if (x[k] == null && old[k] != null) x[k] = old[k]; if (isFilm(x)) { x.v = Math.max(x.v || 0, old.v || 0); if (!x.g.length) x.g = old.g; } return x; };
export const stamp = (a, d) => { if (a) { const t = Date.parse(a); if (!isNaN(t)) return t; } return d ? Date.parse(d + 'T12:00:00Z') : null; };
export const toEpisodes = s => ((s._embedded || {}).episodes || []).filter(e => e.season != null && e.number != null).map(e => ({i: e.id, s: e.season, n: e.number, t: e.name || '', a: stamp(e.airstamp, e.airdate), r: e.runtime || null}));
export function premieres(list) {
  const out = {};
  for (const e of list) {
    const s = e.show || (e._embedded || {}).show, a = stamp(e.airstamp, e.airdate);
    if (e.number !== 1 || !(e.season < 100) || !s || a == null) continue;
    if (!['Scripted', 'Animation', 'Documentary'].includes(s.type) || (s.genres || []).includes('Adult')) continue;
    const show = toShow(s); delete show.d;
    out[s.id + '-' + e.season] = {show, season: e.season, a};
  }
  return Object.values(out);
}

/** Порядок новинок: уже показанное стоит на месте, новое — ниже (внутри порции — по популярности). */
export function stable(items, order) {
  const id = p => p.show.i + '-' + p.season;
  items.filter(p => !order.has(id(p))).sort((a, b) => (b.show.v || 0) - (a.show.v || 0) || a.show.i - b.show.i).forEach(p => order.set(id(p), order.size));
  return [...items].sort((a, b) => order.get(id(a)) - order.get(id(b)));
}

// ---- Советы ----
export const MOOD = {any:'Любое',light:'Лёгкое',tense:'Напряжённое',deep:'Подумать',wonder:'Другие миры'};
export const LENGTH = {any:'Любая длина',half:'До 35 минут',hour:'До часа',film:'До полутора часов',two:'До двух часов'};
const has = (s, l) => l.some(g => s.g.includes(g));
export function moodFits(m, s) {
  switch (m) {
    case 'light': return has(s, ['Comedy', 'Romance', 'Family', 'Music', 'Food']) && !has(s, ['Horror', 'Thriller', 'War']);
    case 'tense': return has(s, ['Thriller', 'Crime', 'Horror', 'Espionage', 'Action']);
    case 'deep': return has(s, ['Drama', 'History', 'Mystery', 'War']) && !s.g.includes('Comedy');
    case 'wonder': return has(s, ['Science-Fiction', 'Fantasy', 'Supernatural']);
    default: return true;
  }
}
export const lengthFits = (l, m) => l === 'half' ? (m ?? 99) <= 35 : l === 'hour' ? (m ?? 99) <= 60 : l === 'film' ? (m ?? 999) <= 95 : l === 'two' ? (m ?? 999) <= 125 : true;
export const taste = e => e.stars ? [-1, -.6, .15, .7, 1][e.stars - 1] : {watching: .5, done: isFilm(e.show) ? .15 : .4, wish: .25, maybe: .1, again: .5, dropped: -.6, hidden: -.3}[e.status];
const BIT = Object.fromEntries(Object.keys(GENRE).sort().map((g, i) => [g, 1 << i]));
const bits = n => { let c = 0; while (n) { n &= n - 1; c++; } return c; };
const vecs = new WeakMap();
const vec = s => {
  let v = vecs.get(s); if (v) return v;
  const g = s.g.reduce((m, x) => m | (BIT[x] || 0), 0);
  v = {g, inv: g ? 1 / Math.sqrt(bits(g)) : 0, k: [...new Set(s.x || [])], l: s.l, c: s.c, t: s.t, y: +year(s) || 0}; vecs.set(s, v); return v;
};
function sim(a, b, k) {
  const g = a.g & b.g; let s = g ? .5 * bits(g) * a.inv * b.inv : 0;
  s += Math.min(.3, k * .1);
  if (a.l === b.l) s += .07; if (a.c && a.c === b.c) s += .05; if (a.t === b.t) s += .04;
  if (a.y && b.y && Math.abs(a.y - b.y) <= 6) s += .04;
  return s;
}
export const similarity = (a, b) => { const x = vec(a), y = vec(b); return sim(x, y, x.k.filter(k => y.k.includes(k)).length); };
// У фильмов на IMDb оценки в среднем ниже, чем у сериалов на TVmaze.
const quality = s => { const w = (s.v || 0) / 100, mid = isFilm(s) ? 6.6 : 7; return ((s.m ?? 6.5) - mid) * .13 * (.4 + .6 * w) + w * .12; };
function why(s, like) {
  if (!like) return s.m ? 'популярный, оценка ' + num(s.m) : 'сейчас популярен';
  const g = s.g.filter(x => like.g.includes(x)).slice(0, 2).map(x => GENRE[x] || x);
  return `похож на «${title(like)}»` + (g.length ? ': ' + g.join(', ') : '');
}
export function advise(catalog, entries, limit = 60, ok = () => true, today = '9999') {
  const known = new Set(entries.map(e => e.show.i)), all = [[], []];
  const rated = entries.map(e => ({show: e.show, v: vec(e.show), t: taste(e)})), likes = rated.filter(x => x.t > 0).length;
  // Ключевое слово → у кого из отмеченных оно есть.
  const by = new Map(), common = new Array(rated.length).fill(0);
  rated.forEach((x, i) => { for (const k of x.v.k) by.has(k) ? by.get(k).push(i) : by.set(k, [i]); });
  for (const s of catalog) {
    if (known.has(s.i) || s.s === 'In Development' || (isFilm(s) && (s.p || '') > today) || !ok(s)) continue;
    const v = vec(s); let a = 0, b = 0, c = 0, top = -1, minus = 0;
    for (const k of v.k) for (const i of by.get(k) || []) common[i]++;
    for (let i = 0; i < rated.length; i++) {
      const t = rated[i].t, x = sim(v, rated[i].v, common[i]) * t;
      if (t < 0) minus = Math.max(minus, -x); else if (x > a) { c = b; b = a; a = x; top = i; } else if (x > b) { c = b; b = x; } else if (x > c) c = x;
    }
    for (const k of v.k) for (const i of by.get(k) || []) common[i] = 0;
    all[+isFilm(s)].push({show: s, score: .6 * a + .25 * b + .15 * c - .35 * minus + quality(s), like: top});
  }
  for (const l of all) l.sort((a, b) => b.score - a.score || a.show.i - b.show.i);
  // Не больше четверти «потому что понравился X»; во «Всё» фильмов и сериалов — каждого не больше двух третей.
  const used = {}, out = [], at = [0, 0], got = [0, 0], cap = likes < 4 ? limit : Math.max(2, Math.floor(limit / 4));
  while (out.length < limit) {
    for (const n of [0, 1]) while (at[n] < all[n].length && all[n][at[n]].like >= 0 && (used[all[n][at[n]].like] || 0) >= cap) at[n]++;
    const h = [all[0][at[0]], all[1][at[1]]]; if (!h[0] && !h[1]) break;
    let n = !h[0] ? 1 : !h[1] ? 0 : +(h[1].score > h[0].score);
    if (h[1 - n] && got[n] >= 2 * (got[1 - n] + 1)) n = 1 - n;
    const x = h[n]; at[n]++; got[n]++; if (x.like >= 0) used[x.like] = (used[x.like] || 0) + 1;
    out.push({show: x.show, why: why(x.show, x.like >= 0 ? rated[x.like].show : null)});
  }
  return out;
}

// ---- Фильмы из Викиданных (правила — те же, что Kino в Core.swift) ----
export const kinoGenres = labels => Object.keys(KINO).filter(g => KINO[g].some(w => labels.some(l => l.includes(w))));
const article = u => u ? decodeURIComponent(u.split('/wiki/')[1]).replace(/_/g, ' ') : null;
/** Россия → США → Великобритания → без страны → самая ранняя; только точная до дня. */
export function kinoDate(raw) {
  const d = raw.split('|').map(x => x.split('/')).filter(x => x.length === 3 && x[1] === '11');
  for (const c of ['Q159', 'Q30', 'Q145', '']) { const x = d.filter(y => y[2] === c).map(y => y[0]).sort()[0]; if (x) return x; }
  return d.map(x => x[0]).sort()[0] || null;
}
/** since — год: всё, что впервые вышло раньше, — повторный прокат, не премьера. */
export function films(json, since = '') {
  const out = {}, facts = new Map();
  for (const b of json.results.bindings) {
    const x = k => b[k] && b[k].value || '', i = x('i'), k = x('k'), v = x('v'); if (!i || !k || !v) continue;
    if (!facts.has(i)) facts.set(i, {}); const f = facts.get(i);
    (f[k] ||= new Set()).add(k === 'date' ? [v.slice(0, 10), x('pr'), x('pl').split('/').pop()].join('/') : v);
  }
  for (const f of facts.values()) {
    const l = k => [...f[k] || []].sort(), v = k => l(k)[0] || null, tt = v('b') || '', n = /^tt\d+$/.test(tt) ? +tt.slice(2) : 0, name = v('en') || v('ru');
    const g = l('genre').map(x => x.toLowerCase()); if (!n || !name || (v('date') || '9') < since || g.some(x => x.includes('pornographic'))) continue;
    const dir = l('dir').slice(0, 2), lang = l('lang'), w = article(v('ar')), a = Math.max(0, ...l('dur').map(Number));
    const s = {i: -n, n: name, r: v('ru') === name ? null : v('ru'), w, z: w ? null : article(v('ae')), t: 'Film', l: lang.includes('English') ? 'English' : lang[0], g: kinoGenres(g).slice(0, 5),
      p: kinoDate(l('date').join('|')) || (v('date') || '').slice(0, 4) || null, c: dir.join(', ') || null, v: Math.max(1, Math.min(100, Math.round(50 * Math.log10(Math.max(1, +v('s') || 1))))), b: tt, a: a >= 20 && a <= 900 ? Math.round(a) : null, x: dir.length ? [dir[0]] : null};
    for (const k in s) if (s[k] == null) delete s[k];
    out[n] = s;
  }
  return Object.values(out).sort((a, b) => b.v - a.v || b.i - a.i);
}
/** Вступление статьи и завязка — первый абзац «Сюжета», без пересказа до конца. */
export function filmIntro(text) {
  const lead = text.split('\n==')[0].trim(), m = text.match(/\n==+ *(?:Сюжет|Содержание|Plot|Premise|Synopsis) *==+\n+([^\n=][^\n]*)/); let plot = m ? m[1] : '';
  if (plot.length > 500) { const c = plot.slice(0, 500), e = c.lastIndexOf('. '); plot = (e > 0 ? c.slice(0, e + 1) : c) + ' …'; }
  return [lead, plot].filter(Boolean).join('\n\n') || null;
}

// ---- Статистика (как Stats в Core.swift) ----
export function stats(all, kind = 'all') {
  const e = all.filter(x => kindFits(kind, x.show)), seen = e.filter(x => ['watching', 'done', 'again', 'dropped'].includes(x.status));
  const r = {films: 0, shows: 0, episodes: 0, minutes: 0, wish: e.filter(x => x.status === 'wish').length};
  for (const x of seen) {
    if (isFilm(x.show)) { r.films++; r.minutes += x.show.a ?? 105; continue; }
    r.shows++; r.episodes += x.watched.size; const len = new Map(x.episodes.map(y => [y.i, y.r]));
    for (const id of x.watched) r.minutes += len.get(id) ?? x.show.a ?? 45;
  }
  r.hours = Math.round(r.minutes / 60);
  const avg = l => { const s = l.filter(x => x.stars).map(x => x.stars); return s.length < 2 ? '' : '★ ' + num(s.reduce((a, b) => a + b) / s.length); };
  const group = f => { const d = new Map(); for (const x of seen) for (const k of new Set(f(x))) d.has(k) ? d.get(k).push(x) : d.set(k, [x]); return [...d].map(([name, l]) => ({name, n: l.length, note: avg(l)})); };
  const top = (a, b) => b.n - a.n || a.name.localeCompare(b.name, 'ru');
  r.genres = group(x => x.show.g).map(b => ({...b, name: GENRE[b.name] || b.name})).sort(top).slice(0, 10);
  r.years = group(x => +year(x.show) ? [Math.floor(+year(x.show) / 10) * 10 + '-е'] : []).sort((a, b) => a.name < b.name ? 1 : -1);
  r.people = group(x => isFilm(x.show) ? (x.show.c || '').split(', ').filter(Boolean) : []).filter(b => b.n > 1).sort(top).slice(0, 8);
  const rated = seen.filter(x => x.stars);
  r.stars = [5, 4, 3, 2, 1].map(n => ({name: '★'.repeat(n), n: rated.filter(x => x.stars === n).length, note: ''}));
  const g = rated.filter(x => x.show.m).map(x => ({show: x.show, mine: x.stars * 2, theirs: x.show.m})), sum = k => g.reduce((a, x) => a + x[k], 0) / (g.length || 1);
  r.rated = g.length; r.mine = sum('mine'); r.theirs = sum('theirs');
  const far = z => g.filter(x => z * (x.mine - x.theirs) >= 1.5).sort((a, b) => z * (b.mine - b.theirs - a.mine + a.theirs) || b.show.i - a.show.i).slice(0, 5);
  r.above = far(1); r.below = far(-1);
  return r;
}

export const norm = s => s.toLowerCase().replace(/ё/g, 'е').normalize('NFD').replace(/(?<=[a-z])[\u0300-\u036f]/g, '').normalize('NFC');
export function search(q, shows) {
  q = norm(q.trim()); if (q.length < 2) return [];
  const r = [];
  for (const s of shows) {
    let best = 0;
    for (const t of [s.n, s.r]) if (t) { const x = norm(t); best = Math.max(best, x === q ? 3 : x.startsWith(q) ? 2 : x.includes(q) ? 1 : 0); }
    if (best) r.push([best, s.v || 0, s]);
  }
  return r.sort((a, b) => b[0] - a[0] || b[1] - a[1]).slice(0, 40).map(x => x[2]);
}
