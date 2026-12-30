/**
 * A stop of a tram or a bus on a pavement: a shelter open to the road, with a roof, a bench, a frame of panes or boards behind it, a poster lit from
 * inside by night and a strip of light under the roof; or a post with a plate alone, where there is no room for more. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildStop, stopPaving, stopSolids } from 'roamwright/geometry/towns/street-stop.js';
 *
 * const faces = new CityFaces();
 * faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
 * buildStop(faces); // of glass and steel, with a poster at its end
 * buildStop(faces, { long: 3, back: 'boards', roof: 'arched', poster: false, paint: [0.02, 0.09, 0.05] }); // of timber, in a village
 * const form = { roof: 'arched', ribs: 3, frosted: [0.42, 0.41, 0.36], fascia: 0.36, poster: false };
 * const frame = { x: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 };
 * const areas = stopPaving(frame, form, (x, z) => x * 0.05, { sides: 1, rear: 1.2 }); // for layGround
 * const [pad] = areas;
 * faces.place({ ...frame, y: pad.y });
 * buildStop(faces, form);
 * const solids = stopSolids({ ...frame, y: pad.y }, form);
 * // On a steep street, grade the ends under a longer roof. Lay these areas before using the resulting ground height for the posts.
 * const long = { ...form, long: 8 };
 * const hillside = stopPaving(frame, long, (x, z) => x * 0.07, { ends: [-2, -2], sides: 2, approach: 2, rear: 2 });
 * buildStop(faces, { long: 0, postHeight: 2.6, plateSize: [0.3, 0.4] }); // a post with a plate
 * ```
 *
 * @level part
 * @need a shelter where people wait for a tram or a bus
 * @module
 */

import { sstep } from '../../math/numbers/scalar.js';
import { GLOSS, SIDE, SURFACE } from '../builder/city-surface.js';

/**
 * How a stop is made.
 * @typedef {object} StopForm
 * @property {number} [long=4.2] How long the shelter is, metres; with 0 there is only the post.
 * @property {number} [deep=1.1] How deep, metres.
 * @property {number} [high=2.4] How high its roof hangs over the pavement, metres.
 * @property {'flat' | 'arched' | 'glass'} [roof='flat'] `glass` is a pane held over dark beams, on two stout posts behind.
 * @property {number} [ribs=0] Hoops over the arched roof including both ends. One puts a single hoop at the crown's middle.
 * @property {'panes' | 'boards' | null} [back='panes'] What is behind who waits: a frame of panes, boards, or nothing.
 * @property {number[]} [frosted] Linear colour of opaque diffusing sheets in the pane frames, also across each open end.
 * @property {number} [fascia=0] Depth in metres of the painted board under the front eave.
 * @property {boolean} [bench=true]
 * @property {boolean} [poster=true] Whether a poster stands at its end, lit by night.
 * @property {boolean} [lit=true] Whether there is a light under the roof.
 * @property {number[]} [paint] The colour of its frame, linear.
 * @property {number[] | null} [cover=null] The colour of its roof, linear, where that is not the frame's.
 * @property {boolean} [post=true] Whether a post with a plate stands at its end: of several shelters in a row only one has it.
 * @property {number} [postHeight=2.9] Metres from the foot to the cap.
 * @property {number[]} [plateSize] Width and height of the plate in metres, by default 0.42 by 0.54.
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
  postHeight: 2.9,
  plateSize: Object.freeze([0.42, 0.54]),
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
  PAD = { surface: 'concrete', colour: 0xb6b3a8, wear: 0.45 },
  BENCH = { high: 0.46, deep: 0.36, from: 0.12, span: 0.58 }, // metres: how high one sits, how deep, and how far from the back
  GLASS = [0.55, 0.66, 0.66],
  POST_RADIUS = 0.031,
  POST_GAP = 0.32; // metres beyond the shelter’s end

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
    places = Math.max(2, Math.floor((long + 2.2) / 0.8)),
    stands = Array.from({ length: places }, (_, i) => [(i - (places - 1) / 2) * 0.8, deep * (i % 2 ? 0.18 : 0.36)]);
  return {
    sits: Array.from({ length: seats }, (_, i) => [(i - (seats - 1) / 2) * 0.6, -deep / 2 + BENCH.from + BENCH.deep / 2]),
    stands: form.frosted ? stands.filter(([u]) => Math.abs(Math.abs(u) - long / 2) > 0.38) : stands,
  };
}

function uprights({ long, frosted }) {
  const bays = Math.max(1, Math.round(long / (frosted ? 1.05 : 1.4)));
  return Array.from({ length: bays + 1 }, (_, i) => -long / 2 + (long * i) / bays);
}

// The sheet scatters the light from the ground below and the shade behind the shelter.
// Vary it continuously over the sheet, without a second view or a transparent draw.
function screen(faces, colour, sill, top, start, end) {
  const dx = end[0] - start[0],
    dz = end[1] - start[1],
    width = Math.hypot(dx, dz),
    bands = [
      [sill, 0.8],
      [sill + 0.18 * (top - sill), 1],
      [sill + 0.62 * (top - sill), 0.42],
      [top, 0.58],
    ];
  for (const side of [1, -1]) {
    const nx = (side * dz) / width,
      nz = (-side * dx) / width,
      { ax, az, nx: frontX, nz: frontZ } = faces.frame,
      normal = [nx * ax + nz * frontX, 0, nx * az + nz * frontZ];
    for (let i = 1; i < bands.length; i++) {
      let corner = faces.claim();
      for (const [y, share] of [bands[i - 1], bands[i]]) {
        faces.use(
          SURFACE.paint,
          colour.map(c => c * share),
          0.22,
        );
        for (const [x, z] of side > 0 ? [end, start] : [start, end])
          faces.corner(corner++, faces.point(x + nx * 0.009, y, z + nz * 0.009), normal, [x + z, y], [0, 1]);
      }
    }
  }
}

// A long roof may span both the level bench bay and the sloping pavement beside it.
// Seat each upright at its lowest corner so the downhill edge never shows daylight.
function footing(frame, groundAt, left, right, back, front) {
  if (!groundAt) return 0;
  return Math.min(...footprint(frame, left, right, back, front).map(([x, z]) => groundAt(x, z))) - frame.y;
}

// A cantilevered pane leaves the front open. Both the frame and its collision volumes use these feet.
function roofPosts({ long, deep, high, roof }) {
  return [-1, 1].map(side => {
    if (roof === 'glass') {
      const u = side * (long / 2 - 0.2);
      return [u - 0.13, u + 0.13, -deep / 2 - 0.02, -deep / 2 + 0.28, high - 0.05];
    }
    const u = (side * long) / 2;
    return [u - 0.035, u + 0.035, deep / 2 - 0.12, deep / 2 - 0.05, high];
  });
}

function shelterBack(faces, form, groundAt) {
  const { long, deep, high, back, paint, frosted, poster } = form,
    half = long / 2,
    rear = -deep / 2;
  faces.use(SURFACE.metal, paint, 0.3);
  let highest = 0;
  for (const u of uprights(form)) {
    const bottom = footing(faces.frame, groundAt, u - 0.03, u + 0.03, rear - 0.03, rear + 0.03);
    highest = Math.max(highest, bottom);
    faces.slab([u - 0.03, u + 0.03], [bottom, high], [rear - 0.03, rear + 0.03], SIDE.all);
  }
  if (back === 'boards') {
    faces.use(SURFACE.wood, OAK, 0.6);
    for (let v = 0.12; v < high - 0.3; v += 0.2) faces.slab([-half, half], [v, v + 0.185], [rear - 0.012, rear + 0.012], SIDE.all);
  } else if (back === 'panes') {
    if (frosted) {
      const sill = Math.max(0.38, highest + 0.15),
        top = high - 0.12,
        front = deep / 2 - 0.085;
      const ends = poster ? [half] : [-half, half];
      for (const u of ends)
        for (const v of [sill, top]) faces.slab([u - 0.025, u + 0.025], [v - 0.025, v + 0.025], [rear, front], SIDE.all);
      for (const v of [sill, top]) faces.slab([-half, half], [v - 0.025, v + 0.025], [rear - 0.025, rear + 0.025], SIDE.all);
      screen(faces, frosted, sill, top, [-half, rear], [half, rear]);
      for (const u of ends) screen(faces, frosted, sill, top, [u, rear], [u, front]);
      return;
    }
    // the glass itself is clear, and all one sees of it is its frame and the band of pale marks that keeps people from walking into it
    for (const v of [0.14, high - 0.3]) faces.slab([-half, half], [v, v + 0.035], [rear - 0.02, rear + 0.02], SIDE.all);
    faces.use(SURFACE.paint, PALE, 0.2);
    for (let u = -half + 0.12; u < half - 0.1; u += 0.16) faces.slab([u, u + 0.07], [1.32, 1.39], [rear - 0.004, rear + 0.004], SIDE.all);
  }
}

// Circular section with radial normals. Return the edges over the cut ends even on a roof without hoops.
function barrel(faces, half, rear, front, high, rise, ribs, paint) {
  const depth = front - rear,
    radius = (depth * depth) / (8 * rise) + rise / 2,
    angle = Math.asin(depth / (2 * radius)),
    pieces = 14,
    curve = Array.from({ length: pieces + 1 }, (_, i) => {
      const t = angle * (1 - (2 * i) / pieces);
      return [0, Math.cos(t), Math.sin(t)];
    }),
    at = (u, i, offset) => {
      const [, y, z] = curve[i];
      return [u, high + rise - radius + y * (radius + offset), (front + rear) / 2 + z * (radius + offset)];
    };
  function span(left, right, offset) {
    for (let i = 0; i < pieces; i++) {
      const a = curve[i],
        b = curve[i + 1],
        normals = [a, a, b, b];
      faces.face(
        [at(left, i, offset), at(right, i, offset), at(left, i + 1, offset), at(right, i + 1, offset)],
        null,
        offset < 0 ? normals.map(n => n.map(v => -v)) : normals,
      );
    }
  }
  function edge(u, bottom, top, side) {
    for (let i = 0; i < pieces; i++) {
      const a = side > 0 ? i : i + 1,
        b = side > 0 ? i + 1 : i;
      faces.face([at(u, a, bottom), at(u, b, bottom), at(u, a, top), at(u, b, top)]);
    }
  }
  span(-half, half, 0.025);
  span(half, -half, -0.025);
  faces.use(SURFACE.metal, paint, 0.24, GLOSS);
  for (const side of [-1, 1]) edge(side * half, -0.025, 0.025, side);
  const lip = 0.032;
  for (let n = 0; n < ribs; n++) {
    const u = ribs === 1 ? 0 : (half - lip) * ((2 * n) / (ribs - 1) - 1);
    span(u - lip, u + lip, 0.095);
    for (const side of [-1, 1]) edge(u + side * lip, 0.025, 0.095, side);
    for (const i of [0, pieces]) {
      const start = i ? lip : -lip;
      faces.face([at(u + start, i, 0.025), at(u - start, i, 0.025), at(u + start, i, 0.095), at(u - start, i, 0.095)]);
    }
  }
}

function shelterRoof(faces, { long, deep, high, roof, lit, paint, cover, fascia, ribs = 0 }) {
  const half = long / 2 + 0.12,
    [rear, front] = [-deep / 2 - 0.08, deep / 2 + 0.16];
  const rise = roof === 'arched' ? Math.min(0.43, (front - rear) * 0.26) : 0;
  faces.use(SURFACE.metal, cover ?? paint, 0.22);
  if (roof === 'arched') {
    barrel(faces, half, rear, front, high, rise, ribs, paint);
    if (!fascia) faces.slab([-half + 0.002, half - 0.002], [high - 0.05, high + 0.035], [front - 0.16, front + 0.035], SIDE.all);
    faces.slab([-half + 0.002, half - 0.002], [high - 0.05, high + 0.035], [rear - 0.035, rear + 0.13], SIDE.all);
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
    faces.use(SURFACE.paint, cover ?? GLASS, 0.1);
    const pane = (over, flip) => {
      const four = [[-half, high + over, rear], [half, high + over, rear], [-half, high + over + rise, front], [half, high + over + rise, front]]; // prettier-ignore
      faces.face(flip ? [four[1], four[0], four[3], four[2]] : four);
    };
    pane(0.15, false);
    pane(0.135, true);
    faces.slab([-half, half], [high + 0.135 + rise, high + 0.15 + rise], [front - 0.01, front], SIDE.all);
  } else faces.slab([-half, half], [high, high + 0.11], [rear, front], SIDE.all);
  if (fascia > 0) {
    faces.use(SURFACE.metal, paint, 0.28);
    faces.slab([-half - 0.01, half + 0.01], [high - fascia, high + 0.065], [front - 0.25, front + 0.045], SIDE.all);
  }
  if (!lit) return;
  faces.use(SURFACE.lamp, WHITE, 0);
  const mount = high + (rise ? rise - 0.025 : 0),
    centre = (front + rear) / 2;
  faces.slab([-half * 0.8, half * 0.8], [mount - 0.05, mount + 0.004], [centre - 0.05, centre + 0.05], SIDE.all - SIDE.top);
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
    faces.slab([u + 0.07, u + 0.08 + lift], [v0, v1], [o0, o1], SIDE.right);
    faces.slab([u - 0.08 - lift, u - 0.07], [v0, v1], [o0, o1], SIDE.left);
  };
  const wide = half - 0.06;
  sheet(ground, [0.24, 2.02], [-wide, wide], 0);
  sheet(one, [0.24, 0.92], [-wide, wide], 0.006);
  sheet(other, [0.7, 1.5], [-wide * 0.45, wide * 0.5], 0.012);
  sheet(ground, [1.0, 1.24], [-wide * 0.2, wide * 0.25], 0.018);
  sheet(one, [1.72, 1.84], [-wide * 0.8, wide * 0.6], 0.006);
}

/**
 * Builds a stop, its middle at the frame's origin and the road before it.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to, in the frame it stands in.
 * @param {StopForm} [form] How it is made; {@link STOP_FORM} for what is left out.
 * @param {(x:number,z:number)=>number} [groundAt] Finished paving in world metres for the feet of the uprights and sign where the ends slope.
 */
export function buildStop(faces, form = {}, groundAt) {
  const seed = faces.seed,
    whole = { ...STOP_FORM, ...form },
    { long, deep, bench, plate } = whole,
    [end, front] = postOf(whole);
  if (whole.post || !long) {
    const {
        postHeight,
        plateSize: [width, height],
      } = whole,
      foot = footing(faces.frame, groundAt, end - POST_RADIUS, end + POST_RADIUS, front - POST_RADIUS, front + POST_RADIUS),
      top = foot + postHeight - 0.08;
    faces.use(SURFACE.metal, whole.paint, 0.35, GLOSS);
    faces.drum([end, foot, front], postHeight, [POST_RADIUS, 0.026], 10);
    // The turned lip of the plate meets the shaft.
    faces.use(SURFACE.paint, plate, 0.2, seed);
    faces.slab([end - 0.02, end + 0.02], [top - height, top], [front - width, front - 0.016], SIDE.all);
    faces.use(SURFACE.paint, PALE, 0.2);
    faces.slab(
      [end - 0.024, end + 0.024],
      [top - (height * 2) / 3, top - height / 3],
      [front - width * 0.78, front - width * 0.26],
      SIDE.all,
    );
  }
  if (!(long > 0)) return;
  faces.seed = GLOSS;
  if (whole.back || whole.roof !== 'glass') shelterBack(faces, whole, groundAt);
  faces.use(SURFACE.metal, whole.paint, 0.3);
  for (const [left, right, rear, front, top] of roofPosts(whole)) {
    const bottom = footing(faces.frame, groundAt, left, right, rear, front);
    faces.slab([left, right], [bottom, top], [rear, front], SIDE.all);
  }
  shelterRoof(faces, whole);
  faces.seed = seed;
  if (whole.poster) poster(faces, whole);
  if (!bench) return;
  const rear = -deep / 2 + BENCH.from,
    half = (long * BENCH.span) / 2;
  faces.use(SURFACE.metal, whole.paint, 0.4);
  for (const u of [-half * 0.8, half * 0.8]) faces.slab([u - 0.03, u + 0.03], [0, BENCH.high - 0.04], [rear + 0.12, rear + 0.2], SIDE.all);
  faces.use(SURFACE.wood, OAK, 0.4);
  for (let i = 0; i < 3; i++)
    faces.slab([-half, half], [BENCH.high - 0.04, BENCH.high], [rear + i * 0.125, rear + i * 0.125 + 0.11], SIDE.all);
}

/**
 * @typedef {object} StopFrame
 * @property {number} x Centre, metres east.
 * @property {number} z Centre, metres south.
 * @property {number} ax Along the shelter, east component.
 * @property {number} az Along the shelter, south component.
 * @property {number} nx Towards the street, east component.
 * @property {number} nz Towards the street, south component.
 */
function footprint({ x, z, ax, az, nx, nz }, left, right, back, front) {
  const at = (u, v) => [x + ax * u + nx * v, z + az * u + nz * v];
  return [at(left, back), at(right, back), at(right, front), at(left, front)];
}

/**
 * A level slab under the frame and seat. Its approach twists to meet a sloping walk across the full width of the opening.
 * @param {StopFrame} frame Centre and unit directions along the shelter and towards the street.
 * @param {StopForm} form As for `buildStop`.
 * @param {(x:number,z:number)=>number} heightAt The pavement before laying the slab.
 * @param {object} [options]
 * @param {number[]} [options.ends=[0.55,0.55]] Level metres past the left and right ends of the shelter. Negative values start the side
 *   grades under the roof. Keep the seat and bench feet level and pass the finished ground to `buildStop` and `stopSolids`.
 * @param {number} [options.apron=0.5] Level metres in front of and behind the shelter.
 * @param {number} [options.approach=1.5] Metres from the front of the slab to the unaltered pavement, zero for a bare step.
 * @param {object} [options.paving] Surface, colour and wear of the graded strips. Defaults to the concrete of the slab.
 * @param {object} [options.verge] Surface at the ends of the slab, up to the start of the approach. Defaults to the paving.
 * @param {number[]} [options.setbacks=[0,0]] Metres the walk narrows past each end of the slab. The verge curves out to meet it.
 * @param {number} [options.rear=0] Metres of verge behind the screen to grade back to the land.
 * @param {number} [options.sides=0] Metres to grade out at either end. Leave at zero for adjoining shelters.
 * @returns {object[]} Areas for `layGround`. The first is the slab, with the height `y` at which to place the frame.
 */
export function stopPaving(
  frame,
  form,
  heightAt,
  { ends = [0.55, 0.55], apron = 0.5, approach = 1.5, rear = 0, sides = 0, paving = PAD, verge = paving, setbacks = [0, 0] } = {},
) {
  const { long, deep } = { ...STOP_FORM, ...form },
    left = -long / 2 - ends[0],
    right = long / 2 + ends[1],
    reach = deep / 2 + apron,
    y = heightAt(frame.x + frame.nx * reach, frame.z + frame.nz * reach),
    points = footprint(frame, left, right, -reach, reach),
    outer = footprint(frame, left - sides, right + sides, -reach - rear, reach + approach),
    inset = Math.min(-left, right),
    spread = Math.min(...ends) < 0 && inset > 0 ? sides / inset : 0,
    areas = [{ ...PAD, points, y }];

  // Mitre the corners so both slopes reach the same height on their common diagonal.
  // Narrow courses keep the triangles close to the walking height even on a coarse grid.
  const count = Math.ceil(Math.max(approach, sides, rear) / 0.4);
  function grade(start, end, east, south, material, setback) {
    const across = (index, t) => points[index].map((v, i) => v + (outer[index][i] - v) * t),
      origin = points[start],
      meet = [...origin, origin[0] + east, origin[1] + south];
    if (spread) meet.push(spread);
    for (let i = 0; i < count; i++) {
      const from = i / count,
        to = (i + 1) / count;
      // Curve the verge into the walk without changing the grade on the mitre.
      if (setback !== undefined && material !== paving && approach > 0) {
        const front = t => {
            const offset = Math.min(approach * t, setback * sstep(0, 1, t));
            return [points[end][0] + east * t + frame.nx * offset, points[end][1] + south * t + frame.nz * offset];
          },
          cut = [front(from), front(to)],
          corner = [cut[0], across(end, from), across(end, to), cut[1]];
        areas.push({ ...material, y, meet, points: [across(start, from), ...cut, across(start, to)] });
        areas.push({ ...paving, y, meet, points: i ? corner : corner.slice(1) });
      } else areas.push({ ...material, y, meet, points: [across(start, from), across(end, from), across(end, to), across(start, to)] });
    }
  }
  if (approach > 0) grade(2, 3, frame.nx * approach, frame.nz * approach, paving);
  if (rear > 0) grade(0, 1, -frame.nx * rear, -frame.nz * rear, verge);
  if (sides > 0) {
    grade(0, 3, -frame.ax * sides, -frame.az * sides, verge, setbacks[0]);
    grade(1, 2, frame.ax * sides, frame.az * sides, verge, setbacks[1]);
  }
  return areas;
}

const postOf = ({ long, deep }) => [long / 2 + (long ? POST_GAP : 0), long ? deep / 2 - 0.05 : 0];

/**
 * What blocks a walker: screen, bench, end panels and sign.
 * @param {StopFrame & { y:number }} frame As for `stopPaving`, with the floor height.
 * @param {StopForm} [form] As for `buildStop`.
 * @param {(x:number,z:number)=>number} [groundAt] Finished paving as for `buildStop`.
 * @returns {object[]} Footprints with bottom and top heights for `addHouses`.
 */
export function stopSolids(frame, form = {}, groundAt) {
  const whole = { ...STOP_FORM, ...form },
    { long, deep, high, bench, back, poster, frosted, post } = whole,
    half = long / 2,
    rear = -deep / 2,
    front = deep / 2,
    block = (a, b, c, d, h, free = false) => {
      const foot = footing(frame, groundAt, a, b, c, d);
      return { points: footprint(frame, a, b, c, d), y0: frame.y + foot - 0.1, y1: frame.y + h + (free ? foot : 0) };
    },
    solids = [];
  if (post || !long) {
    const [u, v] = postOf(whole);
    solids.push(block(u - POST_RADIUS, u + POST_RADIUS, v - POST_RADIUS, v + POST_RADIUS, whole.postHeight, true));
  }
  if (!long) return solids;
  if (back) solids.push(block(-half, half, rear - 0.03, rear + 0.03, high));
  else if (whole.roof !== 'glass') for (const u of uprights(whole)) solids.push(block(u - 0.03, u + 0.03, rear - 0.03, rear + 0.03, high));
  if (bench)
    solids.push(block((-long * BENCH.span) / 2, (long * BENCH.span) / 2, rear + BENCH.from, rear + BENCH.from + BENCH.deep, BENCH.high));
  for (const foot of roofPosts(whole)) {
    const side = Math.sign(foot[0]),
      u = side * half,
      hasPoster = side < 0 && poster;
    if (!hasPoster && !(back === 'panes' && frosted)) {
      solids.push(block(...foot));
      continue;
    }
    solids.push(block(u - 0.035, hasPoster ? u + 0.14 : u + 0.035, rear, front - 0.02, high));
  }
  return solids;
}
