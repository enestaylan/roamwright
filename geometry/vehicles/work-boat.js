/**
 * A small boat of today that is worked or hired: an open dinghy, a fishing boat with her little wheelhouse, a launch with benches under an awning. Her hull is
 * one round from the stem to the stern, sharp below at the bow, with her frames and boards inside; what lies about in her comes with her. By one form
 * she is made broad or fine, sharp at both ends or cut off square.
 *
 * ```js
 * const faces = new CityFaces();
 * faces.place({ x: 0, y: 0, z: 0, ax: 0, az: 1, nx: -1, nz: 0 }); // her bow to +z, the water at y = 0
 * layWorkBoat(faces, WORK_BOATS.fishing);
 * layWorkBoat(faces.place({ x: 6, y: 0, z: 0, ax: 0, az: 1, nx: -1, nz: 0 }), WORK_BOATS.dinghy);
 * layWorkBoat(faces.place({ x: 14, y: 0, z: 0, ax: 0, az: 1, nx: -1, nz: 0 }), { ...WORK_BOATS.launch, awning: 0x2f6a5a, colours: { hull: 0x1f3a5a } });
 * ```
 *
 * @level whole
 * @need a small boat of today: a dinghy, a fishing boat, a launch with an awning
 * @module
 */

import { C } from '../builder/primitives.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';

/**
 * How such a boat is made; metres.
 * @typedef {object} WorkBoatForm
 * @property {number} length From end to end. @property {number} beam Her breadth.
 * @property {number} draught How deep she lies. @property {number} side How high her side is over the water amidships.
 * @property {number} [stern=0] How broad her stern is cut off, a share of her beam; 0 for one as sharp as her bow.
 * @property {number} [rise=0.09] How much higher her bow is, a share of her length; the stern rises a third of that.
 * @property {number} [deck] How high her floor is over the water; under it if not given, as in an open boat.
 * @property {number} [thwarts=0] How many boards to sit on lie across her. @property {boolean} [oars=false] Whether her oars lie on them.
 * @property {number[]} [house] A wheelhouse: how far from her middle it stands towards the bow, how long and how high it is.
 * @property {number} [awning] The colour of the canvas over her after part, sRGB; none if not given.
 * @property {boolean} [benches=false] Whether benches run along her sides under it.
 * @property {boolean} [nets=false] Whether nets, floats and crates lie on her deck. @property {number} [tyres=0] How many old tyres hang along each side.
 * @property {number} [mast=0] How high a light mast stands over her house or her middle.
 * @property {{ boot?: number, hull?: number, stripe?: number, inside?: number, deck?: number, house?: number, trim?: number }} [colours] sRGB.
 */

/** Boats most harbours have, by name. @type {Object<string, WorkBoatForm>} */
export const WORK_BOATS = Object.freeze({
  dinghy: Object.freeze({ length: 3.9, beam: 1.5, draught: 0.22, side: 0.42, stern: 0.72, thwarts: 3, oars: true }),
  fishing: Object.freeze({
    ...{ length: 8.4, beam: 2.9, draught: 0.6, side: 0.78, stern: 0.3, rise: 0.1, deck: 0.3 },
    ...{ house: [0.6, 1.5, 1.75], nets: true, tyres: 3, mast: 2.4 },
  }),
  launch: Object.freeze({
    ...{ length: 10.5, beam: 3.1, draught: 0.6, side: 0.8, stern: 0.74, rise: 0.07, deck: 0.12 },
    ...{ house: [2.1, 1.3, 1.9], awning: 0xd8cfb8, benches: true, tyres: 2 },
    colours: { hull: 0xf0ece0, stripe: 0x2a5a78, house: 0x8a5a34 },
  }),
});

const COLOURS = { boot: 0x7a2a22, hull: 0xe9e6da, stripe: 0x2c5f86, inside: 0x9fb4b2, deck: 0x8d7a5e, house: 0xe9e6da, trim: 0x6a4426 },
  WINDOW = [0.05, 0.062, 0.066],
  RUBBER = [0.012, 0.012, 0.013],
  NET = [0x2f5a50, 0x6a3a2a, 0x3a4a6a],
  FLOATS = [0xd8a02c, 0xc9502a, 0xe4e2d8],
  STUFF = { pipe: C(0xb9bcbc), blue: C(0x2f6f9a), pale: C(0xc9ccc6), straw: C(0xb59a62), oar: C(0xa88a5a), rail: C(0xd4d6d2) }, // of its smaller parts
  STATIONS = 22;
// Her section: for each height, from the keel up, how low it is (shares of the draught, then of the side) and what of her breadth she has there amidships and at her bow.
const SECTION = [
  [-1, 0.04, 0.02],
  [-0.82, 0.42, 0.1],
  [-0.4, 0.74, 0.28],
  [0.12, 0.88, 0.5],
  [0.62, 0.965, 0.76],
  [1, 1, 1],
];

// Her lines: `at(t, k)`, a point of her side at `t` from her stern (-1) to her bow (1) and on the row `k` of her section.
function linesOf({ length, beam, draught, side, stern = 0, rise = 0.09 }) {
  const breadthAt = t => (beam / 2) * (t > 0 ? 1 - t ** 2.6 : 1 - (1 - stern) * (-t) ** 3),
    sheerAt = t => rise * length * t * t * (t > 0 ? 1 : 0.33),
    at = (t, k) => {
      const [low, full, fine] = SECTION[k],
        bow = Math.max(0, t) ** 2,
        // the keel comes up into the stem
        depth = draught * (1 - 0.75 * Math.max(0, t) ** 6);
      return [
        (t * length) / 2 + (low < 0 ? 0 : low * bow * length * 0.045), // the stem leans forward
        low < 0 ? low * depth : low * (side + sheerAt(t)),
        Math.max(0.02, breadthAt(t) * (full + (fine - full) * bow)),
      ];
    };
  return { breadthAt, sheerAt, at };
}

const less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
// The way her side looks at a point of it: across what runs along her and what runs up her.
function lookAt(at, t, k) {
  const [ahead, behind] = [at(Math.min(1, t + 0.03), k), at(Math.max(-1, t - 0.03), k)],
    [over, under] = [at(t, Math.min(SECTION.length - 1, k + 1)), at(t, Math.max(0, k - 1))],
    [u0, v0, w0] = less(ahead, behind),
    [u1, v1, w1] = less(over, under);
  return [v0 * w1 - w0 * v1, w0 * u1 - u0 * w1, u0 * v1 - v0 * u1];
}

// Rows of her section from `from` to `to`, on both sides; from within if `inward`, so much narrower.
function plank(faces, at, [from, to], { inward = false, slim = 0, stations = STATIONS } = {}) {
  for (let i = 0; i < stations; i++)
    for (let k = from; k < to; k++) {
      const [t0, t1] = [(i / stations) * 2 - 1, ((i + 1) / stations) * 2 - 1];
      for (const side of [1, -1]) {
        const isForward = side > 0 !== inward,
          corners = [[isForward ? t0 : t1, k], [isForward ? t1 : t0, k], [isForward ? t0 : t1, k + 1], [isForward ? t1 : t0, k + 1]], // prettier-ignore
          points = corners.map(([t, row]) => {
            const [u, v, out] = at(t, row);
            return [u, v, side * Math.max(0.01, out - slim)];
          }),
          looks = corners.map(([t, row]) => {
            const [u, v, out] = lookAt(at, t, row);
            return inward ? [-u, -v, -side * out] : [u, v, side * out];
          });
        faces.face(points, null, looks);
      }
    }
}

// A board along her on both sides at the height `lift` over her side's edge: her gunwale, her rubbing strake.
function rim(faces, { breadthAt, sheerAt }, { length, side }, { lift, wide, thick }) {
  for (let i = 0; i < STATIONS; i++) {
    const place = k => {
        const t = (k / STATIONS) * 2 - 1,
          bow = Math.max(0, t) ** 2;
        return [(t * length) / 2 + bow * length * 0.045, side + sheerAt(t) + lift, Math.max(0.03, breadthAt(t))];
      },
      [[u0, v0, b0], [u1, v1, b1]] = [place(i), place(i + 1)];
    for (const way of [1, -1]) {
      const [near, far] = way > 0 ? [[u0, v0, b0], [u1, v1, b1]] : [[u1, v1, b1], [u0, v0, b0]], // prettier-ignore
        edge = ([u, v, b], up, out) => [u, v + up, way * (b + out)];
      faces.face([edge(near, 0, wide), edge(far, 0, wide), edge(near, 0, -wide), edge(far, 0, -wide)]);
      faces.face([edge(near, -thick, wide), edge(far, -thick, wide), edge(near, 0, wide), edge(far, 0, wide)]);
    }
  }
}

function floorAt(faces, { breadthAt }, length, height, share) {
  for (let i = 0; i < STATIONS; i++) {
    const [t0, t1] = [(i / STATIONS) * 1.86 - 0.96, ((i + 1) / STATIONS) * 1.86 - 0.96],
      [b0, b1] = [breadthAt(t0) * share, breadthAt(t1) * share],
      [u0, u1] = [(t0 * length) / 2, (t1 * length) / 2];
    faces.face([[u0, height, b0], [u1, height, b1], [u0, height, -b0], [u1, height, -b1]]); // prettier-ignore
  }
}

function wheelhouse(faces, [middle, long, high], half, floor, paint) {
  const [u0, u1] = [middle - long / 2, middle + long / 2],
    foot = floor - 0.05;
  faces.use(SURFACE.paint, paint.house, 0.55, 61);
  faces.slab([u0, u1], [foot, foot + high * 0.52], [-half, half], SIDE.all - SIDE.bottom);
  for (const u of [u0, u1])
    for (const out of [-half, half]) faces.slab([u - 0.05, u + 0.05], [foot + high * 0.5, foot + high], [out - 0.05, out + 0.05], SIDE.all);
  faces.use(SURFACE.metal, WINDOW, 0.1);
  faces.slab([u0 + 0.03, u1 - 0.03], [foot + high * 0.5, foot + high], [-half + 0.03, half - 0.03], SIDE.all - SIDE.top - SIDE.bottom);
  faces.use(SURFACE.paint, paint.trim, 0.5, 62);
  faces.slab([u0 - 0.2, u1 + 0.28], [foot + high, foot + high + 0.07], [-half - 0.14, half + 0.14], SIDE.all);
  // the door aft, left open on the dark within
  faces.use(SURFACE.paint, RUBBER, 0.3);
  faces.slab([u0 - 0.012, u0 + 0.1], [foot + 0.06, foot + high * 0.94], [-0.05, half * 0.72], SIDE.left);
}

// Canvas on hoops over the after part, its edge hanging down a little.
function canvas(faces, [u0, u1], half, foot, colour) {
  const top = foot + 1.92,
    rows = 6,
    arch = k => {
      const share = k / rows;
      return [Math.sin(share * Math.PI) * 0.22, half * (1 - 2 * share)];
    };
  faces.use(SURFACE.metal, STUFF.pipe, 0.4, 63);
  const posts = Math.max(1, Math.round((u1 - u0) / 1.6));
  for (let i = 0; i <= posts; i++)
    for (const out of [-half + 0.03, half - 0.03]) {
      const u = u0 + ((u1 - u0) * i) / posts;
      faces.bar([u, foot, out], [u, top, out], 0.02);
    }
  faces.use(SURFACE.cloth, C(colour), 0.5, 64);
  for (let k = 0; k < rows; k++) {
    const [[v0, w0], [v1, w1]] = [arch(k), arch(k + 1)];
    faces.face([[u0 - 0.15, top + v0, w0], [u1 + 0.15, top + v0, w0], [u0 - 0.15, top + v1, w1], [u1 + 0.15, top + v1, w1]]); // prettier-ignore
    faces.face([[u1 + 0.15, top + v0 - 0.01, w0], [u0 - 0.15, top + v0 - 0.01, w0], [u1 + 0.15, top + v1 - 0.01, w1], [u0 - 0.15, top + v1 - 0.01, w1]]); // prettier-ignore
  }
  for (const out of [-half, half]) faces.slab([u0 - 0.15, u1 + 0.15], [top - 0.2, top + 0.01], [out - 0.008, out + 0.008], SIDE.all);
}

// What a day's fishing leaves lying: a heap of net with its floats, crates, a coil of rope, a can.
function gear(faces, [u0, u1], half, foot, seed) {
  const own = k => ((Math.sin((seed + 1) * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1, // prettier-ignore
    middle = u0 + (u1 - u0) * 0.35;
  faces.use(SURFACE.cloth, C(NET[Math.floor(own(1) * NET.length)]), 0.9, 65);
  faces.turned([middle, foot - 0.02, 0.1], [[0.62, 0], [0.6, 0.12], [0.44, 0.27], [0.2, 0.36], [0.01, 0.38]], { sides: 12 }); // prettier-ignore
  faces.turned([middle + 0.42, foot - 0.02, -0.28], [[0.4, 0], [0.36, 0.14], [0.18, 0.23], [0.01, 0.25]], { sides: 10 }); // prettier-ignore
  for (let k = 0; k < 9; k++) {
    const turn = own(10 + k) * Math.PI * 2,
      away = 0.15 + own(20 + k) * 0.38;
    faces.use(SURFACE.paint, C(FLOATS[k % FLOATS.length]), 0.6, 66);
    faces.drum([middle + Math.sin(turn) * away, foot + 0.34 * (1 - away) + 0.06, 0.1 + Math.cos(turn) * away], 0.09, [0.05, 0.05], 7);
  }
  for (let k = 0; k < 3; k++) {
    const u = u1 - 0.35 - (k % 2) * 0.05,
      v = foot + (k === 2 ? 0.22 : 0),
      out = k === 1 ? -half * 0.42 : half * 0.35;
    faces.use(SURFACE.paint, k === 1 ? STUFF.blue : STUFF.pale, 0.6, 67);
    faces.slab([u - 0.3, u + 0.3], [v, v + 0.2], [out - 0.2, out + 0.2], SIDE.all - SIDE.top);
    faces.slab([u - 0.27, u + 0.27], [v + 0.12, v + 0.13], [out - 0.17, out + 0.17], SIDE.top);
  }
  faces.use(SURFACE.cloth, STUFF.straw, 0.8, 68);
  for (const [r, v] of [[0.24, 0], [0.22, 0.045], [0.2, 0.09]]) // a coil of rope
    for (let k = 0; k < 12; k++) {
      const at = i => [u0 + 0.2 + Math.sin((i / 12) * Math.PI * 2) * r, foot + v + 0.025, -half * 0.45 + Math.cos((i / 12) * Math.PI * 2) * r];
      faces.bar(at(k), at(k + 1), 0.022);
    } // prettier-ignore
}

/**
 * Builds a small boat about the frame's origin: her middle at the water's height, her bow along the frame.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What she is added to; place its frame first.
 * @param {WorkBoatForm} form How she is made: one of {@link WORK_BOATS}, or your own.
 * @param {{ seed?: number }} [options] `seed`: what lies about in her.
 */
export function layWorkBoat(faces, form, { seed = 0 } = {}) {
  const { length, beam, side, deck, thwarts = 0, oars = false, house, awning, benches = false, nets = false, tyres = 0, mast = 0 } = form,
    paint = Object.fromEntries(Object.entries({ ...COLOURS, ...form.colours }).map(([name, colour]) => [name, C(colour)])),
    lines = linesOf(form),
    { at, breadthAt, sheerAt } = lines,
    isOpen = deck === undefined,
    floor = deck ?? -form.draught * 0.35,
    [water, top] = [3, SECTION.length - 1];
  faces.use(SURFACE.paint, paint.boot, 0.8, 51);
  plank(faces, at, [0, water]);
  faces.use(SURFACE.paint, paint.hull, 0.6, 52);
  plank(faces, at, [water, top - 1]);
  faces.use(SURFACE.paint, paint.stripe, 0.55, 53);
  plank(faces, at, [top - 1, top]);
  faces.use(SURFACE.paint, paint.inside, 0.7, 54);
  plank(faces, at, [isOpen ? 1 : 2, top], { inward: true, slim: 0.035 });
  // her stern, cut off: a board from side to side
  if (form.stern) {
    faces.use(SURFACE.paint, paint.hull, 0.6, 55);
    for (let k = 0; k < top; k++) {
      const [[u0, v0, b0], [u1, v1, b1]] = [at(-1, k), at(-1, k + 1)];
      faces.face([[u0, v0, -b0], [u0, v0, b0], [u1, v1, -b1], [u1, v1, b1]]); // prettier-ignore
      faces.face([[u0 + 0.035, v0, b0], [u0 + 0.035, v0, -b0], [u1 + 0.035, v1, b1], [u1 + 0.035, v1, -b1]]); // prettier-ignore
    }
  }
  faces.use(SURFACE.wood, paint.trim, 0.6, 56);
  rim(faces, lines, form, { lift: 0.02, wide: 0.05, thick: 0.06 });
  // the stem, a hand higher than her side
  const [stemU] = at(1, top),
    stemTop = side + sheerAt(1);
  faces.bar([length / 2 - 0.02, -0.05, 0], [stemU + 0.02, stemTop + 0.16, 0], 0.045);
  faces.use(SURFACE.wood, paint.deck, 0.75, 57);
  floorAt(faces, lines, length, floor, isOpen ? 0.62 : 0.93);
  // a short deck forward, to stand on with the rope
  if (!isOpen) {
    const from = 0.62;
    for (let i = 0; i < 6; i++) {
      const [t0, t1] = [from + ((1 - from) * i) / 6, from + ((1 - from) * (i + 1)) / 6],
        point = (t, way) => [(t * length) / 2, side + sheerAt(t) - 0.06, way * breadthAt(t) * 0.97];
      faces.face([point(t0, 1), point(t1, 1), point(t0, -1), point(t1, -1)]);
    }
    const u = (from * length) / 2,
      half = breadthAt(from) * 0.95;
    faces.slab([u - 0.03, u + 0.03], [floor, side + sheerAt(from) - 0.05], [-half, half], SIDE.all);
  }
  for (let i = 0; i < thwarts; i++) {
    const t = -0.62 + (1.1 * i) / Math.max(1, thwarts - 1),
      half = breadthAt(t) * 0.93;
    faces.slab([(t * length) / 2 - 0.11, (t * length) / 2 + 0.11], [side * 0.55, side * 0.55 + 0.035], [-half, half], SIDE.all);
  }
  if (oars) {
    faces.use(SURFACE.wood, STUFF.oar, 0.6, 58);
    for (const out of [-0.16, 0.2]) {
      faces.bar([-length * 0.36, side * 0.62, out], [length * 0.3, side * 0.68, out * 1.2], 0.02);
      faces.slab([-length * 0.46, -length * 0.36], [side * 0.6, side * 0.63], [out - 0.06, out + 0.06], SIDE.all);
    }
  }
  const aft = -length * 0.44,
    until = house ? house[0] - house[1] / 2 - 0.25 : length * 0.2;
  if (house) wheelhouse(faces, house, breadthAt((house[0] * 2) / length) * 0.66, floor, paint);
  if (benches)
    for (const way of [1, -1]) {
      faces.use(SURFACE.wood, paint.trim, 0.6, 59);
      const half = breadthAt((aft * 2) / length) * 0.94;
      faces.slab([aft, until], [floor + 0.4, floor + 0.44], way > 0 ? [half - 0.4, half] : [-half, -half + 0.4], SIDE.all);
      faces.slab([aft, until], [floor, floor + 0.4], way > 0 ? [half - 0.36, half - 0.33] : [-half + 0.33, -half + 0.36], SIDE.all);
    }
  if (awning !== undefined) canvas(faces, [aft, until], breadthAt((aft * 2) / length) * 0.94, floor, awning);
  if (nets) gear(faces, [aft + 0.3, until], beam / 2, floor, seed);
  if (mast) {
    const u = house ? house[0] : 0,
      foot = house ? floor + house[2] : floor;
    faces.use(SURFACE.metal, STUFF.rail, 0.4, 60);
    faces.drum([u, foot, 0], mast, [0.035, 0.022], 7);
    faces.bar([u, foot + mast * 0.7, -0.35], [u, foot + mast * 0.7, 0.35], 0.012);
    faces.use(SURFACE.lamp, [1, 0.95, 0.85], 0.1);
    faces.drum([u, foot + mast, 0], 0.1, [0.05, 0.04], 8);
  }
  faces.use(SURFACE.paint, RUBBER, 0.8, 50);
  for (let i = 0; i < tyres; i++)
    for (const way of [1, -1]) {
      const t = -0.5 + (0.85 * i) / Math.max(1, tyres - 1),
        middle = [(t * length) / 2, side * 0.55 + sheerAt(t), way * (breadthAt(t) + 0.06)],
        ring = k => [middle[0] + Math.sin((k / 10) * Math.PI * 2) * 0.2, middle[1] + Math.cos((k / 10) * Math.PI * 2) * 0.2, middle[2]];
      for (let k = 0; k < 10; k++) faces.bar(ring(k), ring(k + 1), 0.065);
    }
}
