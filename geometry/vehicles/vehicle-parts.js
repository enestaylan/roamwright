/**
 * What is fixed to the body of a vehicle of today, or lies in it: mirrors on their feet, cushions, boxes, bars and tubes. Worker-safe.
 *
 * @level part
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';
import { roundCube } from '../meshes/cut-shell.js';
import { VEHICLE_FACE } from './vehicle-mesh.js';

const { dark, paint, mirror, trim, turn } = VEHICLE_FACE;

const PAD_LINES = [-1, -0.82, -0.6, 0.6, 0.82, 1],
  PAD_FEW = [-1, -0.7, 0.7, 1];

/**
 * Adds a cushion: a box with round edges, tilted about its breadth.
 *
 * @param {import('./vehicle-mesh.js').VehicleMesh} mesh What it is added to.
 * @param {object} o
 * @param {number[]} o.at `[x, y, z]` of its middle, metres.
 * @param {number[]} o.size Its breadth, height and depth, metres.
 * @param {number | number[]} [o.round=0.03] The rounding of its edges, metres; of each way of its own if three.
 * @param {number} [o.tilt=0] How far its top leans back, radians.
 * @param {number} [o.taper=0] How much narrower its top is than its foot, in shares.
 * @param {number} [o.flat] How far behind its middle its back is cut off flat, metres; not at all if left out.
 * @param {number} o.face One of {@link geometry/vehicles/vehicle-mesh!VEHICLE_FACE VEHICLE_FACE}.
 * @param {number[]} [o.mark] What its corners are marked with.
 * @param {boolean} [o.few=false] With fewer pieces.
 */
export function addPad(mesh, { at, size, round = 0.03, tilt = 0, taper = 0, flat = Infinity, face, mark, few = false }) {
  const lines = few ? PAD_FEW : PAD_LINES,
    half = size.map(v => v / 2),
    rounds = half.map((v, k) => Math.min(v * 0.98, round[k] ?? round)),
    [c, s] = [Math.cos(tilt), Math.sin(tilt)],
    cube = [0, 0, 0];
  // across, up and ahead, tilted
  const leant = ([x, y, z]) => [x, y * c + z * s, z * c - y * s];
  for (let axis = 0; axis < 3; axis++)
    for (const sign of [1, -1]) {
      const corners = lines.flatMap(u =>
        lines.map(v => {
          const p = [0, 0, 0];
          p[axis] = sign;
          p[(axis + 1) % 3] = u;
          p[(axis + 2) % 3] = v;
          roundCube(p, half, rounds, cube);
          // the way out is that of the rounding's own ball
          const n = cube.map((value, k) => {
              const over = Math.abs(value) * half[k] - (half[k] - rounds[k]);
              return over > 0 ? (Math.sign(value) * over) / rounds[k] ** 2 : 0;
            }),
            long = Math.hypot(...n) || 1,
            [x, y, z] = leant([
              cube[0] * half[0] * (1 - taper * (cube[1] * 0.5 + 0.5)),
              cube[1] * half[1],
              Math.max(-flat, cube[2] * half[2]),
            ]);
          return mesh.corner([at[0] + x, at[1] + y, at[2] + z], leant(n.map(value => value / long)), face, mark);
        }),
      );
      const wide = lines.length;
      for (let i = 0; i + 1 < wide; i++)
        for (let j = 0; j + 1 < wide; j++) {
          const [a, b, d, e] = [
            corners[i * wide + j],
            corners[i * wide + j + 1],
            corners[(i + 1) * wide + j],
            corners[(i + 1) * wide + j + 1],
          ];
          if (sign > 0) mesh.index.push(a, d, b, b, d, e);
          else mesh.index.push(a, b, d, b, e, d);
        }
    }
}

/**
 * Adds a tube along a line of places.
 *
 * @param {import('./vehicle-mesh.js').VehicleMesh} mesh What it is added to.
 * @param {number[][]} line `[x, y, z]` of each place, metres.
 * @param {object} o
 * @param {number} o.thick Its radius, metres.
 * @param {number} o.face One of {@link geometry/vehicles/vehicle-mesh!VEHICLE_FACE VEHICLE_FACE}.
 * @param {number} [o.round=5] Pieces round it.
 * @param {boolean} [o.closed=false] Whether it runs back into its beginning.
 * @param {number[]} [o.mark] What its corners are marked with.
 */
export function addTube(mesh, line, { thick, face, round = 5, closed = false, mark }) {
  const places = closed ? [...line, line[0]] : line,
    n = places.length;
  let across = null;
  const rows = places.map((place, i) => {
    const from = places[i > 0 ? i - 1 : closed ? n - 2 : 0],
      to = places[i + 1 < n ? i + 1 : closed ? 1 : n - 1],
      way = unit(to.map((v, k) => v - from[k]));
    // carried on from the ring before, so that the tube does not twist
    const side = across ?? (Math.abs(way[1]) < 0.9 ? [way[2], 0, -way[0]] : [0, -way[2], way[1]]),
      off = side[0] * way[0] + side[1] * way[1] + side[2] * way[2],
      a = unit(side.map((v, k) => v - way[k] * off)),
      b = [way[1] * a[2] - way[2] * a[1], way[2] * a[0] - way[0] * a[2], way[0] * a[1] - way[1] * a[0]];
    across = a;
    return Array.from({ length: round + 1 }, (_, j) => {
      const angle = (j / round) * TAU,
        [c, s] = [Math.cos(angle) * thick, Math.sin(angle) * thick];
      return place.map((v, k) => v + a[k] * c + b[k] * s);
    });
  });
  mesh.grid(rows, () => face, true, true, mark && (() => mark));
}

/**
 * Adds a box.
 *
 * @param {import('./vehicle-mesh.js').VehicleMesh} mesh What it is added to.
 * @param {number[]} low `[x, y, z]` of its lowest corner, metres.
 * @param {number[]} high `[x, y, z]` of its highest.
 * @param {number} face One of {@link geometry/vehicles/vehicle-mesh!VEHICLE_FACE VEHICLE_FACE}.
 */
export function addBox(mesh, low, high, face) {
  const at = (x, y, z) => [x ? high[0] : low[0], y ? high[1] : low[1], z ? high[2] : low[2]],
    side = (a, b, c, d) =>
      mesh.grid(
        [
          [a, b],
          [c, d],
        ],
        () => face,
      );
  side(at(1, 0, 0), at(1, 1, 0), at(1, 0, 1), at(1, 1, 1));
  side(at(0, 1, 0), at(0, 0, 0), at(0, 1, 1), at(0, 0, 1));
  side(at(0, 1, 0), at(0, 1, 1), at(1, 1, 0), at(1, 1, 1));
  side(at(0, 0, 1), at(0, 0, 0), at(1, 0, 1), at(1, 0, 0));
  side(at(0, 0, 1), at(1, 0, 1), at(0, 1, 1), at(1, 1, 1));
  side(at(1, 0, 0), at(0, 0, 0), at(1, 1, 0), at(0, 1, 0));
}

/**
 * Adds a round bar between two places.
 *
 * @param {import('./vehicle-mesh.js').VehicleMesh} mesh What it is added to.
 * @param {number[]} from `[x, y, z]`, metres.
 * @param {number[]} to `[x, y, z]`.
 * @param {object} options What `addTube` takes.
 * @param {number} options.thick Its radius, metres.
 * @param {number} options.face One of {@link geometry/vehicles/vehicle-mesh!VEHICLE_FACE VEHICLE_FACE}.
 * @param {number} [options.round=6] Pieces round it.
 * @param {number[]} [options.mark] What its corners are marked with.
 */
export function addBar(mesh, from, to, options) {
  addTube(mesh, [from, to], { round: 6, ...options });
}

/**
 * Adds a pair of mirrors on their feet: a painted cap, a black base with a lamp for turning in its edge, and the glass that looks back.
 *
 * @param {import('./vehicle-mesh.js').VehicleMesh} mesh What they are added to.
 * @param {object} o
 * @param {number[]} o.at `[x, y, z]` where the left one's foot stands on the body, metres.
 * @param {number[]} [o.size=[0.2, 0.13, 0.12]] A mirror's breadth, height and depth, metres.
 * @param {number} [o.cap] What its shell is: painted if not said.
 * @param {number} [o.reach=0.05] How far the foot holds it out, metres.
 * @param {number} level The level of detail; none are added far off.
 */
export function addMirrors(mesh, { at: [x, y, z], size: [wide, tall, deep] = [0.21, 0.135, 0.13], cap = paint, reach = 0.05 }, level) {
  if (level > 2) return;
  const few = level > 0;
  for (const side of [1, -1]) {
    const middle = [side * (x + reach + wide / 2), y + 0.045 + tall / 2, z];
    addPad(mesh, {
      at: middle,
      size: [wide, tall, deep],
      round: [wide * 0.36, tall * 0.42, deep * 0.62],
      flat: deep * 0.18,
      face: cap,
      few,
    });
    if (level > 1) continue;
    addPad(mesh, {
      at: [middle[0], middle[1] - tall * 0.4, middle[2] - deep * 0.06],
      size: [wide * 0.9, tall * 0.3, deep * 0.92],
      round: 0.02,
      face: trim,
      few: true,
    });
    addPad(mesh, {
      at: [side * (x + reach * 0.4), y + 0.03, z - 0.01],
      size: [reach + 0.07, 0.035, deep * 0.55],
      round: 0.015,
      face: trim,
      few: true,
    });
    if (few) continue;
    addPad(mesh, {
      at: [middle[0] + side * wide * 0.12, middle[1] - tall * 0.12, middle[2] + deep * 0.425],
      size: [wide * 0.5, 0.01, 0.02],
      round: 0.005,
      face: turn,
      few: true,
    });
    const back = middle[2] - deep * 0.18,
      ring = (share, off) =>
        Array.from({ length: 17 }, (_, i) => {
          const [c, s] = [Math.cos((i / 16) * TAU), Math.sin((i / 16) * TAU)],
            box = share / (Math.abs(c) ** 5 + Math.abs(s) ** 5) ** 0.2;
          return [middle[0] + (c * box * wide) / 2, middle[1] + (s * box * tall) / 2, back + off];
        });
    mesh.grid([ring(0.94, 0.004), ring(0.92, -0.004), ring(0.86, -0.004), ring(0.84, -0.001)], () => dark, true, true);
    mesh.grid([ring(0.84, -0.001), ring(0, -0.001)], () => mirror, true, true);
  }
}
