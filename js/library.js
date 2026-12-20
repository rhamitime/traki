/* Looking exercises up: what they are, tips, videos, and search. */
import { EXERCISES, OWN_TIPS, BEST_TIPS, VARIATIONS, WORDS, ALSO, POPULAR, POPULAR_GUESS, VIDEOS } from './library-data.js';

/* people can name an exercise anything, even "constructor", so lookups never inherit names */
const map = o => Object.assign(Object.create(null), o);
const known = map(), best = map(), popular = map(), videos = map(), words = map(WORDS), also = map(ALSO);

for (const l of EXERCISES.split('\n')) {
  const [group, muscles, kind, b, t, names] = l.split('|');
  for (const n of names.split(',')) known[n] = { group, muscles: muscles.split(' '), kind, body: !!b && !/weighted/i.test(n), tips: t.split(';'), own: false };
}
const mustKnow = (n, what) => { if (!known[n]) throw Error(`${what} for unknown exercise ${n}`); return known[n]; };
for (const l of OWN_TIPS.split('\n')) { const [names, t] = l.split('|'); for (const n of names.split(',')) Object.assign(mustKnow(n, 'tips'), { tips: t.split(';'), own: true }); }
for (const l of BEST_TIPS.split('\n')) { const [n, t] = l.split('|'); best[n] = t.split(';'); }
for (const l of `${POPULAR},${POPULAR_GUESS}`.split(',')) { const i = l.lastIndexOf(' '), n = l.slice(0, i); mustKnow(n, 'popularity'); popular[n] = +l.slice(i + 1); }
for (const l of VIDEOS.split('\n')) { const [names, id, by] = l.split('|'); for (const n of names.split(',')) { mustKnow(n, 'video'); videos[n] = { id, by }; } }

const names = Object.keys(known);
const often = n => popular[n] || 0;

export const GROUPS = [...new Set(names.map(n => known[n].group))];
export const find = n => known[n];
export const video = n => videos[n];
export const exact = t => names.find(n => n.toLowerCase() == t.toLowerCase());
export const byGroup = g => names.filter(n => known[n].group == g).sort((a, b) => often(b) - often(a));

/* the last tip is what to avoid */
export function tips(n) {
  if (best[n]) return best[n];
  const d = known[n];
  if (!d) return null;
  const v = !d.own && /Chest|Back|Shoulders|Arms|Legs/.test(d.group) && VARIATIONS.find(([re]) => re.test(n));
  return v ? [v[1], ...d.tips] : d.tips;
}

/* ---- search ---- */
const cache = new Map();
const split = t => t.toLowerCase().replace(/[’']/g, '').split(/[^a-z0-9/]+/).filter(Boolean).flatMap(w => (words[w] || w).split(' '));
const wordsOf = n => cache.get(n) ?? cache.set(n, split(n)).get(n);
const single = x => x.length > 2 && /[^s]s$/.test(x) ? x.slice(0, -1) : x;
const start = x => x.length > 3 ? single(x) : x;
/* how many letters apart two words are */
function apart(a, b) {
  let p = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const q = [i];
    for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] != b[j - 1]));
    p = q;
  }
  return p;
}
/* 0 exact name, .1 every word fits the name or main muscle, .2 fits a secondary muscle, .3 needs a typo fixed, 1 no match */
function score(text, n) {
  const q = split(text), w = wordsOf(n), muscles = known[n]?.muscles ?? [];
  if (!q.length) return 1;
  if (q.map(single).join(' ') == w.map(single).join(' ')) return 0;
  let c = .1;
  for (const x of q) {
    if (w.some(y => y.startsWith(start(x))) || q.length > 1 && also[n]?.some(y => y.startsWith(x))) continue;
    const m = muscles.findIndex(y => y == x || x.length > 3 && y.startsWith(x));
    if (m >= 0) { if (m > 1) c = Math.max(c, .2); continue; }
    const room = x.length > 6 ? 2 : x.length > 3 ? 1 : 0;
    if (!room || !w.some(y => (y[0] == x[0] || x.length > 4) && Math.min(...apart(x, y)) <= room)) return 1;
    c = .3;
  }
  return c;
}
export const matches = (text, n) => score(text, n) < 1;

/* popular and short wins: every 8 letters beyond what was typed cost as much as being 10 times less popular */
function pull(text, n) {
  const named = split(text).every(x => wordsOf(n).some(y => y.startsWith(start(x))));
  return Math.log10(often(n) + 1) - (named ? Math.max(0, n.length - text.trim().length) / 8 : 0);
}
/* best kind of match first; typo guesses only when nothing fits as typed */
export function search(text, limit = 60) {
  if (text.trim().length < 2) return [];
  const a = names.map((n, i) => ({ n, i, c: score(text, n) })).filter(x => x.c < 1);
  const top = Math.min(...a.map(x => x.c));
  return a.filter(x => top >= .3 || x.c < .3).map(x => ({ ...x, p: pull(text, x.n) }))
    .sort((x, y) => x.c - y.c || y.p - x.p || x.n.length - y.n.length || x.i - y.i).slice(0, limit).map(x => x.n);
}

/* ---- names outside the library ---- */
const LIFTS = /curl|press|raise|lunge|squat|crunch|extension|pulldown|fly|shrug|thrust|deadlift|pushdown|face pull|(db|barbell|cable|seated|bent|t-?bar|arm)[ -]*row/i;
const GOES = /\b(run|jog|walk|hik|bik|cycl|swim|sprint|ruck|treadmill|rowing|rower|marathon|5k|10k|mile)/i;
const HOLDS = /plank|stretch|\bhold|\bhang\b|wall sit|pose|pigeon|split/i;
const TIMED = /yoga|rope jump|jump rope|skipping|ellipt|stair|hiit|box(ing)?\b|mobility|foam|warm|basketball|soccer|football|tennis|pilates|danc|sauna|cardio/i;
const BODY = /push.?up|pull.?up|chin.?up|\bdips?\b|sit.?up|burpee|mountain climber|jumping jack/i;

export function kindOf(n) {
  if (known[n]) return known[n].kind;
  if (LIFTS.test(n)) return 'sr';
  if (GOES.test(n)) return 'dist';
  if (HOLDS.test(n)) return 'hold';
  if (TIMED.test(n)) return 'time';
  const near = search(n, 1)[0];
  return near ? known[near].kind : 'sr';
}
export const isBodyweight = n => known[n] ? known[n].body : BODY.test(n);

/* a workout left unnamed is called after what is in it */
export function autoName(list) {
  const g = new Set(list.map(n => known[n]?.group).filter(Boolean));
  const push = g.has('Chest') || g.has('Shoulders'), pull = g.has('Back'), legs = g.has('Legs');
  return legs && (push || pull) ? 'Full body' : push && pull ? 'Upper' : push ? 'Push' : pull ? 'Pull' : legs ? 'Legs' : g.has('Arms') ? 'Arms' : g.has('Cardio') ? 'Cardio' : 'Workout';
}
