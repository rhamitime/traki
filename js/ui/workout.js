/* Today: check off exercises, change a weight, rest. */
import { WEEKDAYS, weekday } from '../dates.js';
import { KINDS, SCALES, show, describe } from '../measure.js';
import { autoName } from '../library.js';
import { workoutOn, nextWorkout, plannedCount, trainToday } from '../plan.js';
import { amount, setAmount, check, isDone, isFinding } from '../log.js';
import { advice } from '../advice.js';
import { el, button, head, swapText, checkRow, setChecked } from './dom.js';
import { isCalm } from './motion.js';
import { valueRow } from './picker.js';
import * as rest from './rest.js';

const CALM = [['Nothing to lift today', 'You earned this one. Muscle grows while you rest.'], ['Take it easy today', 'Resting is part of the plan, not a break from it.'], ['No workout today', 'Eat well, sleep well, come back stronger.']];
const SLIDER = { sr: 'Weight', dist: 'Distance', time: 'Time', hold: 'Seconds' };
export const titleOf = w => w.name || autoName(w.items.map(e => e.name));

export function render(ctx, root) {
  const { s, today } = ctx, w = workoutOn(s, today), dayName = WEEKDAYS[weekday(today)];
  head(ctx, root, w ? titleOf(w) : plannedCount(s) ? 'Rest day' : 'No plan yet');
  if (w?.items.length) return exercises(ctx, root, w, dayName);
  el(root, 'p', 'm', w ? 'No exercises yet' : dayName);
  if (w || !plannedCount(s)) nothing(ctx, root, w); else restDay(ctx, root);
}

function nothing(ctx, root, w) {
  const b = el(root, 'div', 'rest low');
  el(b, 'h2', '', w ? 'Nothing in this workout yet' : 'Let’s build your week');
  el(b, 'p', 'm', w ? 'Add a few exercises in Plan and they’ll show up here.' : 'Pick your days and exercises in Plan. Each day’s workout will then be waiting for you here.');
  button(b, 'wide go', w ? 'Add exercises' : 'Set up my plan', () => ctx.go('plan', { day: weekday(ctx.s.moves[ctx.today] ?? ctx.today), add: !!w }));
}

function restDay(ctx, root) {
  const b = el(root, 'div', 'rest'), [title, line] = CALM[Math.floor(Math.random() * CALM.length)], next = nextWorkout(ctx.s, ctx.today);
  el(b, 'div', 'o'); el(b, 'h2', '', title); el(b, 'p', 'm', line);
  if (!next) return;
  el(b, 'p', 'm next', `Next: ${titleOf(next.workout)}, ${WEEKDAYS[weekday(next.day)]}`);
  button(b, 'm txtb center', 'Train today instead', () => { trainToday(ctx.s, ctx.today); ctx.commit(); ctx.rerender(); });
}

function exercises(ctx, root, w, dayName) {
  const { s, today } = ctx, n = w.items.length;
  const sub = el(root, 'div', 'sub'), line = el(sub, 'div'), count = el(el(line, 'span', 'm'), 'span', 'swap'), timer = button(line, 'rt');
  el(timer, 'span'); rest.show(timer, s.profile.rest);
  const bar = el(el(sub, 'div', 'bar'), 'i'), list = el(root, 'div');
  const allDone = () => w.items.every(e => isDone(s, e, today));

  const rows = w.items.map(e => {
    const row = el(list, 'div', 'row'), info = button(row, 'info', null, () => ctx.go('form', e));
    info.setAttribute('aria-label', `${e.name}, ${describe(e)}, how to do it`);
    el(info, 'div', '', e.name); const goal = el(info, 'div', 'm', describe(e));
    const refresh = valueRow(row, list, {
      name: e.name, label: SLIDER[e.kind], scale: () => SCALES[KINDS[e.kind].field], first: 45,
      value: () => amount(s, e), text: () => show(amount(s, e), e.kind),
      onChange: v => { setAmount(s, e, v, today); goal.textContent = describe(e); ctx.commit(); },
      unset: () => { if (!isDone(s, e, today)) { setAmount(s, e, null, today); ctx.commit(); } },
      hint: () => isFinding(s, e, today) ? `Finding your start: pick a weight you can lift for ${e.reps} with 1 or 2 reps left over. Adjust until it feels right, then check it off.` : advice(s, e, today).why,
      /* only for a weight it was earned at, and not once today is logged */
      next: () => { const a = advice(s, e, today); return a.to && a.at == amount(s, e) && !isDone(s, e, today) ? a.to : 0; }
    });
    const hit = checkRow(row, e.name + ' done', () => {
      const on = !isDone(s, e, today);
      check(s, e, on, today); ctx.commit(); paint();
      if (allDone()) rest.stop(); else if (on) rest.start(s.profile.rest);
    });
    hit.classList.add('sm');
    return { e, refresh, paint: () => { setChecked(row, hit, isDone(s, e, today), list); refresh(); } };
  });

  const all = button(root, 'wide', null, () => {
    const on = !allDone(), change = rows.filter(r => isDone(s, r.e, today) != on);
    rest.stop();
    for (const r of change) check(s, r.e, on, today);
    ctx.commit();
    /* already saved; the checks just appear one after another */
    change.forEach((r, i) => setTimeout(r.paint, isCalm() ? 0 : i * 115));
    sums();
  }), allText = el(all, 'span', 'swap');

  function sums() {
    const d = w.items.filter(e => isDone(s, e, today)).length;
    swapText(count, d == n ? `${dayName}, done` : `${dayName}, ${d} of ${n}`);
    bar.style.transform = `scaleX(${d / n})`;
    swapText(allText, d == n ? 'Undo all' : 'Mark all done');
  }
  function paint() { rows.forEach(r => r.paint()); sums(); }
  paint();
}
