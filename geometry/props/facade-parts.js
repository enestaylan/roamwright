/**
 * What a house of today has on its outer walls and its roof: the pipe that brings the rain down, the case that airs its rooms, the hood over a shaft.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { downPipe, roofUnit, ventHood } from 'roamwright/geometry/props/facade-parts.js';
 *
 * downPipe(new GeometryBuilder(), { high: 9, hopper: true }); // of zinc, from a box under the eave
 * downPipe(new GeometryBuilder(), { high: 6, square: true, color: 0x3a3c3e, spills: false }); // flat, into the drain
 * roofUnit(new GeometryBuilder(), { wide: 4.2, fans: 3, duct: 2.5 });
 * ventHood(new GeometryBuilder(), { wide: 0.5, high: 0.9 });
 * ventHood(new GeometryBuilder(), { hood: false, wide: 1.2, high: 16, neck: 0.8, seam: 3 });
 * ```
 *
 * @level part
 * @need a drainpipe, a ventilation unit or a vent for a large house of today
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { sidesFor } from '../meshes/round-sides.js';
import { BEHIND, standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';
import { turnedAt } from './turned.js';

const ZINC = 0x8d9395,
  SHADOW = 0x24272a, // between two slats
  BACKED = 0.012; // metres the dark behind the slats stands off the box: it is seen on roofs across a whole campus

/** A drainpipe on a wall, its joint in the wall at the foot: brackets, a box that takes the gutter's water, a foot turned outward. Joint: `top`. */
export const downPipe = definePart(
  'downPipe',
  {
    high: [6, 0.3, 80, 'm'],
    wide: [0.1, 0.03, 0.6, 'm'],
    square: [false],
    off: [0.05, 0, 1, 'm'], // between the wall and the pipe
    hopper: [false], // a box at its head
    spills: [true], // it ends over the ground, turned outward; else it goes into it
    reach: [0, 0, 4, 'm'], // how far its head comes out to a gutter under an eave
    every: [2, 0.3, 20, 'm'], // from bracket to bracket
    of: ['iron'],
    color: [ZINC],
  },
  (into, own) => {
    const { high, wide, square, off, hopper, spills, reach, every, of, color, detail } = own,
      z = off + wide / 2,
      foot = spills ? wide * 1.1 : 0, // where it bends outward
      top = high - (reach ? Math.min(high * 0.3, reach + 0.1) : 0);
    within(into, of, own, builder => {
      const { casing, plate, tube } = metalBench(builder, own, color),
        run = points => {
          if (!square) return tube(points, { thick: wide, bend: wide * 0.9 });
          for (let i = 1; i < points.length; i++) plate(points[i - 1], points[i], wide, wide, { across: [1, 0, 0] });
        };
      run([
        ...(spills ? [[0, wide * 0.38, z + wide * 1.6]] : []), // prettier-ignore
        [0, foot + (spills ? wide : 0), z],
        [0, top, z],
        ...(reach ? [[0, high - 0.04, z + reach], [0, high, z + reach]] : []), // prettier-ignore
      ]);
      if (hopper) {
        casing([-wide * 1.5, top - wide * 0.2, 0.005], [wide * 1.5, top + wide * 2.2, off + wide * 1.8]);
        casing([-wide * 1.7, top + wide * 2.2, 0.003], [wide * 1.7, top + wide * 2.5, off + wide * 2]);
      }
      if (detail > 1) return;
      const count = Math.max(1, Math.round((top - foot) / every));
      for (let i = 0; i < count; i++) {
        const y = foot + wide + ((i + 0.5) * (top - foot - wide)) / count;
        casing([-wide * 0.62, y - 0.02, 0], [wide * 0.62, y + 0.02, z + wide * 0.56], { against: BEHIND });
      }
    });
    return { top: standAt(own, [0, high, z + reach], wide, wide) };
  },
);

/** A case that airs a house, on feet: slats on its front, fans on its lid, a duct that goes down into the roof beside it. Joint: `top`. */
export const roofUnit = definePart(
  'roofUnit',
  {
    wide: [2.4, 0.4, 20, 'm'],
    deep: [1.4, 0.3, 8, 'm'],
    high: [1.3, 0.3, 6, 'm'],
    fans: [2, 0, 12],
    slats: [true],
    duct: [0, 0, 20, 'm'], // how far one runs from its side before it goes down
    feet: [0.18, 0, 2, 'm'],
    of: ['iron'],
    color: [0xb9bdbb],
  },
  (into, own) => {
    const { wide, deep, high, fans, slats, duct, feet, of, color, detail } = own,
      [x, z, top] = [wide / 2, deep / 2, feet + high],
      radius = Math.min(deep * 0.36, (wide / Math.max(1, fans)) * 0.4);
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, own, color);
      casing([-x, feet, -z], [x, top, z]);
      if (feet) for (const at of [-x + 0.12, x - 0.24]) casing([at, 0, -z], [at + 0.12, feet, z], { tone: 0.6 });
      if (duct) {
        const half = Math.min(high * 0.28, 0.35);
        casing([x, top - half * 2 - 0.1, -half], [x + duct, top - 0.1, half], { tone: 1.05 });
        casing([x + duct, 0, -half], [x + duct + half * 2, top - 0.1, half], { tone: 1.05 });
      }
      for (let i = 0; i < fans; i++) turnedAt(builder, new Matrix4().setPosition((i - (fans - 1) / 2) * (wide / fans), top, 0), [[radius, 0], [radius, 0.14], [radius * 0.94, 0.14], [radius * 0.94, 0.03]], { sides: [20, 12, 8][detail] }, C(color)); // prettier-ignore
      if (!slats || detail > 1) return;
      const rows = Math.max(2, Math.round((high - 0.3) / (detail ? 0.2 : 0.09)));
      for (let i = 0; i < rows; i++) {
        const y = feet + 0.15 + ((i + 0.5) * (high - 0.3)) / rows,
          half = ((high - 0.3) / rows) * 0.3;
        casing([-x + 0.12, y - half, z + BACKED], [x - 0.12, y + half, z + BACKED + 0.02], { against: BEHIND });
      }
    });
    within(into, 'cloth', own, builder => {
      const { casing } = metalBench(builder, own, SHADOW);
      if (slats && detail < 2) casing([-x + 0.1, feet + 0.13, z], [x - 0.1, top - 0.13, z + BACKED], { against: BEHIND });
      for (let i = 0; i < fans; i++) turnedAt(builder, new Matrix4().setPosition((i - (fans - 1) / 2) * (wide / fans), top + 0.03, 0), [[radius * 0.94, 0], [0, 0.02]], { sides: [20, 12, 8][detail] }, C(SHADOW)); // prettier-ignore
    });
    return { top: standAt(own, [0, top, 0], wide, deep) };
  },
);

/** A vent under a rain hood, or an open flue with a flange at its foot. Joint: `top` at the cap or mouth. */
export const ventHood = definePart(
  'ventHood',
  {
    wide: [0.45, 0.05, 4, 'm'], // over the hood, or over the flange of an open flue
    high: [0.7, 0.1, 80, 'm'],
    neck: [0.6, 0.2, 1], // pipe diameter as a share of wide
    hood: [true],
    seam: [0, 0, 80, 'm'], // spacing of rolled joints on an open flue, zero for a seamless pipe
    of: ['iron'],
    color: [ZINC],
  },
  (into, own) => {
    const { wide, high, neck, of, color, detail, hood, seam } = own,
      radius = wide / 2,
      hat = Math.min(high * 0.4, wide * 0.45),
      pipe = radius * neck;
    within(into, of, own, builder => {
      const foot = new Matrix4();
      if (!hood) {
        const lip = Math.min(pipe * 0.06, high * 0.04, 0.024),
          depth = Math.min(high * 0.7, pipe * 2),
          profile = [
            [radius, 0],
            [radius, lip * 2],
            [pipe, lip * 3],
            [pipe, lip * 3],
          ];
        // Keep both sides of each raised seam in the same skin, so none of the pipe lies under it.
        if (seam && detail === 0) {
          const pitch = Math.max(0.25, seam),
            bead = Math.min(lip * 0.5, radius - pipe);
          if (bead > 0)
            for (let y = pitch; y < high - lip * 2; y += pitch) profile.push([pipe, y - bead], [pipe + bead, y], [pipe, y + bead]);
        }
        profile.push([pipe, high - lip], [pipe, high], [pipe - lip, high], [pipe - lip, high - depth, 0.08], [0, high - depth, 0.02]);
        turnedAt(builder, foot, profile, { sides: sidesFor(radius, detail) }, C(color));
        return;
      }
      const sides = [16, 10, 6][detail];
      turnedAt(builder, foot, [[pipe * 1.5, 0], [pipe * 1.5, 0.02], [pipe, 0.05], [pipe, high - hat * 0.8]], { sides }, C(color)); // prettier-ignore
      turnedAt(builder, foot, [[radius * 0.94, high - hat], [radius, high - hat], [radius * 0.7, high - hat * 0.3], [0, high]], { sides }, C(color)); // prettier-ignore
    });
    const diameter = hood ? wide : pipe * 2;
    return { top: standAt(own, [0, high, 0], diameter, diameter) };
  },
);
