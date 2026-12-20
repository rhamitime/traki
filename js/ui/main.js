/* Starts the app: one state, four tabs, two pages behind them. */
import { dayOf } from '../dates.js';
import { open } from '../store.js';
import { byId, button, note } from './dom.js';
import { setMotion } from './motion.js';
import { closeOpen, isOpen } from './picker.js';
import * as setup from './setup.js';
import * as workout from './workout.js';
import * as plan from './plan-screen.js';
import * as nutrition from './nutrition-screen.js';
import * as progress from './progress-screen.js';
import * as form from './form.js';
import * as profile from './profile.js';

const SCREENS = { workout, plan, nutrition, progress, form, profile }, TABS = ['workout', 'plan', 'nutrition', 'progress'], ORDER = Object.keys(SCREENS);
const storage = (() => { try { return localStorage; } catch { return null; } })();
const store = open(storage, dayOf(new Date()));
let current = null, args, timer, warned = false;

/* what every screen gets. tab is the last of the four that was open */
const ctx = window.app = {
  get s() { return store.state; },
  today: dayOf(new Date()),
  tab: 'workout',
  /* saves shortly after the last change, and always before the app goes away */
  commit() { timer ??= setTimeout(flush, 100); },
  replace(state) { store.replace(state); setMotion(state.profile.motion); ctx.commit(); },
  go, rerender
};

function flush() {
  if (timer == null) return;
  clearTimeout(timer); timer = null;
  const r = store.save();
  if (r == 'stale') newer();
  if (r == 'failed' && !warned) note('Couldn’t save. Make a backup in Profile.');
  warned = r == 'failed';
}
/* another copy of the app saved something newer: show that */
function newer() { clearTimeout(timer); timer = null; store.reload(); setMotion(ctx.s.profile.motion); rerender(); }

function draw(name) {
  const root = byId(name);
  root.textContent = '';
  SCREENS[name].render(ctx, root, args);
}
function go(name, with_) {
  closeOpen();
  SCREENS[current]?.leave?.(ctx);
  args = with_;
  if (TABS.includes(name)) ctx.tab = name;
  const root = byId(name);
  if (name == 'progress') { root.classList.remove('show'); root.offsetWidth; }
  draw(name);
  root.offsetWidth;
  ORDER.forEach((n, i) => {
    const v = byId(n);
    v.style.setProperty('--dir', i < ORDER.indexOf(name) ? -1 : 1);
    v.classList.toggle('show', n == name); v.inert = n != name;
  });
  root.scrollTop = 0;
  const k = TABS.indexOf(ctx.tab);
  tabs.forEach((b, i) => i == k ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  byId('tabs').firstElementChild.style.transform = `translateX(${k * 100}%)`;
  current = name;
}
/* the same screen again, where it was */
function rerender() { closeOpen(); const root = byId(current), y = root.scrollTop; draw(current); root.scrollTop = y; }

const tabs = TABS.map(n => button(byId('tabs'), '', byId(n).getAttribute('aria-label'), () => go(n)));

/* a tap anywhere else finishes an open slider. Landing on an exercise's name only closes it */
document.querySelector('.phone').addEventListener('click', e => {
  if (!isOpen() || e.target.closest('.wt,.open-ed,.typ')) return;
  closeOpen();
  if (e.target.closest('.info')) e.stopPropagation();
}, true);
document.addEventListener('keydown', e => { if (e.key == 'Escape') closeOpen(); });

addEventListener('storage', e => { if (e.key == 'workout') newer(); });
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); else newDay(); });
setInterval(newDay, 60000);
/* left open overnight: move to the new day. Yesterday's checks stay on yesterday */
function newDay() {
  const day = dayOf(new Date());
  if (day == ctx.today) return;
  ctx.today = day;
  if (['workout', 'nutrition', 'progress'].includes(current)) rerender();
}

setMotion(ctx.s.profile.motion);
go('workout');
if (!ctx.s.startedOn) setup.render(ctx, byId('setup'));

/* keeps a copy of the app for offline use. A new version waits for the next open, so nothing changes mid-workout */
const worker = navigator.serviceWorker;
if (worker) worker.getRegistration().then(r => {
  if (r?.waiting) {
    worker.addEventListener('controllerchange', () => { flush(); location.reload(); }, { once: true });
    r.waiting.postMessage('use-new-version');
  } else return worker.register('sw.js');
}).catch(() => {});
