/* One object holds everything. The shape is written down in the build plan under "Shared types". */
const KEY = 'workout', PREV = 'workout-prev';
const BY_NAME = ['current', 'starts', 'videos', 'notes'];
const map = o => Object.assign(Object.create(null), o);

export const blank = today => ({
  v: 1, rev: 0,
  profile: { name: '', height: 70, weight: 170, age: 25, ageOn: today, sex: null, goal: 'build', goalOn: today, days: 4, rest: 90, motion: null, savedOn: null },
  startedOn: null,
  week: Array(7).fill(null), removed: {}, moves: {}, schedule: [],
  log: {}, current: map(), starts: map(), videos: map(), notes: map(),
  meals: {}, weighIns: [], groceries: []
});

/* maps keyed by what people type must not find built-in names like "constructor" */
export function revive(raw) {
  for (const k of BY_NAME) raw[k] = map(raw[k]);
  /* the first test version filed some lifts and runs under other keys */
  for (const d of Object.values(raw.log)) for (const e of d.entries) {
    const from = e.key, end = '|' + e.kind;
    if (e.kind == 'sr') { if (from.endsWith(end)) e.key = from.slice(0, -3); } else if (!from.endsWith(end)) e.key += end;
    if (e.key != from && from in raw.starts) { raw.starts[e.key] = raw.starts[from]; delete raw.starts[from]; }
  }
  return raw;
}

const read = t => { try { const s = JSON.parse(t); return s?.v === 1 ? revive(s) : null; } catch { return null; } };
const get = (st, k) => { try { return st.getItem(k); } catch { return null; } };

export function open(storage, today) {
  const load = () => read(get(storage, KEY)) ?? read(get(storage, PREV)) ?? blank(today);
  const app = {
    state: load(),
    save() {
      const now = get(storage, KEY), other = read(now);
      if (other && other.rev > app.state.rev) return 'stale';
      const rev = app.state.rev++;
      try {
        if (other) storage.setItem(PREV, now);
        storage.setItem(KEY, JSON.stringify(app.state));
        return 'ok';
      } catch { app.state.rev = rev; return 'failed'; }
    },
    reload: () => app.state = load(),
    replace: s => app.state = Object.assign(s, { rev: app.state.rev })
  };
  return app;
}
