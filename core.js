// Логика без сети и экрана — та же, что в «MI Сериалы/Src/Core.swift» и Exchange.swift. Менять в паре.
export const GENRE = {Action:'боевик',Adventure:'приключения',Anime:'аниме',Children:'детский',Comedy:'комедия',Crime:'криминал',DIY:'своими руками',Drama:'драма',Espionage:'шпионский',Family:'семейный',Fantasy:'фэнтези',Food:'еда',History:'история',Horror:'ужасы',Legal:'юридический',Medical:'медицина',Music:'музыка',Mystery:'детектив',Nature:'природа',Romance:'романтика','Science-Fiction':'фантастика',Sports:'спорт',Supernatural:'мистика',Thriller:'триллер',Travel:'путешествия',War:'военный',Western:'вестерн'};
export const LANG = {English:'английский',Russian:'русский',Korean:'корейский',Japanese:'японский',Spanish:'испанский',French:'французский',German:'немецкий',Turkish:'турецкий',Italian:'итальянский',Danish:'датский',Swedish:'шведский',Norwegian:'норвежский',Chinese:'китайский',Portuguese:'португальский',Polish:'польский',Ukrainian:'украинский',Hindi:'хинди',Dutch:'нидерландский',Hebrew:'иврит',Thai:'тайский',Arabic:'арабский',Finnish:'финский',Icelandic:'исландский',Czech:'чешский'};
export const STATUS = {watching:'Смотрю',wish:'Хочу',done:'Посмотрел',dropped:'Бросил',hidden:'Не интересно'};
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
  if (e.status === 'done' && !e.watched.size) markAll(e, e.since);
  e.loaded = now;
}
export function setStatus(lib, show, st, now, eps) {
  if (!st) { delete lib.entries[show.i]; lib.removed[show.i] = now; return null; }
  delete lib.removed[show.i];
  const e = lib.entries[show.i] || (lib.entries[show.i] = newEntry(show, st, now));
  if (!e.episodes.length && eps) take(e, eps, now);
  if (e.status !== st) e.since = now;
  e.status = st; e.t = now;
  if (st === 'done') markAll(e, now, now);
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
  return {format: 'mi-serialy', v: 1, saved: now, entries, removed: {...lib.removed}, started: !!lib.started};
}
const maxLog = l => Math.max(0, ...Object.values(l || {}));
export function checkExchange(x) {
  if (!x || x.format !== 'mi-serialy' || typeof x.entries !== 'object') throw new Error('это не файл отметок MI Сериалов');
  if (x.v > 1) throw new Error('файл от более новой версии — обновите страницу');
  for (const [id, i] of Object.entries(x.entries))
    if (!/^\d+$/.test(id) || !i.show || i.show.i !== +id || !STATUS[i.status] || !Array.isArray(i.watched) || !Array.isArray(i.show.g)) throw new Error('файл повреждён');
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
export const over = (fresh, old) => { if (!old) return fresh; const x = {...fresh}; for (const k of ['r', 'w', 'x', 'd', 'o', 'u']) if (x[k] == null && old[k] != null) x[k] = old[k]; return x; };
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
export const LENGTH = {any:'Любая длина',half:'До 35 минут',hour:'До часа'};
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
export const lengthFits = (l, m) => l === 'half' ? (m ?? 99) <= 35 : l === 'hour' ? (m ?? 99) <= 60 : true;
export const taste = e => e.stars ? [-1, -.6, .15, .7, 1][e.stars - 1] : {watching: .5, done: .4, wish: .25, dropped: -.6, hidden: -.3}[e.status];
const BIT = Object.fromEntries(Object.keys(GENRE).sort().map((g, i) => [g, 1 << i]));
const bits = n => { let c = 0; while (n) { n &= n - 1; c++; } return c; };
const vec = s => { const g = s.g.reduce((m, x) => m | (BIT[x] || 0), 0); return {g, gc: bits(g), x: s.x || [], k: new Set(s.x || []), l: s.l, c: s.c, t: s.t, y: +year(s) || null}; };
function sim(a, b) {
  const c = bits(a.g & b.g); let s = c ? .5 * c / Math.sqrt(a.gc * b.gc) : 0, k = 0;
  for (const w of a.x) if (b.k.has(w)) k++;
  s += Math.min(.3, k * .1);
  if (a.l === b.l) s += .07; if (a.c && a.c === b.c) s += .05; if (a.t === b.t) s += .04;
  if (a.y && b.y && Math.abs(a.y - b.y) <= 6) s += .04;
  return s;
}
export const similarity = (a, b) => sim(vec(a), vec(b));
const quality = s => { const w = (s.v || 0) / 100; return ((s.m ?? 6.5) - 7) * .13 * (.4 + .6 * w) + w * .12; };
function why(s, like) {
  if (!like) return s.m ? 'популярный, оценка ' + num(s.m) : 'сейчас популярен';
  const g = s.g.filter(x => like.g.includes(x)).slice(0, 2).map(x => GENRE[x] || x);
  return `похож на «${title(like)}»` + (g.length ? ': ' + g.join(', ') : '');
}
export function advise(catalog, entries, limit = 60, ok = () => true) {
  const known = new Set(entries.map(e => e.show.i)), all = [];
  const rated = entries.map(e => ({show: e.show, v: vec(e.show), t: taste(e)})), likes = rated.filter(x => x.t > 0), bad = rated.filter(x => x.t < 0);
  for (const s of catalog) {
    if (known.has(s.i) || s.s === 'In Development' || !ok(s)) continue;
    const v = vec(s), near = likes.map(l => ({sh: l.show, v: sim(v, l.v) * l.t})).sort((a, b) => b.v - a.v);
    let plus = 0; [.6, .25, .15].forEach((w, i) => { if (near[i]) plus += near[i].v * w; });
    let minus = 0; for (const b of bad) minus = Math.max(minus, sim(v, b.v) * -b.t);
    all.push({show: s, score: plus - .35 * minus + quality(s), like: near[0] && near[0].sh});
  }
  all.sort((a, b) => b.score - a.score || a.show.i - b.show.i);
  const used = {}, out = [], cap = likes.length < 4 ? limit : Math.max(2, Math.floor(limit / 4));
  for (const a of all) {
    if (a.like) { if ((used[a.like.i] || 0) >= cap) continue; used[a.like.i] = (used[a.like.i] || 0) + 1; }
    out.push({show: a.show, why: why(a.show, a.like)}); if (out.length === limit) break;
  }
  return out;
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
