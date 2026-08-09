/**
 * Reader state.
 *
 * Everything a reader accumulates — progress, bookmarks, streaks, highlights,
 * achievements — lives in localStorage under a single versioned key. No
 * account, no server, no cookie banner. It is read once at boot into a React
 * store and written back (debounced) on change.
 */

const KEY = "eb:reader:v1";
const THEME_KEY = "eb:theme";

const EMPTY = {
  progress: {},      // storyId -> { pct, chapter, updatedAt, completedAt }
  bookmarks: [],     // storyId[]
  favorites: [],     // storyId[]
  highlights: {},    // storyId -> [{ id, text, chapter, at }]
  streak: { count: 0, lastDay: null, best: 0, days: [] },
  achievements: [],  // achievement id[]
  stats: { storiesCompleted: 0, chaptersRead: 0, minutesRead: 0 },
  prefs: { reading: false, motion: true, textScale: 1 }
};

function safeParse(raw) {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    return v && typeof v === "object" ? v : null;
  } catch {
    return null;
  }
}

export function loadState() {
  if (typeof localStorage === "undefined") return structuredClone(EMPTY);
  const saved = safeParse(localStorage.getItem(KEY));
  if (!saved) return structuredClone(EMPTY);
  // Shallow-merge so new fields added in later versions get defaults.
  return {
    ...structuredClone(EMPTY),
    ...saved,
    streak: { ...EMPTY.streak, ...(saved.streak || {}) },
    stats: { ...EMPTY.stats, ...(saved.stats || {}) },
    prefs: { ...EMPTY.prefs, ...(saved.prefs || {}) }
  };
}

let writeTimer = null;
export function saveState(state) {
  if (typeof localStorage === "undefined") return;
  clearTimeout(writeTimer);
  writeTimer = setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* quota or private mode — reading still works, it just will not persist */
    }
  }, 220);
}

export function resetState() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/* ---- Theme ------------------------------------------------------------- */

export function getTheme() {
  if (typeof localStorage === "undefined") return "dark";
  return localStorage.getItem(THEME_KEY) || "system";
}

export function applyTheme(theme) {
  const resolved =
    theme === "system"
      ? typeof matchMedia !== "undefined" && matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark"
      : theme;
  if (typeof document !== "undefined") document.documentElement.dataset.theme = resolved;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* ignore */
  }
  return resolved;
}

/* ---- Streaks ----------------------------------------------------------- */

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function daysBetween(a, b) {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000);
}

/** Advance the reading streak. Same day is a no-op; a gap resets to 1. */
export function touchStreak(streak) {
  const today = dayKey();
  if (streak.lastDay === today) return streak;
  const gap = streak.lastDay ? daysBetween(streak.lastDay, today) : Infinity;
  const count = gap === 1 ? streak.count + 1 : 1;
  return {
    count,
    lastDay: today,
    best: Math.max(streak.best || 0, count),
    days: [...(streak.days || []), today].slice(-120)
  };
}

/* ---- Achievements ------------------------------------------------------ */

export const ACHIEVEMENTS = [
  { id: "first-story", name: "Opening Chapter", hint: "Finish your first story", icon: "book" },
  { id: "five-stories", name: "Well Read", hint: "Finish five stories", icon: "stack" },
  { id: "fifteen-stories", name: "Archivist", hint: "Finish fifteen stories", icon: "archive" },
  { id: "night-owl", name: "Night Shift", hint: "Read after midnight", icon: "moon" },
  { id: "streak-3", name: "Three Days Running", hint: "Read three days in a row", icon: "flame" },
  { id: "streak-7", name: "A Full Week", hint: "Read seven days in a row", icon: "flame" },
  { id: "collector", name: "The Collector", hint: "Bookmark ten stories", icon: "bookmark" },
  { id: "highlighter", name: "Margin Notes", hint: "Highlight twenty passages", icon: "quote" },
  { id: "continent", name: "Around the World", hint: "Read stories from six countries", icon: "globe" },
  { id: "century", name: "Time Traveller", hint: "Read stories from four different decades", icon: "clock" },
  { id: "comeback-kid", name: "Comeback Kid", hint: "Finish five comeback stories", icon: "trend" },
  { id: "accidentalist", name: "Happy Accident", hint: "Finish five accidental inventions", icon: "spark" }
];

/**
 * Recompute the earned set from scratch on every change. Cheap, and it means
 * achievements stay correct even if the state was edited or migrated.
 */
export function evaluateAchievements(state, storiesById) {
  const earned = new Set(state.achievements);
  const completed = Object.entries(state.progress).filter(([, p]) => p.completedAt);
  const n = completed.length;

  if (n >= 1) earned.add("first-story");
  if (n >= 5) earned.add("five-stories");
  if (n >= 15) earned.add("fifteen-stories");
  if ((state.streak.count || 0) >= 3) earned.add("streak-3");
  if ((state.streak.count || 0) >= 7) earned.add("streak-7");
  if (state.bookmarks.length >= 10) earned.add("collector");
  if (Object.values(state.highlights).flat().length >= 20) earned.add("highlighter");

  const hour = new Date().getHours();
  if (hour >= 0 && hour < 5 && n >= 1) earned.add("night-owl");

  const done = completed.map(([id]) => storiesById[id]).filter(Boolean);
  if (new Set(done.map((s) => s.country)).size >= 6) earned.add("continent");
  if (new Set(done.map((s) => Math.floor(s.foundedYear / 10) * 10)).size >= 4) earned.add("century");
  if (done.filter((s) => s.tags?.includes("comeback")).length >= 5) earned.add("comeback-kid");
  if (done.filter((s) => s.tags?.includes("accidental")).length >= 5) earned.add("accidentalist");

  return [...earned];
}
