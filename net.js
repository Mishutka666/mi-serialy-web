// Запросы к открытым базам (без ключей). TVmaze: не больше 20 запросов за 10 секунд.
import {toShow, toEpisodes, premieres} from './core.js';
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
/** номер IMDb → [русское название, статья Википедии] */
export async function russian(ids) {
  ids = ids.filter(x => /^tt\d+$/.test(x)); if (!ids.length) return {};
  const q = `SELECT ?imdb ?ru ?art WHERE { VALUES ?imdb {${ids.map(x => `"${x}"`).join(' ')}} ?i wdt:P345 ?imdb. OPTIONAL{?i rdfs:label ?ru FILTER(lang(?ru)="ru")} OPTIONAL{?art schema:about ?i; schema:isPartOf <https://ru.wikipedia.org/>} }`;
  const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), {signal: AbortSignal.timeout(25000)});
  if (!r.ok) throw new Error('Викиданные: ' + r.status);
  const out = Object.fromEntries(ids.map(x => [x, [null, null]]));
  for (const b of (await r.json()).results.bindings) out[b.imdb.value] = [b.ru ? b.ru.value : null, b.art ? decodeURIComponent(b.art.value.split('/wiki/')[1]).replace(/_/g, ' ') : null];
  return out;
}
export async function intro(article) {
  const p = new URLSearchParams({action: 'query', prop: 'extracts', exintro: 1, explaintext: 1, redirects: 1, format: 'json', origin: '*', titles: article});
  const r = await fetch('https://ru.wikipedia.org/w/api.php?' + p, {signal: AbortSignal.timeout(25000)});
  const pages = ((await r.json()).query || {}).pages || {};
  return ((Object.values(pages)[0] || {}).extract || '').trim() || null;
}
