/**
 * A wheel of a vehicle of today: a tyre with its walls and its tread, a rim with spokes one looks through, and the brake behind them.
 * Worker-safe.
 *
 * @level part
 * @module
 */

import { TAU, lerp } from '../../math/numbers/scalar.js';
import { VEHICLE_FACE, VEHICLE_LEVELS } from './vehicle-mesh.js';

const { rubber, rim, dark, steel } = VEHICLE_FACE;

/** How far a tyre gives under its load, metres: its axle lies so much lower, and the material flattens it on the road. */
export const TYRE_GIVES = 0.009;

// Rings over a tyre from its inner bead to its outer one: how far out, in shares of the radius, and across, in shares of the width.
const TYRE = [
    [0.7, -0.42],
    [0.8, -0.5],
    [0.9, -0.505],
    [0.965, -0.47],
    [0.993, -0.4],
    [1, 0],
    [0.993, 0.4],
    [0.965, 0.47],
    [0.9, 0.505],
    [0.8, 0.5],
    [0.735, 0.455],
  ],
  LESS = [TYRE[2], TYRE[4], TYRE[6], TYRE[8], TYRE[10]],
  LEAST = [TYRE[4], TYRE[6], [0.74, 0.47]];

/**
 * How a rim is made.
 * @typedef {object} RimForm
 * @property {number} spokes How many spokes it has.
 * @property {number} [split=0] How far each parts into two towards the edge, in shares of the gap between two.
 * @property {number} [thick=0.11] How broad a spoke is at the hub, in shares of the wheel's radius.
 * @property {number} [dish=0.05] How far the hub lies behind the edge, in shares of the radius.
 * @property {boolean} [plain] A steel wheel: no spokes, a dish with holes.
 */

/**
 * Adds a wheel. It is turned by the material about its axle, whose place every corner of it carries.
 *
 * @param {import('./vehicle-mesh.js').VehicleMesh} mesh What it is added to.
 * @param {object} o
 * @param {number} o.x Where its middle is across the vehicle, metres; its hub looks away from the middle.
 * @param {number} o.z Where its axle is, metres.
 * @param {number} o.radius Metres.
 * @param {number} o.width Metres.
 * @param {boolean} [o.steers=false] Whether it turns into a bend.
 * @param {RimForm} [o.form] Its rim.
 * @param {number} level The level of detail, 0 to 4.
 */
export function addWheel(mesh, { x, z, radius, width, steers = false, form = { spokes: 5 } }, level) {
  const { round } = VEHICLE_LEVELS[level],
    side = Math.sign(x) || 1,
    axle = radius - TYRE_GIVES,
    // a place on the wheel by its share of the radius, across it, and round it
    at = (r, across, angle) => [x + across * width * side, axle + Math.cos(angle) * r * radius, z + Math.sin(angle) * r * radius],
    ring = ([r, across], n = round) => Array.from({ length: n + 1 }, (_, i) => at(r, across, (i / n) * TAU)),
    rings = [TYRE, LESS, LEAST, LEAST, LEAST.slice(1)][level];
  mesh.axle = [z, axle, steers ? x : 0];
  mesh.grid(
    rings.map(one => ring(one)),
    () => rubber,
    side > 0,
    true,
    // how far out and how far across, for the tread and the letters on the wall
    (i, j) => [rings[i][0], rings[i][1] * side, (j / round) * TAU],
  );
  const edge = rings.at(-1),
    flat = (r, across, face, n = round, inner = 0) =>
      mesh.grid(
        [ring([r, across], n), ring([inner, across], n)],
        () => face,
        side > 0,
        true,
        (i, j) => {
          const [cos, sin] = [Math.cos((j / n) * TAU), Math.sin((j / n) * TAU)];
          return [form.plain ? -form.spokes : form.spokes * (form.split ? 2 : 1), (i ? inner : r) * cos, (i ? inner : r) * sin];
        },
      );
  if (level > 0) flat(edge[0], edge[1] - 0.02, rim, round);
  else {
    // the lip, and the well behind it
    mesh.grid(
      [ring(edge), ring([0.725, 0.47]), ring([0.705, 0.46]), ring([0.68, 0.4]), ring([0.67, -0.1])],
      () => rim,
      side > 0,
      true,
      i => [0, i > 2 ? i - 2 : 0, 0],
    );
    flat(0.67, -0.1, dark, 24);
    if (form.plain) flat(0.68, 0.18, rim, 32);
    else {
      flat(0.52, 0.02, steel, 32);
      addSpokes(mesh, { at, form, side, width: width / radius });
    }
    // the caliper that holds the disc does not turn with it
    if (!form.plain) {
      mesh.axle = [z, axle, steers ? x : 0];
      const from = 1.1,
        rows = [
          [0.56, 0.0],
          [0.56, 0.14],
          [0.38, 0.14],
          [0.38, 0.0],
        ].map(([r, across]) => Array.from({ length: 5 }, (_, i) => at(r, across, from + (i / 4) * 0.9)));
      mesh.grid(
        rows,
        () => dark,
        side > 0,
        false,
        () => [-1, 0, 0],
      );
    }
  }
  mesh.axle = [0, 0, 0];
}

function addSpokes(mesh, { at, form: { spokes, split = 0, thick = 0.135, dish = 0.05 }, side, width }) {
  const outer = 0.42,
    inner = outer - dish / width,
    gap = TAU / spokes;
  for (let i = 0; i < spokes; i++)
    for (const half of split ? [-1, 1] : [0]) {
      const middle = i * gap,
        turnTo = half * split * gap * 0.5,
        rows = [0.13, 0.3, 0.5, 0.69].map((out, k) => {
          const share = k / 3,
            angle = middle + turnTo * share ** 0.8 + (half * thick * 0.28) / out / (1 + k),
            wide = (thick * lerp(split ? 0.55 : 1, split ? 0.38 : 0.62, share)) / out / 2,
            face = lerp(inner, outer, Math.sin(share * 1.5)),
            deep = lerp(0.3, 0.16, share);
          // its face with a bevel to both sides, and its flanks running back
          return [
            [-1, -deep],
            [-1, -0.04],
            [-0.72, 0],
            [0.72, 0],
            [1, -0.04],
            [1, -deep],
          ].map(([a, back]) => at(out, face + back, angle + a * wide));
        });
      mesh.grid(
        rows,
        () => VEHICLE_FACE.rim,
        side < 0,
        false,
        () => [0, 0, 0],
      );
    }
  // the hub and its cap
  const hub = [
    [0.165, inner - 0.2],
    [0.165, inner - 0.02],
    [0.15, inner + 0.01],
    [0.085, inner + 0.015],
    [0.08, inner + 0.045],
    [0.06, inner + 0.06],
    [0, inner + 0.065],
  ].map(([r, across]) => Array.from({ length: 21 }, (_, i) => at(r, across, (i / 20) * TAU)));
  mesh.grid(
    hub,
    i => (i > 3 ? dark : rim),
    side > 0,
    true,
    () => [0, 0, 0],
  );
  for (let i = 0; i < 5; i++) {
    const angle = (i + 0.5) * (TAU / 5),
      nut = [0.016, 0].map((r, k) =>
        Array.from({ length: 7 }, (_, j) => {
          const turn = (j / 6) * TAU;
          return at(0.118 + Math.cos(turn) * r, inner + 0.013 + k * 0.004, angle + (Math.sin(turn) * r) / 0.118);
        }),
      );
    mesh.grid(
      nut,
      () => dark,
      side < 0,
      true,
      () => [0, 0, 0],
    );
  }
}
