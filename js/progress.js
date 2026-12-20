/* Which days were done or missed, and how much each lift has gained. */
import { addDays, weekday, weekStart } from './dates.js';
import { matches } from './library.js';
import { keyOf, workoutOn, plannedId } from './plan.js';
import { history, startOf } from './log.js';

const pad = n => String(n).padStart(2, '0');
/* first day of the month that is n months away, counting from January of year y */
const month = (y, m) => `${y + Math.floor(m / 12)}-${pad((m % 12 + 12) % 12 + 1)}-01`;

/* the calendar month, 3 months or year, some steps back; or everything */
export function range(kind, back, s, today) {
  const y = +today.slice(0, 4), m = +today.slice(5, 7) - 1, span = (a, b) => [month(y, a), addDays(month(y, b), -1)];
  if (kind == 'month') return span(m - back, m - back + 1);
  if (kind == 'quarter') return span(m - 2 - back * 3, m + 1 - back * 3);
  if (kind == 'year') return [`${y - back}-01-01`, `${y - back}-12-31`];
  return [s.startedOn ?? today, span(m, m + 1)[1]];
}

/* ---- days ---- */
/* the same workout was done that week, or is still planned later in it */
function madeUp(s, day) {
  const id = plannedId(s, day), from = weekStart(day);
  for (let i = 0; i < 7; i++) { const d = addDays(from, i); if (s.log[d]?.workout == id || d > day && plannedId(s, d) == id) return true; }
  return false;
}
export function status(s, day, today) {
  if (!s.startedOn || day < s.startedOn) return 'none';
  if (day > today) return workoutOn(s, day)?.items.length ? 'next' : 'rest';
  if (day == today) return s.log[day] || workoutOn(s, day)?.items.length ? 'today' : 'rest';
  if (s.log[day]) return 'done';
  return plannedId(s, day) == null || madeUp(s, day) ? 'rest' : 'miss';
}
/* the workout's name that day; '' when it is long gone */
export function nameOn(s, day) {
  if (s.log[day]) return s.log[day].name;
  const id = plannedId(s, day);
  return [...s.week, ...Object.values(s.removed)].find(w => w && w.id == id)?.name ?? '';
}
export function counts(s, [a, z], today) {
  let done = 0, missed = 0;
  for (let d = a < s.startedOn ? s.startedOn : a; d <= z && d <= today; d = addDays(d, 1)) {
    const t = status(s, d, today);
    if (t == 'done' || t == 'today' && s.log[d]) done++; else if (t == 'miss') missed++;
  }
  return { done, planned: done + missed, missed };
}

/* ---- lifts ---- */
const KEY = /^(.*)\|(dist|time|hold)$/s;
const round = n => Math.round(n * 10) / 10;

export function lifts(s, [a, z], { sort, text }, today) {
  const seen = new Map(), q = text.trim().toLowerCase();
  for (const w of s.week) for (const e of w?.items ?? []) {
    const key = keyOf(e), x = seen.get(key) ?? { key, name: e.name, kind: e.kind, inPlan: true, workouts: '' };
    x.workouts += '|' + w.name.toLowerCase(); seen.set(key, x);
  }
  const old = key => { if (!seen.has(key)) { const m = key.match(KEY), name = m ? m[1] : key; seen.set(key, { key, name, kind: m ? m[2] : 'sr', inPlan: false, workouts: '' }); } };
  for (const d of Object.keys(s.log).sort()) for (const e of s.log[d].entries) if (e.value != null) old(e.key);
  Object.keys(s.starts).forEach(old);

  const list = [...seen.values()].filter(x => !q || x.workouts.includes(q) || matches(q, x.name)).map(({ workouts, ...x }) => {
    const typed = s.starts[x.key], h = history(s, x.key), finding = x.kind == 'sr' && typed == null;
    /* the first of two "finding your start" workouts isn't part of the progress */
    const all = finding && h.length > 1 ? h.slice(1) : h, here = all.filter(p => p.on >= a && p.on <= z).map(p => p.value);
    const points = typed != null && s.startedOn && a <= s.startedOn ? [typed, ...here] : here;
    const first = points[0] ?? null, last = points.at(-1) ?? null, gain = points.length > 1 ? round(last - first) : null;
    const percent = gain == null ? null : first ? gain / first * 100 : gain > 0 ? 100 : 0;
    return { ...x, points, first, last, gain, percent, start: startOf(s, x.key), best: h.length || typed != null ? Math.max(typed ?? 0, ...h.map(p => p.value)) : null };
  });
  if (sort != 'plan') list.sort((x, y) => x.percent == null || y.percent == null ? (x.percent == null) - (y.percent == null) : sort == 'least' ? x.percent - y.percent : y.percent - x.percent);
  return list.sort((x, y) => y.inPlan - x.inPlan);
}
