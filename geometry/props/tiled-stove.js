/**
 * An open stove that stands free in the middle of a room: a body clad in slabs, a firebox with glass before it, a hood that draws in to a neck, and a flue as
 * long as the room is high. Its fire burns behind the glass, or its logs lie there cold.
 *
 * ```js
 * import { hoodedStove } from 'roamwright/geometry/props/tiled-stove.js';
 *
 * hoodedStove(into, { wide: 1.1, flue: 2.6, lit: true });
 * ```
 *
 * @level part
 * @need a fireplace in the middle of a room, a stove with a hood and a flue
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';
import { timber } from './timber.js';
import { sidesFor } from '../meshes/round-sides.js';
import { turned } from './turned.js';

const mixed = (a, b, share) => a.map((value, i) => value + (b[i] - value) * share),
  minus = (a, b) => a.map((value, i) => value - b[i]),
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  long = a => Math.hypot(...a) || 1;

/**
 * Clads a four-cornered face, even or drawing in, with slabs that stand out a little from their joints.
 *
 * @param {import('../builder/builder.js').GB} builder
 * @param {number[][]} corners `[lowLeft, lowRight, topLeft, topRight]` as seen from the front, each an `[x, y, z]` point.
 * @param {object} o
 * @param {number} o.slab Metres of one, about. @param {number} o.joint Metres between two. @param {number} [o.out=0.008] How far they stand out.
 * @param {() => number} o.chance @param {number} [o.varies=0.16] How far their tones lie apart.
 * @param {number[]} color Linear. @param {number[]} mortar
 */
export function slabbed(
  builder,
  [lowLeft, lowRight, topLeft, topRight],
  { slab, joint, out = 0.008, chance, varies = 0.16 },
  color,
  mortar,
) {
  const rows = Math.max(1, Math.round(long(minus(topLeft, lowLeft)) / slab)),
    across = Math.max(1, Math.round(long(minus(lowRight, lowLeft)) / slab)),
    normal = cross(minus(lowRight, lowLeft), minus(topLeft, lowLeft)).map((value, _, all) => value / long(all)),
    place = (u, v) => mixed(mixed(lowLeft, lowRight, u), mixed(topLeft, topRight, u), v),
    quad = (points, way, tone) => {
      const first = builder.count / 3;
      for (const point of points) builder.raw(...point, ...way, ...tone);
      builder.triangles(first, [0, 1, 2, 2, 1, 3]);
    };
  quad([place(0, 0), place(1, 0), place(0, 1), place(1, 1)], normal, mortar);
  for (let row = 0; row < rows; row++)
    for (let i = 0; i < across; i++) {
      const [ju, jv] = [joint / 2 / long(minus(lowRight, lowLeft)), joint / 2 / long(minus(topLeft, lowLeft))],
        [u0, u1, v0, v1] = [i / across + ju, (i + 1) / across - ju, row / rows + jv, (row + 1) / rows - jv],
        under = [place(u0, v0), place(u1, v0), place(u0, v1), place(u1, v1)],
        ease = out * 0.8,
        middle = place((u0 + u1) / 2, (v0 + v1) / 2),
        face = under.map(point => {
          const inward = minus(middle, point);
          return point.map((value, axis) => value + normal[axis] * out + (inward[axis] / long(inward)) * ease);
        }),
        tone = color.map(value => value * (1 - varies / 2 + varies * chance()));
      quad(face, normal, tone);
      for (const [a, b] of [[0, 1], [1, 3], [3, 2], [2, 0]]) {
        const slope = cross(minus(under[b], under[a]), minus(face[a], under[a])).map((value, _, all) => value / long(all));
        quad([under[a], under[b], face[a], face[b]], slope, tone.map(value => value * 0.9));
      } // prettier-ignore
    }
}

/** A clad stove with its hood and flue, its fire on `open` of its sides from the front round. Its joint: the middle of its foot. Joints: `flame`, `hearth`. */
export const hoodedStove = definePart(
  'hoodedStove',
  {
    wide: [1.1, 0.4, 4, 'm'],
    deep: [null, 0.4, 4, 'm'], // null, as wide
    high: [1.25, 0.4, 3, 'm'], // of its body
    hood: [0.8, 0.1, 3, 'm'], // how high the hood draws in
    neck: [0.52, 0.1, 2, 'm'], // the breadth of what it draws in to
    rise: [0.4, 0, 2, 'm'], // how high the neck goes on
    flue: [2, 0, 20, 'm'], // the pipe over it
    pipe: [0.22, 0.05, 1, 'm'], // its breadth
    hearth: [0.22, 0, 1, 'm'], // how far the slab under it stands out
    open: [2, 1, 4], // sides with a fire to be seen: the front, the back, the right, the left
    mouth: [[0.78, 0.72]], // `[wide, high]` of the glass, metres
    lit: [true],
    stone: [0x6d675f],
    trim: [0xb9b6ae], // of its edges
    kerb: [0xd9d6cd],
    metal: [0x1d1e1f],
    logs: [0x6a4a30], // unlit wood
    charred: [0x2c1d13], // wood in the fire
    ember: [0xd8481a],
    spark: [0xff9a3c],
    glass: [0xc9d2d0],
  },
  (into, own) => {
    const { wide, high, hood, neck, rise, flue, pipe, hearth, open, mouth, lit, stone, trim, kerb, metal, detail, seed } = own,
      deep = own.deep ?? wide,
      chance = mulberry32(seed * 97 + 3),
      foot = hearth ? 0.13 : 0,
      [glassWide, glassHigh] = [Math.min(mouth[0], Math.min(wide, deep) - 0.16), Math.min(mouth[1], high - foot - 0.2)],
      low = foot + 0.1,
      joint = 0.006,
      // front, back, right, left: each its half breadth, how far out it lies and which way its right hand is
      sides = [
        [wide, deep, [1, 0], [0, 1]],
        [wide, deep, [-1, 0], [0, -1]],
        [deep, wide, [0, -1], [1, 0]],
        [deep, wide, [0, 1], [-1, 0]],
      ],
      at = ([rx, rz], [ox, oz], u, y, out) => [rx * u + ox * out, y, rz * u + oz * out];
    within(into, 'stone', own, builder => {
      const [tone, dark, pale] = [C(stone), C(stone).map(value => value * 0.35), C(trim)],
        clad = corners => slabbed(builder, corners, { slab: 0.38, joint, chance }, tone, dark);
      if (hearth) timber(builder, [0, 0, 0], [0, foot, 0], { wide: wide + hearth * 2, thick: deep + hearth * 2, across: [1, 0, 0], ease: 0.012, step: Infinity, end: 1 }, C(kerb)); // prettier-ignore
      sides.forEach(([breadth, depth, right, out], i) => {
        const half = breadth / 2,
          far = depth / 2,
          spot = (u, y, o = far) => at(right, out, u, y, o),
          mouthTop = low + glassHigh + 0.14;
        if (i < open) {
          const glazed = glassWide / 2 + 0.05;
          clad([spot(-half, foot), spot(-glazed, foot), spot(-half, mouthTop), spot(-glazed, mouthTop)]);
          clad([spot(glazed, foot), spot(half, foot), spot(glazed, mouthTop), spot(half, mouthTop)]);
          clad([spot(-half, mouthTop), spot(half, mouthTop), spot(-half, high), spot(half, high)]);
          clad([spot(-glazed, foot), spot(glazed, foot), spot(-glazed, low), spot(glazed, low)]);
        } else clad([spot(-half, foot), spot(half, foot), spot(-half, high), spot(half, high)]);
        clad([spot(-half, high), spot(half, high), spot(-neck / 2, high + hood, neck / 2), spot(neck / 2, high + hood, neck / 2)]);
        clad([spot(-neck / 2, high + hood, neck / 2), spot(neck / 2, high + hood, neck / 2), spot(-neck / 2, high + hood + rise, neck / 2), spot(neck / 2, high + hood + rise, neck / 2)]); // prettier-ignore
        // its edges, each once
        const edge = (from, to) => timber(builder, from, to, { wide: 0.022, thick: 0.022, ease: 0.005, step: Infinity, end: 1 }, pale);
        edge(spot(half, foot), spot(half, high));
        edge(spot(half, high), spot(neck / 2, high + hood, neck / 2));
        edge(spot(neck / 2, high + hood, neck / 2), spot(neck / 2, high + hood + rise, neck / 2));
      });
      timber(builder, [0, high + hood + rise - 0.012, 0], [0, high + hood + rise + 0.012, 0], { wide: neck + 0.03, thick: neck + 0.03, across: [1, 0, 0], ease: 0.006, step: Infinity, end: 1 }, tone); // prettier-ignore
    });
    within(into, 'iron', own, builder => {
      const { casing } = metalBench(builder, own, metal),
        black = C(metal);
      if (flue) {
        const top = high + hood + rise;
        turned(
          builder,
          [
            [pipe * 0.62, top, 0.9],
            [pipe * 0.62, top + 0.03],
            [pipe / 2, top + 0.045],
            [pipe / 2, top + flue],
          ],
          { sides: Math.max(12, sidesFor(pipe / 2, detail)) },
          black,
        );
        // a collar at each length of it
        for (let y = top + 1; y < top + flue; y += 1) turned(builder, [[pipe / 2, y - 0.03], [pipe / 2 + 0.008, y - 0.025], [pipe / 2 + 0.008, y + 0.025], [pipe / 2, y + 0.03]], { sides: detail ? 8 : 14 }, black); // prettier-ignore
      }
      // the box of the fire: its floor, its lid and what closes the sides without a glass
      const [boxWide, boxDeep] = [glassWide + 0.06, Math.min(wide, deep) - 0.05];
      casing([-boxWide / 2, low - 0.03, -boxDeep / 2], [boxWide / 2, low, boxDeep / 2]);
      casing([-boxWide / 2, low + glassHigh, -boxDeep / 2], [boxWide / 2, low + glassHigh + 0.02, boxDeep / 2]);
      sides.slice(0, open).forEach(([, depth, right, out]) => {
        const spot = (u, y, o) => at(right, out, u, y, o),
          [reach, face] = [glassWide / 2, depth / 2 + 0.012],
          bar = (from, to, broad) =>
            timber(builder, from, to, { wide: broad, thick: 0.05, across: undefined, ease: 0.006, step: Infinity, end: 1 }, black);
        for (const side of [-1, 1])
          bar(spot(side * (reach + 0.02), low - 0.05, face), spot(side * (reach + 0.02), low + glassHigh + 0.16, face), 0.06);
        for (const y of [low - 0.03, low + glassHigh + 0.02, low + glassHigh + 0.14])
          bar(spot(-reach, y, face), spot(reach, y, face), 0.045);
        for (let k = 0; k < 4; k++)
          bar(
            spot(-reach, low + glassHigh + 0.05 + k * 0.02, face - 0.02),
            spot(reach, low + glassHigh + 0.05 + k * 0.02, face - 0.02),
            0.009,
          );
        // the jambs within, black with soot
        for (const side of [-1, 1]) {
          const first = builder.count / 3,
            [a, b] = [spot(side * reach, low, face), spot(side * reach, low, 0.02)],
            up = glassHigh,
            way = [-right[0] * side, 0, -right[1] * side];
          for (const [x, y, z] of side > 0 ? [b, a] : [a, b]) for (const add of [0, up]) builder.raw(x, y + add, z, ...way, ...black);
          builder.triangles(first, [0, 2, 1, 1, 2, 3]);
        }
      });
      if (open === 1) casing([-boxWide / 2, low, -0.04], [boxWide / 2, low + glassHigh, 0]);
    });
    within(into, 'wood', own, builder => {
      const bark = C(lit ? own.charred : own.logs);
      for (let i = 0; i < 5; i++) {
        const [x, z] = [(chance() - 0.5) * glassWide * 0.5, (chance() - 0.5) * 0.2],
          turn = (chance() - 0.5) * 0.9,
          half = glassWide * (0.26 + 0.1 * chance()),
          y = low + 0.05 + (i > 2 ? 0.075 : 0);
        timber(builder, [x - Math.cos(turn) * half, y, z - Math.sin(turn) * half], [x + Math.cos(turn) * half, y + 0.02, z + Math.sin(turn) * half], { wide: 0.075, thick: 0.07, ease: 0.02, across: [0, 0, 1] }, bark); // prettier-ignore
      }
    });
    if (lit)
      within(into, 'glow', own, builder => {
        for (let i = 0; i < 26; i++) {
          const hue = C(chance() < 0.4 ? own.spark : own.ember);
          builder.box((chance() - 0.5) * glassWide * 0.7, low + 0.004 + chance() * 0.05, (chance() - 0.5) * 0.3, 0.02 + chance() * 0.03, 0.014, 0.02 + chance() * 0.03, hue, chance() * 3); // prettier-ignore
        }
      });
    within(into, 'clear', own, builder => {
      const glass = C(own.glass);
      for (const [, depth, right, out] of sides.slice(0, open)) {
        const p = (u, y) => at(right, out, u, y, depth / 2 - 0.004),
          first = builder.count / 3;
        for (const point of [
          p(-glassWide / 2, low),
          p(glassWide / 2, low),
          p(-glassWide / 2, low + glassHigh),
          p(glassWide / 2, low + glassHigh),
        ])
          builder.raw(...point, out[0], 0, out[1], ...glass);
        builder.triangles(first, [0, 1, 2, 2, 1, 3]);
      }
    });
    return {
      flame: lit ? standAt(own, [0, low + 0.06, 0]) : undefined,
      hearth: standAt(own, [0, foot, deep / 2 + hearth / 2], wide, hearth),
    };
  },
);
