/* How to do an exercise: the video, a few tips, what to avoid, last time. */
import { describe, show } from '../measure.js';
import { find, tips, video } from '../library.js';
import { keyOf } from '../plan.js';
import { history } from '../log.js';
import { el, button, svg, ICONS } from './dom.js';

const idIn = link => link.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/))([\w-]{11})/)?.[1];

export function render(ctx, root, ex) {
  const { s } = ctx, name = ex.name, own = !find(name), list = tips(name), demo = video(name);
  const top = el(root, 'div', 'head');
  el(top, 'h1', '', name); button(top, 'm link', 'Back', () => ctx.go('workout'));
  el(root, 'p', 'm', describe(ex));

  const box = el(root, 'div'), word = () => s.videos[name] ? 'Your video' : demo ? `Watch the demo, by ${demo.by}` : 'Find a demo on YouTube';
  let label;
  function poster() {
    box.textContent = '';
    const b = button(box, 'vid wide', null, play); svg(b, ...ICONS.play); label = el(b, 'span', 'm', word());
  }
  function play() {
    const id = s.videos[name] || demo?.id;
    if (!navigator.onLine) return void (label.textContent = 'Videos need a connection.');
    if (!id) return void window.open('https://www.youtube.com/results?search_query=' + encodeURIComponent(`how to do ${name} proper form`), '_blank', 'noopener');
    box.textContent = '';
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${id}?playsinline=1&rel=0`; f.title = `How to do ${name}`;
    /* YouTube refuses to play without knowing which site is asking */
    f.referrerPolicy = 'strict-origin-when-cross-origin'; f.allow = 'fullscreen; encrypted-media; picture-in-picture'; f.allowFullscreen = true;
    el(box, 'div', 'vid').append(f);
  }
  poster();

  if (own) {
    const u = el(root, 'input', 'fld'), error = el(root, 'p', 'm');
    u.type = 'url'; u.placeholder = 'Paste a YouTube link'; u.setAttribute('aria-label', 'YouTube link'); u.value = s.videos[name] ? 'https://youtu.be/' + s.videos[name] : '';
    u.oninput = () => {
      const t = u.value.trim(), id = idIn(t);
      if (id) s.videos[name] = id; else delete s.videos[name];
      error.textContent = t && !id ? 'That doesn’t look like a YouTube link' : '';
      poster(); ctx.commit();
    };
  }
  if (list) {
    list.slice(0, -1).forEach(t => el(root, 'p', 'tip', t));
    el(root, 'p', 'm part', 'Avoid'); el(root, 'p', 'tip', list.at(-1));
  } else {
    const i = el(root, 'input', 'fld');
    i.placeholder = 'Add your own tip'; i.setAttribute('aria-label', 'Your own tip'); i.value = s.notes[name] || '';
    i.oninput = () => { if (i.value.trim()) s.notes[name] = i.value; else delete s.notes[name]; ctx.commit(); };
  }
  const last = history(s, keyOf(ex)).filter(h => h.on != ctx.today).at(-1);
  if (last) { el(root, 'p', 'm part', 'Last time'); el(root, 'p', 'tip', show(last.value, ex.kind)); }
}
/* stops the video */
export const leave = () => document.querySelectorAll('#form iframe').forEach(f => f.remove());
