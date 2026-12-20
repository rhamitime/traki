/* Numbers you slide, or double tap to type. */
import { SCALES, parse, limitText } from '../measure.js';
import { el, button, drawer, swapText } from './dom.js';
import { isCalm, play, scrollMode } from './motion.js';

/* true on the second of two quick taps */
export const doubleTap = () => { let t = -1e9; return () => { const n = performance.now(), again = n - t < 380; t = again ? -1e9 : n; return again; }; };

/* says what does fit, instead of only refusing */
function fits(field, scale) {
  const host = document.querySelector('.phone'), p = host.getBoundingClientRect(), q = field.getBoundingClientRect();
  host.querySelector('.fits')?.remove();
  const n = el(host, 'div', 'fits', limitText(scale)), w = n.offsetWidth;
  n.setAttribute('role', 'status');
  n.style.left = Math.max(12, Math.min(p.width - w - 12, q.left - p.left + q.width / 2 - w / 2)) + 'px';
  n.style.top = q.top - p.top - 44 + 'px';
  n.animate([{ opacity: 0, transform: isCalm() ? 'none' : 'translateY(6px)' }, { opacity: 1, transform: 'none', offset: .1 }, { opacity: 1, transform: 'none', offset: .88 }, { opacity: 0, transform: 'none' }], { duration: 2600, easing: 'ease-out' }).onfinish = () => n.remove();
}

/* any typed number: Enter or leaving saves it, Escape cancels, a value that makes no sense shakes */
function entry(f, { value, scale, label }, save, close) {
  let ended = false;
  f.inputMode = scale.options === SCALES.reps.options ? 'text' : scale.options === SCALES.height.options ? 'numeric' : 'decimal';
  f.enterKeyHint = 'done'; f.autocomplete = 'off'; f.maxLength = 7; f.value = value;
  f.setAttribute('aria-label', label + ', type a value');
  f.focus({ preventScroll: true }); f.select();
  const finish = ok => {
    if (ended) return true;
    const v = ok ? parse(f.value, scale) : null;
    if (ok && f.value.trim() && v == null) {
      fits(f, scale); f.select();
      play(f, [0, -6, 6, -4, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 300 });
      return false;
    }
    ended = true;
    if (ok) document.querySelector('.fits')?.remove();
    close();
    if (v != null) save(v);
    return true;
  };
  f.onclick = e => e.stopPropagation();
  f.onkeydown = e => { e.stopPropagation(); if (e.key == 'Enter') finish(true); if (e.key == 'Escape') finish(false); };
  f.onblur = () => finish(true) || finish(false);
}

/* type right on top of a number that is showing: same place, same size */
export function typeOver(node, host, o, onSave) {
  if (host.querySelector('.typ')) return;
  const a = node.getBoundingClientRect(), b = host.getBoundingClientRect(), c = getComputedStyle(node), W = Math.max(72, a.width), mid = c.textAlign == 'center';
  const f = el(host, 'input', 'typ');
  Object.assign(f.style, {
    width: W + 'px', height: a.height + 8 + 'px', top: a.top - b.top - 4 + 'px', left: (mid ? a.left + a.width / 2 - W / 2 : a.right - W) - b.left + 'px',
    fontSize: Math.max(16, parseFloat(c.fontSize)) + 'px', textAlign: mid ? 'center' : 'right'
  });
  node.style.visibility = 'hidden';
  entry(f, o, onSave, () => { f.remove(); node.style.visibility = ''; play(node, [{ opacity: .3 }, { opacity: 1 }], { duration: 260 }); });
}

/* a number strip. Returns a function that moves it to a value: at once, or gliding there */
export function picker(parent, { label, scale, value, size = '' }, onChange) {
  const wide = size == 'xl' ? 96 : 60, text = scale.text;
  const box = el(parent, 'div', `pk full ${size}`), sw = el(box, 'div', 'sw'), t = el(sw, 'div', 'strp');
  t.tabIndex = 0; t.setAttribute('role', 'slider'); t.setAttribute('aria-label', label);
  const num = x => typeof x == 'number' ? x : isNaN(parseFloat(x)) ? -1 : parseFloat(x);
  const list = [...scale.options], spot = v => { const k = list.findIndex(x => num(x) > num(v)); return k < 0 ? list.length : k; };
  if (value != null && !list.includes(value)) list.splice(spot(value), 0, value);
  let i = Math.max(0, list.indexOf(value)), ready = false;
  const cells = list.map(o => el(t, 'span', '', text(o)));
  t.setAttribute('aria-valuemin', 0);

  const choose = k => {
    cells[i].classList.remove('c'); i = k; cells[i].classList.add('c');
    t.setAttribute('aria-valuemax', list.length - 1); t.setAttribute('aria-valuenow', i); t.setAttribute('aria-valuetext', text(list[i]));
  };
  const to = (k, smooth) => t.scrollTo({ left: k * wide, behavior: smooth ? scrollMode() : 'auto' });
  choose(i);
  requestAnimationFrame(() => { to(i); requestAnimationFrame(() => ready = true); });
  t.onscroll = () => {
    if (!ready || !t.isConnected || !t.clientWidth) return;
    const k = Math.max(0, Math.min(list.length - 1, Math.round(t.scrollLeft / wide)));
    if (k != i) { choose(k); navigator.vibrate?.(4); onChange(list[k]); }
  };

  const put = (v, smooth) => {
    if (!list.includes(v)) {
      const k = spot(v), c = document.createElement('span');
      c.textContent = text(v); t.insertBefore(c, cells[k] || null); cells.splice(k, 0, c); list.splice(k, 0, v);
      if (k <= i) i++;
    }
    const k = list.indexOf(v);
    if (!smooth) { choose(k); onChange(v); }
    to(k, smooth);
  };
  const type = () => {
    if (sw.querySelector('input')) return;
    const f = el(sw, 'input'); sw.classList.add('ty');
    entry(f, { value: num(list[i]) < 0 ? '' : text(list[i]) == 'Body' ? 0 : text(list[i]), scale, label }, v => put(v), () => { f.remove(); sw.classList.remove('ty'); });
  };
  const tap = x => { const b = t.getBoundingClientRect(), k = i + Math.round((x - b.left - b.width / 2) / wide); if (k == i) type(); else if (list[k] != null) to(k, true); };

  /* a finger scrolls by itself; a mouse drags */
  let x0 = null, s0, moved;
  t.onpointerdown = e => { if (e.pointerType != 'mouse') return; x0 = e.clientX; s0 = t.scrollLeft; moved = false; t.setPointerCapture(e.pointerId); };
  t.onpointermove = e => { if (x0 == null) return; const d = e.clientX - x0; if (Math.abs(d) > 4) moved = true; if (moved) { t.classList.add('drg'); t.scrollLeft = s0 - d; } };
  t.onpointerup = t.onpointercancel = e => { if (x0 == null) return; x0 = null; if (moved) { to(i, true); setTimeout(() => t.classList.remove('drg'), 320); } else tap(e.clientX); };
  t.onclick = e => { if (e.pointerType && e.pointerType != 'mouse') tap(e.clientX); };
  t.onkeydown = e => {
    if (e.key == 'Enter') { e.preventDefault(); return type(); }
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (d && list[i + d] != null) { e.preventDefault(); to(i + d); }
  };
  return (v, instant) => put(v, !instant);
}

/* ---- a row's own number, with its slider folded underneath ---- */
let openRow = null;
export const closeOpen = () => { openRow?.(); openRow = null; };
export const isOpen = () => !!openRow;

/* o: label, name (for screen readers), scale, value(), text(), first (shown when nothing is set yet), unset() (closed again without choosing), onChange(v), hint(), next() */
export function valueRow(row, host, o) {
  const b = button(row, 'wt'), v = el(b, 'span', 'swap'), tryIt = el(b, 'span', 'try m gone'), tryText = el(tryIt, 'span');
  const d = drawer(host), again = doubleTap();
  let move, hint, later, at, guess = false;
  const refresh = () => {
    const n = o.next?.();
    if (n) tryText.textContent = 'Try ' + n;
    tryIt.classList.toggle('gone', !n);
    v.textContent = o.text();
    b.setAttribute('aria-label', `${o.name}, ${o.text()}, change`);
  };
  const light = on => { row.parentNode?.classList.toggle('fo', on); row.classList.toggle('cur', on); };
  const shut = () => {
    clearTimeout(later); d.set(false); light(false);
    /* only looked at: take the first guess back, unless this same tap checks it off */
    if (guess) { guess = false; setTimeout(() => { o.unset(); refresh(); }); }
  };
  b.onclick = () => {
    const typing = again(), was = d.open;
    clearTimeout(later);
    if (was && !typing) return closeOpen();
    if (!was) closeOpen();
    if (o.value() == null) { o.onChange(o.first); guess = true; refresh(); }
    const next = o.next?.();
    move ??= picker(d.body, { label: o.label, scale: o.scale(), value: o.value() }, z => { at = z; if (d.open) { guess = false; o.onChange(z); refresh(); } });
    if (o.hint) { hint ??= el(d.body, 'p', 'm why'); hint.textContent = o.hint(); }
    d.set(true); light(true); openRow = shut;
    /* closed while still sliding: start again from the number that counts */
    if (at != null && at != o.value()) move(o.value(), true);
    if (typing) typeOver(v, row, { value: o.value(), scale: o.scale(), label: `${o.name} ${o.label}` }, z => move(z, true));
    else if (next) later = setTimeout(() => move(next), 420);
  };
  refresh();
  return refresh;
}
