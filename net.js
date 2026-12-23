// Запросы к открытым базам (без ключей). TVmaze: не больше 20 запросов за 10 секунд.
import {toShow, toEpisodes, premieres, films, filmIntro} from './core.js';
let slot = 0;
async function maze(path) {
  for (let i = 1; ; i++) {
    const t = Math.max(Date.now(), slot); slot = t + 520;
    await new Promise(r => setTimeout(r, t - Date.now()));
    let r;
    // Отдельные запросы иногда теряются: повторяем, а не показываем ошибку. Без сети — сразу выходим.
    try { r = await fetch('https://api.tvmaze.com' + path, {signal: AbortSignal.timeout(15000)}); }
    catch (e) { if (i < 3 && navigator.onLine !== false) { await new Promise(x => setTimeout(x, i * 1500)); continue; } throw e; }
    if (r.ok) return r.json();
    if (i < 4 && (r.status === 429 || r.status >= 500)) { await new Promise(x => setTimeout(x, i * 3000)); continue; }
    throw new Error('сервер ответил ' + r.status);
  }
}
export async function show(id) { const s = await maze(`/shows/${id}?embed=episodes`); return {show: toShow(s), episodes: toEpisodes(s)}; }
export async function find(q) { return (await maze('/search/shows?q=' + encodeURIComponent(q))).map(x => toShow(x.show)); }
export async function dayPremieres(key) {
  const a = await maze('/schedule/web?date=' + key), b = await maze(`/schedule?country=US&date=${key}`);
  return premieres([...a, ...b]);
}
const one = async u => { for (let i = 1; ; i++) { let r; try { r = await fetch(u, {signal: AbortSignal.timeout(25000)}); } catch (e) { if (i < 3 && navigator.onLine !== false) continue; throw e; } if (r.ok) return r.json(); if (i < 3 && (r.status === 429 && !u.includes('qlever') || r.status >= 500)) { await new Promise(x => setTimeout(x, i * 2500)); continue; } throw new Error('сервер ответил ' + r.status); } };
/** QLever — открытое зеркало Викиданных: быстрее официального сервера и без его лимитов. */
const PRE = 'PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX p: <http://www.wikidata.org/prop/> PREFIX psv: <http://www.wikidata.org/prop/statement/value/> PREFIX pq: <http://www.wikidata.org/prop/qualifier/> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> PREFIX schema: <http://schema.org/> PREFIX wikibase: <http://wikiba.se/ontology#> PREFIX xsd: <http://www.w3.org/2001/XMLSchema#> ';
const sparql = q => one('https://qlever.dev/api/wikidata?query=' + encodeURIComponent(PRE + q));
/** Каждое свойство — отдельная ветка UNION, строки «фильм, свойство, значение». С OPTIONAL сервер считает таблицы целиком и не отвечает за минуту, так — за секунду. */
const FACTS = {b: '?i wdt:P345 ?v', s: '?i wikibase:sitelinks ?v', ru: '?i @ru@rdfs:label ?v', en: '?i @en@rdfs:label ?v', ar: '?v schema:about ?i; schema:isPartOf <https://ru.wikipedia.org/>', ae: '?v schema:about ?i; schema:isPartOf <https://en.wikipedia.org/>', genre: '?i wdt:P136 ?g. ?g @en@rdfs:label ?v', dir: '?i wdt:P57 ?g. ?g @ru@rdfs:label ?v', lang: '?i wdt:P364 ?g. ?g @en@rdfs:label ?v', dur: '?i wdt:P2047 ?v', date: '?i p:P577 ?st. ?st psv:P577 ?x. ?x wikibase:timeValue ?v; wikibase:timePrecision ?pr. OPTIONAL{?st pq:P291 ?pl}'};
async function filmList(which, since) {
  const q = 'SELECT ?i ?k ?v ?pr ?pl WHERE { ' + Object.entries(FACTS).map(([k, x]) => `{ ${which} ${x} BIND("${k}" AS ?k) }`).join(' UNION ') + ' }';
  // Википедия под нагрузкой притормаживает — фильмы показываем и без части постеров.
  const l = films(await sparql(q), since); await Promise.race([posters(l), new Promise(x => setTimeout(x, 12000))]); return l;
}
/** Заметные премьеры кино между датами; повторный прокат старых фильмов отсеивается. */
export const filmPremieres = (from, to) => filmList(`{ SELECT DISTINCT ?i WHERE { ?i wdt:P31/wdt:P279* wd:Q11424; wdt:P577 ?d; wikibase:sitelinks ?n FILTER(?n >= 4 && ?d >= "${from}"^^xsd:date && ?d <= "${to}"^^xsd:date) } }`, String(+from.slice(0, 4) - 1));
/** Поиск фильма, которого нет в каталоге. */
export async function findFilms(q) {
  const p = new URLSearchParams({action: 'query', list: 'search', format: 'json', origin: '*', srlimit: 12, srsearch: q + ' haswbstatement:P345 haswbstatement:P31=Q11424|P31=Q202866|P31=Q506240|P31=Q24869'});
  const ids = (((await one('https://www.wikidata.org/w/api.php?' + p)).query || {}).search || []).map(x => x.title).filter(x => /^Q\d+$/.test(x));
  return ids.length ? filmList(`VALUES ?i {${ids.map(x => 'wd:' + x).join(' ')}}`) : [];
}
/** Постеры — картинка статьи Википедии; горизонтальный кадр постером не считаем. */
async function posters(list) {
  for (const [lang, key] of [['ru', 'w'], ['en', 'z']]) {
    const todo = list.filter(s => !s.u && s[key]);
    for (let i = 0; i < todo.length; i += 50) {
      const part = todo.slice(i, i + 50), p = new URLSearchParams({action: 'query', format: 'json', origin: '*', prop: 'pageimages', pilicense: 'any', pithumbsize: 330, pilimit: 50, redirects: 1, titles: part.map(s => s[key]).join('|')});
      let q; try { q = (await one(`https://${lang}.wikipedia.org/w/api.php?` + p)).query; } catch { continue; }
      const to = Object.fromEntries([...(q.normalized || []), ...(q.redirects || [])].map(x => [x.from, x.to])), pic = Object.fromEntries(Object.values(q.pages || {}).map(x => [x.title, x.thumbnail]));
      for (const s of part) { let t = s[key]; for (let n = 0; n < 3; n++) t = to[t] || t; const h = pic[t]; if (h && h.height > h.width * 1.1) s.u = h.source.split('?')[0]; }
    }
  }
  return list;
}
/** номер IMDb → [русское название, статья Википедии] */
export async function russian(ids) {
  ids = ids.filter(x => /^tt\d+$/.test(x)); if (!ids.length) return {};
  const q = `SELECT ?imdb ?ru ?art WHERE { VALUES ?imdb {${ids.map(x => `"${x}"`).join(' ')}} ?i wdt:P345 ?imdb. OPTIONAL{?i @ru@rdfs:label ?ru} OPTIONAL{?art schema:about ?i; schema:isPartOf <https://ru.wikipedia.org/>} }`;
  const j = await sparql(q);
  const out = Object.fromEntries(ids.map(x => [x, [null, null]]));
  for (const b of j.results.bindings) out[b.imdb.value] = [b.ru ? b.ru.value : null, b.art ? decodeURIComponent(b.art.value.split('/wiki/')[1]).replace(/_/g, ' ') : null];
  return out;
}
export async function intro(article, lang = 'ru', film = false) {
  const p = new URLSearchParams({action: 'query', prop: 'extracts', explaintext: 1, redirects: 1, format: 'json', origin: '*', titles: article}); if (!film) p.set('exintro', 1);
  const pages = ((await one(`https://${lang}.wikipedia.org/w/api.php?` + p)).query || {}).pages || {}, t = ((Object.values(pages)[0] || {}).extract || '').trim();
  return t ? film ? filmIntro(t) : t : null;
}
