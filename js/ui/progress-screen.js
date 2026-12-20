/* Days done and missed, and how much each lift has gained. */
import { MONTHS, WEEKDAYS, addDays, weekday } from '../dates.js';
import { KINDS, SCALES, show } from '../measure.js';
import { workoutOn } from '../plan.js';
import { isDone, history, startOf, setStart } from '../log.js';
import { range, status, counts, lifts, nameOn } from '../progress.js';
import { titleOf } from './workout.js';
import { el, button, head, swapText, drawer, svg, line, ICONS } from './dom.js';
import { fadeUp, play, scrollMode } from './motion.js';
import { picker } from './picker.js';

const RANGES = [['month', 'Month'], ['quarter', '3 months'], ['year', 'Year'], ['all', 'All']];
const SORTS = [['most', 'Most gained'], ['least', 'Least gained'], ['plan', 'Plan order']];
const INK = '#ecebe7';
let kind = 'month', back = 0, sort = 0, openKey = null;

const year = d => d.slice(0, 4), month = d => MONTHS[+d.slice(5, 7) - 1];

export function render(ctx, root) {
  const { s, today } = ctx;
  head(ctx, root, 'Progress');
  const ranges = el(root, 'div', 'rng'); ranges.setAttribute('role', 'group'); ranges.setAttribute('aria-label', 'Time range');
  const picks = RANGES.map(([id, label]) => button(ranges, '', label, () => { kind = id; back = 0; draw(true); }));
  const cap = el(root, 'div', 'cap'), words = el(cap, 'div'), when = el(words, 'div'), sum = el(words, 'div', 'm');
  const arrow = (label, icon, d) => { const b = button(cap, '', null, () => { back += d; draw(true); }); b.setAttribute('aria-label', label); svg(b, ...icon); return b; };
  const earlier = arrow('Earlier', ICONS.earlier, 1), later = arrow('Later', ICONS.later, -1);
  const chart = el(root, 'div', 'chart'), said = el(root, 'p', 'm said'); said.setAttribute('aria-live', 'polite');
  const find = el(root, 'div', 'find'), q = el(find, 'input', 'fld');
  Object.assign(q, { type: 'search', placeholder: 'Find an exercise', autocomplete: 'off', enterKeyHint: 'search' }); q.setAttribute('aria-label', 'Find an exercise');
  const order = button(find, 'm', null, () => { sort = (sort + 1) % SORTS.length; sorted(); list(); play(lines, [{ opacity: 0 }, { opacity: 1 }], { duration: 380 }); }), orderText = el(order, 'span', 'swap');
  const lines = el(root, 'div');
  const sorted = () => { swapText(orderText, SORTS[sort][1]); order.setAttribute('aria-label', `Sorted by ${SORTS[sort][1]}, change`); };
  q.oninput = () => list();
  q.onkeydown = e => { if (e.key == 'Enter') q.blur(); };
  q.onfocus = () => setTimeout(() => find.scrollIntoView({ block: 'start', behavior: scrollMode() }), 60);

  let span;
  const w = workoutOn(s, today), items = w?.items ?? [], did = items.filter(e => isDone(s, e, today)).length;
  const part = s.log[today] ? items.length ? did / items.length * 100 : 100 : 0;

  function say(d) {
    const st = status(s, d, today), name = d > today || d == today && w ? titleOf(workoutOn(s, d) ?? { items: [] }) : nameOn(s, d), full = t => name ? `${name}, ${t}` : t;
    const what = { rest: 'rest day', none: 'before you started', done: full('done'), miss: full('missed'), today: full(`${did} of ${items.length} done`), next: full('coming up') }[st];
    return `${WEEKDAYS[weekday(d)]}, ${month(d)} ${+d.slice(8)}: ${what}`;
  }
  function square(node, st) {
    node.style.background = st == 'done' ? INK : st == 'today' ? `linear-gradient(to top,${INK} ${part}%,transparent ${part}%)` : '';
    node.style.boxShadow = { today: `inset 0 0 0 2px ${INK}`, next: 'inset 0 0 0 1px #3a3a38', miss: 'inset 0 0 0 1px #5f5e5a' }[st] ?? '';
  }

  const charts = {
    month([a, z]) {
      const g = el(chart, 'div', 'week');
      for (const x of 'MTWTFSS') el(g, 'span', '', x);
      for (let i = 0; i < weekday(a); i++) el(g, 'i');
      for (let d = a; d <= z; d = addDays(d, 1)) {
        const b = button(g, 'day', null, () => said.textContent = text), q = el(b, 'b', 'sq'), st = status(s, d, today), text = say(d);
        b.setAttribute('aria-label', text); q.style.transitionDelay = +d.slice(8) * 9 + 'ms';
        if (st == 'rest' || st == 'none') q.classList.add('dot', st == 'rest' ? 'free' : 'before');
        else { square(q, st); if (st == 'miss') svg(q, '0 0 22 22', [['path', { d: 'M7.5 7.5l7 7m0-7l-7 7', stroke: '#9b9a95', 'stroke-width': 1.5, 'stroke-linecap': 'round' }]], { width: 22, height: 22 }); }
      }
    },
    quarter([a, z]) {
      const g = el(chart, 'div', 'grid13');
      g.setAttribute('role', 'img'); g.setAttribute('aria-label', sum.textContent);
      for (let d = addDays(a, -weekday(a)); d <= z; d = addDays(d, 1)) {
        const q = el(g, 'b'), st = d < a ? 'none' : status(s, d, today);
        if (st == 'rest') q.className = 'free'; else if (st != 'none') square(q, st);
        if (d >= a) q.onclick = () => said.textContent = say(d);
      }
    },
    bars([a, z]) {
      const g = el(chart, 'div', 'bars');
      for (let m = a.slice(0, 8) + '01'; m <= z;) {
        const next = addDays(m, 32).slice(0, 8) + '01', c = counts(s, [m, addDays(next, -1)], today);
        const text = `${month(m)} ${year(m)}: ` + (c.planned ? `${c.done} of ${c.planned} workouts` : 'nothing yet');
        const b = button(g, '', null, () => said.textContent = text); b.setAttribute('aria-label', text);
        el(el(b, 'span', 'tr'), 'i').style.height = (c.planned ? c.done / c.planned * 100 : 0) + '%';
        el(b, 'span', 'm', month(m)[0]);
        m = next;
      }
    }
  };

  function draw(fade) {
    span = range(kind, back, s, today);
    const [a, z] = span, c = counts(s, span, today);
    picks.forEach((b, i) => b.setAttribute('aria-pressed', RANGES[i][0] == kind));
    when.textContent = { month: `${month(a)} ${year(a)}`, quarter: `${month(a)} to ${month(z)} ${year(z)}`, year: year(a), all: `Since ${month(a)} ${year(a)}` }[kind];
    sum.textContent = `${c.done} of ${c.planned} ${c.planned == 1 ? 'workout' : 'workouts'}, ${c.missed} missed`;
    earlier.style.visibility = kind == 'all' || !s.startedOn || a <= s.startedOn ? 'hidden' : ''; later.style.visibility = back ? '' : 'hidden';
    chart.textContent = said.textContent = '';
    (charts[kind] ?? charts.bars)(span);
    list();
    if (fade) { fadeUp(chart); fadeUp(lines); }
  }

  function list() {
    const text = q.value, all = lifts(s, span, { sort: SORTS[sort][0], text }, today);
    lines.textContent = ''; find.style.display = all.length || text.trim() ? '' : 'none'; lines.classList.toggle('tall', !!text.trim());
    if (!all.length) el(lines, 'p', 'm pad', text.trim() ? 'Nothing in your plan matches that' : 'Add exercises in Plan to see them here');
    let apart = false;
    for (const l of all) {
      if (!l.inPlan && !apart) { apart = true; el(lines, 'p', 'm old', 'Not in your plan now'); }
      lift(l);
    }
  }
  function lift(l) {
    const unit = KINDS[l.kind].unit, n = l.points.length, logged = history(s, l.key).length, row = button(lines, 'lift'), words = el(row, 'span');
    el(words, 'div', 'name15', l.name);
    const lead = l.kind == 'sr' && s.starts[l.key] == null && logged == 1 ? 'Finding your start, ' : !logged ? 'Starting at ' : '';
    el(words, 'div', 'm small', n > 1 && l.first != l.last ? `${l.first} to ${show(l.last, l.kind)}` : n ? lead + show(l.last, l.kind) : l.best != null ? 'Nothing here' : 'Not started');
    const mini = el(row, 'span'), gain = el(row, 'span', 'gain');
    if (n > 1) svg(mini, '0 0 60 24', [['polyline', { pathLength: 1, points: line(l.points, 60, 24) }]], { width: 60, height: 24 });
    if (l.gain != null) {
      el(gain, 'div', '', l.gain == 0 ? 'Same' : `${l.gain < 0 ? '−' : '+'}${Math.abs(l.gain)} ${unit}`);
      if (l.gain && l.first) el(gain, 'div', 'm small', Math.abs(Math.round(l.percent)) + '%');
    }
    const d = drawer(lines), big = el(d.body, 'div', 'big'), known = l.best != null;
    const set = on => { d.set(on); row.setAttribute('aria-expanded', on); };
    set(openKey == l.key && known); d.o.close = () => set(false);
    row.onclick = () => { const on = !d.open && known; for (const o of lines.querySelectorAll('.open-ed')) o.close(); openKey = on ? l.key : null; if (on) set(true); };
    if (!known) return;
    if (n > 1) svg(big, '0 0 340 110', [['polyline', { points: line(l.points, 340, 110) }]], { preserveAspectRatio: 'none' });
    const facts = () => `Started at ${show(startOf(s, l.key), l.kind)}. Best ${show(Math.max(startOf(s, l.key), ...history(s, l.key).map(h => h.value)), l.kind)}.`;
    const p = el(big, 'p', 'm', facts()), slot = document.createElement('div');
    const change = button(big, 'm txtb', 'Change starting point', () => {
      if (slot.firstChild) return list();
      change.textContent = 'Done';
      picker(slot, { label: 'Starting point', scale: SCALES[KINDS[l.kind].field], value: startOf(s, l.key) }, v => { setStart(s, l.key, v); p.textContent = facts(); ctx.commit(); });
    });
    big.append(slot);
  }
  sorted(); draw();
}
