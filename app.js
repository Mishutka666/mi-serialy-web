import * as C from './core.js';
import * as Net from './net.js';
import * as Db from './db.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
let lib = C.emptyLib(), catalog = [], index = new Map(), names = {}, prem = [], details = new Map(), intros = new Map(), scrolls = {};
let busy = '', problem = '', advice = null, evening = null, pick = null, pool = null, found = [], route = '';
const ui = {mine: 'watching', kind: 'fresh', genre: '', lang: '', mood: 'any', length: 'any', ended: false, q: '', season: {}, past: false};
const TABS = [['today', 'Сегодня', 'M4 6h16v11H4zM9 21h6M9 3l3 3 3-3'], ['calendar', 'Календарь', 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4'], ['new', 'Новинки', 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9z'], ['mine', 'Мои', 'M5 4h14v17l-7-4-7 4z'], ['advice', 'Советы', 'M12 3l2.4 5.6L20 11l-5.6 2.4L12 19l-2.4-5.6L4 11l5.6-2.4z']];
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const entries = () => Object.values(lib.entries);
const showOf = id => (lib.entries[id] || {}).show || (details.get(id) || {}).show || index.get(id) || (prem.find(p => p.show.i === id) || {}).show || found.find(s => s.i === id);

// ---- Сохранение ----
async function save(mark = true) {
  if (mark) lib.dirty++;
  try { await Db.set('lib', lib); } catch (e) { problem = 'Отметки не сохранились на телефоне: ' + e.message; render(); }
}
function changed() { advice = evening = null; save(); render(); }

// ---- Сеть ----
async function named(shows) {
  const base = shows.map(s => C.over(s, index.get(s.i)));
  const need = [...new Set(base.filter(s => !s.r && !s.w && s.l !== 'Russian' && s.b).map(s => s.b))].filter(b => !names[b]);
  for (let i = 0; i < need.length; i += 100) { try { Object.assign(names, await Net.russian(need.slice(i, i + 100))); } catch { break; } }
  if (need.length) Db.set('names', names).catch(() => {});
  return base.map(s => { const n = names[s.b]; if (n) s = {...s, r: s.r ?? n[0], w: s.w ?? n[1]}; if (!s.r || s.r === s.n) delete s.r; if (!s.w) delete s.w; return s; });
}
async function load(id) {
  const r = await Net.show(id), [s] = await named([C.over(r.show, showOf(id))]);
  details.set(id, {show: s, episodes: r.episodes});
  const e = lib.entries[id]; if (e) { e.show = s; C.take(e, r.episodes, Date.now()); await save(false); }
}
const netError = e => { problem = navigator.onLine === false ? 'Нет интернета. Показано то, что уже загружено.' : 'Не удалось обновить: ' + (e.name === 'TimeoutError' ? 'сервер не отвечает' : e.message); };
let refreshing = false;
async function refresh(force) {
  if (refreshing) return; refreshing = true; problem = '';
  const now = Date.now(), old = entries().filter(e => !['hidden', 'dropped'].includes(e.status) && (force || !e.loaded || now - e.loaded > (e.show.s === 'Ended' ? 7 : .25) * C.DAY));
  let i = 0, lost = 0, row = 0, err;
  for (const e of old) {
    busy = `Мои сериалы: ${++i} из ${old.length}`; bar();
    try { await load(e.show.i); row = 0; } catch (x) { err = x; lost++; if (navigator.onLine === false || ++row === 3) break; }
    if (i % 5 === 0 && route !== 'new') render();
  }
  if (row === 3 || (lost && navigator.onLine === false)) netError(err);
  else if (lost) problem = `Не обновилось: ${C.plural(lost, 'сериал', 'сериала', 'сериалов')}. Попробую ещё раз при следующем открытии.`;
  busy = ''; refreshing = false; route === 'new' ? patchNew() : render();
}
const key = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
let premBusy = '', premAt = 0;
async function loadPrem() {
  if (premBusy || Date.now() - premAt < 6 * 3600000) return;
  premBusy = 'Новинки…';
  const cache = (await Db.get('prem').catch(() => null)) || {}, keep = {}, all = new Map(), order = new Map(), now = Date.now();
  const show = () => { prem = C.stable([...all.values()].map(p => ({...p, show: C.over(p.show, index.get(p.show.i))})), order); if (route === 'new') patchNew(); };
  const add = c => { for (const p of c.items) { const k = p.show.i + '-' + p.season, had = all.get(k); all.set(k, had ? {...p, show: C.over(p.show, had.show)} : p); } };
  const days = []; for (let n = -14; n <= 10; n++) days.push(n); days.sort((a, b) => Math.abs(a) - Math.abs(b));
  // Сначала всё сохранённое разом — по популярности, потом свежее добавляется ниже.
  const need = [];
  for (const n of days) { const t = now + n * C.DAY, k = key(t), c = cache[k]; if (c) { keep[k] = c; add(c); } if (!(c && (c.at > t + 2 * C.DAY || now - c.at < 20 * 3600000))) need.push(k); }
  if (all.size) show();
  let i = 0, row = 0, lost = 0;
  for (const k of need) {
    premBusy = `Новинки: день ${++i} из ${need.length}`; bar();
    try { const c = {at: now, items: await Net.dayPremieres(k)}; keep[k] = c; add(c); row = 0; }
    catch (e) { lost++; if (navigator.onLine === false || ++row === 3) { netError(e); break; } }
    if (i % 3 === 0) show();
  }
  Db.set('prem', keep).catch(() => {}); show();
  const ru = await named([...all.values()].map(p => p.show).filter(s => (s.v || 0) >= 30 || s.l === 'Russian')), by = new Map(ru.map(s => [s.i, s]));
  for (const p of all.values()) if (by.has(p.show.i)) p.show = by.get(p.show.i);
  Db.set('prem', keep).catch(() => {});
  premBusy = ''; if (!lost) premAt = now; show(); bar();
}
/** Дополняет открытую вкладку «Новинки», не перерисовывая постеры. */
function patchNew() {
  const g = $('#newgrid'), l = newList(); bar();
  if (!g || !l.length) return render();
  l.forEach((p, i) => {
    const el = g.children[i], html = newCard(p), id = p.show.i + '-' + p.season;
    if (!el) g.insertAdjacentHTML('beforeend', html);
    else if (el.dataset.k !== id) return;
    else { const t = el.querySelector('b'), name = C.title(p.show); if (t.textContent !== name) t.textContent = name; }
  });
  for (const [k, f] of [['genre', genres], ['lang', langs]]) { const s = $(`[data-ch=${k}]`); if (s && document.activeElement !== s) s.innerHTML = options(f(), ui[k]); }
}

// ---- Кусочки ----
const poster = s => s.u && s.u.startsWith('https://static.tvmaze.com/') ? `<img class="poster" src="${esc(s.u)}" alt="" loading="lazy" crossorigin="anonymous" width="210" height="295">` : `<div class="poster">${esc(C.title(s))}</div>`;
const card = (s, note) => { const e = lib.entries[s.i]; return `<a class="card" href="#/show/${s.i}">${poster(s)}<b>${esc(C.title(s))}</b><span>${[s.m && '★ ' + C.num(s.m), C.year(s), C.genresRu(s)[0]].filter(Boolean).map(esc).join(' · ')}</span>${e && route !== 'mine' ? `<span>${C.STATUS[e.status]}</span>` : ''}${note ? `<span>${esc(note)}</span>` : ''}</a>`; };
const grid = h => `<div class="grid">${h}</div>`;
const seg = (act, obj, cur) => `<div class="seg">${Object.entries(obj).map(([k, v]) => `<button data-act="${act}" data-v="${k}" aria-pressed="${k === cur}">${esc(v)}</button>`).join('')}</div>`;
const options = (o, cur) => o.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(t)}</option>`).join('');
const adviceRow = a => { const s = a.show; return `<div class="item top"><a href="#/show/${s.i}" aria-label="${esc(C.title(s))}">${poster(s)}</a><div class="txt"><b>${esc(C.title(s))}</b><div class="small">${esc(a.why)}</div><div class="small muted">${[s.m && '★ ' + C.num(s.m), C.year(s), C.statusRu(s), s.a && s.a + ' мин'].filter(Boolean).map(esc).join(' · ')}</div><div class="row"><button class="btn" data-act="set" data-id="${s.i}" data-v="wish">Хочу</button><button class="btn" data-act="set" data-id="${s.i}" data-v="done">Видел</button><button class="btn" data-act="set" data-id="${s.i}" data-v="hidden">Не то</button></div></div></div>`; };
function agenda(from, to) {
  const d = new Map();
  for (const e of entries()) if (['watching', 'wish', 'done'].includes(e.status)) for (const x of e.episodes) if (x.a != null && x.a >= from && x.a < to) { const k = C.midnight(x.a); if (!d.has(k)) d.set(k, []); d.get(k).push([e, x]); }
  return [...d].sort((a, b) => a[0] - b[0]);
}
const dayBlock = ([t, l]) => `<div class="day"><h3 class="${C.midnight(Date.now()) === t ? 'now' : ''}">${esc(C.day(t))}</h3>${l.map(([e, x]) => `<a href="#/show/${e.show.i}"><b>${esc(C.title(e.show))}</b>${x.n === 1 ? `<span class="tag">${x.s === 1 ? 'премьера' : 'новый сезон'}</span>` : ''}<span class="small muted">С${x.s}·Э${x.n}${e.watched.has(x.i) ? ' ✓' : ''}</span></a>`).join('')}</div>`;
const getAdvice = () => advice ||= C.advise(catalog, entries(), 60, s => C.moodFits(ui.mood, s) && C.lengthFits(ui.length, s.a) && (!ui.ended || s.s === 'Ended'));

const newBase = () => { const now = Date.now(); return prem.filter(p => (lib.entries[p.show.i] || {}).status !== 'hidden' && (ui.kind === 'soon' ? p.a > now : p.a <= now && (ui.kind === 'fresh') === (p.season === 1))); };
const newList = () => newBase().filter(p => (!ui.genre || p.show.g.includes(ui.genre)) && (!ui.lang || p.show.l === ui.lang)).slice(0, 200);
const newCard = p => card(p.show, (p.season > 1 ? `сезон ${p.season}, ` : '') + C.day(p.a)).replace('<a ', `<a data-k="${p.show.i}-${p.season}" `);
const uniq = (f, m) => [['', 'любой'], ...[...new Set(newBase().flatMap(f))].filter(Boolean).map(x => [x, m[x] || x]).sort((a, b) => a[1].localeCompare(b[1], 'ru'))];
const genres = () => uniq(p => p.show.g, C.GENRE), langs = () => uniq(p => [p.show.l], C.LANG);
const toMac = () => lib.dirty ? `<div class="item"><div class="txt"><b>Новые отметки ещё не на Mac</b><div class="small muted">«Сохранить в Файлы» → iCloud Drive → «MI Сериалы»</div></div><button class="btn main" data-act="export">Отправить</button></div>` : '';

// ---- Экраны ----
const screens = {
  today() {
    const now = Date.now(); let h = '';
    if (!entries().length) h += `<div class="item top"><div class="txt"><b>Есть отметки на Mac?</b><p class="small muted">Загрузите их, и всё появится здесь.</p><a class="btn main" href="#/sync">Загрузить с Mac</a></div></div>`;
    if (!lib.started && entries().filter(e => e.status !== 'hidden').length < 20) {
      pool ||= starter();
      h += `<h2>Что вам уже понравилось?</h2><p class="muted small">Отметьте 10–15 сериалов — по ним сразу появятся советы.</p><button class="btn" data-act="started">Готово</button>` + grid(pool.map(s => `<button class="card pick" data-act="like" data-id="${s.i}" aria-pressed="${!!lib.entries[s.i]}">${poster(s)}<b>${esc(C.title(s))}</b></button>`).join(''));
      return h;
    }
    h += toMac();
    const last = e => Math.max(0, ...e.episodes.filter(x => C.aired(x, now)).map(x => x.a));
    const ready = entries().filter(e => ['watching', 'done'].includes(e.status)).map(e => [e, C.next(e, now)]).filter(x => x[1]).sort((a, b) => last(b[0]) - last(a[0]));
    if (ready.length) h += '<h2>Можно смотреть</h2>' + ready.map(([e, x]) => `<div class="item"><a href="#/show/${e.show.i}" aria-label="${esc(C.title(e.show))}">${poster(e.show)}</a><div class="txt"><b>${esc(C.title(e.show))}</b><div class="small">С${x.s} · Э${x.n}${x.t ? ' — ' + esc(x.t) : ''}</div><div class="small muted">ждёт ${C.series(C.unseen(e, now))}${x.r ? ` · ${x.r} мин` : ''}</div></div><button class="check" data-act="ep" data-id="${e.show.i}" data-ep="${x.i}" aria-label="Посмотрел серию ${x.n}"><i>✓</i></button></div>`).join('');
    const soon = agenda(now, now + 8 * C.DAY); if (soon.length) h += '<h2>Скоро у вас</h2>' + soon.slice(0, 5).map(dayBlock).join('');
    h += '<h2>Три совета на вечер</h2>' + (evening ||= C.advise(catalog, entries(), 12).slice(0, 3)).map(adviceRow).join('');
    return h;
  },
  calendar() {
    const s = C.midnight(Date.now()), d = agenda(ui.past ? s - 14 * C.DAY : s, s + 400 * C.DAY);
    return `<label class="ck"><input type="checkbox" data-ch="past"${ui.past ? ' checked' : ''}> Прошедшие 2 недели</label>` + (d.length ? d.map(dayBlock).join('') : '<p class="muted">Дат пока нет: добавьте сериалы, которые смотрите, или подождите объявления новых серий.</p>');
  },
  new() {
    const l = newList();
    return `<p class="muted small">Вышло за две недели и выйдет в ближайшие десять дней.</p>` + seg('kind', {fresh: 'Новые сериалы', seasons: 'Новые сезоны', soon: 'Скоро'}, ui.kind) +
      `<div class="row"><label>Жанр <select data-ch="genre">${options(genres(), ui.genre)}</select></label><label>Язык <select data-ch="lang">${options(langs(), ui.lang)}</select></label></div>` +
      (l.length ? `<div class="grid" id="newgrid">${l.map(newCard).join('')}</div>` : `<p class="muted">${premBusy ? 'Загружаю новинки…' : problem ? '' : 'Под эти условия ничего не нашлось.'}</p>`);
  },
  mine() {
    const now = Date.now(), n = k => entries().filter(e => e.status === k), l = n(ui.mine).sort((a, b) => b.since - a.since);
    const note = e => { if (e.status === 'done' && e.stars) return 'ваша оценка: ' + C.STARS[e.stars - 1]; if (e.status !== 'watching' || !e.episodes.length) return ''; const u = C.unseen(e, now), f = C.upcoming(e, now)[0]; return u ? `осталось ${C.series(u)}` : f ? 'следующая — ' + C.day(f.a) : 'всё просмотрено'; };
    return toMac() + seg('mine', Object.fromEntries(Object.entries(C.STATUS).map(([k, v]) => [k, `${v} ${n(k).length}`])), ui.mine) + (l.length ? grid(l.map(e => card(e.show, note(e))).join('')) : '<p class="muted">Здесь пока пусто. Найдите сериал через поиск и отметьте его.</p>');
  },
  advice() {
    const l = getAdvice();
    return seg('mood', C.MOOD, ui.mood) + `<div class="row"><select data-ch="length" aria-label="Длина серии">${options(Object.entries(C.LENGTH), ui.length)}</select><label class="ck"><input type="checkbox" data-ch="ended"${ui.ended ? ' checked' : ''}> Завершённые</label></div><button class="btn main" data-act="dice">${pick ? 'Другой вариант' : 'Выбери за меня'}</button>` + (pick ? adviceRow(pick) : '') + grid(l.map(a => card(a.show, a.why)).join(''));
  },
  search() { return found.length ? grid(found.map(s => card(s)).join('')) : `<p class="muted">${ui.q.trim().length < 2 ? 'Введите название по-русски или в оригинале.' : searching ? 'Ищу…' : 'Ничего не нашлось. Попробуйте оригинальное название.'}</p>`; },
  sync() {
    return `<p>Отметки хранятся на этом телефоне. С Mac они сверяются через файл <b>отметки.json</b> в iCloud Drive, папка «MI Сериалы».</p>
      <h2>Перед поездкой</h2><p class="muted small">На Mac в приложении включите «Обмен с телефоном». Здесь нажмите «Загрузить» и выберите файл.</p><button class="btn main" data-act="import">Загрузить отметки</button>
      <h2>После поездки</h2><p class="muted small">Нажмите «Отправить на Mac», затем «Сохранить в Файлы» → iCloud Drive → «MI Сериалы». Можно заменить файл или сохранить рядом: Mac поймёт оба варианта.</p><button class="btn${lib.dirty ? ' main' : ''}" data-act="export">Отправить на Mac</button>
      <p class="small ${lib.dirty ? 'warn' : 'muted'}" style="margin-top:12px">${lib.dirty ? 'На телефоне есть отметки, которых ещё нет в файле.' : 'Новых отметок для Mac нет.'}</p>
      <p class="muted small">Ничего не затирается: у каждого сериала и серии побеждает более поздняя правка.</p>
      <h2>Обновление</h2><button class="btn" data-act="refresh">Проверить новые серии</button><p class="muted small" style="margin-top:16px">Данные: TVmaze (CC BY-SA), Викиданные, Википедия. MI Сериалы Web 0.2</p>`;
  },
  show(id) {
    const s = showOf(id), now = Date.now(); if (!s) return `<p class="muted">${problem ? '' : 'Загружаю…'}</p>`;
    const e = lib.entries[id], eps = e && e.episodes.length ? e.episodes : (details.get(id) || {}).episodes || [], t = intros.get(id), q = encodeURIComponent(C.title(s) + ' сериал'), nx = e && C.next(e, now);
    let h = `<div class="hero">${poster(s)}<div class="txt"><h2>${esc(C.title(s))}</h2>${s.r ? `<p class="muted small">${esc(s.n)}</p>` : ''}<p class="small">${[s.m && '★ ' + C.num(s.m), C.year(s), C.statusRu(s), s.a && s.a + ' мин', s.c, C.LANG[s.l] || s.l].filter(Boolean).map(esc).join(' · ')}</p><p class="small muted">${esc(C.genresRu(s).join(', '))}</p></div></div>
      <div class="row"><select data-ch="status" data-id="${id}" aria-label="Статус">${options([['', e ? 'Убрать из моих' : 'Добавить…'], ...Object.entries(C.STATUS)], e ? e.status : '')}</select><div class="stars" role="group" aria-label="Оценка">${C.STARS.map((n, i) => `<button data-act="star" data-id="${id}" data-v="${i + 1}" class="${e && e.stars > i ? 'on' : ''}" aria-label="${n}">${e && e.stars > i ? '★' : '☆'}</button>`).join('')}</div></div>
      <div class="links"><a class="btn" target="_blank" rel="noopener" href="https://vkvideo.ru/?q=${q}">VK Видео</a><a class="btn" target="_blank" rel="noopener" href="https://rutube.ru/search/?query=${q}">RUTUBE</a><a class="btn" target="_blank" rel="noopener" href="https://www.kinopoisk.ru/index.php?kp_query=${encodeURIComponent(C.title(s))}">Кинопоиск</a><button class="btn" data-act="copy" data-id="${id}">Скопировать</button></div>`;
    if (t || s.d) h += `<p class="desc">${esc(t || s.d)}</p>`; if (t && s.d) h += `<details><summary>О чём (на английском)</summary><p class="desc">${esc(s.d)}</p></details>`;
    if (!eps.length) return h + (details.has(id) || problem ? '' : '<p class="muted">Загружаю серии…</p>');
    const seasons = [...new Set(eps.map(x => x.s))], cur = ui.season[id] || (nx && nx.s) || seasons[seasons.length - 1], l = eps.filter(x => x.s === cur);
    h += `<h2>Серии</h2><p class="muted small">${e ? `просмотрено ${eps.filter(x => e.watched.has(x.i)).length} из ${C.airedCount(e, now)}` : 'Отметьте серию — сериал попадёт в «Смотрю»'}</p><div class="row"><select data-ch="season" data-id="${id}" aria-label="Сезон">${options(seasons.map(x => [x, 'Сезон ' + x]), cur)}</select>${l.some(x => C.aired(x, now)) ? `<button class="btn" data-act="season" data-id="${id}" data-v="${cur}">Посмотрел по этот сезон</button>` : ''}</div>`;
    return h + l.map(x => { const on = !!e && e.watched.has(x.i), out = C.aired(x, now); return `<div class="ep${out ? '' : ' off'}"><button class="check" data-act="ep" data-id="${id}" data-ep="${x.i}" aria-pressed="${on}"${out ? '' : ' disabled'} aria-label="${on ? 'Снять отметку' : 'Посмотрел'}: серия ${x.n}"><i>✓</i></button><div>${x.n}. ${esc(x.t || 'Серия ' + x.n)}<div class="small muted">${x.a ? esc(C.day(x.a)) : 'дата неизвестна'}</div></div></div>`; }).join('');
  }
};
function starter() {
  const known = catalog.filter(s => (s.m || 0) >= 7.8 && s.r && s.t !== 'Documentary').slice(0, 40), rus = catalog.filter(s => s.l === 'Russian' && s.m).slice(0, 10);
  rus.forEach((s, i) => known.splice(Math.min(known.length, 3 + i * 4), 0, s)); return known.filter(s => !lib.entries[s.i]);
}

// ---- Отрисовка ----
const parse = () => { const [, a, b] = (location.hash || '#/today').split('/'); return a === 'show' && /^\d+$/.test(b) ? ['show', +b] : [screens[a] && a !== 'show' ? a : 'today']; };
function bar() {
  const el = $('#busy'); if (el) { el.textContent = busy || (route === 'new' && premBusy) || problem; el.className = 'small ' + (!busy && problem ? 'warn' : 'muted'); }
}
function header([r]) {
  const back = `<button class="ib" data-act="back" aria-label="Назад">${icon('M15 5l-7 7 7 7')}</button>`;
  if (r === 'search') return back + `<input id="q" type="search" placeholder="Найти сериал" aria-label="Найти сериал" autocomplete="off" value="${esc(ui.q)}">`;
  if (r === 'show') return back + '<h1></h1>';
  if (r === 'sync') return back + '<h1>Обмен с Mac</h1>';
  return `<h1>${TABS.find(t => t[0] === r)[1]}</h1><a class="ib" href="#/search" aria-label="Поиск">${icon('M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM16 16l5 5')}</a><a class="ib${lib.dirty ? ' dot' : ''}" href="#/sync" aria-label="Обмен с Mac${lib.dirty ? ', есть новые отметки' : ''}">${icon('M7 4v13M3 13l4 4 4-4M17 20V7M13 11l4-4 4 4')}</a>`;
}
let last = '';
function render() {
  const p = parse(), id = p.join('/'), fresh = id !== last;
  if (fresh && last) scrolls[last] = scrollY;
  route = p[0];
  if (fresh || route !== 'search') $('#top').innerHTML = header(p);
  $('#tabs').innerHTML = TABS.map(([k, t, d]) => `<a href="#/${k}"${k === route ? ' aria-current="page"' : ''}>${icon(d)}${t}</a>`).join('');
  const y = scrollY;
  $('#main').innerHTML = '<p id="busy" class="small muted"></p>' + screens[route](p[1]);
  bar(); scrollTo(0, fresh ? (route === 'show' ? 0 : scrolls[id] || 0) : y);
  if (fresh) { last = id; if (route === 'search') $('#q').focus(); if (route === 'new') loadPrem(); if (route === 'show') openShow(p[1]); }
}
async function openShow(id) {
  try {
    if (!details.has(id) && !(lib.entries[id] || {}).loaded) { await load(id); if (last === 'show/' + id) render(); }
    const s = showOf(id); if (s && s.w && !intros.has(id)) { const t = await Net.intro(s.w); if (t) { intros.set(id, t); if (last === 'show/' + id) render(); } }
    if (s && !s.d && !details.has(id)) { await load(id); if (last === 'show/' + id) render(); }
  } catch (e) { netError(e); if (last === 'show/' + id) render(); }
}
let toastTimer;
function toast(text, label, act) {
  const t = $('#toast'); t.innerHTML = `<span>${esc(text)}</span>${label ? `<button>${esc(label)}</button>` : ''}`; t.hidden = false;
  if (label) t.querySelector('button').onclick = () => { t.hidden = true; act(); };
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.hidden = true, label ? 7000 : 3000);
}
const eps = id => (details.get(id) || {}).episodes;
function setStatus(id, st) { const s = showOf(id); if (!s) return; C.setStatus(lib, s, st, Date.now(), eps(id)); if (pick && pick.show.i === id) pick = null; changed(); if (st && !lib.entries[id].loaded) load(id).then(render, () => {}); }

const acts = {
  back() { history.length > 1 ? history.back() : location.hash = '#/today'; },
  set(d) {
    const id = +d.id, s = showOf(id), had = lib.entries[id] && structuredClone(lib.entries[id]); setStatus(id, d.v);
    toast(`«${C.title(s)}» — ${C.STATUS[d.v]}`, 'Отменить', () => { if (had) { had.t = Date.now(); lib.entries[id] = had; changed(); } else setStatus(id, null); });
  },
  like(d) { const id = +d.id; if (lib.entries[id]) C.setStatus(lib, showOf(id), null, Date.now()); else { C.setStatus(lib, showOf(id), 'done', Date.now()); lib.entries[id].stars = 5; } changed(); },
  started() { lib.started = true; changed(); scrollTo(0, 0); refresh(); },
  star(d) { const id = +d.id, n = +d.v; if (!lib.entries[id]) setStatus(id, 'done'); const e = lib.entries[id]; e.stars = e.stars === n ? null : n; e.t = Date.now(); changed(); },
  ep(d) {
    const id = +d.id, now = Date.now(); if (!lib.entries[id]) C.setStatus(lib, showOf(id), 'watching', now, eps(id));
    const e = lib.entries[id], x = e.episodes.find(x => x.i === +d.ep); if (!x) return;
    ui.season[id] = x.s; const on = !e.watched.has(x.i); C.put(e, x.i, on, now); if (e.status === 'wish') { e.status = 'watching'; e.t = now; }
    const gap = on && e.episodes.some(y => (y.s < x.s || (y.s === x.s && y.n < x.n)) && C.aired(y, now) && !e.watched.has(y.i));
    C.settle(e, now); changed();
    if (gap) toast('Отметить и все предыдущие?', 'Отметить', () => { C.through(e, x, Date.now()); C.settle(e, Date.now()); changed(); });
    else if (route === 'today') toast(`Серия ${x.n} отмечена`, 'Отменить', () => { C.put(e, x.i, false, Date.now()); if (e.status === 'done') { e.status = 'watching'; e.t = Date.now(); } changed(); });
  },
  season(d) { const id = +d.id, now = Date.now(); if (!lib.entries[id]) C.setStatus(lib, showOf(id), 'watching', now, eps(id)); const e = lib.entries[id], x = e.episodes.filter(x => x.s === +d.v && C.aired(x, now)).pop(); if (x) { C.through(e, x, now); if (e.status === 'wish') { e.status = 'watching'; e.t = now; } C.settle(e, now); ui.season[id] = +d.v; changed(); } },
  kind(d) { ui.kind = d.v; ui.genre = ui.lang = ''; render(); }, mine(d) { ui.mine = d.v; render(); },
  mood(d) { ui.mood = d.v; advice = pick = null; render(); },
  dice() { const wish = entries().filter(e => e.status === 'wish' && C.moodFits(ui.mood, e.show) && C.lengthFits(ui.length, e.show.a) && (!ui.ended || e.show.s === 'Ended')).map(e => ({show: e.show, why: 'вы сами отложили его в «Хочу»'})), l = [...wish, ...getAdvice().slice(0, 20)].filter(a => !pick || a.show.i !== pick.show.i); if (l.length) pick = l[Math.floor(Math.random() * l.length)]; render(); },
  async copy(d) { const s = showOf(+d.id); try { await navigator.clipboard.writeText([C.title(s), s.r && s.n, C.year(s)].filter(Boolean).join(' ') + '\n\n' + (intros.get(+d.id) || s.d || '')); toast('Название и описание скопированы'); } catch { toast('Не получилось. Выделите текст пальцем.'); } },
  import() { $('#file').click(); },
  async export() {
    const text = JSON.stringify(C.toExchange(lib, Date.now())), n = lib.dirty, file = new File([text], 'отметки.json', {type: 'application/json'});
    const done = () => { lib.dirty = Math.max(0, lib.dirty - n); lib.savedAt = Date.now(); save(false); render(); toast('Готово. Mac добавит отметки, когда откроете там MI Сериалы.'); };
    if (navigator.canShare && navigator.canShare({files: [file]})) { try { await navigator.share({files: [file]}); done(); } catch (e) { if (e.name !== 'AbortError') toast('Не удалось сохранить: ' + e.message); } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); done();
  },
  refresh() { location.hash = '#/today'; premAt = 0; refresh(true); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) acts[b.dataset.act](b.dataset); });
document.addEventListener('change', async e => {
  const t = e.target, k = t.dataset.ch;
  if (t.id === 'file') {
    const f = t.files[0]; t.value = ''; if (!f) return;
    try { const x = C.checkExchange(JSON.parse(await f.text())), n = Object.keys(x.entries).length; C.merge(lib, x); advice = evening = pool = null; await save(false); location.hash = '#/today'; render(); toast('Загружено: ' + C.plural(n, 'сериал', 'сериала', 'сериалов')); refresh(); }
    catch (err) { toast('Не загрузилось: ' + (err instanceof SyntaxError ? 'файл повреждён' : err.message)); }
    return;
  }
  if (!k) return;
  if (k === 'status') { const id = +t.dataset.id, had = lib.entries[id]; if (!t.value) { if (had) { setStatus(id, null); toast('Убран из ваших', 'Вернуть', () => { delete lib.removed[id]; lib.entries[id] = had; had.t = Date.now(); changed(); }); } } else setStatus(id, t.value); return; }
  if (k === 'season') ui.season[t.dataset.id] = +t.value; else ui[k] = t.type === 'checkbox' ? t.checked : t.value;
  if (k === 'length' || k === 'ended') advice = pick = null;
  render();
});
let searchTimer, searching = false;
document.addEventListener('input', e => {
  if (e.target.id !== 'q') return; const q = ui.q = e.target.value;
  clearTimeout(searchTimer); found = C.search(q, catalog); searching = q.trim().length >= 2; render();
  if (searching) searchTimer = setTimeout(async () => {
    try { const r = await Net.find(q.trim()); const more = await named(r.filter(s => !found.some(f => f.i === s.i))); if (ui.q === q) found = [...found, ...more]; } catch {}
    if (ui.q === q) { searching = false; if (route === 'search') render(); }
  }, 500);
});
addEventListener('hashchange', render);
document.addEventListener('error', e => { const t = e.target; if (t.classList && t.classList.contains('poster')) t.style.visibility = 'hidden'; }, true);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); refresh(); } });

(async () => {
  history.scrollRestoration = 'manual';
  try { lib = {...C.emptyLib(), ...(await Db.get('lib') || {})}; names = await Db.get('names') || {}; } catch (e) { problem = 'Хранилище браузера недоступно, отметки не сохранятся. Не открывайте в приватном окне.'; }
  try { catalog = await (await fetch('katalog.json')).json(); index = new Map(catalog.map(s => [s.i, s])); } catch { problem = 'Каталог не загрузился. Проверьте интернет и откройте снова.'; }
  render(); refresh();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  if ('serviceWorker' in navigator) {
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) toast('Вышла новая версия', 'Обновить', () => location.reload()); });
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
