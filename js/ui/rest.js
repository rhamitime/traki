/* The rest timer. It counts to a clock time, so a locked phone can't make it drift. No sound: a small spark and a buzz. */
import { sparks } from './motion.js';

let end = 0, timer, face = null, length = 90;
export const clock = n => Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');

function paint(text, on, label) {
  if (!face?.isConnected) return;
  face.classList.toggle('on', on); face.firstChild.textContent = text; face.setAttribute('aria-label', label);
}
const idle = () => paint('Rest ' + clock(length), false, `Start a ${clock(length)} rest`);
function tick() {
  const left = Math.ceil((end - Date.now()) / 1000);
  if (left > 0) return paint(clock(left), true, 'Resting, tap to stop');
  clearInterval(timer); end = 0;
  paint('Go', true, 'Rest over');
  navigator.vibrate?.([70, 90, 70]);
  if (face?.isConnected) sparks(face.firstChild);
  timer = setTimeout(idle, 2600);
}
export function start(seconds) { clearInterval(timer); length = seconds; end = Date.now() + seconds * 1000; tick(); timer = setInterval(tick, 200); }
export function stop() { clearInterval(timer); end = 0; idle(); }
/* the button that shows it; a tap starts or stops it */
export function show(button, seconds) {
  face = button; length = seconds;
  button.onclick = () => end ? stop() : start(length);
  if (end) tick(); else idle();
}
