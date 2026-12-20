/* Daily calories and protein, meals, and the weekly weigh-in that corrects them. */
import { addDays, gap } from './dates.js';
import { plannedCount, startNow } from './plan.js';

export const ageNow = (p, today) => p.age + Math.max(0, +today.slice(0, 4) - +p.ageOn.slice(0, 4) - (today.slice(5) < p.ageOn.slice(5) ? 1 : 0));
const LB = .45359237;
const bmiOf = p => p.weight * LB / (p.height * .0254) ** 2;
/* nobody under 18, or already light for their height, is ever told to eat less */
const mayCut = (p, today) => ageNow(p, today) >= 18 && bmiOf(p) >= 18.5;
const tuneNow = (s, today) => { const t = s.weighIns.at(-1)?.tune ?? 0; return mayCut(s.profile, today) ? t : Math.max(0, t); };

/* Adults: Mifflin-St Jeor x activity. Ages 14 to 18: the Institute of Medicine equations for teens, which Mifflin was never tested on */
export function target(s, today) {
  const p = s.profile, m = p.height * .0254, kg = p.weight * LB, age = ageNow(p, today);
  /* more planned days than chosen counts as more training, without changing the chosen number */
  const days = Math.max(p.days, plannedCount(s)), level = days < 1 ? 0 : days < 4 ? 1 : days < 6 ? 2 : 3;
  const bySex = (a, b) => p.sex == 'male' ? a : p.sex == 'female' ? b : (a + b) / 2;
  const resting = 10 * kg + 625 * m - 5 * age + bySex(5, -161);
  const day = age < 19
    ? bySex(113.5 - 61.9 * age + [1, 1.13, 1.26, 1.42][level] * (26.7 * kg + 903 * m), 160.3 - 30.8 * age + [1, 1.16, 1.31, 1.56][level] * (10 * kg + 934 * m))
    : resting * [1.2, 1.375, 1.55, 1.725][level];
  const goal = p.goal == 'build' ? 300 : p.goal == 'lose' && mayCut(p, today) ? -400 : 0;
  const floor = Math.max(resting, bySex(1500, 1200));
  return {
    kcal: Math.round(Math.max(floor, day + goal + tuneNow(s, today)) / 10) * 10,
    /* protein follows body weight, up to the weight that gives a BMI of 30 */
    protein: Math.round(Math.min(p.weight, 30 * m * m / LB) * .8 / 5) * 5
  };
}

/* ---- meals ---- */
/* each meal keeps its share of the day; these add up to 3,070 kcal and 185 g */
export const MEALS = [
  { id: 'morning', name: 'Morning', kcal: 720, protein: 28 }, { id: 'midmorning', name: 'Mid-morning', kcal: 540, protein: 35 },
  { id: 'lunch', name: 'Lunch', kcal: 700, protein: 48 }, { id: 'afternoon', name: 'Afternoon', kcal: 460, protein: 32 },
  { id: 'evening', name: 'Evening', kcal: 650, protein: 42 }];
export const SIZES = [{ name: 'Light', times: .7 }, { name: 'Usual', times: 1 }, { name: 'Big', times: 1.3 }];

export function setMeal(s, day, id, size) {
  if (size != null) return void ((s.meals[day] ??= {})[id] = size);
  delete s.meals[day]?.[id];
  if (s.meals[day] && !Object.keys(s.meals[day]).length) delete s.meals[day];
}
export function eaten(s, day, today) {
  const t = target(s, today), had = MEALS.filter(m => s.meals[day]?.[m.id] != null);
  const sum = f => had.reduce((n, m) => n + m[f] * SIZES[s.meals[day][m.id]].times, 0);
  return { kcal: Math.round(sum('kcal') * t.kcal / 3070 / 10) * 10, protein: Math.round(sum('protein') * t.protein / 185), count: had.length };
}
const mealsFollowed = (s, today) => {
  let n = 0;
  for (let i = 1; i <= 14; i++) n += Object.keys(s.meals[addDays(today, -i)] ?? {}).length;
  return n * 2 >= 14 * MEALS.length;
};

/* ---- weekly weigh-in ----
   The formula is only a guess, so the scale corrects it: a pound a week is about 500 calories a day.
   Needs 3 weigh-ins over 2 weeks on the same goal, changes at most 150 at a time and only every 2 weeks, never more than 400 in all */
export function setGoal(s, goal, today) { if (s.profile.goal != goal) Object.assign(s.profile, { goal, goalOn: today }); }
export const weighedToday = (s, today) => s.weighIns.length > 0 && s.weighIns.at(-1).on >= today;
export const nextWeighIn = (s, today) => s.weighIns.length ? Math.min(7, Math.max(0, 7 - gap(s.weighIns.at(-1).on, today))) : 0;

/* pounds a week: a straight line through the last 28 days */
export function weeklyRate(s, today) {
  const l = s.weighIns.filter(x => gap(x.on, today) <= 28 && x.on >= s.profile.goalOn);
  if (l.length < 3 || gap(l[0].on, l.at(-1).on) < 14) return null;
  const X = l.map(x => gap(l[0].on, x.on) / 7), mean = a => a.reduce((p, c) => p + c, 0) / a.length, a = mean(X), b = mean(l.map(x => x.lb));
  return X.reduce((p, c, i) => p + (c - a) * (l[i].lb - b), 0) / X.reduce((p, c) => p + (c - a) ** 2, 0);
}

export function weigh(s, lb, today) {
  startNow(s, today);
  const all = s.weighIns, p = s.profile;
  if (!weighedToday(s, today)) all.push({ on: today, lb, tune: 0, why: '' });
  const now = all.at(-1);
  now.lb = p.weight = lb;
  now.tune = all.at(-2)?.tune ?? 0;
  now.why = explain();

  function explain() {
    const rate = weeklyRate(s, today);
    if (rate == null) return all.length < 2 ? 'First weigh-in saved.' : 'Saved. After 3 weigh-ins over 2 weeks, your calories start to follow the scale.';
    const way = Math.abs(rate) < .1 ? 'Holding steady' : `${rate > 0 ? 'Up' : 'Down'} about ${Math.abs(rate).toFixed(1)} lb a week`;
    const pace = p.goal == 'build' ? .6 : p.goal == 'lose' && mayCut(p, today) ? -.8 : 0, off = pace - rate;
    if (Math.abs(off) < .3) return way + ', right on track.';
    const changed = all.findLast((x, i) => x != now && x.tune != (all[i - 1]?.tune ?? 0));
    if (changed && gap(changed.on, today) < 14) return way + '. Your calories changed recently, so we’ll give it 2 weeks.';
    if (!mealsFollowed(s, today)) return way + '. Most meals weren’t checked off, so your calories stay the same.';
    const before = target(s, today).kcal;
    const change = Math.max(-150, Math.min(150, Math.round(off * 10) * 50));
    now.tune = Math.max(mayCut(p, today) ? -400 : 0, Math.min(400, now.tune + change));
    const k = target(s, today).kcal - before, slow = p.goal == 'build' ? off > 0 : off < 0;
    return `${way}, ${pace ? `a little ${slow ? 'slow' : 'fast'} for ${pace > 0 ? 'building muscle' : 'losing fat'}` : p.goal == 'lose' ? 'but we won’t cut calories at your age or weight' : 'but your goal is to stay level'}. `
      + (k ? `We ${k > 0 ? 'added' : 'took off'} ${Math.abs(k)} calories a day.` : 'Your calories stay where they are.');
  }
}
export function unweigh(s, today) {
  if (!weighedToday(s, today)) return;
  s.weighIns.pop();
  if (s.weighIns.length) s.profile.weight = s.weighIns.at(-1).lb;
}
