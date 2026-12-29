/**
 * A stop of a tram or a bus on a pavement: a shelter open to the road, with a roof, a bench, a frame of panes or boards behind it, a poster lit from
 * inside by night and a strip of light under the roof; or a post with a plate alone, where there is no room for more. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildStop } from 'roamwright/geometry/towns/street-stop.js';
 *
 * const faces = new CityFaces();
 * faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
 * buildStop(faces); // of glass and steel, with a poster at its end
 * buildStop(faces, { long: 3, back: 'boards', roof: 'arched', poster: false, paint: [0.02, 0.09, 0.05] }); // of timber, in a village
 * buildStop(faces, { long: 0 }); // a post with a plate
 * ```
 *
 * @level part
 * @need a shelter where people wait for a tram or a bus
 * @module
 */

import { SIDE, SURFACE } from '../builder/city-surface.js';

/**
 * How a stop is made.
 * @typedef {object} StopForm
 * @property {number} [long=4.2] How long the shelter is, metres; with 0 there is only the post.
 * @property {number} [deep=1.1] How deep, metres.
 * @property {number} [high=2.4] How high its roof hangs over the pavement, metres.
 * @property {'flat' | 'arched' | 'glass'} [roof='flat'] `glass` is a pane held over dark beams, on two stout posts behind.
 * @property {'panes' | 'boards' | null} [back='panes'] What is behind who waits: a frame of panes, boards, or nothing.
 * @property {boolean} [bench=true]
 * @property {boolean} [poster=true] Whether a poster stands at its end, lit by night.
 * @property {boolean} [lit=true] Whether there is a light under the roof.
 * @property {number[]} [paint] The colour of its frame, linear.
 * @property {number[] | null} [cover=null] The colour of its roof, linear, where that is not the frame's.
 * @property {boolean} [post=true] Whether a post with a plate stands at its end: of several shelters in a row only one has it.
 * @property {number[]} [plate] The colour of the plate on its post, linear.
 */

/** A stop as it is unless told otherwise. */
export const STOP_FORM = Object.freeze({
  long: 4.2,
  deep: 1.1,
  high: 2.4,
  roof: 'flat',
  back: 'panes',
  bench: true,
  poster: true,
  lit: true,
  paint: Object.freeze([0.03, 0.035, 0.038]),
  cover: null,
  post: true,
  plate: Object.freeze([0.03, 0.11, 0.32]),
});

const PALE = [0.78, 0.78, 0.74],
  OAK = [0.25, 0.14, 0.07],
  WHITE = [1, 0.93, 0.82],
  POSTERS = [
    // the ground, and what is painted on it
    [
      [0.85, 0.72, 0.5],
      [0.62, 0.09, 0.05],
      [0.06, 0.16, 0.24],
    ],
    [
      [0.1, 0.3, 0.42],
      [0.92, 0.6, 0.12],
      [0.9, 0.86, 0.76],
    ],
    [
      [0.8, 0.8, 0.76],
      [0.1, 0.34, 0.2],
      [0.85, 0.3, 0.12],
    ],
  ],
  BENCH = { high: 0.46, deep: 0.36, from: 0.12 }, // metres: how high one sits, how deep, and how far from the back
  POST = { high: 2.9, before: 0.32 }; // how high the post is, and how far before the shelter's end it stands

/**
 * Where people wait at a stop, in its own frame: along it, and out of its middle to the road, metres.
 *
 * @param {StopForm} [form] The stop.
 * @returns {{ sits: [number, number][], stands: [number, number][] }} The seats on its bench, and the places where one may stand: under the roof, and
 *   at both ends of it.
 */
export function stopPlaces(form = {}) {
  const { long, deep, bench } = { ...STOP_FORM, ...form },
    seats = bench ? Math.floor((long * 0.55) / 0.6) : 0,
    places = Math.max(2, Math.floor((long + 2.2) / 0.8));
  return {
    sits: Array.from({ length: seats }, (_, i) => [(i - (seats - 1) / 2) * 0.6, -deep / 2 + BENCH.from + BENCH.deep / 2]),
    stands: Array.from({ length: places }, (_, i) => [(i - (places - 1) / 2) * 0.8, deep * (i % 2 ? 0.18 : 0.36)]),
  };
}

function shelterBack(faces, { long, deep, high, back, paint }) {
  const half = long / 2,
    rear = -deep / 2,
    bays = Math.max(1, Math.round(long / 1.4));
  faces.use(SURFACE.metal, paint, 0.3);
  for (let i = 0; i <= bays; i++) {
    const u = -half + (long * i) / bays;
    faces.slab([u - 0.03, u + 0.03], [0, high], [rear - 0.03, rear + 0.03], SIDE.all);
  }
  if (back === 'boards') {
    faces.use(SURFACE.wood, OAK, 0.6);
    for (let v = 0.12; v < high - 0.3; v += 0.2) faces.slab([-half, half], [v, v + 0.185], [rear - 0.012, rear + 0.012], SIDE.all);
  } else if (back === 'panes') {
    // the glass itself is clear, and all one sees of it is its frame and the band of pale marks that keeps people from walking into it
    for (const v of [0.14, high - 0.3]) faces.slab([-half, half], [v, v + 0.035], [rear - 0.02, rear + 0.02], SIDE.all);
    faces.use(SURFACE.paint, PALE, 0.2);
    for (let u = -half + 0.12; u < half - 0.1; u += 0.16) faces.slab([u, u + 0.07], [1.32, 1.39], [rear - 0.004, rear + 0.004], SIDE.all);
  }
}

function shelterRoof(faces, { long, deep, high, roof, lit, paint, cover }) {
  const half = long / 2 + 0.12,
    [rear, front] = [-deep / 2 - 0.08, deep / 2 + 0.16];
  faces.use(SURFACE.metal, cover ?? paint, 0.35);
  if (roof === 'arched') {
    const pieces = 6,
      at = (i, over) => {
        const share = i / pieces;
        return [front + (rear - front) * share, high + 0.3 * Math.sin(Math.PI * share) + over];
      };
    for (let i = 0; i < pieces; i++) {
      const [[o0, v0], [o1, v1]] = [at(i, 0.05), at(i + 1, 0.05)];
      faces.face([[-half, v0, o0], [half, v0, o0], [-half, v1, o1], [half, v1, o1]]); // prettier-ignore
      faces.face([[half, v0 - 0.05, o0], [-half, v0 - 0.05, o0], [half, v1 - 0.05, o1], [-half, v1 - 0.05, o1]]); // prettier-ignore
    }
    if (cover) faces.use(SURFACE.metal, paint, 0.35);
    faces.slab([-half, half], [high - 0.03, high + 0.06], [front - 0.03, front], SIDE.all);
    faces.slab([-half, half], [high - 0.03, high + 0.06], [rear, rear + 0.03], SIDE.all);
  } else if (roof === 'glass') {
    // two beams along it, ribs that rise a little to the road, and the pane on its holders over them
    const rise = 0.2,
      ribs = Math.max(2, Math.round(long / 1.7)),
      lift = out => ((out - rear) / (front - rear)) * rise;
    for (const out of [rear + 0.12, front - 0.3])
      faces.slab([-half, half], [high - 0.16 + lift(out), high + 0.02 + lift(out)], [out - 0.05, out + 0.05], SIDE.all);
    for (let i = 0; i <= ribs; i++) {
      const u = -half + 0.12 + ((2 * half - 0.24) * i) / ribs;
      faces.face([[u - 0.04, high - 0.05, rear], [u + 0.04, high - 0.05, rear], [u - 0.04, high - 0.05 + rise, front], [u + 0.04, high - 0.05 + rise, front]]); // prettier-ignore
      for (const [a, b] of [[u - 0.04, u + 0.04], [u + 0.04, u - 0.04]]) faces.face([[b, high - 0.05, rear], [b, high + 0.08, rear], [b, high - 0.05 + rise, front], [b, high + 0.08 + rise, front]].map(([, v, out]) => [a, v, out])); // prettier-ignore
      for (const out of [rear + 0.12, front - 0.3]) faces.drum([u, high + lift(out), out], 0.13, [0.03, 0.03], 6);
    }
    faces.use(SURFACE.paint, cover ?? [0.55, 0.66, 0.66], 0.1);
    const pane = (over, flip) => {
      const four = [[-half, high + over, rear], [half, high + over, rear], [-half, high + over + rise, front], [half, high + over + rise, front]]; // prettier-ignore
      faces.face(flip ? [four[1], four[0], four[3], four[2]] : four);
    };
    pane(0.15, false);
    pane(0.135, true);
    faces.slab([-half, half], [high + 0.135 + rise, high + 0.15 + rise], [front - 0.01, front], SIDE.all);
  } else faces.slab([-half, half], [high, high + 0.11], [rear, front], SIDE.all);
  if (!lit) return;
  faces.use(SURFACE.lamp, WHITE, 0);
  faces.slab([-half * 0.8, half * 0.8], [high - 0.025, high - 0.004], [-0.05, 0.05], SIDE.all - SIDE.top);
}

// A poster in its case, across the end of the shelter that one comes from, with a picture of a few shapes on both its sides.
function poster(faces, { long, deep, paint }) {
  const [ground, one, other] = POSTERS[faces.seed % POSTERS.length],
    u = -long / 2 + 0.06,
    half = deep / 2 - 0.02;
  faces.use(SURFACE.metal, paint, 0.3);
  faces.slab([u - 0.07, u + 0.07], [0.12, 2.12], [-half, half], SIDE.all);
  const sheet = (colour, [v0, v1], [o0, o1], lift) => {
    faces.use(SURFACE.lamp, colour, 0.65);
    faces.slab([u + 0.07, u + 0.074 + lift], [v0, v1], [o0, o1], SIDE.right);
    faces.slab([u - 0.074 - lift, u - 0.07], [v0, v1], [o0, o1], SIDE.left);
  };
  const wide = half - 0.06;
  sheet(ground, [0.24, 2.02], [-wide, wide], 0);
  sheet(one, [0.24, 0.92], [-wide, wide], 0.002);
  sheet(other, [0.7, 1.5], [-wide * 0.45, wide * 0.5], 0.004);
  sheet(ground, [1.0, 1.24], [-wide * 0.2, wide * 0.25], 0.006);
  sheet(one, [1.72, 1.84], [-wide * 0.8, wide * 0.6], 0.004);
}

/**
 * Builds a stop, its middle at the frame's origin and the road before it.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to, in the frame it stands in.
 * @param {StopForm} [form] How it is made; {@link STOP_FORM} for what is left out.
 */
export function buildStop(faces, form = {}) {
  const whole = { ...STOP_FORM, ...form },
    { long, deep, high, bench, plate } = whole,
    end = long / 2 + (long ? POST.before : 0),
    front = long ? deep / 2 - 0.05 : 0;
  if (whole.post || !long) {
    faces.use(SURFACE.metal, whole.paint, 0.35);
    faces.drum([end, 0, front], POST.high, [0.04, 0.035], 8);
    faces.use(SURFACE.paint, plate, 0.2);
    faces.slab([end - 0.02, end + 0.02], [POST.high - 0.62, POST.high - 0.08], [front - 0.46, front - 0.04], SIDE.all);
    faces.use(SURFACE.paint, PALE, 0.2);
    faces.slab([end - 0.024, end + 0.024], [POST.high - 0.44, POST.high - 0.26], [front - 0.36, front - 0.14], SIDE.all);
  }
  if (!(long > 0)) return;
  if (whole.back) shelterBack(faces, whole);
  faces.use(SURFACE.metal, whole.paint, 0.3);
  if (whole.roof === 'glass')
    for (const u of [-long / 2 + 0.2, long / 2 - 0.2]) faces.slab([u - 0.13, u + 0.13], [0, high - 0.05], [-deep / 2 - 0.02, -deep / 2 + 0.28], SIDE.all); // prettier-ignore
  else for (const u of [-long / 2, long / 2]) faces.slab([u - 0.035, u + 0.035], [0, high], [deep / 2 - 0.12, deep / 2 - 0.05], SIDE.all);
  shelterRoof(faces, whole);
  if (whole.poster) poster(faces, whole);
  if (!bench) return;
  const rear = -deep / 2 + BENCH.from,
    half = long * 0.29;
  faces.use(SURFACE.metal, whole.paint, 0.4);
  for (const u of [-half * 0.8, half * 0.8]) faces.slab([u - 0.03, u + 0.03], [0, BENCH.high - 0.04], [rear + 0.12, rear + 0.2], SIDE.all);
  faces.use(SURFACE.wood, OAK, 0.4);
  for (let i = 0; i < 3; i++)
    faces.slab([-half, half], [BENCH.high - 0.04, BENCH.high], [rear + i * 0.125, rear + i * 0.125 + 0.11], SIDE.all);
}
