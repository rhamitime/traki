/* Days are 'YYYY-MM-DD' text. A day turns over at 4 a.m., so a late workout stays on its evening. */
const DAY = 864e5;
const num = day => { const [y, m, d] = day.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const text = n => new Date(n).toISOString().slice(0, 10);

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const dayOf = d => text(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate() - (d.getHours() < 4 ? 1 : 0)));
export const addDays = (day, n) => text(num(day) + n * DAY);
export const gap = (a, b) => Math.round((num(b) - num(a)) / DAY);
export const weekday = day => (new Date(num(day)).getUTCDay() + 6) % 7;
export const weekStart = day => addDays(day, -weekday(day));
export const short = day => { const [, m, d] = day.split('-').map(Number); return MONTHS[m - 1].slice(0, 3) + ' ' + d; };
