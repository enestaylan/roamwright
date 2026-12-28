/**
 * What one looks and measures with: a slab full of threaded holes on heavy legs, what is screwed down on it to hold a lens, a mirror or a lamp, and a microscope.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { holedSlab, microscopeBody, rodMount } from 'roamwright/geometry/props/optics-parts.js';
 *
 * const into = new GeometryBuilder(),
 *   { top } = holedSlab(into, { wide: 1.2, deep: 0.6 });
 * rodMount(into, { at: top.at, holds: 'mirror' });
 * microscopeBody(new GeometryBuilder(), { eyes: 1, color: 0x8a6a2c }); // of brass, with one eyepiece
 * ```
 *
 * @level part
 * @need an optical table with lenses, mirrors and a beam on it, a microscope of today or of brass
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, standing, UNDER, within } from './craft.js';
import { metalBench, STEEL } from './sheet-metal.js';
import { writeShared } from './shared-corners.js';
import { turned, turnedAt } from './turned.js';

const BLACK = 0x1f2022,
  WHITE = 0xe4e5e2,
  GLASS = 0xbfd6dc,
  MOST_HOLES = 1800; // no more than this many are drawn; of a finer grid every second one, or third

/**
 * A slab with a grid of threaded holes in its face, to screw things down on: of an optics laboratory, a welder's or a workshop's bench. Joints: `top`, `under`,
 * the middle of its underside, and `places`, as they were told.
 */
export const holedSlab = definePart(
  'holedSlab',
  {
    wide: [null, 0.1, 10, 'm'],
    deep: [null, 0.1, 4, 'm'],
    thick: [0.2, 0.005, 1, 'm'],
    pitch: [0.05, 0.01, 0.5, 'm'], // from hole to hole
    hole: [0.007, 0.001, 0.1, 'm'],
    color: [0x9da1a3],
    side: [BLACK],
    dark: [0x2b2c2e], // the holes
    places: [[]], // where things are screwed down, `[x, z, yaw]` from its middle, for a recipe's rows to be on
  },
  (into, own) => {
    const { fits, thick, pitch, hole, color, side, dark, places, detail } = own,
      wide = own.wide ?? fits?.wide ?? 2.4,
      deep = own.deep ?? fits?.deep ?? 1.2,
      [x, z] = [wide / 2, deep / 2],
      plate = Math.min(0.006, thick * 0.3);
    within(into, 'iron', own, builder => {
      metalBench(builder, own, side).casing([-x + 0.002, 0, -z + 0.002], [x - 0.002, thick - plate, z - 0.002]);
      metalBench(builder, own, color).casing([-x, thick - plate, -z], [x, thick, z], { against: UNDER });
      if (detail) return;
      const step = pitch * Math.ceil(Math.sqrt((wide * deep) / pitch ** 2 / MOST_HOLES)),
        [across, along] = [Math.floor(wide / step), Math.floor(deep / step)],
        corners = [],
        triangles = [];
      for (let i = 0; i < across * along; i++) {
        const [px, pz] = [((i % across) - (across - 1) / 2) * step, (Math.floor(i / across) - (along - 1) / 2) * step],
          first = corners.length;
        for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) corners.push([px + dx * hole * 0.6, thick + 0.0006, pz + dz * hole * 0.6, 0, 1, 0, 1]); // prettier-ignore
        triangles.push(first, first + 1, first + 2, first, first + 2, first + 3);
      }
      writeShared(builder, corners, triangles, C(dark));
    });
    return {
      top: standAt(own, [0, thick, 0], wide, deep),
      under: standAt(own, [0, 0, 0], wide, deep),
      places: places.map(([px, pz, turn = 0]) => standAt(own, [px, thick, pz], undefined, undefined, { turn })),
    };
  },
);

/** Four stout round legs with ties between them near the floor, for what must not tremble. Joint: `top`. */
export const stoutLegs = definePart(
  'stoutLegs',
  {
    wide: [2.4, 0.2, 10, 'm'],
    deep: [1.2, 0.2, 4, 'm'],
    high: [0.7, 0.1, 2, 'm'],
    leg: [0.18, 0.03, 0.6, 'm'],
    inset: [0.16, 0, 1, 'm'], // from the edge of what lies on them to the middle of a leg
    tie: [0.06, 0, 0.3, 'm'], // 0 for none
    color: [0x2d3033],
    collar: [STEEL], // the ring each ends in, where the air holds it up
  },
  (into, own) => {
    const { wide, deep, high, leg, inset, tie, color, collar, detail } = own,
      [x, z, half] = [wide / 2 - inset, deep / 2 - inset, leg / 2],
      sides = [18, 10, 6][detail];
    within(into, 'iron', own, builder => {
      const { casing } = metalBench(builder, own, color);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          turnedAt(builder, [sx * x, 0, sz * z], [[0, 0], [half * 1.15, 0], [half * 1.15, 0.02], [half, 0.025], [half, high * 0.82]], { sides }, C(color)); // prettier-ignore
          turnedAt(builder, [sx * x, high * 0.82, sz * z], [[half, 0], [half * 1.06, 0.004], [half * 1.06, high * 0.08], [half * 0.7, high * 0.1], [half * 0.7, high * 0.18]], { sides }, C(collar)); // prettier-ignore
        }
      if (tie)
        for (const s of [-1, 1]) {
          casing([-x, high * 0.2, s * z - tie / 2], [x, high * 0.2 + tie, s * z + tie / 2]);
          casing([s * x - tie / 2, high * 0.2, -z], [s * x + tie / 2, high * 0.2 + tie, z]);
        }
    });
    return { top: standAt(own, [0, high, 0], wide, deep) };
  },
);

const HOLDS = ['lens', 'mirror', 'laser', 'stage', 'nothing'];

/**
 * A rod on a clamped foot and what it holds at its head: a `lens` in its ring, a `mirror`, a `laser` whose light runs out in front, a small `stage`, or `nothing`.
 * Joint: `head`, the middle of what it holds, its front the way light goes.
 */
export const rodMount = definePart(
  'rodMount',
  {
    holds: ['lens'],
    high: [0.14, 0.03, 2, 'm'], // to the middle of what it holds
    wide: [0.05, 0.01, 1, 'm'], // through the glass, or along the stage
    rod: [0.0127, 0.003, 0.1, 'm'],
    long: [0.3, 0.05, 2, 'm'], // the laser's case
    beam: [0, 0, 60, 'm'], // how far its light is seen
    light: [0x46ff5a],
    silver: [0xdfe6ea], // a mirror's face
    color: [BLACK],
    metal: [STEEL],
    glass: [GLASS],
  },
  (into, own) => {
    const { holds, high, wide, rod, long, beam, light, silver, color, metal, glass, detail } = own;
    if (!HOLDS.includes(holds)) throw new Error(`rodMount holds no "${holds}". It is one of ${HOLDS.join(', ')}.`);
    const half = wide / 2,
      sides = [16, 8, 5][detail],
      head = holds === 'laser' ? wide * 0.7 : half * 1.16,
      lying = turn => standing(0, high, 0, turn).multiply(new Matrix4().makeRotationX(Math.PI / 2)); // its axis along z
    within(into, 'iron', own, builder => {
      const dark = metalBench(builder, own, color);
      dark.casing([-0.022, 0, -0.035], [0.022, 0.01, 0.035]);
      turnedAt(builder, [0, 0.01, 0], [[rod * 0.95, 0], [rod * 0.95, high * 0.4], [rod * 0.6, high * 0.42]], { sides }, C(color)); // prettier-ignore
      turnedAt(builder, [0, high * 0.4, 0], [[rod / 2, 0], [rod / 2, high * 0.6 - (holds === 'nothing' ? 0 : head * 0.96)], [0, high * 0.6 - (holds === 'nothing' ? 0 : head * 0.96)]], { sides }, C(metal)); // prettier-ignore
      if (holds === 'lens') turnedAt(builder, lying(0), [[half * 0.94, -0.006], [half * 1.16, -0.006], [half * 1.16, 0.006], [half * 0.94, 0.006], [half * 0.94, -0.006]], { sides }, C(color)); // prettier-ignore
      if (holds === 'mirror') {
        dark.casing([-half * 1.2, high - half * 1.16, -0.02], [half * 1.2, high + half * 1.2, -0.004]);
        turnedAt(builder, lying(0), [[0, -0.004], [half, -0.004], [half, 0.003], [0, 0.003]], { sides }, C(silver)); // prettier-ignore
      }
      if (holds === 'laser') dark.casing([-wide * 0.55, high - wide * 0.7, -long / 2], [wide * 0.55, high + wide * 0.7, long / 2]);
      if (holds === 'stage') metalBench(builder, own, metal).casing([-half, high - half * 1.16, -half], [half, high - half * 0.96, half]);
    });
    if (holds === 'lens') within(into, 'clear', own, builder => turnedAt(builder, lying(0), [[0, -0.005], [half * 0.6, -0.0035], [half * 0.94, 0], [half * 0.6, 0.0035], [0, 0.005]], { sides }, C(glass))); // prettier-ignore
    if (holds === 'laser' && beam)
      within(into, 'glow', own, builder => metalBench(builder, { ...own, detail: 2 }, light).casing([-0.0015, high - 0.0015, long / 2], [0.0015, high + 0.0015, long / 2 + beam])); // prettier-ignore
    return { head: standAt(own, [0, high, holds === 'laser' ? long / 2 : 0], wide, wide) };
  },
);

/**
 * A microscope, whoever looks into it at its front: foot, arm, stage, a turret with its objectives, and one eyepiece or two. Joints: `stage`, for what lies under it,
 * and `eyes`, where one looks in.
 */
export const microscopeBody = definePart(
  'microscopeBody',
  {
    high: [0.38, 0.05, 2, 'm'],
    eyes: [2, 1, 2],
    objectives: [4, 1, 6],
    tilt: [0.75, 0, 1.4, 'radians'], // of the eyepieces from the upright
    lit: [true], // a lamp in its foot
    color: [WHITE],
    dark: [BLACK], // stage, eyepieces and knobs
    metal: [STEEL],
    glow: [0xfff6dd],
  },
  (into, own) => {
    const { high, eyes, objectives, tilt, lit, color, dark, metal, glow, detail } = own,
      scale = high / 0.38,
      sides = [14, 8, 5][detail],
      at = (...place) => place.map(value => value * scale),
      frame = (x, y, z, turn) => new Matrix4().makeTranslation(x * scale, y * scale, z * scale).multiply(new Matrix4().makeRotationX(turn)),
      round = profile => profile.map(([radius, y]) => [radius * scale, y * scale]);
    within(into, 'polished', own, builder => {
      const { casing, plate } = metalBench(builder, own, color),
        black = metalBench(builder, own, dark);
      casing(at(-0.085, 0, -0.12), at(0.085, 0.035, 0.1));
      plate(at(0, 0.02, -0.095), at(0, 0.25, -0.085), 0.06 * scale, 0.045 * scale, { ease: detail ? 0 : 0.008 * scale });
      plate(at(0, 0.25, -0.105), at(0, 0.25, 0.035), 0.07 * scale, 0.05 * scale, { ease: detail ? 0 : 0.01 * scale, across: [1, 0, 0] });
      black.casing(at(-0.07, 0.115, -0.07), at(0.07, 0.125, 0.06));
      if (!detail) black.casing(at(-0.012, 0.045, -0.03), at(0.012, 0.115, 0.02)); // the condenser under it
      turnedAt(builder, frame(0, 0.29, 0.012, tilt * 0.35), round([[0.036, -0.02], [0.036, 0.02], [0.02, 0.032]]), { sides }, C(color)); // prettier-ignore
      for (const side of eyes > 1 ? [-1, 1] : [0]) {
        const eye = frame(side * 0.031, 0.295, 0.02, tilt);
        turnedAt(builder, eye, round([[0.014, 0], [0.014, 0.05]]), { sides }, C(color)); // prettier-ignore
        turnedAt(builder, eye, round([[0.0145, 0.05], [0.0165, 0.055], [0.0165, 0.088], [0.011, 0.09], [0.009, 0.086], [0, 0.086]]), { sides }, C(dark)); // prettier-ignore
      }
      if (detail < 2)
        for (const side of [-1, 1]) {
          const axle = frame(side * 0.03, 0.075, -0.093, 0).multiply(new Matrix4().makeRotationZ((-side * Math.PI) / 2));
          turnedAt(builder, axle, round([[0.022, 0], [0.022, 0.016], [0.013, 0.017], [0.013, 0.028], [0, 0.028]]), { sides }, C(dark)); // prettier-ignore
        }
    });
    within(into, 'iron', own, builder => {
      turnedAt(builder, frame(0, 0.205, 0.004, 0.2), round([[0.012, 0], [0.028, 0.004], [0.028, 0.012], [0.018, 0.024]]), { sides }, C(metal)); // prettier-ignore
      for (let i = 0; i < (detail > 1 ? 1 : objectives); i++) {
        const turn = (i / objectives) * Math.PI * 2,
          down = frame(0, 0.212, 0.006, 0.2).multiply(new Matrix4().makeRotationY(turn)).multiply(new Matrix4().makeTranslation(0, 0, 0.016 * scale)).multiply(new Matrix4().makeRotationX(Math.PI - 0.3)); // prettier-ignore
        turnedAt(builder, down, round([[0.0085, 0], [0.0085, 0.022 + 0.008 * (i % 3)], [0.004, 0.034 + 0.008 * (i % 3)], [0, 0.034 + 0.008 * (i % 3)]]), { sides: detail ? 5 : 9 }, C(metal)); // prettier-ignore
      }
    });
    if (lit && detail < 2) within(into, 'glow', own, builder => turned(builder, round([[0.018, 0.035], [0.018, 0.04], [0, 0.041]]), { sides }, C(glow))); // prettier-ignore
    return {
      stage: standAt(own, at(0, 0.125, 0.004), 0.12 * scale, 0.1 * scale),
      eyes: standAt(own, at(0, 0.295 + Math.cos(tilt) * 0.09, 0.02 + Math.sin(tilt) * 0.09)),
    };
  },
);
