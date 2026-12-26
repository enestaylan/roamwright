/**
 * An aqueduct or a raised way as a part of a recipe: a course on arches that runs straight out from what it lies on, dry or with water in it, and
 * says where its piers stop a walker and where it ends. The arches are those of `buildArcadeBridge` (arcade-bridge.js). Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { arcadeWay } from 'roamwright/geometry/towns/arcade-parts.js';
 * import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 2 });
 * const { front } = wallMass(into, { wide: 12, deep: 10, high: 13 });
 * const { end } = arcadeWay(into, { at: front.at, high: 8, long: 30, spans: 3, water: 0x45645d }); // `end`: over its last pier
 * ```
 *
 * @level part
 * @need an aqueduct from a pump house, a walk on arches between two buildings
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { paint } from '../builder/stuff.js';
import { buildArcadeBridge } from './arcade-bridge.js';
import { uprightJoint } from './house-parts.js';

const PLAIN = 0xa1856e;

/** The course. It begins at the joint and runs the way that faces. Its joints: `end`, on its floor over its last pier, and `top`, at its middle. */
export const arcadeWay = placedPart(
  'arcadeWay',
  {
    long: [20, 1, 2000, 'm'],
    wide: [2.16, 0.3, 60, 'm'], // its body; the parapets stand on its edges
    high: [8, 0.5, 200, 'm'], // its floor over the joint
    spans: [2, 1, 400],
    pier: [1.54, 0.1, 40, 'm'],
    rise: [2.65, 0.1, 60, 'm'], // of an arch
    thick: [0.43, 0.05, 10, 'm'], // the floor
    crown: [0.37, 0, 20, 'm'], // the stone between it and the crown of an arch
    parapet: [0.63, 0, 10, 'm'],
    parapetThick: [0.28, 0.02, 5, 'm'],
    coping: [0.4, 0, 5, 'm'], // across
    cutwater: [0, 0, 20, 'm'], // how far a pier's point goes out, where the course crosses a river
    water: [null], // its color; null, dry
    deep: [0.41, 0.02, 20, 'm'], // the water
    stone: [PLAIN],
    stuff: ['wall'],
    solid: [true],
  },
  (into, own) => {
    const { long, wide, high, spans, pier, water } = own,
      builder = into[own.stuff];
    inFrame(into, own, () => {
      buildArcadeBridge(
        builder,
        { x: 0, z: long / 2, len: long, y: high, w: wide / 2, rot: -Math.PI / 2 },
        {
          random: mulberry32(own.seed),
          spans,
          pierWidth: pier,
          rise: own.rise,
          cutwater: own.cutwater,
          deckThickness: own.thick,
          crownClearance: own.crown,
          parapetHeight: own.parapet,
          parapetThickness: own.parapetThick,
          copingWidth: own.coping,
          copingHeight: 0.13,
          deckOverhang: 0.16,
          stoneColor: own.stone,
          tagGround: false,
        },
      );
      if (water !== null) builder.box(0, high, long / 2, wide - 0.18, own.deep, long, paint(into, water));
    });
    const solids = [];
    if (own.solid)
      for (let i = 0; i <= spans; i++) solids.push(uprightJoint(own, [0, 0, pier / 2 + (i * (long - pier)) / spans], { wide, deep: pier }));
    return { end: uprightJoint(own, [0, high, long], { wide }), top: uprightJoint(own, [0, high, long / 2], { wide, deep: long }), solids };
  },
);
