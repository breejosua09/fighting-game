// A tiny seeded random generator (mulberry32). The match uses it for the little
// cosmetic jitter — dust puffs, spark angles — and the screenshot scenes use it so
// the same seed always stages the same frame.

export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [0, n). */
export function randInt(random, n) {
  return Math.floor(random() * n);
}

/** Pick one element of an array. */
export function randPick(random, list) {
  return list[Math.floor(random() * list.length)];
}
