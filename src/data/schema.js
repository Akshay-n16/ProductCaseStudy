/**
 * Content schema.
 *
 * A story is authored in two tiers:
 *
 *   brief  — every brand in the library. Identity, statistics, founder note,
 *            a 8-15 event timeline, strategy analysis, lessons, sources.
 *            Everything here is browsable, searchable and filterable.
 *
 *   full   — the flagship storybooks. A brief plus 18-22 authored chapters,
 *            deep founder profile, strategic frameworks, disputed-claims
 *            ledger and an extended source list.
 *
 * The reader is told which tier it is looking at. Nothing is padded to fake
 * depth, and nothing claims research it does not have.
 */

/* ---- Controlled vocabularies ------------------------------------------- */

export const INDUSTRIES = [
  "Food",
  "Beverage",
  "Personal Care",
  "Household",
  "Office & Stationery",
  "Technology",
  "Fashion",
  "Luxury",
  "Toys & Play",
  "Health"
];

/**
 * Story-type facets. These are the "why is this story worth reading" axes the
 * discovery page filters on — deliberately about narrative shape, not category.
 */
export const STORY_TAGS = {
  accidental: {
    label: "Accidental invention",
    blurb: "Nobody set out to make this. It happened while they were trying to make something else."
  },
  mistake: {
    label: "Born from a mistake",
    blurb: "A failed batch, a wrong measurement, a ruined experiment that turned out to be the product."
  },
  war: {
    label: "Forged in wartime",
    blurb: "Rationing, mobilisation or reconstruction made this product necessary."
  },
  experiment: {
    label: "Years in the lab",
    blurb: "Hundreds of formulations before one worked."
  },
  comeback: {
    label: "The comeback",
    blurb: "Written off, near dead, and then back at the top."
  },
  failure: {
    label: "Long failure first",
    blurb: "Years of losing money before the first good year."
  },
  family: {
    label: "Family business",
    blurb: "Built and held across generations."
  },
  immigrant: {
    label: "Immigrant founder",
    blurb: "Started over in a country that was not home."
  },
  rebrand: {
    label: "Saved by a rebrand",
    blurb: "The product barely changed. The story around it changed completely."
  },
  marketing: {
    label: "Marketing masterclass",
    blurb: "The advertising was the innovation."
  },
  rivalry: {
    label: "Great rivalry",
    blurb: "Defined as much by the competitor as by itself."
  },
  patent: {
    label: "Patent drama",
    blurb: "Ownership of the idea was fought over."
  },
  distribution: {
    label: "Distribution genius",
    blurb: "They did not build a better product. They built a better way to reach you."
  },
  packaging: {
    label: "The package was the product",
    blurb: "What it came in mattered as much as what was inside."
  },
  ritual: {
    label: "Invented a daily ritual",
    blurb: "It created a habit that did not previously exist."
  },
  monopoly: {
    label: "Category ownership",
    blurb: "The brand name became the generic word for the thing."
  },
  scarcity: {
    label: "Built on scarcity",
    blurb: "Deliberately hard to get, and stronger for it."
  },
  reinvention: {
    label: "Total reinvention",
    blurb: "The company that ends the story sells something the founder never imagined."
  }
};

export const TAG_KEYS = Object.keys(STORY_TAGS);

/**
 * The narrative spine. Full stories map their chapters onto these beats; the
 * reader's chapter rail groups by act. Not every story uses every beat, and
 * some use a beat twice (two separate near-death moments, say).
 */
export const ACTS = [
  { id: "before", label: "Before", blurb: "The world without it" },
  { id: "origin", label: "Origin", blurb: "The person and the problem" },
  { id: "struggle", label: "Struggle", blurb: "The years it did not work" },
  { id: "break", label: "Breakthrough", blurb: "What finally changed" },
  { id: "empire", label: "Empire", blurb: "Scale, rivalry and reinvention" },
  { id: "today", label: "Today", blurb: "What it became, and what it teaches" }
];

export const CHAPTER_KINDS = {
  narrative: { act: "origin", label: "Chapter" },
  before: { act: "before", label: "The world before" },
  founder: { act: "origin", label: "The founder" },
  problem: { act: "origin", label: "The problem" },
  idea: { act: "origin", label: "The idea" },
  failure: { act: "struggle", label: "The failure" },
  breakthrough: { act: "break", label: "The breakthrough" },
  launch: { act: "break", label: "The launch" },
  turning: { act: "break", label: "The turning point" },
  strategy: { act: "empire", label: "The strategy" },
  rival: { act: "empire", label: "The competition" },
  mistake: { act: "empire", label: "The mistake" },
  neardeath: { act: "empire", label: "Near death" },
  giant: { act: "empire", label: "Becoming a giant" },
  hidden: { act: "today", label: "Hidden history" },
  today: { act: "today", label: "Where they are now" },
  lessons: { act: "today", label: "Lessons" }
};

/* ---- Derivations ------------------------------------------------------- */

export const decadeOf = (year) => (Number.isFinite(year) ? Math.floor(year / 10) * 10 : null);

export const centuryOf = (year) => (Number.isFinite(year) ? Math.floor(year / 100) + 1 : null);

/** Words per minute for narrative prose read on a screen. */
const WPM = 220;

export function countWords(story) {
  let n = 0;
  const add = (s) => {
    if (typeof s === "string") n += s.split(/\s+/).filter(Boolean).length;
  };
  add(story.thesis);
  add(story.hook);
  (story.timeline || []).forEach((e) => {
    add(e.title);
    add(e.text);
  });
  Object.values(story.strategy || {}).forEach(add);
  (story.lessons || []).forEach((l) => {
    add(l.title);
    add(l.text);
  });
  (story.chapters || []).forEach((c) => {
    add(c.title);
    add(c.deck);
    (c.body || []).forEach(add);
    if (c.pullQuote) add(c.pullQuote.text);
    (c.facts || []).forEach((f) => add(f.text));
  });
  return n;
}

export function readingMinutes(story) {
  return Math.max(1, Math.round(countWords(story) / WPM));
}

/**
 * Normalise an authored record into the shape the app consumes. Authoring
 * files stay terse; every default lives here, in one place.
 */
export function normalise(raw) {
  const chapters = (raw.chapters || []).map((c, i) => {
    const kind = c.kind || "narrative";
    return {
      ...c,
      n: i + 1,
      kind,
      act: c.act || CHAPTER_KINDS[kind]?.act || "origin",
      body: Array.isArray(c.body) ? c.body : [c.body].filter(Boolean),
      art: {
        motif: c.art?.motif || raw.motif || "abstract",
        era: c.art?.era ?? c.year ?? raw.foundedYear,
        // The prompt is kept alongside the generated art so real renders can be
        // commissioned later without touching a single component.
        prompt: c.art?.prompt || null,
        src: c.art?.src || null
      }
    };
  });

  const depth = chapters.length >= 12 ? "full" : "brief";
  const story = { ...raw, chapters, depth };

  return {
    ...story,
    slug: raw.id,
    decade: decadeOf(raw.foundedYear),
    tags: raw.tags || [],
    timeline: raw.timeline || [],
    lessons: raw.lessons || [],
    sources: raw.sources || [],
    disputed: raw.disputed || [],
    stats: raw.stats || {},
    strategy: raw.strategy || {},
    readMinutes: readingMinutes(story),
    words: countWords(story)
  };
}

/** Chapter counts per act, for the reader's progress rail. */
export function actBreakdown(chapters) {
  return ACTS.map((act) => ({
    ...act,
    chapters: chapters.filter((c) => c.act === act.id)
  })).filter((a) => a.chapters.length);
}
