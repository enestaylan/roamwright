/**
 * The ferries of a town of today and the landing they lie at, made of a town's own faces (`city-surface.js`): double-ended hulls with one
 * saloon or two over each other, windows all round that are alight by night, an open upper deck with a rail and seats, a wheelhouse in
 * the middle or one at each end, a funnel, a mast. They have no name and no mark. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { FERRY, FERRY_FORMS, layFerry } from 'roamwright/geometry/vehicles/ferry.js';
 *
 * const faces = new CityFaces(),
 *   frame = { x: 40, y: 0, z: 12, ax: 1, az: 0, nx: 0, nz: 1 }; // at the water, her bow along `ax`, `az`
 * layFerry(faces.place(frame)); // a river's: one saloon under an open deck, a wheelhouse in the middle
 * layFerry(faces.place(frame), FERRY_FORMS.harbour); // a harbour's steamer: two saloons, a wheelhouse at each end, a tall funnel
 * layFerry(faces.place(frame), { ...FERRY, length: 14, beam: 4.4, seats: 2, wheelhouses: 'fore', colours: { hull: 0xe6e2d6, house: 0x8a5a34 } });
 * ```
 *
 * @level whole
 * @need a ferry or a harbour steamer of today
 * @module
 */

import { C } from '../builder/primitives.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';

/**
 * How a ferry is made; metres.
 * @typedef {object} FerryForm
 * @property {number} length From end to end. @property {number} beam Her breadth.
 * @property {number} draught How deep she lies. @property {number} deck How high her main deck is over the water.
 * @property {number} upper How high her open upper deck is.
 * @property {number} [saloons=1] How many saloons lie over one another between the two, 1 or 2.
 * @property {number} [seats=6] Rows of seats on the upper deck.
 * @property {'middle' | 'fore' | 'ends'} [wheelhouses='middle'] Where she is steered from.
 * @property {{ high: number, thick: number, bands?: number[] }} [funnel] Its height over the upper deck, its breadth, and the colours of its
 *   bands from the foot up, sRGB; none if not given.
 * @property {boolean} [awning=false] Whether canvas on posts shades part of the upper deck.
 * @property {{ boot?: number, hull?: number, bulwark?: number, house?: number, deck?: number, trim?: number }} [colours] sRGB: what is under
 *   the water, her side, the side over it, her houses, her decks and the line round her.
 */

/** A river's ferry, metres: `deck` and `upper` are the heights of her decks over the water, `draught` how deep she lies. @type {FerryForm} */
export const FERRY = Object.freeze({ length: 27, beam: 7, draught: 1.1, deck: 1.05, upper: 3.55 });

/** Ferries of other waters, by name. @type {Object<string, FerryForm>} */
export const FERRY_FORMS = Object.freeze({
  river: FERRY,
  // a harbour's: long and white, two saloons, steered from either end
  harbour: Object.freeze({
    length: 58,
    beam: 10.5,
    draught: 2.6,
    deck: 1.5,
    upper: 6.9,
    saloons: 2,
    seats: 16,
    wheelhouses: 'ends',
    funnel: { high: 6.2, thick: 1.5, bands: [0xd9a53a, 0xd9a53a, 0x20201f] },
    awning: true,
    colours: { boot: 0x7a2a22, hull: 0xe4e2d8, bulwark: 0xe4e2d8, house: 0xe8e6de, trim: 0xc9992f },
  }),
  // a small one for a crossing of a few minutes
  launch: Object.freeze({
    length: 15,
    beam: 4.4,
    draught: 0.9,
    deck: 0.8,
    upper: 2.9,
    seats: 2,
    wheelhouses: 'fore',
    colours: { boot: 0x2a4a5a, hull: 0xe6e2d6, bulwark: 0xe6e2d6, house: 0x8a5a34, trim: 0x5a3a24 },
  }),
});

/** The landing, metres: how long it is, how broad, and how high it floats. */
export const LANDING = Object.freeze({ length: 20, width: 5, deck: 1.05 });

const COLOURS = { boot: 0x6e2a22, hull: 0x1f3a34, bulwark: 0xd9d9d2, house: 0xd9d9d2, deck: 0x6d5a45, trim: 0x15181a };
const WHITE = C(0xd9d9d2),
  DECK = C(0x6d5a45),
  STEEL = C(0x8d9091),
  DARK = C(0x15181a),
  WINDOW = [0.13, 0.095, 0.055];

// A lifebuoy cut through: how far from its middle, how far off the rail; its back is never seen.
const BUOY = [
  [[0.36, 0], [0.33, 0.07]],
  [[0.33, 0.07], [0.24, 0.07]],
  [[0.24, 0.07], [0.21, 0]],
]; // prettier-ignore

// Her half breadth and how high her side is, so far (-1 to 1) from her middle.
const linesOf = ({ length, beam }) => ({
  length,
  stations: Math.max(20, Math.round(length * 0.8)),
  breadthAt: t => (beam / 2) * (1 - Math.abs(t) ** 3.4) + 0.12,
  sheerAt: t => 0.0126 * length * t * t,
});

// A strip of her side between two heights over the water, on both sides; `tuck` is how much narrower it is below.
function strake(faces, { length, stations, breadthAt, sheerAt }, low, high, tuck, out = 0, inward = false) {
  for (let i = 0; i < stations; i++) {
    const at = k => {
        const t = (k / stations) * 2 - 1;
        return [
          (t * length) / 2,
          breadthAt(t) + out,
          sheerAt(t),
          (breadthAt(Math.min(1, t + 0.01)) - breadthAt(Math.max(-1, t - 0.01))) / (0.01 * length),
        ];
      },
      [a, b] = [at(i), at(i + 1)];
    for (const side of [1, -1]) {
      const corner = ([u, half, sheer], v, narrower) => [u, v + sheer * (v > 0 ? 1 : 0), side * half * narrower],
        // her side is one round, not so many boards
        look = ([, , , slant]) => (inward ? [slant, 0, -side] : [-slant, 0, side]),
        [first, last] = side > 0 !== inward ? [a, b] : [b, a];
      faces.face([corner(first, low, tuck), corner(last, low, tuck), corner(first, high, 1), corner(last, high, 1)], null, [
        look(first),
        look(last),
        look(first),
        look(last),
      ]);
    }
  }
}

function deckAt(faces, { length, stations, breadthAt, sheerAt }, height, inset) {
  for (let i = 0; i < stations; i++) {
    const [t0, t1] = [(i / stations) * 2 - 1, ((i + 1) / stations) * 2 - 1],
      [u0, u1] = [(t0 * length) / 2, (t1 * length) / 2],
      [b0, b1] = [breadthAt(t0) - inset, breadthAt(t1) - inset],
      [v0, v1] = [height + sheerAt(t0), height + sheerAt(t1)];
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
function house(faces, { from, to, half, foot, high, band, every, lap, colour = WHITE }) {
  faces.use(SURFACE.paint, colour, 0.4);
  faces.slab([from, to], [foot, foot + band[0]], [-half, half], SIDE.all - SIDE.top - SIDE.bottom);
  faces.slab([from, to], [foot + band[1], foot + high], [-half, half], SIDE.all - SIDE.top - SIDE.bottom);
  faces.use(SURFACE.lamp, WINDOW, 0.1);
  faces.slab([from + 0.05, to - 0.05], [foot + band[0], foot + band[1]], [-half + 0.05, half - 0.05], SIDE.all - SIDE.top - SIDE.bottom);
  faces.use(SURFACE.paint, colour, 0.4);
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

// The seats of the upper deck, back to back, in rows that leave the middle free for the wheelhouse or the funnel.
function seats(faces, { rows, length, half, upper }) {
  const apart = 1.6,
    each = Math.ceil(rows / 2);
  for (let i = 0; i < rows; i++) {
    const end = i % 2 ? 1 : -1,
      u = end * (length / 2 - 1.6 - apart * Math.floor(i / 2) * Math.min(1, (length / 2 - 3.4) / (apart * each)));
    faces.use(SURFACE.wood, C(0x8a6a48), 0.5, 17);
    faces.slab([u - 0.42, u + 0.42], [upper + 0.4, upper + 0.45], [-half, half], SIDE.all);
    faces.slab([u - 0.03, u + 0.03], [upper + 0.45, upper + 0.9], [-half, half], SIDE.all);
    faces.use(SURFACE.metal, STEEL, 0.4);
    for (const out of [-half + 0.2, 0, half - 0.2])
      faces.slab([u - 0.3, u + 0.3], [upper, upper + 0.4], [out - 0.03, out + 0.03], SIDE.all);
  }
}

// Mast, searchlight and lights over a wheelhouse whose roof is `top` high.
function mast(faces, u, top, high) {
  faces.use(SURFACE.metal, WHITE, 0.4, 18);
  faces.drum([u - 0.6, top, 0], high, [0.07, 0.04], 8);
  faces.bar([u - 0.6, top + high * 0.66, -0.8], [u - 0.6, top + high * 0.66, 0.8], 0.02);
  faces.slab([u + 0.1, u + 0.7], [top + 0.25, top + 0.32], [-0.7, 0.7], SIDE.all);
  faces.drum([u + 0.4, top, 0], 0.26, [0.06, 0.06], 8);
  faces.use(SURFACE.lamp, [1, 0.95, 0.85], 0.1);
  faces.drum([u - 0.6, top + high, 0], 0.14, [0.07, 0.05], 8);
}

/**
 * Builds a ferry about the frame's origin: her middle at the water's height, her length along the frame.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What she is added to; place its frame first.
 * @param {FerryForm} [form=FERRY] How she is made: one of {@link FERRY_FORMS}, or your own.
 */
export function layFerry(faces, form = FERRY) {
  const { length, beam, draught, deck, upper, saloons = 1, wheelhouses = 'middle', funnel, awning = false } = form,
    paint = Object.fromEntries(Object.entries({ ...COLOURS, ...form.colours }).map(([name, colour]) => [name, C(colour)])),
    lines = linesOf(form),
    half = length * 0.304,
    broad = beam / 2;
  faces.use(SURFACE.paint, paint.boot, 0.7, 11);
  strake(faces, lines, -draught, 0.16, 0.82);
  faces.use(SURFACE.paint, paint.hull, 0.45, 12);
  strake(faces, lines, 0.16, deck, 1);
  faces.use(SURFACE.paint, paint.bulwark, 0.45, 13);
  strake(faces, lines, deck, deck + 0.7, 1);
  strake(faces, lines, deck, deck + 0.7, 1, -0.07, true);
  faces.use(SURFACE.paint, paint.trim, 0.6, 14);
  strake(faces, lines, deck - 0.09, deck + 0.05, 1, 0.07);
  faces.use(SURFACE.wood, paint.deck, 0.6, 15);
  strake(faces, lines, deck + 0.7, deck + 0.74, 1, 0.03);
  deckAt(faces, lines, deck + 0.74, -0.02);
  deckAt(faces, lines, deck + 0.02, 0.05);
  const storey = (upper - deck) / saloons,
    edge = broad - 0.3;
  for (let i = 0; i < saloons; i++) {
    const foot = deck + storey * i,
      shorter = i * length * 0.02;
    house(faces, {
      from: -half + shorter,
      to: half - shorter,
      half: broad - 0.75 - i * 0.25,
      foot,
      high: storey - 0.12,
      band: [0.85, storey - 0.55],
      every: 1.5,
      lap: 0.55,
      colour: paint.house,
    });
    if (i) rail(faces, [-half - 0.4, half + 0.4], [-edge, edge], foot);
  }
  faces.use(SURFACE.wood, paint.deck, 0.5, 16);
  faces.slab([-half - 0.4, half + 0.4], [upper, upper + 0.03], [-edge, edge], SIDE.top);
  rail(faces, [-half - 0.4, half + 0.4], [-edge, edge], upper);
  seats(faces, { rows: form.seats ?? 6, length: half * 2 * (wheelhouses === 'ends' ? 0.8 : 1), half: Math.min(broad - 1.4, 3.4), upper });
  const room = Math.min(1.4, beam * 0.2),
    middles = { middle: [0], fore: [half - room - 0.8], ends: [half - room - 0.2, -half + room + 0.2] }[wheelhouses];
  if (!middles) throw new RangeError(`Unknown place for a wheelhouse "${wheelhouses}". Expected one of: middle, fore, ends`);
  for (const u of middles)
    house(faces, {
      from: u - room,
      to: u + room,
      half: Math.min(1.25, beam * 0.28) * (beam > 9 ? 1.6 : 1),
      foot: upper,
      high: 2.15,
      band: [0.95, 1.85],
      every: 0.9,
      lap: 0.3,
      colour: paint.house,
    });
  mast(faces, middles[0], upper + 2.27, 3.2);
  if (funnel) {
    const { high, thick, bands = [0x20201f] } = funnel;
    bands.forEach((band, i) => {
      faces.use(SURFACE.paint, C(band), 0.45, 20 + i);
      const [low, top] = [(high * i) / bands.length, (high * (i + 1)) / bands.length];
      faces.drum([0, upper + low, 0], top - low, [thick * (1 - (0.1 * low) / high), thick * (1 - (0.1 * top) / high)], 18, false);
    });
    faces.use(SURFACE.paint, DARK, 0.8);
    faces.drum([0, upper + high - 0.3, 0], 0.02, [thick * 0.9, thick * 0.9], 18);
  }
  if (awning) {
    const under = upper + 2.35;
    for (const end of [1, -1]) {
      const [a, b] = [end * thickOf(funnel), end * (half - room * 2 - 1.6)].sort((p, q) => p - q);
      if (b - a < 2) continue;
      faces.use(SURFACE.metal, WHITE, 0.3);
      for (let u = a; u <= b + 0.01; u += (b - a) / Math.ceil((b - a) / 3))
        for (const out of [edge - 0.1, -edge + 0.1]) faces.bar([u, upper, out], [u, under, out], 0.03);
      faces.use(SURFACE.cloth, WHITE, 0.4);
      faces.slab([a - 0.2, b + 0.2], [under, under + 0.05], [-edge, edge], SIDE.all);
    }
  }
  // what floats if she does not: rings along her rail, white where the line is made fast
  const count = Math.max(1, Math.round((half * 2) / 6.2));
  for (let i = 0; i <= count; i++)
    for (const side of [1, -1]) lifebuoy(faces, (half - 2) * ((2 * i) / count - 1), upper + 0.6, side * (edge + 0.06));
}

// A ring that hangs flat against the rail at `out`, its middle at `u`, `v`.
function lifebuoy(faces, u, v, out) {
  const around = 16,
    look = Math.sign(out),
    at = (k, radius, off) => {
      const turn = (k / around) * 2 * Math.PI * look;
      return [u + Math.cos(turn) * radius, v + Math.sin(turn) * radius, out + off * look];
    };
  for (let k = 0; k < around; k++) {
    faces.use(SURFACE.paint, k % 4 ? C(0xc2562a) : WHITE, 0.5, 19);
    for (const [[r0, o0], [r1, o1]] of BUOY) faces.face([at(k, r0, o0), at(k + 1, r0, o0), at(k, r1, o1), at(k + 1, r1, o1)]);
  }
}

const thickOf = funnel => (funnel ? funnel.thick + 1.2 : 2);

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
