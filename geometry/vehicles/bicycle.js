/**
 * The parts of a bicycle: `spokedWheel`, a thin tyre with wires to its hub, `carrierBox`, in which a cook's dishes are carried, and `cycleFrame`, the tubes, fork, bars, saddle and cranks between
 * two of them. Worker-safe.
 *
 * ```js
 * const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
 * spokedWheel(into, { radius: 0.3, spokes: 12 }); // it stands on the ground, by itself
 * ```
 *
 * @level part
 * @need a bicycle, or a thin wheel with spokes for a light vehicle
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { definePart, needed } from '../builder/assemble.js';
import { jointOn } from './part-stuffs.js';
import { addBar, addBox, addPad } from './vehicle-parts.js';
import { BICYCLE_AT } from './rider-on-bicycle.js';
import { VEHICLE_FACE, VEHICLE_LEVELS } from './vehicle-mesh.js';

const { paint, dark, rubber, bright, rim } = VEHICLE_FACE;

const PLAINEST = 2; // the level of detail from which it stays as it is

function laySpoked(mesh, [x, y, z], { radius, tread, spokes, steers }, level) {
  const round = VEHICLE_LEVELS[level].round,
    axle = y + radius;
  mesh.axle = [z, axle, steers ? x || 1e-4 : 0];
  const ring = (r, out) =>
    Array.from({ length: round + 1 }, (_, i) => [x + out, axle + Math.cos((i / round) * TAU) * r, z + Math.sin((i / round) * TAU) * r]);
  const [inner, half] = [radius - tread * 0.9, tread / 2];
  for (const side of [1, -1])
    mesh.grid([ring(inner, side * half * 0.6), ring(radius - tread * 0.25, side * half)], () => rubber, side < 0, true);
  mesh.grid([ring(radius, 0), ring(radius - tread * 0.25, half)], () => rubber, true, true);
  mesh.grid([ring(radius, 0), ring(radius - tread * 0.25, -half)], () => rubber, false, true);
  mesh.grid([ring(inner, -half * 0.6), ring(inner, half * 0.6)], () => rim, true, true);
  if (!level)
    for (let i = 0; i < spokes; i++) {
      const angle = (i / spokes) * Math.PI,
        [c, s] = [Math.cos(angle) * inner, Math.sin(angle) * inner];
      addBar(mesh, [x, axle + c, z + s], [x, axle - c, z - s], { thick: 0.0014, face: bright, round: 3 });
    }
  mesh.axle = [0, 0, 0];
}

/** A thin wheel with wires for spokes, on one of the `wheels` of a chassis. Its joint: `hub`. */
export const spokedWheel = definePart(
  'spokedWheel',
  { radius: [null, 0.05, 2, 'm'], tread: [0.036, 0.01, 0.3, 'm'], spokes: [9, 2, 40], steers: [null] },
  ({ mesh, level }, told) => {
    const { at, fits, tread } = told,
      radius = told.radius ?? fits?.radius ?? 0.345,
      steers = told.steers ?? false;
    let hub = null;
    mesh.at(at, ([outer, y, z]) => {
      const x = outer - ((fits?.side ?? 0) * tread) / 2;
      laySpoked(mesh, [x, y, z], { ...told, radius, steers }, Math.min(level, PLAINEST));
      hub = [x, y + radius, z];
    });
    return { hub: { ...jointOn({ at: null }, hub), radius } };
  },
);

/** A cook's insulated box on the rack of a bicycle, `size` metres broad, high and long, rounded and strapped shut, with a pale band round it. On the `inside` of its chassis. */
export const carrierBox = definePart('carrierBox', { size: [[0.42, 0.4, 0.44]] }, ({ mesh, level }, { at, size }) => {
  mesh.at(at, () => layCarrierBox(mesh, size, level));
  return {};
});

function layCarrierBox(mesh, [wide, high, long], level) {
  const foot = 0.76,
    behind = -0.62,
    pad = (y, size, round, face) => addPad(mesh, { at: [0, y, behind], size, round, face, few: level > 0 });
  pad(foot + high / 2, [wide, high, long], 0.045, paint);
  if (level > 1) return;
  pad(foot + high * 0.93, [wide + 0.02, high * 0.1, long + 0.02], 0.02, dark);
  pad(foot + high * 0.52, [wide + 0.006, 0.035, long + 0.006], 0.01, VEHICLE_FACE.second);
  addBox(mesh, [-0.12, foot - 0.02, behind - long / 2 + 0.03], [0.12, foot, behind + long / 2], dark);
}

/** The frame of a bicycle with its fork, bars, saddle and cranks, on the `inside` of a chassis whose axles it joins. */
export const cycleFrame = definePart('cycleFrame', {}, ({ mesh, level }, { fits, at }) => {
  needed(fits, 'axles', 'a cycleFrame stands on the "inside" of a chassis');
  const [front, rear] = [fits.axles[0], fits.axles.at(-1)].map(axle => fits.front - axle);
  mesh.at(at, () => layFrame(mesh, front, rear, fits.radius, Math.min(level, PLAINEST)));
  return {};
});

function layFrame(mesh, front, rear, radius, level) {
  const { saddle, grips, crank, pedal, step } = BICYCLE_AT,
    sides = [6, 4, 3][level],
    tube = (from, to, thick, face = paint) => addBar(mesh, from, to, { thick, face, round: sides }),
    head = [0, 0.86, front - 0.17],
    neck = [0, 0.66, front - 0.1],
    seat = [0, 0.8, -0.25];
  tube(crank, seat, 0.016);
  tube(seat, head, 0.016);
  tube(crank, neck, 0.018);
  tube(head, neck, 0.02);
  for (const side of level ? [0] : [1, -1]) {
    tube([side * 0.03, crank[1], crank[2]], [side * 0.05, radius, rear], 0.009);
    tube([side * 0.02, seat[1] - 0.03, seat[2]], [side * 0.05, radius, rear], 0.008);
    tube([side * 0.04, neck[1] - 0.02, neck[2] + 0.01], [side * 0.045, radius, front], 0.011);
  }
  if (level > 1) return;
  tube(seat, [0, saddle[1] - 0.05, saddle[2] + 0.01], 0.012, bright);
  tube(head, [0, grips[1] - 0.03, head[2] - 0.03], 0.012, bright);
  tube([0, grips[1] - 0.035, head[2] - 0.032], [0, grips[1], grips[2]], 0.013, bright);
  tube([-grips[0], grips[1], grips[2]], [grips[0], grips[1], grips[2]], 0.012, dark);
  addBox(mesh, [-0.075, saddle[1] - 0.05, saddle[2] - 0.12], [0.075, saddle[1], saddle[2] + 0.03], dark);
  addBox(mesh, [-0.03, saddle[1] - 0.045, saddle[2] + 0.03], [0.03, saddle[1] - 0.005, saddle[2] + 0.15], dark);
  mesh.axle = [crank[2], -crank[1], 0]; // below 0: all of it turns, not only what is drawn on it
  for (const side of [1, -1]) {
    const foot = [side * step, crank[1] - side * pedal, crank[2]];
    tube([side * 0.06, crank[1], crank[2]], [side * 0.06, foot[1], foot[2]], 0.009, dark);
    if (!level)
      addBox(mesh, [foot[0] - 0.045, foot[1] - 0.012, foot[2] - 0.035], [foot[0] + 0.045, foot[1] + 0.012, foot[2] + 0.035], dark);
  }
  mesh.axle = [0, 0, 0];
  if (!level) {
    addBox(mesh, [-0.03, 0.72, rear - 0.05], [0.03, 0.78, rear - 0.02], VEHICLE_FACE.cloth);
    // the mudguards and the rack
    tube([0, radius * 2 + 0.05, rear - 0.2], [0, radius * 2 + 0.05, rear + 0.16], 0.03, dark);
  }
}
