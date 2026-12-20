/* The week: which workout is on which day, and what is in it. */
import { WEEKDAYS, weekday } from '../dates.js';
import { KINDS, SCALES, describe } from '../measure.js';
import { find } from '../library.js';
import { addWorkout, removeWorkout, bringBack, swapDays, noteWeek, finishName, renameExercise, keepProgress, setKind, keyOf, hasHistory, isUsed } from '../plan.js';
import { amount, setAmount, setStart, history } from '../log.js';
import { titleOf } from './workout.js';
import { plural } from './setup.js';
import { el, button, head, drawer } from './dom.js';
import { EASE, isCalm, play, slideFrom, scrollMode } from './motion.js';
import { picker, typeOver, doubleTap } from './picker.js';
import * as sheet from './sheet.js';

let day = null, tapped = false;
const TYPES = { sr: 'Strength', dist: 'Cardio', time: 'Cardio', hold: 'Stretching' };

/* a workout left unnamed is named when you leave it */
export function leave(ctx) { const w = ctx.s.week[day]; if (w?.items.length && !w.name) { finishName(w); ctx.commit(); } }

export function render(ctx, root, go) {
  const { s } = ctx;
  if (go?.day != null) { day = go.day; } day ??= weekday(ctx.today);
  let moving = false, opened = null;

  const { h, right, who } = head(ctx, root, ''), title = h.firstChild, pickNote = el(right, 'span', 'm');
  right.insertBefore(pickNote, who); pickNote.setAttribute('aria-live', 'polite');
  const strip = el(root, 'div', 'strip'), body = el(root, 'div', 'days-in');
  const days = [...'MTWTFSS'].map((x, i) => {
    const b = button(strip, '', x, () => {
      if (!moving) return i != day && flip(i);
      moving = false;
      const from = day;
      if (i != day) { swapDays(s, day, i, ctx.today); ctx.commit(); day = i; }
      draw(Math.sign(i - from));
    });
    el(b, 'i');
    return b;
  });
  function flip(i) { const d = i > day ? 1 : -1; leave(ctx); day = i; opened = null; draw(d); }

  function header() {
    title.textContent = WEEKDAYS[day]; pickNote.textContent = moving ? 'Pick the new day' : '';
    strip.classList.toggle('pick', moving); body.classList.toggle('dim', moving);
    days.forEach((b, i) => {
      const w = s.week[i];
      b.className = w ? 'has' : ''; b.setAttribute('aria-pressed', !moving && i == day);
      b.setAttribute('aria-label', `${WEEKDAYS[i]}, ${w ? w.name || 'new workout' : 'rest day'}`);
    });
  }
  function draw(dir) {
    header(); body.textContent = '';
    if (dir) play(body, [{ opacity: 0, transform: `translateX(${dir * 28}px)` }, { opacity: 1, transform: 'none' }]);
    if (s.week[day]) workout(s.week[day]); else empty();
  }

  function empty() {
    const n = s.week.filter(Boolean).length, goal = s.profile.days;
    el(body, 'p', 'm', n >= goal ? 'Rest day' : n ? `Rest day. ${n} of your ${goal} training days planned.` : `You’re training ${plural(goal, 'day')} a week. Pick a day above and add a workout. Days you leave empty are rest days.`);
    button(body, 'wide', 'Add workout', () => { addWorkout(s, day, ctx.today); ctx.commit(); draw(1); });
    if (s.removed[day]) button(body, 'wide', 'Bring back ' + titleOf(s.removed[day]), () => { bringBack(s, day, ctx.today); ctx.commit(); opened = null; draw(1); });
  }

  function workout(w) {
    const name = el(body, 'input', 'name');
    Object.assign(name, { value: w.name, maxLength: 28, placeholder: 'Workout name', autocomplete: 'off', enterKeyHint: 'done' });
    name.setAttribute('aria-label', 'Workout name');
    name.oninput = () => { w.name = name.value.trim(); ctx.commit(); };
    name.onkeydown = e => { if (e.key == 'Enter') name.blur(); };
    const type = el(body, 'p', 'm type'), list = el(body, 'div'), tip = el(body, 'p', 'm tipline');
    let gone = null, timer;

    const changed = () => {
      const k = new Set(w.items.map(e => TYPES[e.kind]));
      type.textContent = k.size > 1 ? 'Mixed' : [...k][0] ?? '';
      more.classList.toggle('go', !w.items.length);
      tip.textContent = gone ? gone.e.name + ' removed. ' : w.items.length && !tapped ? 'Tap an exercise to set your sets, reps and weight. Swipe left to remove it.' : '';
      tip.classList.toggle('undo', !!gone);
      if (gone) button(tip, 'txtb', 'Undo', () => {
        const { e, i } = gone;
        gone = null; clearTimeout(timer);
        w.items.splice(i, 0, e); save(); fill(new Set([e]));
      });
    };
    const save = () => { noteWeek(s, ctx.today); ctx.commit(); };
    const addMore = () => sheet.add(ctx, w, added => { if (body.contains(list)) fill(new Set(added)); });
    const more = button(body, 'wide', 'Add exercises', addMore);

    const two = el(body, 'div', 'two');
    button(two, 'm', 'Move to another day', () => { leave(ctx); moving = true; header(); root.scrollTo({ top: 0, behavior: scrollMode() }); });
    button(two, 'm', 'Make rest day', () => { finishName(w); removeWorkout(s, day, ctx.today); ctx.commit(); draw(1); });

    function remove(e, it) {
      const i = w.items.indexOf(e);
      if (i < 0) return;
      w.items.splice(i, 1); save();
      if (opened == e) opened = null;
      it.inert = true; it.style.overflow = 'hidden';
      gone = { e, i }; clearTimeout(timer); timer = setTimeout(() => { gone = null; changed(); }, 7000);
      play(it, [{ height: it.offsetHeight + 'px', opacity: 1 }, { height: 0, opacity: 0 }], { fill: 'forwards' }, () => { it.remove(); changed(); });
    }
    function fill(fresh) {
      list.textContent = '';
      let i = 0;
      for (const e of w.items) {
        const it = exercise(list, e, { changed, save, remove: node => remove(e, node) });
        if (fresh?.has(e)) grow(it, i++);
      }
      changed();
    }
    sortable(list, () => { w.items = [...list.children].map(c => c.ex); save(); });
    fill();
    if (go?.add) { go = null; addMore(); }
  }

  /* one exercise: a short row that unfolds into its numbers */
  function exercise(list, e, { changed, save, remove }) {
    const it = el(list, 'div', 'item'), line = el(it, 'div', 'line');
    it.ex = e;
    const face = button(line, '', null, () => { tapped = true; changed(); opened = opened == e ? null : e; for (const c of list.children) c.open(c.ex == opened); });
    const name = el(face, 'div', '', e.name), sub = el(face, 'div', 'm', describe(e)), d = drawer(it);
    const grip = button(line, 'grip'); grip.setAttribute('aria-label', `Move ${e.name}`); el(grip, 'i');
    swipeOff(it, line, () => remove(it));
    const refresh = () => { name.textContent = e.name; sub.textContent = describe(e); changed(); save(); };
    let built = false;
    it.open = on => {
      if (on && !built) { built = true; build(); }
      requestAnimationFrame(() => { d.set(on); if (on) setTimeout(() => it.scrollIntoView({ block: 'nearest', behavior: scrollMode() }), 300); });
    };
    if (opened == e) it.open(true);
    return it;

    /* one number at a time: pick which one above, slide it below */
    function build() {
      const swapped = el(d.body, 'div'), tabs = el(d.body, 'div', 'segs'), slider = el(d.body, 'div'), help = el(d.body, 'p', 'm small center');
      const two = el(d.body, 'div', 'two tight');
      button(two, 'm', 'Swap', () => sheet.swap(ctx, e, choose));
      const by = button(two, 'm', '', cycle);
      button(two, 'm', 'Remove', () => remove(it));
      let at = 0;

      function numbers() {
        const plain = (label, key) => ({ label, scale: SCALES[key], get: () => e[key], set: v => key == KINDS[e.kind].field ? setAmount(s, e, v, ctx.today) : e[key] = v });
        if (e.kind == 'hold') return [plain('Sets', 'sets'), plain('Seconds', 'sec')];
        if (e.kind == 'dist') return [plain('Miles', 'dist')];
        if (e.kind == 'time') return [plain('Minutes', 'min')];
        const key = keyOf(e), isNew = !history(s, key).length;
        return [plain('Sets', 'sets'), plain('Reps', 'reps'), {
          label: isNew ? 'Start at' : 'Weight',
          scale: { ...SCALES.weight, options: ['–', ...SCALES.weight.options] },
          get: () => amount(s, e) ?? '–', text: v => v === 0 ? 'Body' : v == '–' ? v : v + ' lb',
          set: v => { const n = v == '–' ? null : v; if (isNew) setStart(s, key, n); setAmount(s, e, n, ctx.today); },
          help: isNew ? 'Not sure? Leave it at – and find it at the gym.' : ''
        }];
      }
      function show() {
        const all = numbers(), text = n => (n.text ?? String)(n.get());
        at = Math.min(at, all.length - 1);
        tabs.textContent = ''; tabs.style.display = all.length > 1 ? '' : 'none';
        by.textContent = 'Track by: ' + KINDS[e.kind].label.toLowerCase(); by.style.display = find(e.name) ? 'none' : '';
        let move;
        const cells = all.map((n, i) => {
          const again = doubleTap(), c = button(tabs, '', null, () => {
            const typing = again();
            if (i != at) to(i);
            if (typing) typeOver(c.firstChild, tabs, { value: n.get() == '–' ? '' : n.get(), scale: n.scale, label: n.label }, v => move(v, true));
          });
          el(c, 'b', '', text(n)); el(c, 'span', '', n.label);
          return c;
        });
        function to(i, first) {
          const dir = i > at ? 1 : -1, n = all[i], hint = () => help.textContent = n.help && n.get() == '–' ? n.help : '';
          at = i; slider.textContent = '';
          cells.forEach((c, j) => c.setAttribute('aria-pressed', j == i));
          move = picker(slider, { label: n.label, scale: n.scale, value: n.get() }, v => { n.set(v); cells[i].firstChild.textContent = text(n); hint(); refresh(); });
          hint();
          if (!first) play(slider, [{ opacity: 0, transform: `translateX(${dir * 22}px)` }, { opacity: 1, transform: 'none' }]);
        }
        to(at, true);
      }
      function cycle() {
        const kinds = Object.keys(KINDS);
        setKind(s, e, kinds[(kinds.indexOf(e.kind) + 1) % kinds.length]);
        show(); refresh();
      }
      function choose(next) {
        const old = e.name, oldKey = keyOf(e), oldKind = e.kind, had = hasHistory(s, oldKey), result = renameExercise(s, e, next);
        swapped.textContent = '';
        if (had && (result == 'fresh' || result == 'resumed')) {
          el(swapped, 'p', 'm small', `${old} is saved in Progress. ${next} ${result == 'resumed' ? 'picks up where you left it.' : 'starts fresh.'}`);
          if (result == 'fresh' && e.kind == oldKind && !isUsed(s, old)) button(swapped, 'm txtb', 'It’s the same exercise, keep my progress', () => { keepProgress(s, e, oldKey); swapped.textContent = ''; show(); refresh(); });
        }
        grip.setAttribute('aria-label', `Move ${e.name}`);
        show(); refresh();
      }
      show();
    }
  }

  /* a tap on empty space closes what is open; a swipe there changes the day */
  root.onclick = e => { if (opened && !e.target.closest('button,input,.item')) { opened = null; body.querySelectorAll('.item').forEach(c => c.open(false)); } };
  let x0 = null, y0;
  root.onpointerdown = e => { x0 = moving || e.target.closest('.grip,input,.line,.strip,.strp') ? null : e.clientX; y0 = e.clientY; };
  root.onpointerup = e => {
    if (x0 == null) return;
    const d = e.clientX - x0, i = day + (d < 0 ? 1 : -1);
    x0 = null;
    if (Math.abs(d) > 50 && Math.abs(d) > 1.5 * Math.abs(e.clientY - y0) && i >= 0 && i < 7) flip(i);
  };
  root.onpointercancel = () => x0 = null;
  draw(0);
}

function grow(it, i) {
  const h = it.offsetHeight;
  it.style.overflow = 'hidden';
  play(it, [{ height: 0, opacity: 0, transform: 'translateY(10px)' }, { height: h + 'px', opacity: 1, transform: 'none' }], { duration: 560, delay: i * 70, fill: 'backwards' }, () => it.style.overflow = '');
}

/* slide a row left to remove it: past a third of the way, or a quick flick */
function swipeOff(it, row, drop) {
  const label = el(it, 'span', 'rm', 'Remove');
  label.setAttribute('aria-hidden', 'true');
  let x0 = null, y0, t0, d = 0, on = false, armed = false;
  const show = (x, ms) => {
    row.style.transition = ms ? `transform ${ms}ms ${EASE}` : 'none'; row.style.transform = x ? `translateX(${x}px)` : '';
    label.style.transition = ms ? `opacity ${ms}ms,color .2s` : 'color .2s'; label.style.opacity = Math.min(1, Math.max(0, (-x - 24) / 60));
  };
  row.addEventListener('pointerdown', e => { if (e.target.closest('.grip') || e.button) return; x0 = e.clientX; y0 = e.clientY; t0 = e.timeStamp; d = 0; on = armed = false; });
  row.addEventListener('pointermove', e => {
    if (x0 == null) return;
    const x = e.clientX - x0, y = e.clientY - y0;
    if (!on) {
      if (Math.abs(y) > 10 && Math.abs(y) > Math.abs(x)) { x0 = null; return; }
      if (Math.abs(x) < 8) return;
      on = true; row.setPointerCapture(e.pointerId);
    }
    d = x < 0 ? x : x * .12; show(d);
    const a = -d > row.offsetWidth / 3;
    if (a != armed) { armed = a; label.classList.toggle('on', a); navigator.vibrate?.(6); }
  });
  const end = (e, ok) => {
    if (x0 == null) return;
    x0 = null;
    if (!on) return;
    setTimeout(() => on = false, 0);
    const flick = d < -40 && -d / (e.timeStamp - t0) > .55;
    if (ok && (armed || flick)) { show(-row.offsetWidth - 24, isCalm() ? 0 : 260); label.style.opacity = 0; setTimeout(drop, isCalm() ? 0 : 200); } else { label.classList.remove('on'); show(0, isCalm() ? 0 : 420); }
  };
  row.addEventListener('pointerup', e => end(e, true));
  row.addEventListener('pointercancel', e => end(e, false));
  row.addEventListener('click', e => { if (on) { e.stopPropagation(); e.preventDefault(); } }, true);
}

/* drag a row by its grip, or move it with the arrow keys */
function sortable(list, done) {
  const move = (it, dir) => {
    const other = dir > 0 ? it.nextElementSibling : it.previousElementSibling;
    if (!other) return 0;
    const h = other.offsetHeight;
    slideFrom(other, dir * it.offsetHeight);
    if (dir > 0) it.before(other); else it.after(other);
    return h * dir;
  };
  list.onpointerdown = e => {
    const g = e.target.closest('.grip');
    if (!g) return;
    e.preventDefault();
    const it = g.closest('.item');
    let y = e.clientY;
    g.setPointerCapture(e.pointerId); it.classList.add('drag'); it.style.transition = 'background .25s';
    g.onpointermove = v => {
      let d = v.clientY - y;
      for (;;) {
        const n = it.nextElementSibling, p = it.previousElementSibling;
        const m = n && d > n.offsetHeight / 2 ? move(it, 1) : p && d < -p.offsetHeight / 2 ? move(it, -1) : 0;
        if (!m) break;
        y += m; d -= m;
      }
      it.style.transform = `translateY(${d}px)`;
    };
    g.onpointerup = g.onpointercancel = () => {
      g.onpointermove = g.onpointerup = g.onpointercancel = null;
      it.style.transition = `transform .35s ${EASE},background .35s`; it.style.transform = ''; it.classList.remove('drag'); done();
    };
  };
  list.onkeydown = e => {
    const g = e.target.closest('.grip');
    if (!g || !/^Arrow(Up|Down)$/.test(e.key)) return;
    e.preventDefault(); move(g.closest('.item'), e.key == 'ArrowDown' ? 1 : -1); g.focus(); done();
  };
}
