/* What was done, day by day. Starts, current weights and history are all read from here. */
import { KINDS } from './measure.js';
import { isBodyweight, autoName } from './library.js';
import { keyOf, workoutOn, startNow } from './plan.js';

const entryOf = (s, ex, day) => s.log[day]?.entries.find(e => e.ex == ex.id && e.key == keyOf(ex));
export const isDone = (s, ex, day) => !!entryOf(s, ex, day);

/* oldest first, one per day. Twice in a day: the higher one counts */
export function history(s, key) {
  return Object.keys(s.log).sort().flatMap(on => {
    const all = s.log[on].entries.filter(e => e.key == key && e.value != null);
    return all.length ? [{ on, ...all.reduce((a, b) => b.value > a.value ? b : a) }] : [];
  });
}

/* a weight belongs to the lift, wherever it is done: what was set, else last time, else bodyweight. null = not chosen yet.
   A distance or a time belongs to that day's plan, so a short run and a long run stay apart */
export function amount(s, ex) {
  if (ex.kind != 'sr') return ex[KINDS[ex.kind].field];
  const key = keyOf(ex);
  return s.current[key] ?? history(s, key).at(-1)?.value ?? (isBodyweight(ex.name) ? 0 : null);
}
export function setAmount(s, ex, value, today) {
  const key = keyOf(ex);
  if (ex.kind != 'sr') ex[KINDS[ex.kind].field] = value; else if (value == null) delete s.current[key]; else s.current[key] = value;
  const e = entryOf(s, ex, today);
  if (e) e.value = value;
}

export function check(s, ex, on, today) {
  const day = s.log[today], rest = (day?.entries ?? []).filter(e => e.ex != ex.id || e.key != keyOf(ex));
  if (!on) {
    if (rest.length) day.entries = rest; else delete s.log[today];
    return;
  }
  startNow(s, today);
  const w = workoutOn(s, today);
  s.log[today] = {
    workout: w?.id ?? day?.workout ?? '', name: w ? w.name || autoName(w.items.map(e => e.name)) : day?.name ?? '',
    entries: [...rest, { ex: ex.id, key: keyOf(ex), kind: ex.kind, value: amount(s, ex), sets: ex.sets, reps: ex.reps }]
  };
}

/* ---- starting points ---- */
/* the weight entered in Plan. Left blank, it follows the first two workouts of that lift, then stays */
export function startOf(s, key) {
  if (s.starts[key] != null) return s.starts[key];
  const h = history(s, key);
  return (h[0]?.kind == 'sr' && h[1] || h[0])?.value ?? null;
}
export function setStart(s, key, value) {
  const old = startOf(s, key);
  if (value == null) delete s.starts[key]; else s.starts[key] = value;
  if (value != null && !history(s, key).length && (s.current[key] == null || s.current[key] == old)) s.current[key] = value;
}
export const isFinding = (s, ex, today) => ex.kind == 'sr' && s.starts[keyOf(ex)] == null && history(s, keyOf(ex)).filter(h => h.on != today).length < 2;
