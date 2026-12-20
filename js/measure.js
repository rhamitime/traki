/* How exercises are measured, what the sliders offer, and what typed text means. */
const range = (a, b, d) => Array.from({ length: Math.round((b - a) / d) + 1 }, (_, i) => Math.round((a + i * d) * 100) / 100);
const scale = (options, min, max, unit = '', text = String) => ({ options, min, max, unit, text });
const whole = s => ({ ...s, whole: true });
const feet = i => `${Math.floor(i / 12)}'${i % 12}`;

/* options are the slider's usual stops; min and max are what typing may reach */
export const SCALES = {
  weight: scale([...range(0, 50, 2.5), ...range(55, 700, 5)], 0, 1500, ' lb', v => v === 0 ? 'Body' : String(v)),
  sets: whole(scale(range(1, 10, 1), 1, 20)),
  reps: scale(['1', '2', '3', '4', '5', '5–8', '6', '6–8', '8', '8–10', '10', '10–12', '12', '12–15', '15', '15–20', '20', '25', '30', '40', '50'], 1, 500),
  dist: scale(range(.5, 30, .5), .1, 300, ' miles'),
  min: scale(range(5, 180, 5), 1, 1440, ' minutes'),
  sec: scale(range(10, 300, 5), 1, 3600, ' seconds'),
  body: scale(range(60, 600, 1), 60, 600, ' lb'),
  height: scale(range(54, 84, 1), 54, 84, '', feet),
  age: whole(scale(range(14, 80, 1), 14, 80)),
  days: whole(scale(range(1, 7, 1), 1, 7)),
  rest: scale(range(15, 300, 15), 5, 900, ' seconds')
};

export const KINDS = {
  sr: { label: 'Sets and reps', field: 'weight', unit: 'lb' },
  dist: { label: 'Distance', field: 'dist', unit: 'mi' },
  time: { label: 'Time', field: 'min', unit: 'min' },
  hold: { label: 'Sets and seconds', field: 'sec', unit: 'sec' }
};

/* 5'11, 5 11, 511, 58 (5'8), 70 (inches) or a bare 6 */
function inches(t) {
  const m = t.replace(/["\s]+$/, '').match(/^(\d)\D+(\d{1,2})$/);
  if (m) return m[1] * 12 + +m[2];
  if (/^\d{2,3}$/.test(t)) return t.length == 3 || +t < 60 ? t[0] * 12 + +t.slice(1) : +t;
  return /^[4-7]\D*$/.test(t) ? t[0] * 12 : NaN;
}
/* 1,200 is twelve hundred; 137,5 is a decimal */
const number = t => parseFloat(/^[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/.test(t) ? t.replaceAll(',', '') : t.replace(',', '.'));
/* the value a person typed, or null when it makes no sense here */
export function parse(text, s) {
  const t = text.trim();
  if (!t) return null;
  if (s === SCALES.reps) {
    const m = t.match(/^(\d{1,3})(?:\D+(\d{1,3}))?$/);
    return m && +m[1] > 0 && +(m[2] || m[1]) <= s.max && (!m[2] || +m[2] > +m[1]) ? +m[1] + (m[2] ? '–' + +m[2] : '') : null;
  }
  const n = s === SCALES.height ? inches(t) : number(t);
  return isNaN(n) || s.whole && n % 1 || n < s.min || n > s.max ? null : Math.round(n * 100) / 100;
}
const nice = (n, s) => s === SCALES.height ? s.text(n) : n.toLocaleString('en-US');
export const limitText = s => s.whole ? `Whole numbers from ${s.min} to ${s.max}` : s.min === 0 ? `Up to ${nice(s.max, s)}${s.unit}` : `Between ${nice(s.min, s)} and ${nice(s.max, s)}${s.unit}`;

export const show = (v, kind) => v == null ? 'Set weight' : kind == 'sr' && v == 0 ? 'Bodyweight' : `${v} ${KINDS[kind].unit}`;
const count = (n, one) => `${n} ${one}${n == 1 ? '' : 's'}`;
export const describe = e => e.kind == 'sr' ? `${count(e.sets, 'set')} of ${e.reps}${e.each || ''}` : e.kind == 'dist' ? count(e.dist, 'mile')
  : e.kind == 'time' ? count(e.min, 'minute') : `${count(e.sets, 'set')} of ${count(e.sec, 'second')}`;

/* the next small step up, about 10% or less */
export const step = (v, kind) => kind == 'sr' ? (v < 50 ? 2.5 : 5) : kind == 'dist' ? Math.max(.1, Math.floor(v) / 10) : kind == 'time' ? Math.max(1, Math.round(v / 10)) : 5;
