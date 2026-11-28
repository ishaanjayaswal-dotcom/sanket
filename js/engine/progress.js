// Progress on this device only. localStorage key "sanket.v1". No account, nothing leaves the browser.
// Shape (docs/PLAN.md Contracts):
//   {streak: {count, last: "YYYY-MM-DD"|null}, learned: [signId], results: {signId: {band, at}}, minutes: {"YYYY-MM-DD": n}}
// Every storage access is wrapped in try/catch: private windows and blocked storage fall back to memory.

export const KEY = 'sanket.v1';
export const DAILY_GOAL_MINUTES = 10;

export const empty = () => ({ streak: { count: 0, last: null }, learned: [], results: {}, minutes: {} });

/** Local calendar day as "YYYY-MM-DD". */
export function dayKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function shiftDay(key, days) {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + days));
}

function clean(raw) {
  const e = empty();
  if (!raw || typeof raw !== 'object') return e;
  const s = raw.streak && typeof raw.streak === 'object' ? raw.streak : {};
  return {
    streak: { count: Number.isFinite(s.count) ? s.count : 0, last: typeof s.last === 'string' ? s.last : null },
    learned: Array.isArray(raw.learned) ? raw.learned.filter((x) => typeof x === 'string') : [],
    results: raw.results && typeof raw.results === 'object' ? raw.results : {},
    minutes: raw.minutes && typeof raw.minutes === 'object' ? raw.minutes : {},
  };
}

function safeStorage() {
  try { return globalThis.localStorage || null; } catch { return null; }
}

/** Make a progress store over any Storage-like object (tests pass a fake). */
export function createProgress(storage = safeStorage()) {
  let memory = empty();

  function read() {
    try {
      const txt = storage && storage.getItem(KEY);
      if (txt) memory = clean(JSON.parse(txt));
    } catch { /* blocked or corrupt storage: keep the copy in memory */ }
    return structuredClone(memory);
  }

  function write(p) {
    memory = clean(p);
    try { if (storage) storage.setItem(KEY, JSON.stringify(memory)); } catch { /* full or blocked: memory only */ }
    return structuredClone(memory);
  }

  const update = (fn) => { const p = read(); fn(p); return write(p); };

  return {
    read,
    write,
    reset: () => write(empty()),
    /** Add sign ids to the learned list (no duplicates). */
    markLearned: (ids) => update((p) => { for (const id of ids) if (!p.learned.includes(id)) p.learned.push(id); }),
    /** Store the latest camera result for a sign: band is "got" | "close" | "again". */
    setResult: (id, band, at = new Date().toISOString()) => update((p) => { p.results[id] = { band, at }; }),
    /** Add practice minutes to a day. */
    addMinutes: (n, day = dayKey()) => update((p) => { p.minutes[day] = (p.minutes[day] || 0) + Math.max(0, Math.round(n)); }),
    /** One finished lesson on a calendar day keeps the streak: same day no change, next day +1, a gap restarts at 1. */
    touchStreak: (day = dayKey()) => update((p) => {
      const { last, count } = p.streak;
      if (last === day) return;
      p.streak = { count: last === shiftDay(day, -1) ? count + 1 : 1, last: day };
    }),
    /** Streak to show today: kept if the last lesson was today or yesterday, else 0. */
    streakNow: (day = dayKey()) => {
      const { last, count } = read().streak;
      return last === day || last === shiftDay(day, -1) ? count : 0;
    },
    minutesOn: (day = dayKey()) => read().minutes[day] || 0,
    /** This week, Monday first: [{label, day, on}] where on = any minutes that day. */
    week: (day = dayKey()) => {
      const p = read();
      const [y, m, d] = day.split('-').map(Number);
      const mondayOffset = (new Date(y, m - 1, d).getDay() + 6) % 7;
      return ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label, i) => {
        const k = shiftDay(day, i - mondayOffset);
        return { label, day: k, on: (p.minutes[k] || 0) > 0 };
      });
    },
    /** Signs whose latest camera result was Close or Try again, newest first. */
    toPractise: () => {
      const p = read();
      return Object.entries(p.results).filter(([, r]) => r && r.band !== 'got')
        .sort((a, b) => String(b[1].at).localeCompare(String(a[1].at))).map(([id, r]) => ({ id, ...r }));
    },
  };
}

/** The app's one store. Screens import this. */
export const progress = createProgress();
