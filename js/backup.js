/* A backup is everything in one file. Reading one checks all of it first, so a bad file changes nothing. */
import { revive } from './store.js';
import { SCALES, KINDS } from './measure.js';
import { MEALS, SIZES } from './nutrition.js';

export const write = s => JSON.stringify({ app: 'workout', v: 1, state: s });
export const fileName = today => `workout-backup-${today}.json`;

const must = ok => { if (!ok) throw Error('not a backup from this app'); };
const text = x => must(typeof x == 'string');
const within = (x, { min, max }) => must(Number.isFinite(x) && x >= min && x <= max);
const oneOf = (x, list) => must(list.includes(x));
const day = x => { text(x); const d = new Date(x + 'T00:00:00Z'); must(/^\d{4}-\d\d-\d\d$/.test(x) && !isNaN(d) && d.toISOString().startsWith(x)); };
const list = (x, f) => { must(Array.isArray(x)); x.forEach(f); };
const map = (x, f) => { must(x && typeof x == 'object' && !Array.isArray(x)); Object.entries(x).forEach(([k, v]) => f(v, k)); };
const weekday = k => oneOf(k, ['0', '1', '2', '3', '4', '5', '6']);
const week = (x, f) => { list(x, f); must(x.length == 7); };
const amount = v => within(v, { min: 0, max: SCALES.sec.max });

const workout = w => {
  map(w, () => {}); text(w.id); text(w.name);
  list(w.items, e => {
    map(e, () => {}); text(e.id); text(e.name); text(e.reps); text(e.each); oneOf(e.kind, Object.keys(KINDS)); oneOf(e.byHand, [true, false]);
    for (const k of ['sets', 'dist', 'min', 'sec']) within(e[k], SCALES[k]);
  });
};

export function read(file) {
  const f = JSON.parse(file);
  must(f?.app === 'workout' && f.v === 1);
  const s = f.state;
  map(s, () => {}); must(s.v === 1); within(s.rev, { min: 0, max: Infinity });

  const p = s.profile;
  map(p, () => {}); text(p.name);
  within(p.height, SCALES.height); within(p.weight, SCALES.body); within(p.age, SCALES.age); within(p.days, SCALES.days); within(p.rest, SCALES.rest);
  day(p.ageOn); day(p.goalOn); if (p.savedOn !== null) day(p.savedOn);
  oneOf(p.sex, [null, 'male', 'female', 'none']); oneOf(p.goal, ['build', 'stay', 'lose']); oneOf(p.motion, [null, true, false]);

  if (s.startedOn !== null) day(s.startedOn);
  week(s.week, w => w === null || workout(w));
  map(s.removed, (w, k) => { weekday(k); workout(w); });
  map(s.moves, (to, k) => { day(k); day(to); });
  list(s.schedule, x => { map(x, () => {}); day(x.from); week(x.days, id => id === null || text(id)); });
  map(s.log, (d, k) => {
    day(k); map(d, () => {}); text(d.workout); text(d.name);
    list(d.entries, e => { map(e, () => {}); text(e.ex); text(e.key); text(e.reps); oneOf(e.kind, Object.keys(KINDS)); within(e.sets, SCALES.sets); if (e.value !== null) amount(e.value); });
  });
  map(s.current, amount); map(s.starts, amount);
  map(s.videos, v => { text(v); must(/^[\w-]{11}$/.test(v)); });
  map(s.notes, text);
  map(s.meals, (m, k) => { day(k); map(m, (size, id) => { oneOf(id, MEALS.map(x => x.id)); oneOf(size, SIZES.map((_, i) => i)); }); });
  list(s.weighIns, w => { map(w, () => {}); day(w.on); within(w.lb, SCALES.body); within(w.tune, { min: -400, max: 400 }); text(w.why); });
  list(s.groceries, g => { map(g, () => {}); text(g.text); oneOf(g.on, [true, false]); });
  return revive(s);
}
