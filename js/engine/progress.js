// Progress on this device only. localStorage key "sanket.v1". No account, nothing leaves the browser.
// Shape (docs/PLAN.md Contracts):
//   {streak: {count, last: "YYYY-MM-DD"|null}, learned: [signId], shown: [signId], results: {signId: {band, at}}, minutes: {"YYYY-MM-DD": n}}
// Every storage access is wrapped in try/catch: private windows and blocked storage fall back to memory.

export const KEY = 'sanket.v1';
export const DAILY_GOAL_MINUTES = 10;

// "learned" means COVERED: the learner went through the lesson that teaches the sign. It opens the next lesson.
// "shown" means CHECKED: the learner got the quick check right or the camera said Got it. Only "shown" may be
// described as being able to sign it. (Old saved data has no "shown": it is rebuilt from the camera results.)
export const empty = () => ({ streak: { count: 0, last: null }, learned: [], shown: [], results: {}, minutes: {} });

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
  const results = raw.results && typeof raw.results === 'object' ? raw.results : {};
  const shown = Array.isArray(raw.shown) ? raw.shown.filter((x) => typeof x === 'string') : [];
  for (const [id, r] of Object.entries(results)) if (r && r.band === 'got' && !shown.includes(id)) shown.push(id);
  return {
    streak: { count: Number.isFinite(s.count) ? s.count : 0, last: typeof s.last === 'string' ? s.last : null },
    learned: Array.isArray(raw.learned) ? raw.learned.filter((x) => typeof x === 'string') : [],
    shown,
    results,
    minutes: raw.minutes && typeof raw.minutes === 'object' ? raw.minutes : {},
  };
}

function safeStorage() {
  try { return globalThis.localStorage || null; } catch { return null; }
}

/** Make a progress store over any Storage-like object (tests pass a fake). */
export function createProgress(storage = safeStorage()) {
  let memory = empty();
  // True after a write that storage refused (full, blocked). Until a later write succeeds the memory copy is the truth:
  // reading the old stored copy back would make a lesson, a streak or a result vanish in the same tab.
  let unsaved = false;

  function read() {
    if (!unsaved) {
      try {
        const txt = storage && storage.getItem(KEY);
        if (txt) memory = clean(JSON.parse(txt));
      } catch { /* blocked or corrupt storage: keep the copy in memory */ }
    }
    return structuredClone(memory);
  }

  function write(p) {
    memory = clean(p);
    try {
      if (storage) storage.setItem(KEY, JSON.stringify(memory));
      unsaved = false;
    } catch { unsaved = true; /* full or blocked: memory only, and memory wins until a write works */ }
    return structuredClone(memory);
  }

  const update = (fn) => { const p = read(); fn(p); return write(p); };

  return {
    read,
    write,
    /** True while the latest changes live only in memory because storage refused them. */
    hasUnsaved: () => unsaved,
    reset: () => write(empty()),
    /** Add sign ids to the learned (covered) list, no duplicates. Opens the next lesson; says nothing about skill. */
    markLearned: (ids) => update((p) => { for (const id of ids) if (!p.learned.includes(id)) p.learned.push(id); }),
    /** Add sign ids to the shown (checked) list: the quick check was right, or the camera said Got it. */
    markShown: (ids) => update((p) => { for (const id of ids) if (!p.shown.includes(id)) p.shown.push(id); }),
    /** Store the latest camera result for a sign: band is "got" | "close" | "again". "got" also counts as shown. */
    setResult: (id, band, at = new Date().toISOString()) => update((p) => {
      p.results[id] = { band, at };
      if (band === 'got' && !p.shown.includes(id)) p.shown.push(id);
    }),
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
