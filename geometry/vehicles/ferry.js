/**
 * A river ferry of today and the landing she lies at, made of a town's own faces (`city-surface.js`): a double-ended hull, a saloon with
 * windows all round that are alight by night, an open upper deck with a rail, a wheelhouse and a mast. She has no name and no mark.
 * Worker-safe.
 *
 * @level whole
 * @module
 */

import { C } from '../builder/primitives.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';

/** Her size, metres: `deck` and `upper` are the heights of her decks over the water, `draught` how deep she lies. */
export const FERRY = Object.freeze({ length: 27, beam: 7, draught: 1.1, deck: 1.05, upper: 3.55 });

/** The landing, metres: how long it is, how broad, and how high it floats. */
export const LANDING = Object.freeze({ length: 20, width: 5, deck: 1.05 });

const HULL = C(0x1f3a34),
  WHITE = C(0xd9d9d2),
  DECK = C(0x6d5a45),
  RED = C(0x6e2a22),
  STEEL = C(0x8d9091),
  DARK = C(0x15181a),
  WINDOW = [0.13, 0.095, 0.055];
const STATIONS = 22;

// Her half breadth and how high her side is, so far (-1 to 1) from her middle.
const breadthAt = t => (FERRY.beam / 2) * (1 - Math.abs(t) ** 3.4) + 0.12,
  sheerAt = t => 0.34 * t * t;

// A strip of her side between two heights over the water, on both sides; `tuck` is how much narrower it is below.
function strake(faces, low, high, tuck, out = 0, inward = false) {
  for (let i = 0; i < STATIONS; i++) {
    const at = k => {
        const t = (k / STATIONS) * 2 - 1;
        return [(t * FERRY.length) / 2, breadthAt(t) + out, sheerAt(t)];
      },
      [a, b] = [at(i), at(i + 1)];
    for (const side of [1, -1]) {
      const corner = ([u, half, sheer], v, narrower) => [u, v + sheer * (v > 0 ? 1 : 0), side * half * narrower],
        [first, last] = side > 0 !== inward ? [a, b] : [b, a];
      faces.face([corner(first, low, tuck), corner(last, low, tuck), corner(first, high, 1), corner(last, high, 1)]);
    }
  }
}

function deckAt(faces, height, inset, follows) {
  for (let i = 0; i < STATIONS; i++) {
    const [t0, t1] = [(i / STATIONS) * 2 - 1, ((i + 1) / STATIONS) * 2 - 1],
      [u0, u1] = [(t0 * FERRY.length) / 2, (t1 * FERRY.length) / 2],
      [b0, b1] = [breadthAt(t0) - inset, breadthAt(t1) - inset],
      [v0, v1] = follows ? [height + sheerAt(t0), height + sheerAt(t1)] : [height, height];
    faces.face([
      [u0, v0, b0],
      [u1, v1, b1],
      [u0, v0, -b0],
      [u1, v1, -b1],
    ]);
  }
}

function rail(faces, [u0, u1], [port, starboard], foot, high = 1.05) {
  faces.use(SURFACE.metal, WHITE, 0.3);
  for (const v of [high * 0.5, high])
    for (const [from, to] of [
      [
        [u0, port],
        [u1, port],
      ],
      [
        [u0, starboard],
        [u1, starboard],
      ],
      [
        [u0, port],
        [u0, starboard],
      ],
      [
        [u1, port],
        [u1, starboard],
      ],
    ])
      faces.bar([from[0], foot + v, from[1]], [to[0], foot + v, to[1]], 0.022);
  const count = Math.round((u1 - u0) / 1.5);
  for (let i = 0; i <= count; i++)
    for (const out of [port, starboard]) {
      const u = u0 + ((u1 - u0) * i) / count;
      faces.bar([u, foot, out], [u, foot + high, out], 0.022);
    }
}

// A house on deck: walls, a band of windows between posts on all four sides, and a roof that laps over it.
function house(faces, { from, to, half, foot, high, band, every, lap }) {
  faces.use(SURFACE.paint, WHITE, 0.4);
  faces.slab([from, to], [foot, foot + band[0]], [-half, half], SIDE.all - SIDE.top - SIDE.bottom);
  faces.slab([from, to], [foot + band[1], foot + high], [-half, half], SIDE.all - SIDE.top - SIDE.bottom);
  faces.use(SURFACE.lamp, WINDOW, 0.1);
  faces.slab([from + 0.05, to - 0.05], [foot + band[0], foot + band[1]], [-half + 0.05, half - 0.05], SIDE.all - SIDE.top - SIDE.bottom);
  faces.use(SURFACE.paint, WHITE, 0.4);
  const posts = (length, put) => {
    const count = Math.max(1, Math.round(length / every));
    for (let i = 0; i <= count; i++) put((i / count) * length);
  };
  posts(to - from, along => {
    const u = Math.min(to - 0.07, Math.max(from + 0.07, from + along));
    for (const out of [half - 0.05, -half + 0.05])
      faces.slab([u - 0.07, u + 0.07], [foot + band[0], foot + band[1]], [out - 0.06, out + 0.06], SIDE.all - SIDE.top - SIDE.bottom);
  });
  posts(half * 2, along => {
    const out = Math.min(half - 0.07, Math.max(-half + 0.07, along - half));
    for (const u of [from + 0.05, to - 0.05])
      faces.slab([u - 0.06, u + 0.06], [foot + band[0], foot + band[1]], [out - 0.07, out + 0.07], SIDE.all - SIDE.top - SIDE.bottom);
  });
  faces.slab([from - lap, to + lap], [foot + high, foot + high + 0.12], [-half - lap, half + lap], SIDE.all);
}

/**
 * Builds the ferry about the frame's origin: her middle at the water's height, her length along the frame.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What she is added to; place its frame first.
 */
export function layFerry(faces) {
  const { beam, draught, deck, upper } = FERRY;
  faces.use(SURFACE.paint, RED, 0.7, 11);
  strake(faces, -draught, 0.16, 0.82);
  faces.use(SURFACE.paint, HULL, 0.45, 12);
  strake(faces, 0.16, deck, 1);
  faces.use(SURFACE.paint, WHITE, 0.45, 13);
  strake(faces, deck, deck + 0.7, 1);
  strake(faces, deck, deck + 0.7, 1, -0.07, true);
  faces.use(SURFACE.paint, DARK, 0.6, 14);
  strake(faces, deck - 0.09, deck + 0.05, 1, 0.07);
  faces.use(SURFACE.wood, DECK, 0.6, 15);
  strake(faces, deck + 0.7, deck + 0.74, 1, 0.03);
  deckAt(faces, deck + 0.74, -0.02, true);
  deckAt(faces, deck + 0.02, 0.05, true);
  house(faces, {
    from: -8.2,
    to: 8.2,
    half: beam / 2 - 0.75,
    foot: deck,
    high: upper - deck - 0.12,
    band: [0.85, 1.95],
    every: 1.5,
    lap: 0.55,
  });
  faces.use(SURFACE.wood, DECK, 0.5, 16);
  faces.slab([-8.6, 8.6], [upper, upper + 0.03], [-beam / 2 + 0.3, beam / 2 - 0.3], SIDE.top);
  rail(faces, [-8.6, 8.6], [-beam / 2 + 0.3, beam / 2 - 0.3], upper);
  // seats on the upper deck, back to back
  for (const u of [-7, -5.4, -3.8, 4, 5.6, 7.2]) {
    faces.use(SURFACE.wood, C(0x8a6a48), 0.5, 17);
    faces.slab([u - 0.42, u + 0.42], [upper + 0.4, upper + 0.45], [-2.1, 2.1], SIDE.all);
    faces.slab([u - 0.03, u + 0.03], [upper + 0.45, upper + 0.9], [-2.1, 2.1], SIDE.all);
    faces.use(SURFACE.metal, STEEL, 0.4);
    for (const out of [-1.9, 0, 1.9]) faces.slab([u - 0.3, u + 0.3], [upper, upper + 0.4], [out - 0.03, out + 0.03], SIDE.all);
  }
  house(faces, { from: -1.4, to: 1.4, half: 1.25, foot: upper, high: 2.15, band: [0.95, 1.85], every: 0.9, lap: 0.3 });
  const top = upper + 2.27;
  faces.use(SURFACE.metal, WHITE, 0.4, 18);
  faces.drum([-0.6, top, 0], 3.2, [0.07, 0.04], 8);
  faces.bar([-0.6, top + 2.1, -0.8], [-0.6, top + 2.1, 0.8], 0.02);
  faces.slab([0.1, 0.7], [top + 0.25, top + 0.32], [-0.7, 0.7], SIDE.all);
  faces.drum([0.4, top, 0], 0.26, [0.06, 0.06], 8);
  faces.use(SURFACE.lamp, [1, 0.95, 0.85], 0.1);
  faces.drum([-0.6, top + 3.2, 0], 0.14, [0.07, 0.05], 8);
  faces.use(SURFACE.paint, C(0xc2562a), 0.5, 19);
  for (const u of [-6.2, 0, 6.2])
    for (const side of [1, -1])
      faces.slab(
        [u - 0.34, u + 0.34],
        [upper + 0.28, upper + 0.92],
        [side * (beam / 2 - 0.24) - 0.05, side * (beam / 2 - 0.24) + 0.05],
        SIDE.all,
      );
}

/**
 * Builds a landing that floats: its long side along the frame, the water before it and the quay behind, `up` metres above the water, to which
 * a gangway leads.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; place its frame first, at the water, in the landing's middle.
 * @param {object} o
 * @param {number} o.gap Metres between the landing and the quay's wall.
 * @param {number} o.up How high the quay stands over the water, metres.
 */
export function layLanding(faces, { gap, up }) {
  const { length, width, deck } = LANDING,
    [left, right, back, front] = [-length / 2, length / 2, -width / 2, width / 2];
  faces.use(SURFACE.metal, C(0x343a3c), 0.8, 21);
  faces.slab([left, right], [-0.7, deck], [back, front], SIDE.all - SIDE.bottom - SIDE.top);
  faces.use(SURFACE.wood, DECK, 0.7, 22);
  faces.slab([left, right], [deck, deck + 0.05], [back, front], SIDE.all);
  // fenders along the side she comes to
  faces.use(SURFACE.paint, DARK, 0.7, 23);
  for (let u = left + 1; u < right; u += 2.2) faces.slab([u - 0.18, u + 0.18], [0.1, deck + 0.12], [front, front + 0.16], SIDE.all);
  // the piles it rises and sinks by
  faces.use(SURFACE.metal, STEEL, 0.6, 24);
  for (const u of [left + 0.6, right - 0.6]) faces.drum([u, -2, back - 0.35], up + 3.6, [0.24, 0.24], 10);
  // a roof on posts, and a bench under it
  for (const u of [-4.6, 0, 4.6]) faces.bar([u, deck, back + 1.2], [u, deck + 2.7, back + 1.2], 0.06);
  faces.use(SURFACE.metal, C(0x2c4a52), 0.4, 25);
  faces.slab([-5.4, 5.4], [deck + 2.7, deck + 2.84], [back + 0.1, back + 3.3], SIDE.all);
  faces.use(SURFACE.lamp, [1, 0.9, 0.75], 0.1);
  for (const u of [-2.8, 2.8]) faces.slab([u - 0.7, u + 0.7], [deck + 2.66, deck + 2.7], [back + 1.4, back + 1.6], SIDE.all);
  faces.use(SURFACE.wood, C(0x8a6a48), 0.5, 26);
  faces.slab([-3.8, 3.8], [deck + 0.42, deck + 0.48], [back + 0.6, back + 1.05], SIDE.all);
  rail(faces, [left + 0.1, -length * 0.36], [back + 0.1, front - 0.1], deck);
  rail(faces, [length * 0.36, right - 0.1], [back + 0.1, front - 0.1], deck);
  // the gangway, up along the wall
  const [low, high] = [length * 0.3, -length * 0.16],
    [near, far] = [back - 0.15, back - 1.65];
  if (gap < 1.7) throw new RangeError('A landing needs 1.7 m between it and the quay for its gangway');
  faces.use(SURFACE.metal, STEEL, 0.5, 27);
  faces.face([
    [high, up, near],
    [low, deck, near],
    [high, up, far],
    [low, deck, far],
  ]);
  faces.face([
    [low, deck - 0.18, near],
    [high, up - 0.18, near],
    [low, deck - 0.18, far],
    [high, up - 0.18, far],
  ]);
  faces.face([
    [high, up - 0.18, near],
    [low, deck - 0.18, near],
    [high, up, near],
    [low, deck, near],
  ]);
  faces.slab([high - 1.7, high], [up - 0.18, up], [-width / 2 - gap, near], SIDE.all);
  faces.slab([low, low + 1.6], [deck, deck + 0.04], [far, near + 0.2], SIDE.all);
  for (const out of [near, far]) {
    for (const v of [0.55, 1.05]) faces.bar([high, up + v, out], [low, deck + v, out], 0.022);
    for (let i = 0; i <= 6; i++) {
      const [u, v] = [high + ((low - high) * i) / 6, up + ((deck - up) * i) / 6];
      faces.bar([u, v, out], [u, v + 1.05, out], 0.022);
    }
  }
}
