/* First start: a few quick slides, or a backup from another phone. */
import { SCALES } from '../measure.js';
import { target, weigh, ageNow } from '../nutrition.js';
import { read } from '../backup.js';
import { el, button, svg, ICONS } from './dom.js';
import { EASE, isCalm, play } from './motion.js';
import { picker } from './picker.js';
import { pick, NOT_OURS } from './files.js';

export const SEXES = [['male', 'Male'], ['female', 'Female'], ['none', 'Rather not say']];
export const GOALS = [['build', 'Build muscle'], ['stay', 'Stay where I am'], ['lose', 'Lose fat']];
export const plural = (n, one) => `${n} ${one}${n == 1 ? '' : 's'}`;
/* one choice out of a few */
export function chips(parent, list, value, onPick) {
  const c = el(parent, 'div', 'chips');
  for (const [id, label] of list) {
    const b = button(c, '', label, () => { onPick(id); for (const x of c.children) x.setAttribute('aria-pressed', x == b); });
    b.setAttribute('aria-pressed', value == id);
  }
  return c;
}

const STEPS = ['hello', 'height', 'weight', 'age', 'goal', 'days', 'end'];

export function render(ctx, root) {
  const { s } = ctx, p = s.profile;
  let step = 0, mid, foot;
  root.textContent = ''; root.inert = false; root.classList.remove('out');
  const top = el(root, 'div', 'top'), back = button(top, '', null, () => move(-1)), bar = el(el(top, 'div', 'bar'), 'i');
  back.setAttribute('aria-label', 'Back'); svg(back, ...ICONS.back);

  const title = (a, b) => { el(mid, 'h2', '', a); el(mid, 'p', 'm', b); };
  const next = (text, onTap = () => move(1)) => button(foot, 'wide go', text, onTap);
  const slide = (label, scale, key) => picker(mid, { label, scale, value: p[key], size: 'xl' }, v => { p[key] = v; ctx.commit(); });
  /* set up, or restored: ask the phone not to clear it */
  const behind = on => ['.views', '#tabs'].forEach(x => document.querySelector(x).inert = on);
  behind(true);
  const close = () => { behind(false); root.classList.add('out'); root.inert = true; navigator.storage?.persist?.().catch(() => {}); };

  const draw = {
    hello() {
      title('Let’s find your starting point', 'A few quick slides. Everything you do next is measured from here.');
      const n = el(mid, 'input', 'fld first');
      Object.assign(n, { placeholder: 'Your first name', autocomplete: 'given-name', maxLength: 20, value: p.name, enterKeyHint: 'next' });
      n.setAttribute('aria-label', 'Your first name');
      n.oninput = () => { p.name = n.value.trim(); ctx.commit(); };
      n.onkeydown = e => { if (e.key == 'Enter') move(1); };
      next('Start');
      button(foot, 'm center', 'I have a backup', async () => {
        const text = await pick();
        if (text == null) return;
        try {
          const old = read(text);
          if (!old.startedOn) throw 0;
          ctx.replace(old); ctx.go('workout'); close();
        } catch { no.textContent = NOT_OURS; }
      });
      const no = el(foot, 'p', 'm small center'); no.setAttribute('role', 'status');
    },
    height() { title('How tall are you?', 'Slide, or tap the number to type it.'); slide('Height', SCALES.height, 'height'); next('Next'); },
    weight() { title('What do you weigh?', 'Pounds. You can update it any time.'); slide('Body weight', SCALES.body, 'weight'); next('Next'); },
    age() {
      title('How old are you?', 'Sex changes how many calories you burn, so pick one.');
      slide('Age', SCALES.age, 'age'); p.ageOn = ctx.today;
      chips(mid, SEXES, p.sex, v => { p.sex = v; go.disabled = false; ctx.commit(); }).classList.add('middle');
      const go = next('Next'); go.disabled = !p.sex;
    },
    goal() {
      title('What’s the goal?', 'This sets how much you eat.');
      const why = { build: 'A little more than you burn', stay: 'About what you burn', lose: ageNow(p, ctx.today) < 18 ? 'Under 18, we won’t cut calories' : 'A little less than you burn' };
      const all = GOALS.map(([id, label]) => {
        const o = button(mid, 'opt', null, () => { p.goal = id; ctx.commit(); all.forEach(x => x.setAttribute('aria-pressed', x == o)); });
        el(o, 'div', '', label); el(o, 'div', 'small soft', why[id]); o.setAttribute('aria-pressed', p.goal == id);
        return o;
      });
      next('Next');
    },
    days() { title('How many days a week will you train?', 'This helps set your calories. You can change it later.'); slide('Training days', SCALES.days, 'days'); next('Next'); },
    end() {
      const t = target(s, ctx.today);
      title(p.name ? `${p.name}, here’s your daily target` : 'Your daily target', `${SCALES.height.text(p.height)}, ${p.weight} lb, ${plural(p.days, 'day')} a week`);
      const n = el(mid, 'div', 'huge', '0');
      el(mid, 'p', 'm', 'calories a day'); el(mid, 'p', 'gap', `${t.protein} g protein`);
      el(mid, 'p', 'm gap', 'A good estimate to start with. Weigh in once a week and it adjusts to you.');
      const t0 = performance.now(), tick = now => {
        const z = isCalm() ? 1 : Math.min(1, Math.max(0, (now - t0) / 1100));
        n.textContent = Math.round(t.kcal * (1 - (1 - z) ** 4)).toLocaleString('en-US');
        if (z < 1 && n.isConnected) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      next('Build my plan', () => {
        s.startedOn = p.goalOn = p.ageOn = ctx.today;
        weigh(s, p.weight, ctx.today); s.weighIns[0].why = '';
        ctx.commit();
        ctx.go('plan'); close();
      });
    }
  };
  function show(dir) {
    const id = STEPS[step];
    top.style.visibility = step ? '' : 'hidden';
    bar.style.transform = `scaleX(${step / (STEPS.length - 1)})`;
    mid?.remove(); foot?.remove();
    mid = el(root, 'div', 'mid'); foot = el(root, 'div', 'ft');
    draw[id]();
    [mid, foot].forEach((x, i) => play(x, [{ opacity: 0, transform: `translateX(${dir * (i ? 0 : 36)}px)` }, { opacity: 1, transform: 'none' }], { duration: 520, easing: EASE }));
  }
  /* leaving a number that is being typed saves it first */
  function move(d) { if (root.contains(document.activeElement)) document.activeElement.blur(); step += d; show(d); }
  show(1);
}
