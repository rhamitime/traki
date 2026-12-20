/* The week: which workout falls on which day, and what is in it. */
import { addDays, weekday } from './dates.js';
import { kindOf, find, autoName } from './library.js';

let n = 0;
const id = () => Date.now().toString(36) + (n++).toString(36) + Math.random().toString(36).slice(2, 6);

export const newExercise = name => ({ id: id(), name, kind: kindOf(name), byHand: false, sets: 3, reps: '10', dist: 2, min: 20, sec: 30, each: '' });

/* history belongs to the name, plus the measure when it isn't a weight. Never ask the library here: changing it would detach old history */
export const keyFor = (name, kind) => kind == 'sr' ? name : `${name}|${kind}`;
export const keyOf = e => keyFor(e.name, e.kind);
export const hasHistory = (s, key) => s.starts[key] != null || Object.values(s.log).some(d => d.entries.some(e => e.key == key));

/* ---- days ---- */
export function workoutOn(s, day) {
  if (s.moves[day]) return s.week[weekday(s.moves[day])];
  return Object.values(s.moves).includes(day) ? null : s.week[weekday(day)];
}
/* remembers which workout each weekday had from today on, so a later change never rewrites the past */
export function noteWeek(s, today) {
  const days = s.week.map(w => w?.items.length ? w.id : null), last = s.schedule.at(-1);
  if (last?.days.join() == days.join()) return;
  if (last?.from == today) last.days = days; else s.schedule.push({ from: today, days });
}
const scheduled = (s, day) => s.schedule.findLast(x => x.from <= day)?.days[weekday(day)] ?? null;
/* the workout this day was meant to have, by id */
export function plannedId(s, day) {
  if (s.moves[day]) return scheduled(s, s.moves[day]);
  return Object.values(s.moves).includes(day) ? null : scheduled(s, day);
}
export const wasPlanned = (s, day) => plannedId(s, day) != null;
export const plannedCount = s => s.week.filter(w => w?.items.length).length;
export function nextWorkout(s, today) {
  for (let i = 1; i <= 7; i++) { const day = addDays(today, i), workout = workoutOn(s, day); if (workout?.items.length) return { day, workout }; }
  return null;
}
export function trainToday(s, today) {
  const next = nextWorkout(s, today);
  if (next) s.moves[today] = next.day;
  return !!next;
}

/* ---- workouts ---- */
export function addWorkout(s, wd, today) {
  delete s.removed[wd];
  s.week[wd] = { id: id(), name: '', items: [] };
  noteWeek(s, today);
  return s.week[wd];
}
export function removeWorkout(s, wd, today) { if (s.week[wd].items.length) s.removed[wd] = s.week[wd]; s.week[wd] = null; noteWeek(s, today); }
export function bringBack(s, wd, today) { s.week[wd] = s.removed[wd]; delete s.removed[wd]; noteWeek(s, today); }
export function swapDays(s, a, b, today) { [s.week[a], s.week[b]] = [s.week[b], s.week[a]]; noteWeek(s, today); }
export const finishName = w => { w.name ||= autoName(w.items.map(e => e.name)); };

/* set up while the phone's clock was ahead: once something is saved on the real day, everything starts from there */
export function startNow(s, today) {
  if (!s.startedOn || s.startedOn <= today) return;
  const back = d => d > today ? today : d, p = s.profile, late = s.weighIns.filter(w => w.on > today).at(-1);
  s.startedOn = today; p.goalOn = back(p.goalOn); p.ageOn = back(p.ageOn);
  for (const x of s.schedule) x.from = back(x.from);
  if (late) s.weighIns = [...s.weighIns.filter(w => w.on < today), { ...late, on: today }];
}

/* ---- exercises ---- */
function moveKey(s, from, to) {
  if (from == to) return;
  for (const m of [s.current, s.starts]) if (from in m) { m[to] = m[from]; delete m[from]; }
  for (const d of Object.values(s.log)) for (const e of d.entries) if (e.key == from) e.key = to;
}
function moveExtras(s, from, to) {
  for (const m of [s.videos, s.notes]) if (m[from] && !find(to)) { m[to] = m[from]; delete m[from]; }
}
export const isUsed = (s, name, not) => [...s.week, ...Object.values(s.removed)].some(w => w?.items.some(e => e != not && e.name == name));

/* Picking a different exercise starts fresh. Giving one of your own a new name keeps its history,
   unless another workout still uses the old name or the new name is measured differently. */
export function renameExercise(s, ex, name) {
  const old = ex.name;
  if (old == name) return 'same';
  const kind = ex.byHand ? ex.kind : kindOf(name), resumes = hasHistory(s, keyFor(name, kind));
  const keep = !find(old) && !isUsed(s, old, ex) && !resumes && kind == ex.kind;
  ex.name = name;
  if (keep) {
    for (const k of ['sr', 'dist', 'time', 'hold']) moveKey(s, keyFor(old, k), keyFor(name, k));
    moveExtras(s, old, name);
    return 'kept';
  }
  ex.byHand = false; ex.kind = kindOf(name);
  return hasHistory(s, keyOf(ex)) ? 'resumed' : 'fresh';
}
export function keepProgress(s, ex, oldKey) { moveKey(s, oldKey, keyOf(ex)); moveExtras(s, oldKey.replace(/\|(dist|time|hold)$/, ''), ex.name); }
export const setKind = (s, ex, kind) => { ex.kind = kind; ex.byHand = true; };
