// A small seeded random number generator (mulberry32): the same seed gives the same
// survey map, which is what makes the game repeatable and the screenshots deterministic.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number in [min, max) from a random function. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** One item picked from an array, using a random function. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}
