/* The person: what sets their calories, plus the rest timer, backup and animations. */
import { SCALES } from '../measure.js';
import { MONTHS, short } from '../dates.js';
import { plannedCount } from '../plan.js';
import { target, weigh, setGoal, ageNow } from '../nutrition.js';
import { write, read, fileName } from '../backup.js';
import { el, button, drawer } from './dom.js';
import { isCalm, setMotion, scrollMode } from './motion.js';
import { picker } from './picker.js';
import { SEXES, GOALS, chips } from './setup.js';
import { save, pick, NOT_OURS } from './files.js';
import { clock, stop } from './rest.js';

/* the state before a restore, for Undo, and what to say after one */
let before = null, after, message = '';
/* Undo is only offered while nothing has changed since the restore */
const same = s => write({ ...s, rev: 0 });
const nameOf = (list, id) => list.find(x => x[0] == id)?.[1] ?? 'Not set';

export function render(ctx, root, openBackup) {
  const { s } = ctx, p = s.profile;
  if (before && same(s) != after) before = null;
  const top = el(root, 'div', 'head'), name = el(top, 'input', 'name');
  Object.assign(name, { placeholder: 'Your name', maxLength: 20, autocomplete: 'off', value: p.name, enterKeyHint: 'done' });
  name.setAttribute('aria-label', 'Your name');
  name.oninput = () => { p.name = name.value.trim(); ctx.commit(); };
  name.onkeydown = e => { if (e.key == 'Enter') name.blur(); };
  button(top, 'm link', 'Done', () => ctx.go(ctx.tab));
  const from = s.startedOn ?? ctx.today;
  el(root, 'p', 'm', `Training since ${MONTHS[+from.slice(5, 7) - 1]} ${from.slice(0, 4)}`);
  const list = el(root, 'div', 'rows');

  let openNow = null, calories = () => {};
  /* a row that unfolds. build() draws what is inside; live rows also show the calories they change */
  function row(label, value, build, live = true) {
    const r = button(list, 'pr'), d = drawer(list), inner = el(d.body, 'div', 'in');
    el(r, 'span', '', label);
    const v = el(r, 'span', 'm'), refresh = () => v.textContent = value();
    let built = false;
    const set = on => {
      if (on && !built) { built = true; build(inner, refresh); if (live) { el(inner, 'p', 'm live center'); calories(); } }
      d.set(on); r.setAttribute('aria-expanded', on);
      if (on) setTimeout(() => inner.scrollIntoView({ block: 'nearest', behavior: scrollMode() }), 420);
    };
    r.onclick = () => { const on = !d.open; if (openNow && openNow != set) openNow(false); openNow = on ? set : null; set(on); };
    refresh(); d.set(false); r.setAttribute('aria-expanded', false);
    return r;
  }
  const changed = refresh => { refresh(); calories(); ctx.commit(); };
  const slider = (label, scale, value, set) => (d, refresh) => picker(d, { label, scale, value: value() }, v => { set(v); changed(refresh); });

  row('Height', () => SCALES.height.text(p.height), slider('Height', SCALES.height, () => p.height, v => p.height = v));
  row('Body weight', () => p.weight + ' lb', slider('Body weight', SCALES.body, () => p.weight, v => weigh(s, v, ctx.today)));
  row('Age', () => ageNow(p, ctx.today), slider('Age', SCALES.age, () => Math.min(80, ageNow(p, ctx.today)), v => { p.age = v; p.ageOn = ctx.today; }));
  row('Sex', () => nameOf(SEXES, p.sex), (d, refresh) => chips(d, SEXES, p.sex, v => { p.sex = v; changed(refresh); }));
  row('Goal', () => nameOf(GOALS, p.goal), (d, refresh) => chips(d, GOALS, p.goal, v => { setGoal(s, v, ctx.today); changed(refresh); }));
  const days = () => Math.max(p.days, plannedCount(s)), least = Math.max(1, plannedCount(s));
  row('Training days', () => days() + ' a week', slider('Training days', { ...SCALES.days, options: SCALES.days.options.filter(x => x >= least), min: least }, days, v => p.days = v));

  const kcal = el(list, 'div', 'pr'); el(kcal, 'span', '', 'Daily calories'); const kv = el(kcal, 'span', 'm');
  calories = () => {
    const t = target(s, ctx.today), n = t.kcal.toLocaleString('en-US');
    kv.textContent = `${n}, ${t.protein} g protein`;
    list.querySelectorAll('.live').forEach(x => x.textContent = `${n} calories a day`);
  };
  calories();

  row('Rest timer', () => clock(p.rest), (d, refresh) => picker(d, { label: 'Rest, in seconds', scale: SCALES.rest, value: p.rest }, v => { p.rest = v; refresh(); stop(); ctx.commit(); }), false);

  const backup = row('Backup', () => p.savedOn ? 'Saved ' + short(p.savedOn) : 'Not saved yet', (d, refresh) => {
    const say = el(d, 'p', 'm small', message || 'Everything stays on this phone. Save a copy somewhere else, so a lost phone doesn’t lose your progress.'), two = el(d, 'div', 'two');
    message = ''; say.setAttribute('role', 'status');
    button(two, '', 'Save a copy', async () => {
      const was = p.savedOn;
      p.savedOn = ctx.today;
      const ok = await save(write(s), fileName(ctx.today));
      if (!ok) p.savedOn = was;
      refresh(); ctx.commit();
      if (ok) say.textContent = 'Keep the copy somewhere other than this phone.';
    });
    button(two, '', before ? 'Undo' : 'Restore', async () => {
      if (before && same(s) != after) { before = null; message = 'You’ve changed something since, so it can’t be undone.'; return ctx.go('profile', true); }
      if (before) { const old = read(before); before = null; message = 'Back to how it was.'; ctx.replace(old); return ctx.go('profile', true); }
      const text = await pick(), now = write(s);
      if (text == null) return;
      try {
        const old = read(text);
        if (!old.startedOn) throw 0;
        before = now; ctx.replace(old); after = same(old);
        const n = plannedCount(old);
        message = `Restored ${n} ${n == 1 ? 'workout' : 'workouts'} and your history. Undo if that wasn’t the right one.`;
        ctx.go('profile', true);
      } catch { say.textContent = NOT_OURS; }
    });
  }, false);

  const motion = button(list, 'pr', null, () => { p.motion = isCalm(); setMotion(p.motion); on(); ctx.commit(); });
  el(motion, 'span', '', 'Animations'); const mv = el(motion, 'span', 'm');
  const on = () => { mv.textContent = isCalm() ? 'Off' : 'On'; motion.setAttribute('aria-pressed', !isCalm()); };
  on();
  el(root, 'p', 'm gap', 'Slide, or tap a number to type it. It saves as you go.');
  if (openBackup) backup.click();
}
