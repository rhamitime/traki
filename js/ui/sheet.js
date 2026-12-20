/* The exercise panel: tap as many as you like, or pick one when swapping. */
import { GROUPS, byGroup, search, exact } from '../library.js';
import { newExercise, noteWeek } from '../plan.js';
import { el, button, byId, checkRow, setChecked } from './dom.js';
import { fadeUp, slideFrom, isCalm } from './motion.js';

/* ticks go straight into the workout. done gets the new exercises */
export const add = (ctx, workout, done) => open(ctx, { workout, done });
/* done gets the chosen name */
export const swap = (ctx, ex, done) => open(ctx, { old: ex.name, done });

function open(ctx, { workout: w, old, done }) {
  const root = byId('sheet'), phone = document.querySelector('.phone'), behind = [document.querySelector('.views'), byId('tabs')], added = [], rows = new Map();
  let group = null, max = 6;
  root.textContent = '';
  const top = el(root, 'div', 'shd');
  el(top, 'span', '', old ? 'Swap ' + old : 'Add exercises');
  const finish = button(top, '', old ? 'Cancel' : 'Done', () => shut()), q = el(root, 'input', 'ask');
  Object.assign(q, { placeholder: old ? 'Swap it for…' : 'Type an exercise', maxLength: 40, autocomplete: 'off', spellcheck: false, enterKeyHint: 'done' });
  q.setAttribute('aria-label', 'Exercise name');
  const groups = el(root, 'div', 'grps'), names = el(groups, 'div'), list = el(root, 'div', 'pickl');

  function shut(name) {
    root.classList.remove('up'); root.inert = true; phone.classList.remove('back');
    behind.forEach(x => x.inert = false);
    document.activeElement?.blur();
    setTimeout(() => { if (old ? name : added.length) done(old ? name : added); }, isCalm() ? 0 : 240);
  }
  root.onkeydown = e => { if (e.key == 'Escape') shut(); };
  const label = () => { finish.textContent = old ? 'Cancel' : added.length ? `Done, ${added.length} added` : 'Done'; finish.classList.toggle('on', added.length > 0); };

  function row(name, own) {
    const r = document.createElement('div'); r.className = 'row one';
    const text = el(r, 'div', 'txt'), had = w?.items.some(e => e.name == name && !added.includes(e));
    el(text, 'div', '', own ? `Add “${name}”` : name);
    if (had) el(text, 'div', 'm', 'Already in this workout');
    if (old) { button(r, 'hit', null, () => shut(name)).setAttribute('aria-label', name); return r; }
    const ticked = () => had || added.some(e => e.name == name);
    const hit = checkRow(r, name, () => {
      const i = added.findIndex(e => e.name == name);
      if (i >= 0) { w.items.splice(w.items.indexOf(added[i]), 1); added.splice(i, 1); } else { const e = newExercise(name); w.items.push(e); added.push(e); }
      noteWeek(ctx.s, ctx.today); ctx.commit();
      setChecked(r, hit, i < 0, null); label();
    });
    r.refresh = () => { r.checked = undefined; setChecked(r, hit, ticked(), null); r.checked = ticked(); };
    r.refresh();
    if (had) { hit.disabled = true; r.style.opacity = .45; }
    return r;
  }

  /* nothing typed: what has been picked so far. Rows that stay glide to their new place, new ones fade in */
  function draw() {
    const t = q.value.trim(), typed = t.length > 1;
    let found = (typed ? search(t) : group ? byGroup(group) : added.map(e => e.name)).filter(n => n != old);
    const more = (typed || group) && found.length > max;
    if (more) found = found.slice(0, max);
    const show = found.map(n => [n, n, false]);
    if (typed && t != old && (!more || max > 6) && !exact(t) && !added.some(e => e.name == t)) show.push(['+' + t, t, true]);
    groups.classList.toggle('off', !!t); names.inert = !!t;
    for (const b of names.children) b.setAttribute('aria-pressed', b.textContent == group);

    const was = new Map([...rows].map(([k, r]) => [k, r.offsetTop])), keep = new Set(show.map(x => x[0]));
    for (const [k, r] of rows) if (!keep.has(k)) { r.remove(); rows.delete(k); }
    list.querySelector('.more')?.remove();
    for (const [k, name, own] of show) {
      if (rows.has(k)) rows.get(k).refresh?.(); else rows.set(k, row(name, own));
      list.append(rows.get(k));
    }
    let i = 0;
    for (const [k, r] of rows) if (!was.has(k)) fadeUp(r, 10, { delay: i++ * 28, fill: 'backwards' }); else if (was.get(k) != r.offsetTop) slideFrom(r, was.get(k) - r.offsetTop);
    if (more) button(list, 'm more', 'Show more', () => { max += 12; draw(); });
  }
  const reset = () => { max = 6; list.scrollTop = 0; draw(); };
  GROUPS.forEach(g => button(names, '', g, () => { group = group == g ? null : g; q.blur(); reset(); }));
  q.oninput = () => { group = null; reset(); };
  q.onfocus = () => { if (q.value) q.select(); };
  q.onkeydown = e => { if (e.key == 'Enter') q.blur(); };
  /* scrolling the results puts the keyboard away */
  list.onscroll = () => { if (document.activeElement == q && list.scrollTop > 24) q.blur(); };

  label();
  phone.classList.add('back'); behind.forEach(x => x.inert = true); root.inert = false; root.offsetWidth; root.classList.add('up');
  draw(); q.focus({ preventScroll: true });
}
