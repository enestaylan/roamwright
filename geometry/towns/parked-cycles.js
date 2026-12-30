/**
 * Bicycles and kick scooters as they stand about a town, a school or a campus: locked to a hoop, leaning on their stands, one against another. Each is a form of a few numbers, built about its
 * frame's origin with its nose along the frame. The one somebody rides is `buildVehicle`'s (`geometry/vehicles/bicycle.js`). Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { BICYCLES, PARKED_CYCLES, atCycleLock, layBicycle, layKickScooter } from 'roamwright/geometry/towns/parked-cycles.js';
 *
 * const faces = new CityFaces();
 * faces.place({ x: 4, y: 0, z: 2, ax: 1, az: 0, nx: 0, nz: 1 });
 * layBicycle(faces, BICYCLES.town); // upright bars, guards, a rack
 * layBicycle(faces, { ...BICYCLES.trail, paint: 0x2f7d4a, lean: 0.2, steer: 0.5 });
 * layKickScooter(faces, { paint: 0x6fae3a });
 * const rack = { x: 4, z: 2, count: 3, parked: 0.4, lock: true };
 * PARKED_CYCLES.bicycles(faces, rack);
 * const spot = atCycleLock(rack); // for a stay with rest 'bend' and at { unlock: 1 }
 * ```
 *
 * @level part
 * @need bicycles in their stands, electric scooters left on a pavement
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { standTurned } from '../builder/city-frame.js';
import { loftFaces } from '../builder/city-loft.js';
import { layRing, layRound } from '../builder/city-round.js';
import { GLOSS, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

/**
 * How a bicycle is made; metres.
 * @typedef {object} BicycleForm
 * @property {number} [base=1.06] From axle to axle. @property {number} [wheel=0.345] The radius of its wheels. @property {number} [tyre=0.019] Half a tyre's breadth. @property {number} [spokes=10] Drawn in each wheel.
 * @property {number} [size=0.5] How long its seat tube is. @property {number} [saddle=0.95] How high one sits.
 * @property {boolean} [stepThrough=false] Whether its upper tube runs down low, to step over.
 * @property {'flat' | 'upright' | 'drop'} [bars='flat'] How its bars are bent: straight, back to whoever sits upright, or down as a racer's.
 * @property {boolean} [guards=false] Mudguards. @property {boolean} [rack=false] A rack over the hind wheel. @property {boolean} [basket=false] A basket at the bars.
 * @property {number} [paint=0x2c3a52] sRGB. @property {number} [cover=0x1a1b1d] The saddle's and the grips', sRGB.
 * @property {number} [lean=0.1] Radians it leans to the left of its nose: on its stand, or more against a wall. @property {number} [steer=0.3] Radians its fore wheel is turned.
 * @property {boolean} [stand=true] Whether it has a stand to lean on; without one it leans on a hoop or a wall.
 */

/** Five to begin from. @type {Readonly<Object<string, BicycleForm>>} */
export const BICYCLES = Object.freeze({
  town: { bars: 'upright', guards: true, rack: true, paint: 0x27333f, saddle: 0.94 },
  stepThrough: {
    bars: 'upright',
    guards: true,
    rack: true,
    basket: true,
    stepThrough: true,
    paint: 0x7f9fa0,
    cover: 0x5b3a26,
    saddle: 0.9,
  },
  trail: { wheel: 0.34, tyre: 0.028, bars: 'flat', size: 0.43, saddle: 0.9, paint: 0xb03226 },
  race: { base: 0.99, tyre: 0.013, bars: 'drop', size: 0.54, saddle: 0.98, paint: 0xd9dad6, stand: false },
  small: { base: 0.95, wheel: 0.255, bars: 'flat', size: 0.38, saddle: 0.88, guards: true, paint: 0x2f6f9a },
});

// what is not said of one
const PLAIN = {
  ...{
    base: 1.06,
    wheel: 0.345,
    tyre: 0.019,
    spokes: 10,
    size: 0.5,
    saddle: 0.95,
    stepThrough: false,
    bars: 'flat',
    guards: false,
    rack: false,
  },
  ...{ basket: false, paint: 0x2c3a52, cover: 0x1a1b1d, lean: 0.1, steer: 0.3, stand: true },
};

const RUBBER = C(0x17181a),
  RIM = C(0xa9adae),
  STEEL = C(0xb4b8b9),
  BLACK = C(0x202224),
  LENS = C(0xe8e6dc),
  RED = C(0x8e1a16),
  HUB = C(0x3a3c3e); // of a kick scooter's wheels
/** Of the bicycles in a stand: mostly dark and grey, some in a strong colour. */
const PAINTS = [0x23262a, 0x27333f, 0x6f7477, 0xd9dad6, 0xb03226, 0x2f5f8a, 0x3f6b4a, 0x7f9fa0, 0x1f2023, 0xc9762c];

const between3 = (a, b, share) => a.map((n, i) => n + (b[i] - n) * share);
const between = ([ax, ay], [bx, by], share) => [ax + (bx - ax) * share, ay + (by - ay) * share];

// Leans everything over to its left, about the line its wheels stand on, and turns what is steered about the head.
function tipping({ lean, steer }, headAt) {
  const [cos, sin] = [Math.cos(lean), Math.sin(lean)],
    [turn, side] = [Math.cos(steer), Math.sin(steer)];
  const tip = ([u, v, out]) => [u, v * cos + out * sin, out * cos - v * sin],
    steered = ([u, v, out]) => tip([headAt + (u - headAt) * turn + out * side, v, out * turn - (u - headAt) * side]);
  return { tip, steered };
}

function piping(faces, place, plain = false) {
  return (from, to, thick, thin = thick, round = thick < 0.01 ? 5 : 6) => {
    const [a, b] = [place(from), place(to)],
      way = b.map((n, i) => n - a[i]);
    layRound(faces, a, way, [[thick, 0], [thin, Math.hypot(...way)]], plain ? 3 : round); // prettier-ignore
  };
}

function wheelAt(faces, place, u, { wheel, tyre, spokes, plain }) {
  const middle = place([u, wheel, 0]),
    side = place([u, wheel, 1]),
    axle = side.map((n, i) => n - middle[i]),
    round = plain ? 14 : 22,
    inner = wheel - tyre * 2;
  // (the rim hides what of the tyre looks at the hub)
  faces.use(SURFACE.paint, RUBBER, 0.6);
  layRing(faces, middle, axle, plain ? { radius: wheel - tyre, thick: tyre, round, sides: 3, only: [0, 2] } : { radius: wheel - tyre, thick: tyre, round, sides: 5, only: [0, 1, 3, 4] }); // prettier-ignore
  faces.use(SURFACE.metal, RIM, 0.3);
  layRing(faces, middle, axle, { radius: inner - 0.004, thick: 0.009, round, sides: 3, only: plain ? [0, 2] : null });
  if (plain) return;
  const pipe = piping(faces, place);
  pipe([u, wheel, -0.05], [u, wheel, 0.05], 0.018, 0.018, 7);
  for (let i = 0; i < spokes; i++) {
    const angle = ((i + 0.3) / spokes) * Math.PI,
      [c, s] = [Math.cos(angle) * inner, Math.sin(angle) * inner];
    pipe([u - c, wheel - s, 0], [u + c, wheel + s, 0], 0.0014, 0.0014, 3);
  }
}

// A strip bent over a wheel, from one share of a turn to another; 0 is ahead, 0.25 over it.
function guardOver(faces, place, u, { wheel, tyre, plain }, [from, to]) {
  const PIECES = plain ? 5 : 9,
    radius = wheel + 0.018,
    half = tyre + 0.012,
    at = (i, out, far = radius) => {
      const angle = (from + ((to - from) * i) / PIECES) * Math.PI * 2;
      return place([u + Math.cos(angle) * far, wheel + Math.sin(angle) * far, out]);
    };
  for (let i = 0; i < PIECES; i++) {
    faces.face([at(i, half), at(i + 1, half), at(i, -half), at(i + 1, -half)].map((p, k, all) => all[[1, 0, 3, 2][k]]));
    faces.face([
      at(i, half, radius - 0.004),
      at(i + 1, half, radius - 0.004),
      at(i, -half, radius - 0.004),
      at(i + 1, -half, radius - 0.004),
    ]);
  }
}

function barsOn(faces, place, [u, v], { bars, cover, plain }) {
  const pipe = piping(faces, place, plain),
    line = (points, thick) => points.slice(1).forEach((point, i) => pipe(points[i], point, thick));
  faces.use(SURFACE.steel, STEEL, 0.3);
  for (const s of [-1, 1]) {
    const shapes = {
        flat: [[u, v, 0], [u - 0.03, v + 0.012, s * 0.2], [u - 0.05, v + 0.014, s * 0.3]], // prettier-ignore
        upright: [[u, v, 0], [u + 0.03, v + 0.05, s * 0.12], [u - 0.03, v + 0.07, s * 0.25], [u - 0.2, v + 0.045, s * 0.28]], // prettier-ignore
        drop: [[u, v, 0], [u, v, s * 0.19], [u + 0.09, v - 0.01, s * 0.21], [u + 0.11, v - 0.07, s * 0.215], [u + 0.05, v - 0.13, s * 0.22], [u - 0.03, v - 0.135, s * 0.22]], // prettier-ignore
      },
      line3 = shapes[bars];
    if (!line3) throw new RangeError(`A bicycle has no bars "${bars}": they are one of ${Object.keys(shapes).join(', ')}.`);
    faces.use(SURFACE.steel, STEEL, 0.3);
    line(line3, 0.011);
    const [a, b] = line3.slice(-2),
      from = bars === 'drop' ? a : a.map((n, i) => n + (b[i] - n) * 0.25);
    faces.use(SURFACE.paint, C(cover), 0.5);
    pipe(from, b, 0.016, 0.017);
    // the brake's lever before the grip
    faces.use(SURFACE.metal, BLACK, 0.3);
    pipe([from[0] + 0.02, from[1] - 0.012, from[2] * 0.94], [b[0] + 0.045, b[1] - 0.03, b[2] * 0.96], 0.005, 0.004, 4);
  }
}

/**
 * Lays one bicycle, its wheels on the frame's foot.
 * @param {import('../builder/city-surface.js').CityFaces} faces Its frame set: along it is the way the bicycle points.
 * @param {BicycleForm} [form] One of `BICYCLES`, or a row of one's own.
 * @param {{ plain?: boolean }} [o] `plain` with fewer faces, for one never seen from close by.
 */
export function layBicycle(faces, form = {}, { plain = false } = {}) {
  const own = { ...PLAIN, ...form },
    { base, wheel, tyre, spokes, size, saddle, stepThrough, bars, guards, rack, basket, paint, cover, lean, steer, stand } = own,
    wheels = { wheel, tyre, spokes, plain },
    [hind, fore] = [-base / 2, base / 2],
    crank = [hind + 0.43 * (base / 1.06), 0.285],
    up = [-0.292, 0.956], // the seat tube leans back
    seat = [crank[0] + up[0] * size, crank[1] + up[1] * size],
    perch = (saddle - 0.05 - crank[1]) / up[1],
    head = wheel + 0.36,
    low = [fore - 0.17, head],
    high = [fore - 0.215, head + 0.15 * (size / 0.5)],
    grip = [high[0] - 0.02, Math.max(high[1] + 0.08, saddle + (bars === 'drop' ? -0.01 : 0.05))],
    { tip, steered } = tipping({ lean, steer }, fore - 0.12),
    pipe = piping(faces, tip, plain),
    turned = piping(faces, steered, plain),
    wire = (from, to) => layRound(faces, from, to.map((n, i) => n - from[i]), [[0.0022, 0], [0.0022, Math.hypot(...to.map((n, i) => n - from[i]))]], 3); // prettier-ignore

  wheelAt(faces, tip, hind, wheels);
  wheelAt(faces, steered, fore, wheels);

  faces.use(SURFACE.metal, C(paint), 0.35, GLOSS);
  const flat = ([u, v], out = 0) => [u, v, out];
  pipe(flat(crank), flat(seat), 0.016);
  pipe(flat(crank), flat(low), 0.019);
  if (stepThrough) pipe(flat(between(crank, seat, 0.42)), flat(between(low, high, 0.2)), 0.017);
  else pipe(flat(between(crank, seat, 0.95)), flat(between(low, high, 0.75)), 0.016);
  pipe(flat(low), flat(high), 0.021);
  for (const s of [-1, 1]) {
    pipe([hind, wheel, s * 0.055], [crank[0], crank[1], s * 0.025], 0.009);
    pipe([hind, wheel, s * 0.055], [seat[0], seat[1] - 0.02, s * 0.016], 0.008);
    turned([low[0] + 0.012, low[1] - 0.01, s * 0.045], [fore, wheel, s * 0.05], 0.013, 0.009);
  }
  turned([low[0] + 0.012, low[1] - 0.01, -0.045], [low[0] + 0.012, low[1] - 0.01, 0.045], 0.014);
  if (guards) {
    guardOver(faces, tip, hind, wheels, [0.1, 0.54]);
    guardOver(faces, steered, fore, wheels, [0.13, 0.46]);
  }

  faces.use(SURFACE.steel, STEEL, 0.35);
  pipe(flat(between(crank, seat, 0.96)), [crank[0] + up[0] * perch, crank[1] + up[1] * perch, 0], 0.0135);
  turned(flat(high), flat(grip), 0.013);
  // the ring with its cranks half round, the chain to the hind wheel
  const RING = 0.082,
    [cu, cv] = [Math.cos(0.5) * 0.17, Math.sin(0.5) * 0.17];
  layRing(faces, tip([...crank, 0.048]), tip([0, 0, 1]), { radius: RING, thick: 0.006, round: plain ? 8 : 14, sides: 3 });
  pipe([...crank, -0.065], [...crank, 0.065], 0.02);
  for (const s of [-1, 1]) {
    pipe([...crank, s * 0.062], [crank[0] + s * cu, crank[1] + s * cv, s * 0.075], 0.011, 0.009);
    const [u, v, out] = [crank[0] + s * cu, crank[1] + s * cv, s * 0.13];
    faces.use(SURFACE.paint, BLACK, 0.5);
    pipe([u - 0.045, v, out], [u + 0.045, v, out], 0.013, 0.013, 4);
    faces.use(SURFACE.steel, STEEL, 0.35);
  }
  faces.use(SURFACE.metal, BLACK, 0.8);
  if (guards)
    pipe([hind, wheel, 0.05], [crank[0], crank[1], 0.05], 0.042, 0.075, 6); // a case over the chain
  else for (const s of [-1, 1]) pipe([hind, wheel + s * 0.032, 0.048], [crank[0], crank[1] + s * RING, 0.048], 0.0055, 0.0055, 4);

  barsOn(faces, steered, grip, { bars, cover, plain });
  const [su, sv] = [crank[0] + up[0] * perch, saddle - 0.02],
    ring = (u, wide, thick, lift = 0) => {
      const [at, high2, out] = tip([su + u, sv + lift, 0]);
      return { at: [at, high2, out], wide, high: thick };
    };
  faces.use(SURFACE.paint, C(cover), 0.55);
  loftFaces(faces, [ring(-0.13, 0.02, 0.01), ring(-0.115, 0.07, 0.024, 0.004), ring(-0.05, 0.072, 0.024), ring(0.03, 0.032, 0.02, -0.004), ring(0.12, 0.018, 0.015, -0.002), ring(0.14, 0.006, 0.006, -0.006)], { sides: plain ? 6 : 9 }); // prettier-ignore

  if (rack) {
    const top = wheel * 2 + 0.05;
    faces.use(SURFACE.metal, BLACK, 0.4);
    for (const s of [-0.055, 0, 0.055]) pipe([hind - 0.2, top, s], [hind + 0.2, top, s], 0.005, 0.005, 4);
    for (const u of [-0.2, 0.2]) pipe([hind + u, top, -0.055], [hind + u, top, 0.055], 0.005, 0.005, 4);
    for (const s of [-0.06, 0.06]) pipe([hind - 0.06, top, s], [hind, wheel, s], 0.005, 0.005, 4);
  }
  faces.use(SURFACE.paint, RED, 0.2);
  // its red lamp: on the hind guard, else on the post of the saddle
  const tail = guards ? [hind - wheel * 0.62, wheel * 1.86] : [crank[0] + up[0] * (perch - 0.1) - 0.012, crank[1] + up[1] * (perch - 0.1)];
  pipe([...tail, 0], [tail[0] - 0.028, tail[1], 0], 0.022, 0.018);
  if (guards) {
    // a small round lamp on its bracket before the bars
    faces.use(SURFACE.steel, STEEL, 0.2);
    turned([high[0] + 0.02, high[1] + 0.03, 0], [high[0] + 0.065, high[1] + 0.03, 0], 0.008, 0.026, 10);
    turned([high[0] + 0.065, high[1] + 0.03, 0], [high[0] + 0.08, high[1] + 0.03, 0], 0.026, 0.026, 10);
    faces.use(SURFACE.paint, LENS, 0.1);
    turned([high[0] + 0.08, high[1] + 0.03, 0], [high[0] + 0.084, high[1] + 0.03, 0], 0.024, 0.001, 10);
  }
  if (basket) {
    const [middle, floorAt] = [high[0] + 0.23, high[1] - 0.09],
      [wide, deep, tall] = [0.17, 0.13, 0.24],
      rim = (u, out, v) => steered([middle + u, v, out]),
      sides = [[1, 1], [1, -1], [-1, -1], [-1, 1]]; // prettier-ignore
    faces.use(SURFACE.metal, BLACK, 0.3);
    // of wires: rings one over another, uprights between them, a floor
    const corner = ([u, out], share) => rim(u * deep * (0.78 + 0.22 * share), out * wide * (0.78 + 0.22 * share), floorAt + tall * share),
      wires = plain ? 3 : 6;
    sides.forEach((from, i) => {
      const to = sides[(i + 1) % 4],
        along = (share, up) => between3(corner(from, up), corner(to, up), share);
      for (const up of plain ? [0, 0.5] : [0, 0.25, 0.5, 0.75]) wire(along(0, up), along(1, up));
      for (let k = 0; k < wires; k++) wire(along(k / wires, 0), along(k / wires, 1));
      const way = corner(to, 1).map((n, axis) => n - corner(from, 1)[axis]);
      layRound(faces, corner(from, 1), way, [[0.005, 0], [0.005, Math.hypot(...way)]], plain ? 3 : 5); // prettier-ignore
    });
    for (let k = 1; k < wires; k++) wire(between3(corner(sides[0], 0), corner(sides[1], 0), k / wires), between3(corner(sides[3], 0), corner(sides[2], 0), k / wires)); // prettier-ignore
  }
  if (stand) {
    faces.use(SURFACE.metal, BLACK, 0.4);
    const [fu, , fo] = [crank[0] - 0.04, 0, -0.17];
    layStay(faces, tip([crank[0] - 0.03, crank[1] - 0.02, -0.03]), [fu, 0.004, fo - 0.285 * Math.sin(lean)]);
  }
}

const layStay = (faces, from, to) => {
  const way = to.map((n, i) => n - from[i]);
  layRound(faces, from, way, [[0.009, 0], [0.011, Math.hypot(...way)]], 5); // prettier-ignore
};

/**
 * Lays one kick scooter with a motor in its wheel, on its stand.
 * @param {import('../builder/city-surface.js').CityFaces} faces Its frame set: along it is the way it points.
 * @param {object} [form]
 * @param {number} [form.base=0.88] From axle to axle, metres. @param {number} [form.wheel=0.118] The radius of its wheels. @param {number} [form.high=1.14] How high its bars are.
 * @param {number} [form.paint=0x2a2d30] sRGB. @param {number} [form.trim=0x2a2d30] The post's, sRGB. @param {number} [form.lean=0.12] Radians it leans on its stand. @param {number} [form.steer=0.35] Radians its bars are turned.
 */
export function layKickScooter(
  faces,
  { base = 0.88, wheel = 0.118, high = 1.14, paint = 0x2a2d30, trim = 0x2a2d30, lean = 0.12, steer = 0.35 } = {},
) {
  const [hind, fore] = [-base / 2, base / 2],
    tyre = 0.026,
    { tip, steered } = tipping({ lean, steer }, fore - 0.03),
    pipe = piping(faces, tip),
    turned = piping(faces, steered);
  for (const [u, place] of [
    [hind, tip],
    [fore, steered],
  ]) {
    // prettier-ignore
    const middle = place([u, wheel, 0]),
      axle = place([u, wheel, 1]).map((n, i) => n - middle[i]);
    faces.use(SURFACE.paint, RUBBER, 0.6);
    layRing(faces, middle, axle, { radius: wheel - tyre, thick: tyre, round: 16, sides: 6 });
    faces.use(SURFACE.paint, HUB, 0.3);
    layRound(faces, place([u, wheel, -0.03]), axle, [[1e-3, 0], [wheel - tyre * 1.7, 0.006], [wheel - tyre * 1.7, 0.054], [1e-3, 0.06]], 14); // prettier-ignore
  }
  // the board one stands on, its battery in it
  faces.use(SURFACE.metal, C(paint), 0.4, GLOSS);
  const ring = (u, wide, thick, v = 0.125) => ({ at: tip([u, v, 0]), wide, high: thick, square: 0.55 });
  loftFaces(faces, [ring(hind + 0.09, 0.04, 0.02), ring(hind + 0.13, 0.078, 0.034), ring(fore - 0.24, 0.078, 0.034), ring(fore - 0.16, 0.05, 0.034, 0.15), ring(fore - 0.09, 0.03, 0.03, 0.24)], { sides: 10 }); // prettier-ignore
  faces.use(SURFACE.felt, BLACK, 0.6);
  const mat = [[hind + 0.14, 0.066], [fore - 0.25, 0.066], [hind + 0.14, -0.066], [fore - 0.25, -0.066]].map(([u, out]) => tip([u, 0.1615, out])); // prettier-ignore
  faces.face(mat);
  faces.use(SURFACE.metal, C(paint), 0.4, GLOSS);
  guardOver(faces, tip, hind, { wheel, tyre }, [0.12, 0.5]);
  guardOver(faces, steered, fore, { wheel, tyre }, [0.02, 0.42]);
  faces.use(SURFACE.metal, C(trim), 0.35, GLOSS);
  const top = [fore - 0.17, high];
  turned([fore, wheel, -0.045], [fore - 0.03, wheel * 2 + 0.05, -0.02], 0.014);
  turned([fore, wheel, 0.045], [fore - 0.03, wheel * 2 + 0.05, 0.02], 0.014);
  turned([fore - 0.025, wheel * 2 + 0.03, 0], [...top, 0], 0.024, 0.019, 10);
  for (const s of [-1, 1]) {
    faces.use(SURFACE.metal, C(trim), 0.35, GLOSS);
    turned([...top, 0], [top[0] - 0.015, high + 0.01, s * 0.25], 0.012);
    faces.use(SURFACE.paint, RUBBER, 0.4);
    turned([top[0] - 0.008, high + 0.005, s * 0.13], [top[0] - 0.015, high + 0.01, s * 0.255], 0.018);
  }
  faces.use(SURFACE.paint, LENS, 0.1);
  turned([top[0] + 0.02, high - 0.1, 0], [top[0] + 0.05, high - 0.1, 0], 0.022, 0.026, 8);
  faces.use(SURFACE.paint, RED, 0.2);
  pipe([hind - wheel * 0.8, wheel * 1.55, 0], [hind - wheel * 0.8 - 0.02, wheel * 1.55, 0], 0.02, 0.016);
  faces.use(SURFACE.metal, BLACK, 0.4);
  layStay(faces, tip([-0.05, 0.1, -0.06]), [-0.09, 0.004, -0.16]);
}

/**
 * Where the hoops of a row of stands for bicycles are.
 *
 * @param {{ pick?: number, count?: number, apart?: number }} item The row, of the kind `bicycles`: how many hoops, else as chance has it, and metres from one to the next.
 * @returns {number[]} Metres along the street from its middle.
 */
export function bicycleStands({ pick = 0, count = 2 + Math.floor(pick * 4), apart = 0.85 }) {
  return Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * apart);
}

// A bent tube on its two feet, its corners round.
function layHoop(faces, u, { high = 0.8, long = 0.74, plain = false }) {
  const bend = 0.16,
    half = long / 2,
    line = [[-half, 0], [-half, high - bend], ...(plain ? [3] : [1, 2, 3]).map(i => [-half + bend * (1 - Math.cos((i * Math.PI) / 6)), high - bend * (1 - Math.sin((i * Math.PI) / 6))])]; // prettier-ignore
  const whole = [...line, ...line.map(([out, v]) => [-out, v]).reverse()];
  whole.slice(1).forEach(([out, v], i) => {
    const from = [u, whole[i][1], whole[i][0]],
      way = [0, v - whole[i][1], out - whole[i][0]];
    layRound(faces, from, way, [[0.024, 0], [0.024, Math.hypot(...way)]], plain ? 4 : 7); // prettier-ignore
  });
  if (plain) return;
  for (const out of [-half, half]) faces.turned([u, 0, out], [[0.06, 0], [0.06, 0.008], [0.026, 0.012]], { sides: 8 }); // prettier-ignore
}

const BARREL = 0.22,
  REACH = 0.42;

/**
 * The place facing the dials at the open end of a stand. Use the `bend` rest and `unlock` pastime.
 * @param {Parameters<typeof bicycleStands>[0] & { x?: number, z?: number, ax?: number, az?: number, lock?: boolean }} row The same row as for `bicycles`, with its centre and unit direction along the hoops.
 * @returns {?{ x: number, z: number, yaw: number }} Where to stand and which way to face, or null without a locked bicycle.
 */
export function atCycleLock(row) {
  const { x = 0, z = 0, ax = 1, az = 0, lock } = row;
  if (!lock) return null;
  const last = bicycleStands(row).at(-1);
  if (last === undefined) return null;
  const along = last + BARREL + REACH;
  return { x: x + along * ax, z: z + along * az, yaw: Math.atan2(-ax, -az) };
}

/**
 * A sleeved cable hanging over the rail, looped under the down tube, four silver dials facing the rider.
 * @param {import('../builder/city-surface.js').CityFaces} faces In the frame of the rack.
 * @param {number} [u=0] Metres along to the hoop.
 * @param {number} [high=0.8] Metres to the rail.
 */
export function layCycleLock(faces, u = 0, high = 0.8) {
  const x = u + BARREL, y = high + 0.034,
    line = [[x, y, -0.074], [x - 0.04, y + 0.025, -0.108], [u + 0.04, y + 0.012, -0.105],
      [u, y, -0.088], [u - 0.032, high, -0.072], [u - 0.038, high - 0.065, -0.052],
      [u + 0.01, 0.44, 0.056], [u + 0.052, 0.374, 0.097], [u + 0.116, 0.354, 0.112],
      [u + 0.174, 0.37, 0.11], [x, 0.45, 0.096], [x + 0.019, high - 0.04, 0.093], [x, y, 0.074]],
    cable = piping(faces, p => p); // prettier-ignore
  faces.use(SURFACE.paint, RUBBER, 0.55);
  for (let i = 1; i < line.length; i++) cable(line[i - 1], line[i], 0.01);
  layRound(
    faces,
    [x, y, 0],
    [0, 0, 1],
    [
      [0.009, -0.08],
      [0.023, -0.06],
      [0.023, 0.06],
      [0.009, 0.08],
    ],
    10,
  );
  faces.use(SURFACE.steel, STEEL, 0.35);
  for (const z of [-0.036, -0.012, 0.012, 0.036])
    layRound(
      faces,
      [x, y, z],
      [0, 0, 1],
      [
        [0.022, -0.01],
        [0.027, -0.008],
        [0.027, 0.008],
        [0.022, 0.01],
      ],
      10,
    );
}

/** What stands where bicycles do, as kinds of `buildFitting`, each told `faces`, its frame set, and the row it was asked for by. */
export const PARKED_CYCLES = Object.freeze({
  /**
   * A row of steel hoops: `count` of them `apart` metres, `high` and `long`, of `colour`; `parked`, 0 to 1, how many of their sides have a bicycle, of `forms` by name in `BICYCLES`;
   * `lock` reserves the last outer side for a bicycle with a dial lock. `plain` with fewer faces leaves the cable out.
   */
  bicycles(faces, { parked = 0, lock = false, colour = 0x9a9c9c, forms = ['town', 'trail', 'trail', 'race', 'stepThrough', 'small'], plain = false, ...item }) {
    const random = mulberry32(Math.floor((item.pick ?? 0) * 9973) + 11);
    const hoops = bicycleStands(item);
    for (const u of hoops) {
      faces.use(SURFACE.metal, C(colour), 0.45);
      layHoop(faces, u, { ...item, plain });
      for (const side of [-1, 1]) {
        const [isThere, which, hue, way, askew, along, leans, steers] = Array.from({ length: 8 }, random);
        const locked = lock && side === 1 && u === hoops.at(-1);
        if (!locked && isThere >= parked) continue;
        const nose = locked || way < 0.75 ? 1 : -1, // most are pushed in head first
          form = BICYCLES[forms[Math.floor(which * forms.length)]];
        if (!form) throw new RangeError(`No bicycle "${forms[Math.floor(which * forms.length)]}". It is one of ${Object.keys(BICYCLES).join(', ')}.`);
        // it leans on the hoop beside it: to its left or to its right by where that is
        const toHoop = side * nose * (0.045 + leans * 0.05);
        standTurned(faces, { u: u + side * 0.15, out: locked ? 0 : (along - 0.4) * 0.3, turn: nose * (-Math.PI / 2) + (askew - 0.5) * 0.16 }, () =>
          layBicycle(faces, { ...form, paint: PAINTS[Math.floor(hue * PAINTS.length)], stand: false, lean: toHoop, steer: (steers - 0.5) * 0.9 }, { plain }),
        );
        if (locked && !plain) layCycleLock(faces, u, item.high);
      }
    }
  }, // prettier-ignore
  /** One bicycle that stands by itself, of `form` (a name of `BICYCLES` or a row), pointing along the street; whatever else the row says is the bicycle's. */
  bicycle(faces, { form = 'town', plain = false, ...own }) {
    const base = typeof form === 'string' ? BICYCLES[form] : form;
    if (!base) throw new RangeError(`No bicycle "${form}". It is one of ${Object.keys(BICYCLES).join(', ')}.`);
    layBicycle(faces, { ...base, ...own }, { plain });
  },
  /** Kick scooters with motors, `count` of them side by side as their firm sets them out, or left anyhow: `loose`, 0 to 1; `paint` and `trim`. */
  kickScooters(faces, { count = 3, loose = 0.3, paint, trim, pick = 0 }) {
    const random = mulberry32(Math.floor(pick * 9973) + 23);
    for (let i = 0; i < count; i++) {
      const [turn, off, along] = [random() - 0.5, random() - 0.5, random() - 0.5];
      standTurned(faces, { u: (i - (count - 1) / 2) * 0.55 + along * loose * 0.4, out: off * loose, turn: -Math.PI / 2 + 0.3 + turn * loose * 2.4 }, () =>
        layKickScooter(faces, { paint, trim, steer: 0.2 + off }),
      );
    }
  },
}); // prettier-ignore
