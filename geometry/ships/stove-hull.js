/**
 * The hole in a ship's side where she was rammed or struck a rock: the dark of her hold in it, and round it the broken ends of her strakes, each
 * snapped off where it gave way and sprung out of the line of the hull. It lies on her side, which looks to +z: turned to it, on a whole hull.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { shipLines } from 'roamwright/geometry/ships/ship-lines.js';
 * import { onHullSide, stoveHole } from 'roamwright/geometry/ships/stove-hull.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 2 });
 * stoveHole(into, { up: 0.8, wide: 4.8, high: 3.6, wood: 0x221e1c }); // what a ram has done
 * stoveHole(into, { aside: 8, wide: 1.2, high: 0.5, strake: 0.12, wood: 0x5a4a3a }); // a boat's side on a rock
 * const lines = shipLines({ L: 9, beam: 2, draught: 0.9, waist: 0.7, stern: 'pointed' });
 * stoveHole(into, { at: onHullSide(lines, { along: 3, up: 0.6, side: -1 }), wide: 1, high: 0.4 }); // where her planks run there
 * ```
 *
 * @level part
 * @need a hole stove in a ship's or a boat's side, by a ram, a rock or a shot
 * @module
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { inFrame, jointAt } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { C } from '../builder/primitives.js';
import { brokenTimber } from './ship-wreckage.js';

const EDGE = 26; // corners of the hole's edge

/** The hole, its middle at the joint. Joint: `through`, its middle, as wide and as high as it is. */
export const stoveHole = placedPart(
  'stoveHole',
  {
    wide: [3, 0.1, 40, 'm'],
    high: [2.2, 0.1, 40, 'm'],
    ragged: [0.14, 0, 0.5], // how far its edge runs in and out, a share of its reach
    strake: [0.28, 0.02, 4, 'm'], // the breadth of one of her planks
    thick: [0.08, 0.005, 1, 'm'], // and its thickness
    broken: [0.32, 0, 1], // how far a snapped end still reaches into the hole, a share of half its width
    sprung: [0.3, -1.4, 1.4, 'rad'], // how far it stands out of her side; under nought, driven in
    splinters: [5, 0, 12], // each end broke into; 0 ends it square, for a hole seen from afar at a fraction of the weight
    wood: [0x5a4a3a],
    vary: [0.1, 0, 1],
    dark: [0x050505],
    stuff: ['wood'],
  },
  (into, own) => {
    const { wide, high, ragged, strake, thick, broken, sprung, splinters, wood, vary, dark, seed } = own,
      chance = mulberry32(seed),
      builder = into[own.stuff],
      swells = [chance() * TAU, chance() * TAU],
      reach = y => (wide / 2) * Math.sqrt(Math.max(0, 1 - ((2 * y) / high) ** 2)); // of the hole, so far over its middle
    inFrame(into, own, () => {
      const [red, green, blue] = C(dark),
        edge = Array.from({ length: EDGE }, (_, i) => {
          const a = (i / EDGE) * TAU,
            strays = 1 + ragged * (0.6 * Math.sin(3 * a + swells[0]) + 0.4 * Math.sin(7 * a + swells[1]));
          return [Math.cos(a) * (wide / 2) * strays, Math.sin(a) * (high / 2) * strays];
        });
      if (builder.pb) builder.endPart(); // the dark is a part of its own
      for (const [i, corner] of edge.entries())
        for (const [x, y] of [[0, 0], corner, edge[(i + 1) % EDGE]]) builder.raw(x, y, 0.004, 0, 0, 1, red, green, blue);
      if (builder.pb) builder.endPart();
      const rows = Math.ceil(high / strake / 2);
      for (let row = -rows; row <= rows; row++)
        for (const side of [-1, 1]) {
          const y = row * strake * 0.96,
            root = reach(y) + (0.1 + 0.25 * chance()) * strake * 2, // still fast to her ribs there
            long = root - reach(y) + (wide / 2) * broken * (0.4 + 0.9 * chance()),
            out = sprung * (0.35 + 0.9 * chance()),
            drops = (chance() - 0.5) * 0.24;
          brokenTimber(
            builder,
            [side * root, y, thick * 0.6],
            [side * (root - Math.cos(out) * long), y + drops * long, thick * 0.6 + Math.sin(out) * long],
            {
              breadth: thick,
              depth: strake * 0.92,
              colour: C(wood, vary, chance),
              bend: 0,
              splinters,
              seed: seed + row * 2 + side,
            },
          );
        }
    });
    return { through: { ...jointAt(own, 0, wide), high } };
  },
);

/**
 * Where a hull's own planks run: a frame on her side, its z out of her and its y up along her planking, for a hole, a shield or a patch.
 *
 * @param {ReturnType<typeof import('./ship-lines.js').shipLines>} lines Her lines, in her own frame, the bow to -z.
 * @param {object} place Metres.
 * @param {number} place.along Her station, aft of her middle.
 * @param {number} place.up How high over the water she floats in.
 * @param {number} [place.side=1] 1 to starboard, -1 to port.
 * @param {boolean} [place.turned=false] For one built with her bow to +z, as a ship in a house kit is.
 * @returns {Matrix4}
 */
export function onHullSide(lines, { along, up, side = 1, turned = false }) {
  const at = (z, y) => new Vector3(side * lines.frame(z, lines.uAt(z, y))[0], y, z),
    middle = at(along, up),
    aft = at(along + 0.2, up)
      .sub(at(along - 0.2, up))
      .normalize(),
    rises = at(along, up + 0.1)
      .sub(at(along, up - 0.1))
      .normalize(),
    out = new Vector3().crossVectors(rises, aft).multiplyScalar(side).normalize(),
    across = new Vector3().crossVectors(rises, out).normalize(),
    frame = new Matrix4().makeBasis(across, rises.crossVectors(out, across), out).setPosition(middle);
  return turned ? frame.premultiply(new Matrix4().makeRotationFromQuaternion(new Quaternion(0, 1, 0, 0))) : frame;
}
