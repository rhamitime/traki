/* Meals to check off, the weekly weigh-in, and the grocery list. */
import { SCALES } from '../measure.js';
import { MEALS, SIZES, target, eaten, setMeal, weigh, unweigh, weighedToday, nextWeighIn } from '../nutrition.js';
import { plural } from './setup.js';
import { el, button, head, swapText, checkRow, setChecked, drawer, svg, line } from './dom.js';
import { valueRow } from './picker.js';

let side = 0;

export function render(ctx, root) {
  const { h, right, who } = head(ctx, root), seg = el(root, 'div', 'seg');
  h.prepend(seg);
  const edit = button(right, 'm link', 'Edit'); right.insertBefore(edit, who);
  const panes = el(root, 'div', 'panes'), both = [el(panes, 'div', 'pane'), el(panes, 'div', 'pane')];
  const tabs = ['Meals', 'Groceries'].map((t, i) => button(seg, '', t, () => turn(i)));
  function turn(i) {
    side = i;
    tabs.forEach((b, k) => b.setAttribute('aria-pressed', k == i));
    both.forEach((p, k) => { p.classList.toggle('on', k == i); p.inert = k != i; });
    edit.style.visibility = i ? '' : 'hidden';
  }
  meals(ctx, both[0]); groceries(ctx, both[1], edit); turn(side);
}

function meals(ctx, root) {
  const { s, today } = ctx;
  const count = el(el(root, 'p', 'm'), 'span', 'swap'), bar = el(el(root, 'div', 'bar'), 'i'), list = el(root, 'div'), weight = el(root, 'div');
  const total = el(root, 'p', 'm gap');
  button(root, 'm goal', 'Change my goal', () => ctx.go('profile'));
  const size = id => s.meals[today]?.[id];
  let last = null;

  const rows = MEALS.map(m => {
    const row = el(list, 'div', 'row one'), sizes = el(list, 'div', 'sizes'), inner = el(sizes, 'div');
    el(row, 'div', 'txt', m.name);
    const hit = checkRow(row, m.name + ' eaten', () => { const on = size(m.id) == null; setMeal(s, today, m.id, on ? 1 : null); last = on ? m.id : null; ctx.commit(); paint(); });
    const choices = SIZES.map((z, i) => button(inner, '', z.name, () => { setMeal(s, today, m.id, i); ctx.commit(); paint(); }));
    return () => {
      const open = last == m.id;
      setChecked(row, hit, size(m.id) != null, list); sizes.classList.toggle('open', open); sizes.inert = !open;
      choices.forEach((b, i) => b.setAttribute('aria-pressed', size(m.id) == i));
    };
  });
  function paint() {
    rows.forEach(f => f());
    const e = eaten(s, today, today), t = target(s, today), n = x => x.toLocaleString('en-US');
    swapText(count, `${e.count} of ${MEALS.length}`); bar.style.transform = `scaleX(${e.count / MEALS.length})`;
    total.textContent = `About ${n(e.kcal)} of ${n(t.kcal)} kcal, ${e.protein} of ${t.protein} g protein`;
  }
  weighIn(ctx, weight, paint);
  paint();
}

/* always there, so it is easy to find; weighing in early is fine */
function weighIn(ctx, root, changed) {
  const { s, today } = ctx, p = s.profile, row = el(root, 'div', 'row'), info = el(row, 'div', 'info txt');
  el(info, 'div', '', 'Weigh in');
  const when = el(info, 'div', 'm');
  let typed = null;
  const value = () => typed ?? p.weight, middle = Math.round(value());
  const options = SCALES.body.options.flatMap(x => [x, x + .5]).filter(x => x >= middle - 15 && x <= middle + 15 && x <= 600);
  valueRow(row, root, {
    name: 'Body weight', label: 'Body weight', scale: () => ({ ...SCALES.body, options }), value, text: () => value() + ' lb',
    onChange: v => { typed = v; if (weighedToday(s, today)) { weigh(s, v, today); ctx.commit(); changed(); say(); } }
  });
  const hit = checkRow(row, 'Weigh-in done', () => {
    if (weighedToday(s, today)) { typed = p.weight; unweigh(s, today); } else { weigh(s, value(), today); typed = null; }
    ctx.commit(); changed(); paint();
  });
  hit.classList.add('sm');
  const d = drawer(root);
  function say() {
    const last = s.weighIns.at(-1), on = !!last?.why;
    d.set(on);
    if (!on) return;
    d.body.textContent = '';
    const q = el(d.body, 'div', 'trd m'); el(q, 'span', '', last.why);
    if (s.weighIns.length > 1) svg(q, '0 0 60 24', [['polyline', { points: line(s.weighIns.slice(-12).map(x => x.lb), 60, 24) }]], { width: 60, height: 24 });
  }
  function paint() {
    const done = weighedToday(s, today), n = nextWeighIn(s, today);
    setChecked(row, hit, done, null);
    when.textContent = done ? 'Saved, next one in 7 days' : !s.weighIns.length ? 'Once a week' : n ? `Next one in ${plural(n, 'day')}` : `Due today, last time ${s.weighIns.at(-1).lb} lb`;
    say();
  }
  paint();
}

/* a plain list, edited like a note: one item per line */
function groceries(ctx, root, edit) {
  const { s } = ctx, body = el(root, 'div', 'fade');
  let editing = false;
  function draw() {
    body.textContent = ''; edit.textContent = editing ? 'Done' : 'Edit';
    if (editing) {
      const before = s.groceries, t = el(body, 'textarea'), fit = () => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
      t.setAttribute('aria-label', 'Grocery list, one item per line'); t.value = before.map(g => g.text).join('\n');
      /* saved as it is typed; lines that stay the same keep their check */
      t.oninput = () => { fit(); s.groceries = t.value.split('\n').map(x => x.trim()).filter(Boolean).map(text => ({ text, on: before.find(g => g.text == text)?.on ?? false })); ctx.commit(); };
      fit(); t.focus();
      return;
    }
    if (!s.groceries.length) return void el(body, 'p', 'm type pad', 'Nothing on your list yet. Tap Edit and type one item per line.');
    for (const g of s.groceries) {
      const r = el(body, 'div', 'row one');
      el(r, 'div', 'txt', g.text);
      const hit = checkRow(r, g.text + ' picked up', () => { g.on = !g.on; setChecked(r, hit, g.on); ctx.commit(); });
      setChecked(r, hit, g.on);
    }
  }
  edit.onclick = () => { editing = !editing; body.style.opacity = 0; setTimeout(() => { draw(); body.style.opacity = 1; }, 180); };
  draw();
}
