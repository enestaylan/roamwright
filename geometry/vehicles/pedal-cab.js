/**
 * What a cab that is pedalled is made of, as parts on the `inside` of a `chassis` with one wheel ahead and two behind: `pedalFrame`, the tubes,
 * fork, bars, saddle and cranks its driver sits on, and `cabBench`, a bench for two with its mudguards and, over it, a folding hood. With a
 * box for goods in the bench's place it is a carrier's tricycle. Worker-safe.
 *
 * ```js
 * const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
 * cabBench(into, { wide: 1.1, hood: 0.8 }).seats.length; // 2
 * ```
 *
 * @level part
 * @need a pedal cab, a rickshaw or a carrier's tricycle
 * @module
 */

import { definePart, needed } from '../builder/assemble.js';
import { jointOn } from './part-stuffs.js';
import { DRIVES } from './vehicle-inside.js';
import { VEHICLE_FACE } from './vehicle-mesh.js';
import { addBar, addBox, addPad, addTube } from './vehicle-parts.js';

const { paint, second, dark, bright, cloth, rubber, tail } = VEHICLE_FACE;

/**
 * The frame between the wheels. `saddle` is how far behind the front wheel's axle its driver sits, `high` how high the saddle is, metres. Joint:
 * `seats`, the driver's.
 */
export const pedalFrame = definePart(
  'pedalFrame',
  { saddle: [0.95, 0.3, 3, 'm'], high: [0.86, 0.3, 1.4, 'm'], tube: [0.02, 0.005, 0.08, 'm'] },
  ({ mesh, level }, told) => {
    const { saddle, high, tube, at, fits } = told;
    needed(fits, 'axles', 'a pedalFrame stands on the "inside" of a chassis');
    const { front, axles, radius } = fits,
      wheel = front - axles[0],
      hip = [0, high + DRIVES.hip, wheel - saddle],
      grips = [0, hip[1] + DRIVES.hands[1], hip[2] + DRIVES.hands[0]],
      crank = [0, 0.3, hip[2] + 0.42],
      round = [6, 4, 3, 3, 3][level];
    mesh.at(at, () => {
      const bar = (from, to, thick = tube, face = paint) => addBar(mesh, from, to, { thick, face, round }),
        head = [0, high - 0.04, wheel - 0.24],
        rear = [0, radius + 0.06, front - axles.at(-1) + 0.2];
      bar(head, crank);
      bar(crank, [0, high - 0.1, hip[2]]);
      bar(crank, rear, tube * 1.2);
      bar([0, high - 0.1, hip[2]], rear);
      for (const side of [1, -1]) bar([side * 0.05, high - 0.1, wheel - 0.22], [side * 0.06, radius, wheel], 0.013, bright);
      bar(head, grips, 0.014, bright);
      bar([-0.3, grips[1], grips[2]], [0.3, grips[1], grips[2]], 0.013, dark);
      if (level > 3) addBox(mesh, [-0.12, high - 0.035, hip[2] - 0.18], [0.12, high + 0.035, hip[2] + 0.1], rubber);
      else addPad(mesh, { at: [0, high, hip[2] - 0.04], size: [0.24, 0.07, 0.28], round: 0.03, face: rubber, few: true });
      if (level > 1) return;
      mesh.axle = [crank[2], -crank[1], 0]; // all of it turns
      for (const side of [1, -1]) {
        bar([side * 0.08, crank[1], crank[2]], [side * 0.08, crank[1] - side * 0.17, crank[2]], 0.01, dark);
        addBox(
          mesh,
          [side * 0.13 - 0.05, crank[1] - side * 0.17 - 0.012, crank[2] - 0.04],
          [side * 0.13 + 0.05, crank[1] - side * 0.17 + 0.012, crank[2] + 0.04],
          dark,
        );
      }
      mesh.axle = [0, 0, 0];
    });
    return { seats: [jointOn(told, hip)], head: jointOn(told, [0, hip[1] + 0.63, hip[2]]) };
  },
);

/**
 * A bench over the rear wheels. `wide` is its breadth, `high` the height of its seat, `hood` how far its folding hood comes forward over it, 0 for none, metres,
 * `fringe` whether that has a pale edge. Joint: `seats`.
 */
export const cabBench = definePart(
  'cabBench',
  { wide: [1.08, 0.5, 2, 'm'], high: [0.72, 0.3, 1.5, 'm'], hood: [0.85, 0, 2, 'm'], fringe: [true], back: [0.12, -2, 2, 'm'] },
  ({ mesh, level }, told) => {
    const { wide, high, hood, fringe, back, at, fits } = told,
      { front = 0, axles = [0], radius = 0.33 } = fits ?? {},
      z = front - axles.at(-1) + 0.1 - back,
      half = wide / 2,
      few = level > 0;
    mesh.at(at, () => {
      // a tub with a foot board ahead of the bench
      addPad(mesh, { at: [0, high - 0.2, z], size: [wide, 0.3, 0.62], round: 0.05, face: paint, few });
      addPad(mesh, { at: [0, high + 0.22, z - 0.34], size: [wide, 0.72, 0.08], round: 0.04, tilt: 0.16, face: paint, few });
      addBox(mesh, [-half + 0.06, 0.3, z + 0.28], [half - 0.06, 0.34, z + 0.78], dark);
      if (level > 3) addBox(mesh, [-half + 0.06, high - 0.065, z - 0.24], [half - 0.06, high + 0.065, z + 0.28], cloth);
      else addPad(mesh, { at: [0, high, z + 0.02], size: [wide - 0.12, 0.13, 0.52], round: 0.05, face: cloth, few });
      if (level < 3)
        addPad(mesh, { at: [0, high + 0.32, z - 0.26], size: [wide - 0.12, 0.5, 0.1], round: 0.04, tilt: 0.16, face: cloth, few });
      for (const side of [1, -1]) {
        if (level < 3)
          addPad(mesh, { at: [side * (half - 0.03), high + 0.17, z - 0.05], size: [0.06, 0.26, 0.56], round: 0.03, face: paint, few });
        // mudguards
        const steps = [8, 6, 4, 3, 2][level],
          arc = Array.from({ length: steps + 1 }, (_, i) => {
            const turn = -0.2 + (i / steps) * (Math.PI + 0.3);
            return [
              side * (half + 0.03),
              radius + Math.sin(turn) * (radius + 0.05),
              front - axles.at(-1) + Math.cos(turn) * (radius + 0.05),
            ];
          });
        mesh.grid([arc.map(([x, y, w]) => [x - 0.07, y, w]), arc.map(([x, y, w]) => [x + 0.07, y, w])], () => paint, false);
        if (level < 3)
          mesh.grid([arc.map(([x, y, w]) => [x - 0.07, y - 0.004, w]), arc.map(([x, y, w]) => [x + 0.07, y - 0.004, w])], () => dark, true);
        if (!level)
          addPad(mesh, { at: [side * (half - 0.08), high - 0.18, z - 0.4], size: [0.08, 0.06, 0.02], round: 0.01, face: tail, few: true });
      }
      if (!hood) return;
      // the hood: canvas over three bows that turn about the arms of the bench
      const ribs = [6, 6, 4, 3, 2][level],
        across = [9, 9, 5, 5, 3][level],
        rows = Array.from({ length: ribs + 1 }, (_, i) => {
          const turn = Math.PI * 1.02 - (i / ribs) * Math.PI * 0.52 * Math.min(1.3, hood / 0.85),
            reach = 0.86 + 0.05 * Math.sin((i / ribs) * Math.PI);
          return Array.from({ length: across + 1 }, (_, k) => {
            const side = (k / across) * 2 - 1,
              low = Math.abs(side) ** 5;
            return [
              side * (half + 0.01),
              high + 0.28 + Math.sin(turn) * reach * (1 - low * 0.75),
              z - 0.02 + Math.cos(turn) * Math.min(0.5, reach) * (1 - low * 0.2),
            ];
          });
        });
      mesh.grid(rows, i => (fringe && i === ribs - 1 ? second : paint), false);
      if (level < 4) mesh.grid(rows.map(row => row.map(([x, y, w]) => [x * 0.985, y - 0.012, w])), () => dark, true); // prettier-ignore
      if (level < 2) for (const i of [2, 4, 6]) if (rows[i]) addTube(mesh, rows[i].map(([x, y, w]) => [x * 0.99, y - 0.014, w]), { thick: 0.008, face: bright, round: 4 }); // prettier-ignore
    });
    return { seats: [0.25, -0.25].map(x => jointOn(told, [x * wide, high + 0.06 + DRIVES.hip, z + 0.02])) };
  },
);
