/**
 * Film stocks.
 *
 * The whole platform shares one visual language: a cinematic frame graded to
 * the era it depicts. A chapter set in 1886 gets albumen-print sepia; a chapter
 * set in 1987 gets Kodak Gold pushed two stops. This is what makes 1,000
 * generated illustrations feel like one art department made them.
 *
 * Each stock defines:
 *   sky    3-stop vertical grade, top → horizon
 *   sun    the light source disc
 *   haze   atmospheric scatter near the horizon
 *   depth  silhouette bands, far → near (aerial perspective: far = lighter)
 *   fore   the foreground subject silhouette
 *   spark  highlight / rim light / practical lights
 */

export const STOCKS = {
  /* pre-1900 — albumen print, wet plate */
  albumen: {
    label: "Albumen print",
    sky: ["#2b1d12", "#6b4526", "#c78f4d"],
    sun: "#f6d6a0",
    haze: "#d9a969",
    depth: ["#8f6237", "#6b452a", "#4a2e1d", "#2c1a10"],
    fore: "#190f09",
    spark: "#ffd9a0"
  },

  /* 1900–1919 — hand-tinted postcard */
  postcard: {
    label: "Hand-tinted postcard",
    sky: ["#243447", "#5b6f7d", "#c9a882"],
    sun: "#ffe3b0",
    haze: "#b99a76",
    depth: ["#8a9490", "#6d7b78", "#465352", "#232d2e"],
    fore: "#131b1c",
    spark: "#ffe7bd"
  },

  /* 1920s — nitrate stock, brass and lacquer */
  nitrate: {
    label: "Nitrate stock",
    sky: ["#151021", "#3d2b45", "#a4713f"],
    sun: "#ffcf8a",
    haze: "#8f5f3d",
    depth: ["#7a5a55", "#57403f", "#38282a", "#1e1518"],
    fore: "#100b0f",
    spark: "#ffc776"
  },

  /* 1930s — dust bowl panchromatic */
  panchromatic: {
    label: "Panchromatic",
    sky: ["#3a3730", "#7a6f5c", "#c9b48c"],
    sun: "#f2e2bd",
    haze: "#b9a583",
    depth: ["#9a8f76", "#726955", "#4d463a", "#2a2620"],
    fore: "#181611",
    spark: "#f7ecd0"
  },

  /* 1940s — wartime, cold light and smoke */
  wartime: {
    label: "Wartime",
    sky: ["#101822", "#2c3c48", "#6d7b74"],
    sun: "#cfd8cd",
    haze: "#7f8a80",
    depth: ["#6f7a72", "#4e574f", "#333a35", "#1b1f1d"],
    fore: "#0d100f",
    spark: "#dfe8dc"
  },

  /* 1950s — Kodachrome, the most saturated stock ever made */
  kodachrome: {
    label: "Kodachrome",
    sky: ["#0f4c5c", "#2a8a99", "#f4d58d"],
    sun: "#fff3c4",
    haze: "#f0b07a",
    depth: ["#e07a5f", "#bf5f4a", "#8c4436", "#4a2620"],
    fore: "#20120f",
    spark: "#ffe9a8"
  },

  /* 1960s — new wave, mustard and avocado */
  newwave: {
    label: "New wave",
    sky: ["#2b2114", "#8a5a1e", "#e0a83c"],
    sun: "#ffe08a",
    haze: "#d08a3a",
    depth: ["#b08a3c", "#87703a", "#5c5230", "#31301e"],
    fore: "#191708",
    spark: "#ffe58f"
  },

  /* 1970s — faded Polaroid, orange shift */
  polaroid: {
    label: "Polaroid SX-70",
    sky: ["#3d2a2a", "#8a5245", "#e2a071"],
    sun: "#ffdcb0",
    haze: "#d68f68",
    depth: ["#c08d6e", "#96674f", "#664434", "#38251d"],
    fore: "#1e1310",
    spark: "#ffd9ac"
  },

  /* 1980s — neon, magenta and cyan */
  neon: {
    label: "Neon",
    sky: ["#100a2a", "#3b1a5c", "#9b2f6e"],
    sun: "#ff7bc6",
    haze: "#7a2a72",
    depth: ["#5c3a8c", "#432a6b", "#2b1a49", "#160d28"],
    fore: "#0a0618",
    spark: "#5df2f2"
  },

  /* 1990s–2000s — cool consumer film, silver and cyan */
  millennium: {
    label: "Millennium",
    sky: ["#0d1a26", "#22485e", "#6fa3ac"],
    sun: "#dff3f2",
    haze: "#87b4b6",
    depth: ["#7d9aa2", "#5a747d", "#3a4d55", "#1d272c"],
    fore: "#0c1216",
    spark: "#c9f0ef"
  },

  /* 2010s+ — near-monochrome, one hot accent */
  modern: {
    label: "Modern",
    sky: ["#0a0a0c", "#1b1b21", "#3a3a44"],
    sun: "#f2f0ec",
    haze: "#4d4d58",
    depth: ["#5a5a66", "#42424c", "#2c2c34", "#17171c"],
    fore: "#0b0b0e",
    spark: "#ffffff"
  },

  /* forward-looking chapters */
  future: {
    label: "Future",
    sky: ["#05070f", "#101a35", "#2a4a7a"],
    sun: "#a8d8ff",
    haze: "#3a6a9c",
    depth: ["#3f6796", "#2d4c70", "#1d334c", "#0f1c2b"],
    fore: "#070b12",
    spark: "#8fe6ff"
  }
};

const ERA_TABLE = [
  [1900, "albumen"],
  [1920, "postcard"],
  [1930, "nitrate"],
  [1940, "panchromatic"],
  [1950, "wartime"],
  [1960, "kodachrome"],
  [1970, "newwave"],
  [1980, "polaroid"],
  [1992, "neon"],
  [2009, "millennium"],
  [2035, "modern"]
];

/** Map a year (number, "1886", "1970s", "c. 1905") to a film stock key. */
export function stockForYear(year) {
  if (!year) return "modern";
  if (typeof year === "string" && STOCKS[year]) return year;
  const m = String(year).match(/\d{4}/);
  if (!m) return "modern";
  const y = Number(m[0]);
  for (const [ceiling, key] of ERA_TABLE) {
    if (y < ceiling) return key;
  }
  return "future";
}

export function getStock(era) {
  return STOCKS[era] || STOCKS[stockForYear(era)] || STOCKS.modern;
}

/* ---- Colour maths ------------------------------------------------------- */

function hexToRgb(hex) {
  const h = hex.replace("#", "");
  const n = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const v = parseInt(n, 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

const clamp255 = (n) => Math.max(0, Math.min(255, Math.round(n)));

function rgbToHex([r, g, b]) {
  return "#" + [r, g, b].map((c) => clamp255(c).toString(16).padStart(2, "0")).join("");
}

/** Linear blend between two hex colours. t=0 → a, t=1 → b. */
export function mix(a, b, t) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex([0, 1, 2].map((i) => A[i] + (B[i] - A[i]) * t));
}

/** Push a hex colour toward white (t>0) or black (t<0). */
export function shade(hex, t) {
  return t >= 0 ? mix(hex, "#ffffff", t) : mix(hex, "#000000", -t);
}

/** Relative luminance, for picking legible text over generated art. */
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Grade a film stock toward a brand's signature colour.
 * Coca-Cola chapters stay Coca-Cola red-ish across every era; the era still
 * decides the overall mood. Strength is deliberately gentle (0.18–0.3) so the
 * period grade survives.
 */
export function gradeStock(stock, brandColor, strength = 0.22) {
  if (!brandColor) return stock;
  return {
    ...stock,
    sky: stock.sky.map((c, i) => mix(c, brandColor, strength * (0.4 + i * 0.35))),
    haze: mix(stock.haze, brandColor, strength * 1.1),
    depth: stock.depth.map((c) => mix(c, brandColor, strength * 0.55)),
    spark: mix(stock.spark, brandColor, strength * 0.5)
  };
}
