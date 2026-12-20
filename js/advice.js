/* Suggestions come only from finished workouts, and always say why. */
import { gap, short } from './dates.js';
import { KINDS, SCALES, show, describe, step } from './measure.js';
import { keyOf } from './plan.js';
import { history } from './log.js';

/* to: what to try next, 0 for nothing. at: the logged value it builds on */
export function advice(s, ex, today) {
  const say = why => ({ to: 0, at: 0, why });
  const past = history(s, keyOf(ex)).filter(h => h.on != today), last = past.at(-1);
  if (!last?.value) return say('');
  const was = show(last.value, ex.kind), weeks = Math.floor(gap(last.on, today) / 7);
  if (weeks >= 3) return say(`Your last time was ${weeks} weeks ago, at ${was}. Ease back in before adding more.`);

  /* a workout counts if it was this weight and at least as hard as today's goal */
  const counts = h => h.value == last.value && (ex.kind == 'dist' || ex.kind == 'time' || h.sets >= ex.sets && (ex.kind == 'hold' || parseInt(h.reps) >= parseInt(ex.reps)));
  const up = Math.round((last.value + step(last.value, ex.kind)) * 10) / 10;
  if (up > SCALES[KINDS[ex.kind].field].max) return say('');
  let n = 0;
  while (n < past.length && counts(past[past.length - 1 - n])) n++;
  if (!n) return say(`Your goal is harder than last time. Finish ${ex.kind == 'sr' ? `${describe(ex)} at ${was}` : describe(ex)} twice and we’ll suggest more.`);
  if (n < 2) return say(`You did ${was} once, on ${short(last.on)}. Do it again and we’ll suggest ${show(up, ex.kind)}.`);
  const did = ex.kind == 'sr' ? `${describe(last)} at ${was}` : was;
  return { to: up, at: last.value, why: `You finished ${did} on ${short(past.at(-2).on)} and ${short(last.on)}, so ${show(up, ex.kind)} is the next small step.` };
}
