/**
 * Deterministic pseudo-randomness.
 *
 * Every illustration on this platform is generated from a seed string like
 * "coca-cola:ch3". The same seed always produces the same picture, so art is
 * stable across reloads, deploys and server prerenders — but every chapter of
 * every story gets a composition nobody has to draw by hand.
 */

/** xmur3 string hash → 32-bit seed. */
export function hashSeed(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}

/** mulberry32 PRNG. Fast, tiny, good enough for picture-making. */
export function makeRng(seedStr) {
  let a = hashSeed(String(seedStr))();

  const next = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    /** float in [0,1) */
    next,
    /** float in [min,max) */
    range: (min, max) => min + next() * (max - min),
    /** integer in [min,max] inclusive */
    int: (min, max) => Math.floor(min + next() * (max - min + 1)),
    /** true with probability p */
    chance: (p) => next() < p,
    /** uniform pick */
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    /** n uniform picks without replacement (or fewer if arr is short) */
    sample: (arr, n) => {
      const pool = [...arr];
      const out = [];
      while (out.length < n && pool.length) {
        out.push(pool.splice(Math.floor(next() * pool.length), 1)[0]);
      }
      return out;
    },
    /** shuffled copy */
    shuffle: (arr) => {
      const out = [...arr];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
    /** value biased toward the centre of the range (sum of two uniforms) */
    center: (min, max) => {
      const t = (next() + next()) / 2;
      return min + t * (max - min);
    }
  };
}

/** Round to 2dp so generated path strings stay small in the DOM. */
export const r2 = (n) => Math.round(n * 100) / 100;
