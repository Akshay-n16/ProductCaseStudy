/**
 * The library.
 *
 * Brand files supply the catalogue record for every story. Story files under
 * ./stories/ supply the authored chapters, deep founder profile and strategic
 * frameworks for the flagship titles, and are merged in by id.
 *
 * Adding a new full storybook means dropping one file into ./stories/ — the
 * glob picks it up, the record is upgraded from brief to full, and it appears
 * everywhere in the app automatically.
 */

import { normalise, decadeOf, STORY_TAGS, INDUSTRIES } from "./schema.js";

import { beverage } from "./brands/beverage.js";
import { food } from "./brands/food.js";
import { personalCare } from "./brands/personal-care.js";
import { householdOffice } from "./brands/household-office.js";
import { techPlay } from "./brands/tech-play.js";
import { fashionLuxury } from "./brands/fashion-luxury.js";
import { india } from "./brands/india.js";
import { health } from "./brands/health.js";

const CATALOG = [
  ...beverage,
  ...food,
  ...personalCare,
  ...householdOffice,
  ...techPlay,
  ...fashionLuxury,
  ...india,
  ...health
];

// Eagerly collect authored storybooks. Each module default-exports one object.
const storyModules = import.meta.glob("./stories/*.js", { eager: true });

const STORYBOOKS = Object.values(storyModules).reduce((acc, mod) => {
  const s = mod.default || mod.story;
  if (s?.id) acc[s.id] = s;
  return acc;
}, {});

function merge(brand) {
  const book = STORYBOOKS[brand.id];
  if (!book) return brand;
  return {
    ...brand,
    chapters: book.chapters || [],
    founder: { ...brand.founder, ...(book.founder || {}) },
    frameworks: book.frameworks || null,
    disputed: [...(brand.disputed || []), ...(book.disputed || [])],
    sources: [...(brand.sources || []), ...(book.sources || [])],
    strategy: { ...brand.strategy, ...(book.strategy || {}) },
    lessons: book.lessons || brand.lessons
  };
}

export const stories = CATALOG.map((b) => normalise(merge(b))).sort((a, b) =>
  a.name.localeCompare(b.name)
);

export const storiesById = Object.fromEntries(stories.map((s) => [s.id, s]));

export const fullStories = stories.filter((s) => s.depth === "full");
export const briefStories = stories.filter((s) => s.depth === "brief");

/* ---- Facets ------------------------------------------------------------ */

const countBy = (key) => {
  const m = new Map();
  stories.forEach((s) => {
    const v = typeof key === "function" ? key(s) : s[key];
    (Array.isArray(v) ? v : [v]).filter((x) => x != null).forEach((x) => m.set(x, (m.get(x) || 0) + 1));
  });
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([value, count]) => ({ value, count }));
};

export const facets = {
  industry: countBy("industry").filter((f) => INDUSTRIES.includes(f.value)),
  country: countBy("country"),
  decade: countBy((s) => decadeOf(s.foundedYear)).sort((a, b) => a.value - b.value),
  century: countBy((s) => (s.foundedYear < 1900 ? "1800s" : s.foundedYear < 2000 ? "1900s" : "2000s")),
  tag: countBy("tags").map((f) => ({ ...f, ...STORY_TAGS[f.value] })).filter((f) => f.label),
  company: countBy("company")
};

export const founders = stories
  .filter((s) => s.founder?.name)
  .map((s) => ({
    name: s.founder.name,
    life: s.founder.life,
    note: s.founder.note,
    storyId: s.id,
    storyName: s.name,
    country: s.country,
    color: s.color,
    motif: "portrait",
    year: s.foundedYear
  }));

/* ---- Curated rails ----------------------------------------------------- */

/**
 * Deterministic rotation. The "featured" and "trending" selections change over
 * the week without any server, and without differing between the prerendered
 * HTML and the hydrated app on the same day.
 */
function rotate(list, n, offset = 0) {
  if (!list.length) return [];
  const epochDay = Math.floor(Date.now() / 86400000);
  const start = (epochDay * 7 + offset * 13) % list.length;
  return Array.from({ length: Math.min(n, list.length) }, (_, i) => list[(start + i) % list.length]);
}

export const rails = {
  featured: () => rotate(fullStories.length ? fullStories : stories, 1)[0],
  trending: () => rotate(stories, 8, 1),
  recent: () => [...stories].sort((a, b) => b.foundedYear - a.foundedYear).slice(0, 8),
  comebacks: () => stories.filter((s) => s.tags.includes("comeback")),
  accidents: () => stories.filter((s) => s.tags.includes("accidental") || s.tags.includes("mistake")),
  wartime: () => stories.filter((s) => s.tags.includes("war")),
  longest: () => [...stories].sort((a, b) => b.words - a.words).slice(0, 8),
  oldest: () => [...stories].sort((a, b) => a.foundedYear - b.foundedYear).slice(0, 8)
};

/** One business lesson per week, pulled deterministically from the corpus. */
export function lessonOfTheWeek() {
  const all = stories.flatMap((s) => (s.lessons || []).map((l) => ({ ...l, story: s })));
  if (!all.length) return null;
  const week = Math.floor(Date.now() / (7 * 86400000));
  return all[week % all.length];
}

/* ---- Search ------------------------------------------------------------ */

const norm = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");

const INDEX = stories.map((s) => ({
  id: s.id,
  hay: norm(
    [
      s.name,
      s.object,
      s.company,
      s.country,
      s.city,
      s.industry,
      s.founder?.name,
      s.tagline,
      s.thesis,
      s.founded,
      ...s.tags.map((t) => STORY_TAGS[t]?.label || t),
      ...(s.timeline || []).map((e) => e.title)
    ].join(" · ")
  )
}));

/**
 * Scored search. Exact name matches always outrank body matches, so typing
 * "nike" never buries Nike under stories that merely mention it.
 */
export function search(query, { filters = {}, limit = 200 } = {}) {
  const q = norm(query).trim();
  const terms = q.split(/\s+/).filter(Boolean);

  let results = stories;

  if (filters.industry?.length) results = results.filter((s) => filters.industry.includes(s.industry));
  if (filters.country?.length) results = results.filter((s) => filters.country.includes(s.country));
  if (filters.decade?.length) results = results.filter((s) => filters.decade.includes(s.decade));
  if (filters.tag?.length) results = results.filter((s) => filters.tag.every((t) => s.tags.includes(t)));
  if (filters.depth?.length) results = results.filter((s) => filters.depth.includes(s.depth));

  if (!terms.length) return results;

  const byId = Object.fromEntries(INDEX.map((r) => [r.id, r.hay]));

  return results
    .map((s) => {
      const hay = byId[s.id];
      const name = norm(s.name);
      let score = 0;
      for (const t of terms) {
        if (!hay.includes(t)) return null;
        if (name === t) score += 100;
        else if (name.startsWith(t)) score += 50;
        else if (name.includes(t)) score += 25;
        else score += 5;
      }
      return { s, score };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || a.s.name.localeCompare(b.s.name))
    .slice(0, limit)
    .map((r) => r.s);
}

/** Stories most like this one, for the end-of-story rail. */
export function related(story, n = 4) {
  return stories
    .filter((s) => s.id !== story.id)
    .map((s) => {
      let score = 0;
      score += s.tags.filter((t) => story.tags.includes(t)).length * 3;
      if (s.industry === story.industry) score += 2;
      if (s.country === story.country) score += 2;
      if (Math.abs(s.foundedYear - story.foundedYear) < 20) score += 1;
      if (s.depth === "full") score += 1;
      return { s, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((r) => r.s);
}

export { STORY_TAGS, INDUSTRIES };
