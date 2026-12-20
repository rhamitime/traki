/* Motion: one easing, the sparks on a check, and the switch that turns it all off. */
export const EASE = 'cubic-bezier(.22,.8,.24,1)';
const phone = matchMedia('(prefers-reduced-motion: reduce)');
let chosen = null;

export const isCalm = () => chosen == null ? phone.matches : !chosen;
/* true or false is the person's own choice, null follows the phone */
export function setMotion(on) { chosen = on; document.documentElement.classList.toggle('calm', isCalm()); }
phone.addEventListener('change', () => setMotion(chosen));

/* an animation, or nothing when calm. done runs either way */
export function play(node, frames, options, done) {
  if (isCalm()) return void done?.();
  const a = node.animate(frames, { duration: 420, easing: EASE, ...options });
  if (done) a.onfinish = done;
}
export const fadeUp = (node, y = 6, options) => play(node, [{ opacity: 0, transform: `translateY(${y}px)` }, { opacity: 1, transform: 'none' }], options);
export const slideFrom = (node, y) => play(node, [{ transform: `translateY(${y}px)` }, { transform: 'none' }]);
export const scrollMode = () => isCalm() ? 'auto' : 'smooth';

/* sparks: small white-hot points that shoot out with a short tail, slow down, and fade into the black */
const live = [];
let g, frame = 0, glow;
function makeGlow() {
  glow = document.createElement('canvas'); glow.width = glow.height = 64;
  const c = glow.getContext('2d'), k = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, v] of [[0, 1], [.12, .95], [.22, .42], [.5, .1], [1, 0]]) k.addColorStop(at, `rgba(255,255,255,${v})`);
  c.fillStyle = k; c.fillRect(0, 0, 64, 64);
}
export function sparks(node, big) {
  if (isCalm() || !node) return;
  const c = document.getElementById('sparks'), a = c.getBoundingClientRect(), b = node.getBoundingClientRect(), D = Math.min(3, devicePixelRatio || 1);
  const W = Math.round(a.width * D), H = Math.round(a.height * D);
  if (c.width != W || c.height != H) { c.width = W; c.height = H; }
  g = c.getContext('2d'); g.density = D;
  if (!glow) makeGlow();
  node.animate([{ transform: 'scale(.9)' }, { transform: 'scale(1.08)', offset: .4 }, { transform: 'none' }], { duration: 420, easing: EASE });
  const x = b.left - a.left + b.width / 2, y = b.top - a.top + b.height / 2, n = big ? 30 : 14, t0 = performance.now(), turn = Math.random() * 6.283;
  live.push({ x, y, t0, flash: true, life: big ? 520 : 340, r: big ? 46 : 30 });
  for (let i = 0; i < n; i++) {
    const t = turn + (i + (Math.random() - .5) * .8) / n * 6.283;
    live.push({ x, y, t0, c: Math.cos(t), s: Math.sin(t), r0: b.width * .42, d: (big ? 30 : 12) + Math.random() ** .8 * (big ? 58 : 20), life: (big ? 760 : 560) + Math.random() * (big ? 420 : 260), z: .7 + Math.random() * .75 });
  }
  frame ||= requestAnimationFrame(burn);
}
function burn(now) {
  const c = g.canvas, D = g.density;
  g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  for (let i = live.length; i--;) {
    const p = live[i], t = Math.max(0, (now - p.t0) / p.life);
    if (t >= 1) { live.splice(i, 1); continue; }
    if (p.flash) { const r = p.r * (.55 + .45 * t); g.globalAlpha = .5 * (1 - t) * (1 - t); g.drawImage(glow, p.x - r, p.y - r, r * 2, r * 2); continue; }
    const far = k => p.r0 + p.d * (1 - (1 - Math.max(0, k)) ** 3.4), h = far(t), e = far(t - .13), v = t < .45 ? 1 : (1 - (t - .45) / .55) ** 1.8;
    const X = p.x + p.c * h, Y = p.y + p.s * h + 5 * t * t, X2 = p.x + p.c * e, Y2 = p.y + p.s * e + 5 * t * t;
    if (h - e > .6) {
      const l = g.createLinearGradient(X2, Y2, X, Y); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(1, '#fff');
      g.globalAlpha = v * .9; g.strokeStyle = l; g.lineWidth = p.z * 1.25; g.beginPath(); g.moveTo(X2, Y2); g.lineTo(X, Y); g.stroke();
    }
    const z = p.z * (4.6 - 1.6 * t);
    g.globalAlpha = v; g.drawImage(glow, X - z, Y - z, z * 2, z * 2);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(X, Y, p.z * (.95 - .35 * t), 0, 6.283); g.fill();
  }
  g.globalAlpha = 1;
  if (live.length) frame = requestAnimationFrame(burn); else { frame = 0; g.clearRect(0, 0, c.width, c.height); }
}
