/**
 * Fittings for a laboratory or workshop. A regulator stands on the neck of a bottle. A vacuum chamber stands on a cabinet and carries
 * a controller on its top. Its sight glass, with a bolted flange, can be fitted to a tank or door on its own.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { regulator, sightGlass, vacuumChamber } from 'roamwright/geometry/props/process-parts.js';
 *
 * regulator(new GeometryBuilder(), { reading: 0.8 });
 * sightGlass(new GeometryBuilder(), { wide: 0.32, bolts: 12 });
 * vacuumChamber(new GeometryBuilder(), { wide: 1, lines: 4 });
 * ```
 *
 * @level part
 * @need a pressure regulator, a round inspection window or a chamber with supply lines
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { sidesFor } from '../meshes/round-sides.js';
import { standAt, standing, UNDER, within } from './craft.js';
import { metalBench, RUBBER, STEEL } from './sheet-metal.js';
import { turnedAt } from './turned.js';

const BRASS = 0xb29356,
  ENAMEL = 0xe5e6df,
  WINDOW = 0x253343,
  WHEEL = 0x325e83,
  SEAL = 0x454748,
  forward = (x, y, z) => standing(x, y, z, 0, Math.PI / 2);

/** A bottle regulator with a hand wheel, pressure gauge and side outlet. The joint at its foot fits the bottle's rim. Joints: `wheel`, `outlet`. */
export const regulator = definePart(
  'regulator',
  {
    reading: [0.55, 0, 1], // fraction of the full scale
    valve: [WHEEL],
    brass: [BRASS],
    face: [ENAMEL],
  },
  (into, own) => {
    const { reading, valve, brass, face, detail } = own,
      sides = sidesFor(0.042, detail),
      angle = (reading - 0.5) * 4.5;
    within(into, 'iron', own, builder => {
      const { tube } = metalBench(builder, own, brass);
      turnedAt(
        builder,
        [0, 0, 0],
        [
          [0.032, 0],
          [0.032, 0.019],
          [0.019, 0.024],
          [0.019, 0.071],
          [0.01, 0.08],
          [0.01, 0.12],
        ],
        { sides },
        C(brass),
      );
      turnedAt(
        builder,
        [0, 0.116, 0],
        [
          [0, 0],
          [0.046, 0],
          [0.05, 0.005],
          [0.05, 0.02],
          [0.044, 0.024],
          [0, 0.024],
        ],
        { sides },
        C(valve),
      );
      tube(
        [
          [-0.085, 0.055, 0],
          [0.069, 0.055, 0],
          [0.069, 0.119, 0],
        ],
        { thick: 0.021, bend: 0.009 },
      );
      turnedAt(
        builder,
        forward(0.069, 0.131, -0.013),
        [
          [0, 0],
          [0.043, 0],
          [0.045, 0.004],
          [0.045, 0.029],
          [0.041, 0.032],
          [0.038, 0.032],
          [0.038, 0.024],
          [0, 0.024],
        ],
        { sides },
        C(SEAL),
      );
      turnedAt(
        builder,
        forward(0.069, 0.131, 0.012),
        [
          [0.039, 0],
          [0.039, 0.002],
          [0, 0.002],
        ],
        { sides },
        C(face),
      );
      if (!detail)
        metalBench(builder, own, RUBBER).tube(
          [
            [0.069, 0.131, 0.015],
            [0.069 + 0.031 * Math.sin(angle), 0.131 + 0.031 * Math.cos(angle), 0.015],
          ],
          { thick: 0.003 },
        );
    });
    return { wheel: standAt(own, [0, 0.14, 0]), outlet: standAt(own, [-0.085, 0.055, 0]) };
  },
);

/** A window in a vertical panel facing +z, centred on the joint. The clear diameter is seven tenths of the flange's. Joint: `pane`. */
export const sightGlass = definePart(
  'sightGlass',
  {
    wide: [0.24, 0.04, 2, 'm'],
    bolts: [8, 0, 32],
    metal: [STEEL],
    glass: [WINDOW],
  },
  (into, own) => {
    const { wide, bolts, metal, glass, detail } = own,
      radius = wide / 2,
      sides = sidesFor(radius, detail),
      axis = forward(0, 0, 0);
    within(into, 'iron', own, builder => {
      const profile = [
        [1, 0],
        [1, 0.14],
        [0.97, 0.18],
        [0.72, 0.18],
        [0.7, 0.15],
        [0.7, 0.045],
      ].map(([r, d]) => [r * radius, d * radius]);
      turnedAt(builder, axis, profile, { sides }, C(metal));
      if (detail === 0)
        for (let i = 0; i < bolts; i++) {
          const a = (2 * Math.PI * i) / bolts;
          turnedAt(
            builder,
            forward(0.85 * radius * Math.cos(a), 0.85 * radius * Math.sin(a), 0.18 * radius),
            [
              [0.048 * radius, 0],
              [0.044 * radius, 0.045 * radius],
              [0, 0.045 * radius],
            ],
            { sides: 6 },
            C(SEAL),
          );
        }
    });
    within(into, 'polished', own, builder =>
      turnedAt(
        builder,
        axis,
        [
          [0.71 * radius, 0.05 * radius],
          [0.63 * radius, 0.07 * radius],
          [0, 0.075 * radius],
        ],
        { sides },
        C(glass),
      ),
    );
    return { pane: standAt(own, [0, 0, 0.075 * radius], 0.7 * wide) };
  },
);

/** A sealed chamber. Narrow service pipes turn down the recessed side to individual valves. Joints: `port` on its door, `top` for instruments. */
export const vacuumChamber = definePart(
  'vacuumChamber',
  {
    wide: [null, 0.6, 3, 'm'],
    deep: [null, 0.4, 2, 'm'],
    high: [0.68, 0.4, 2, 'm'],
    lines: [3, 1, 6],
    color: [ENAMEL],
    trim: [STEEL],
  },
  (into, own) => {
    const { fits, high, lines, color, trim, detail } = own,
      wide = own.wide ?? fits?.wide ?? 0.86,
      deep = own.deep ?? fits?.deep ?? 0.7,
      x = wide / 2,
      z = deep / 2,
      front = z - 0.055,
      edge = x * 0.38;
    within(into, 'iron', own, builder => {
      const { casing } = metalBench(builder, own, color),
        steel = metalBench(builder, own, trim);
      casing([-x, 0, -z], [x, high, front - 0.085], { against: UNDER });
      casing([-x + 0.012, 0.012, front - 0.085], [edge, high - 0.012, front]);
      for (const y of [high * 0.18, high * 0.82]) {
        steel.casing([-x + 0.004, y - 0.025, front - 0.034], [-x + 0.055, y + 0.025, front + 0.012]);
      }
      steel.tube(
        [
          [edge - 0.049, high * 0.32, front],
          [edge - 0.049, high * 0.32, front + 0.035],
          [edge - 0.049, high * 0.68, front + 0.035],
          [edge - 0.049, high * 0.68, front],
        ],
        { thick: 0.016, bend: 0.012 },
      );
      for (let i = 0; i < lines; i++) {
        const u = edge + ((i + 0.5) * (x - edge)) / lines,
          y = high * (0.23 + 0.09 * i);
        steel.tube(
          [
            [u, high - 0.025, front - 0.085],
            [u, high - 0.025, front - 0.03],
            [u, 0.025, front - 0.03],
            [u, 0.025, front - 0.085],
          ],
          { thick: 0.012, bend: 0.016 },
        );
        if (detail < 2)
          turnedAt(
            builder,
            forward(u, y, front - 0.038),
            [
              [0.014, 0],
              [0.014, 0.03],
              [0.011, 0.036],
              [0, 0.036],
            ],
            { sides: 8 },
            C(i % 2 ? WHEEL : BRASS),
          );
      }
    });
    return { port: standAt(own, [(edge - x) / 2, high / 2, front]), top: standAt(own, [0, high, -0.07], wide, deep - 0.14) };
  },
);

/** Two bands securing a cylinder to a wall. Fits the `wall` of a vessel. Joint: `back`, the wall that takes the brackets. */
export const bottleBands = definePart(
  'bottleBands',
  {
    wide: [null, 0.08, 3, 'm'], // nominal diameter fixes the wall as the vessel profile changes with distance
    gap: [0.035, 0.01, 0.3, 'm'],
    strap: [STEEL],
  },
  (into, own) => {
    const { fits, gap, strap, detail } = own,
      high = fits?.high ?? 1.4,
      radius = own.wide ? own.wide / 2 : (fits?.radiusAt?.(high / 2) ?? 0.12),
      back = -radius - gap;
    within(into, 'iron', own, builder => {
      const { casing } = metalBench(builder, own, strap);
      for (const y of [high * 0.29, high * 0.71]) {
        const bandRadius = (fits?.radiusAt?.(y) ?? radius) + 0.004;
        turnedAt(
          builder,
          [0, y, 0],
          [
            [bandRadius - 0.006, -0.017],
            [bandRadius, -0.016],
            [bandRadius, 0.016],
            [bandRadius - 0.006, 0.017],
          ],
          { sides: sidesFor(bandRadius, detail) },
          C(strap),
        );
        casing([-bandRadius, y - 0.022, back], [bandRadius, y + 0.022, -bandRadius + 0.009]);
      }
    });
    return { back: standAt(own, [0, high / 2, back]) };
  },
);
