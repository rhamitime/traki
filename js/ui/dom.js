/* Small building blocks shared by every screen. Text always goes in as text, never as HTML. */
import { sparks } from './motion.js';

export const byId = id => document.getElementById(id);
export function el(parent, tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text != null) e.textContent = text;
  parent.append(e);
  return e;
}
export const button = (parent, className, text, onTap) => { const b = el(parent, 'button', className, text); b.type = 'button'; b.onclick = onTap; return b; };

const NS = 'http://www.w3.org/2000/svg';
export function svg(parent, size, shapes, attrs = {}) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', size); s.setAttribute('aria-hidden', 'true');
  for (const k in attrs) s.setAttribute(k, attrs[k]);
  for (const [tag, a] of shapes) { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); s.append(n); }
  parent.append(s);
  return s;
}
const path = d => ['path', { d }];
export const ICONS = {
  person: ['0 0 22 22', [['circle', { cx: 11, cy: 7.5, r: 3.75 }], path('M3.5 19c.8-4 3.7-5.5 7.5-5.5s6.7 1.5 7.5 5.5')]],
  earlier: ['0 0 18 18', [path('M11 4L6 9l5 5')]], later: ['0 0 18 18', [path('M7 4l5 5-5 5')]],
  back: ['0 0 20 20', [path('M12 4l-6 6 6 6')]], play: ['0 0 24 24', [path('M7 4.5l12 7.5-12 7.5z')]], check: ['0 0 24 24', [path('M7.25 12.25l3.25 3.25 6.25-7')]]
};
/* a chart line through these values */
export function line(values, W, H) {
  const a = Math.min(...values), z = Math.max(...values);
  return values.map((v, i) => `${(i * (W - 4) / (values.length - 1) + 2).toFixed(1)},${(z == a ? H / 2 : H - 4 - (v - a) / (z - a) * (H - 8)).toFixed(1)}`).join(' ');
}

/* title on the left, the profile icon on the right; extra goes in between */
export function head(ctx, root, title) {
  const h = el(root, 'div', 'head');
  if (title != null) el(h, 'h1', '', title);
  const right = el(h, 'span', 'rgt'), who = button(right, 'who', null, () => ctx.go('profile'));
  who.setAttribute('aria-label', 'Your profile'); svg(who, ...ICONS.person);
  return { h, right, who };
}

/* changes a line of text with a short fade */
export function swapText(node, text) {
  if (node.next === text) return;
  const first = node.next === undefined;
  node.next = text;
  if (first) return void (node.textContent = text);
  node.classList.add('out'); clearTimeout(node.timer);
  node.timer = setTimeout(() => { node.textContent = text; node.classList.remove('out'); }, 170);
}

/* ---- checkboxes ---- */
export function checkRow(row, label, onTap) {
  const hit = button(row, 'hit', null, () => { navigator.vibrate?.(8); onTap(); });
  hit.setAttribute('aria-label', label);
  svg(el(row, 'span', 'box'), ...ICONS.check);
  return hit;
}
/* sparks on a fresh check; the last one in a list gets a wider burst */
export function setChecked(row, hit, on, list = row.parentNode) {
  const was = row.checked;
  row.checked = on; row.classList.toggle('done', on); hit.setAttribute('aria-pressed', on);
  if (was !== false || !on) return;
  const box = row.querySelector('.box'), n = list ? list.querySelectorAll('.row.done').length : 0;
  sparks(box);
  if (n > 1 && n == list.querySelectorAll('.row').length) setTimeout(() => sparks(box, true), 260);
}

/* a panel that unfolds under a row */
export function drawer(parent) {
  const o = el(parent, 'div', 'open-ed'), body = el(o, 'div');
  o.inert = true;
  return { o, body, get open() { return o.classList.contains('open'); }, set(on) { o.classList.toggle('open', on); o.inert = !on; } };
}

let noteTimer;
export function note(text) {
  const p = document.querySelector('.phone');
  p.querySelector('.note')?.remove(); clearTimeout(noteTimer);
  const n = el(p, 'div', 'note'); n.setAttribute('role', 'status'); n.textContent = text;
  noteTimer = setTimeout(() => n.remove(), 6000);
}
