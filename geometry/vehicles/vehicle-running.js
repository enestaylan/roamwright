/**
 * What a vehicle of today runs on, as parts: `chassis`, which draws a plain frame or nothing and says where the wheels and all else stand,
 * and `roadWheel`, a tyre on its rim with the dark well round it. A wheel turns by the way the vehicle goes, and one that steers turns into
 * the bend, since every corner of it carries its axle: nobody has to move it. Worker-safe.
 *
 * ```js
 * const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
 * const { wheels } = chassis(into, { long: 2.4, wide: 1.1, axles: [0.3, 2], tracks: [0, 1.1], rails: 0.06 }); // three wheels
 * for (const wheel of wheels) roadWheel(into, { at: wheel.at, fits: wheel });
 * ```
 *
 * @level part
 * @need a wheel for a car, a cart with an engine or a machine that drives, or a chassis with two, three or more of them
 * @module
 */

import { definePart } from '../builder/assemble.js';
import { jointOn } from './part-stuffs.js';
import { VEHICLE_FACE } from './vehicle-mesh.js';
import { addBar } from './vehicle-parts.js';
import { TYRE_GIVES, addWheel } from './vehicle-wheel.js';

const { dark } = VEHICLE_FACE;

const MIDDLE = 1e-4; // metres off the middle, at which a wheel there still says that it steers

// The dark well round a wheel, which hides the inside of the body.
function layWell(mesh, { side, z, radius, reach, outer }, level) {
  const n = level ? 8 : 16,
    arc = (r, x) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const angle = -0.45 + (i / n) * (Math.PI + 0.9);
        return [side * x, radius + Math.sin(angle) * r, z + Math.cos(angle) * r];
      }),
    inner = outer - 0.33;
  mesh.grid([arc(reach + 0.012, outer), arc(reach + 0.012, inner), arc(0, inner)], () => dark, side < 0);
}

/**
 * A wheel with its tyre, on one of the `wheels` of a body, a box or a chassis, whose radius and arch it takes if it is not told its own.
 * `tread` is how wide its tyre is, `rim` how its rim is made (`RimForm`, vehicle-wheel.js).
 *
 * Its joint: `hub`, the middle of its axle.
 */
export const roadWheel = definePart(
  'roadWheel',
  { radius: [null, 0.05, 3, 'm'], tread: [0.2, 0.01, 1.5, 'm'], arch: [null, 0, 1, 'm'], steers: [null], rim: [{ spokes: 5 }] },
  ({ mesh, level }, told) => {
    const { at, tread, fits } = told,
      side = fits?.side ?? 0,
      radius = told.radius ?? fits?.radius ?? 0.3,
      steers = told.steers ?? fits?.steers ?? false,
      reach = radius + (told.arch ?? fits?.arch ?? 0.05);
    let hub = null;
    mesh.at(at, ([outer, y, z]) => {
      const x = side ? side * (Math.abs(outer) - tread / 2) : outer || (steers ? MIDDLE : 0),
        dish = fits?.dish === undefined ? {} : { dish: fits.dish };
      addWheel(mesh, { x, z, radius, width: tread, steers, form: { ...told.rim, ...dish } }, level);
      if (level < 2 && fits?.well) layWell(mesh, { side, z, radius, reach, outer: fits.well }, level);
      hub = { at: [x, y + radius - TYRE_GIVES, z], radius };
    });
    return { hub: { ...jointOn({ at: null }, hub.at), radius } };
  },
);

/**
 * What a vehicle without a body stands on, or one whose body has no axles of its own. `axles` are metres behind its front, and `tracks` how
 * far apart the outer faces of the two wheels on each are: 0 for one wheel in the middle; one number serves them all. The first axle steers
 * unless `steers` names another by its number, or null for none. `rails` draws two beams of so many metres' thickness from end to end.
 *
 * Its joints: `wheels`, one for each, `inside` for a seat, a frame or bars, `deck` on the top of the beams, `front` and `back`.
 */
export const chassis = definePart(
  'chassis',
  {
    long: [2.4, 0.3, 40, 'm'],
    wide: [1.3, 0.05, 6, 'm'],
    axles: [[0.4, 2]],
    tracks: [1.3],
    radius: [0.3, 0.05, 3, 'm'],
    steers: [0],
    rails: [0, 0, 0.5, 'm'],
    high: [null, 0.05, 4, 'm'],
  },
  ({ mesh, level }, told) => {
    const { long, wide, axles, tracks, radius, rails } = told,
      front = told.at ? 0 : long / 2,
      high = told.high ?? radius * 1.4,
      wheels = axles.flatMap((axle, i) => {
        const outer = (Array.isArray(tracks) ? tracks[i] : tracks) / 2,
          steers = i === told.steers,
          joint = side => ({ ...jointOn(told, [side * outer, 0, front - axle]), side, steers, radius });
        return outer ? [joint(1), joint(-1)] : [joint(0)];
      });
    if (rails)
      mesh.at(told.at, ([x, y, z]) => {
        const round = level > 1 ? 3 : 6,
          bar = (from, to) => addBar(mesh, from, to, { thick: rails / 2, face: dark, round }),
          top = y + high - rails / 2,
          inside = Math.min(0.2, long * 0.06);
        for (const side of [1, -1])
          bar([x + side * wide * 0.28, top, z + front - inside], [x + side * wide * 0.28, top, z + front - long + inside]);
        if (level < 3)
          axles.forEach((axle, i) => {
            const half = Math.max(wide * 0.28, (Array.isArray(tracks) ? tracks[i] : tracks) / 2 - 0.08),
              back = z + front - axle;
            bar([x - half, y + radius, back], [x + half, y + radius, back]);
          });
      });
    return {
      wheels,
      inside: { ...jointOn(told, [0, 0, 0]), front, wide, axles, radius, covered: false },
      deck: jointOn(told, [0, high, front - long / 2], wide, long),
      front: jointOn(told, [0, 0, front], wide),
      back: jointOn(told, [0, 0, front - long], wide),
    };
  },
);
