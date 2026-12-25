/**
 * A bridge of planks over a ditch, a brook or a cut: the planks on their bearers, piles down to whatever the ground does under it, and a rail on
 * either side. It lies along its joint's front, the middle of its deck at the joint, level or rising from one bank to the other, and is built into
 * a house's site (`houseKit.site`). A walk along or round a water is `boardwalk`. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { plankBridge } from 'roamwright/geometry/towns/bridge-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site({ ...houses.kitNew(), groundAt: (aside, ahead) => -3 + Math.abs(ahead) / 3 }, { seed: 2 });
 * plankBridge(into, { wide: 3, long: 18, climbs: 0.6, piles: 5, rails: [0.5, 1] });
 * ```
 *
 * @level part
 * @need a plank bridge from one bank to another, with piles and rails
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../assemble.js';
import { placedPart } from '../placed-part.js';
import { TRS } from '../primitives.js';
import { paint } from '../stuff.js';
import { woodOf } from './front-parts.js';
import { uprightJoint } from './house-parts.js';
import { shaded } from './stonework-parts.js';

const DEEP = 2; // metres a pile goes down where the site does not say how the ground runs

/** The bridge: planks, two bearers, pairs of piles and its rails. Joints: `ends`, the front one first, and `treads`, where one walks. */
export const plankBridge = placedPart(
  'plankBridge',
  {
    wide: [3, 0.3, 60, 'm'],
    long: [12, 0.5, 400, 'm'],
    climbs: [0, -60, 60, 'm'], // how much higher its front end is than its back
    plank: [0.4, 0.05, 4, 'm'], // how broad one is
    thick: [0.12, 0.01, 2, 'm'],
    seam: [0.012, 0, 1, 'm'],
    bearer: [0.34, 0.03, 4, 'm'], // the two beams under it
    piles: [4, 0, 200], // pairs of them, along it
    pile: [0.26, 0.03, 4, 'm'],
    sunk: [0.4, 0, 20, 'm'], // how far they stand in the ground
    rails: [[0.95]], // how high over the planks each rail runs; none for a bridge without
    rail: [0.14, 0.01, 2, 'm'],
    solid: [false], // whether its sides stop who walks there, a rail's thickness each
    wood: [null], // the beams' and the piles'
    planks: [null], // null, the same wood
    vary: [0.13, 0, 1],
    stuff: ['wood'],
    beamStuff: [null], // the builder of its beams, where they are to be seen from farther off than its planks: a floor lies on them then; null, the same
  },
  (into, own) => {
    const { wide, long, climbs, thick, bearer, pile, rails, rail, stuff } = own,
      chance = mulberry32(own.seed),
      wood = woodOf(into, own.wood),
      planks = own.planks === null ? wood : paint(into, own.planks),
      beams = into[own.beamStuff ?? stuff],
      slope = climbs / long,
      pitch = -Math.atan(slope),
      run = Math.hypot(long, climbs),
      edge = wide / 2 - bearer / 2,
      count = Math.max(1, Math.round(long / own.plank)),
      each = long / count,
      top = rails.length ? Math.max(...rails) : 0,
      here = own.at?.elements ?? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
      // how deep the ground lies under a spot of it, from the joint
      groundAt = (x, z) =>
        into.groundAt
          ? into.groundAt(here[0] * x + here[8] * z + here[12], here[2] * x + here[10] * z + here[14]) - here[13]
          : slope * z - DEEP;
    inFrame(into, own, () => {
      for (let i = 0; i < count; i++) {
        const z = (i + 0.5) * each - long / 2;
        into[stuff].box(0, slope * z - thick, z, wide, thick, each - own.seam, shaded(planks, own.vary, chance), 0, pitch);
      }
      if (beams !== into[stuff]) beams.box(0, -thick - 0.06, 0, wide - 0.05, 0.05, run, wood, 0, pitch);
      for (const side of [-1, 1]) {
        beams.box(side * edge, -thick - bearer, 0, bearer, bearer, run, wood, 0, pitch);
        for (let i = 0; i < own.piles; i++) {
          const z = own.piles > 1 ? (i / (own.piles - 1) - 0.5) * (long - pile * 2) : 0,
            foot = Math.min(groundAt(side * edge, z), slope * z - thick) - own.sunk;
          into[stuff].add(into.shapes.cyl6, wood, TRS(side * edge, foot, z, pile, slope * z + (top ? top + 0.04 : -thick) - foot, pile));
        }
        for (const up of rails) into[stuff].box(side * edge, up - rail / 2, 0, rail, rail, run, wood, 0, pitch);
      }
    });
    return {
      ends: [1, -1].map(end => uprightJoint(own, [0, (end * climbs) / 2, (end * long) / 2], { wide }, end > 0 ? 0 : Math.PI)),
      treads: [uprightJoint(own, [0, 0, 0], { wide, deep: long, slope })],
      solids: own.solid ? [-1, 1].map(side => uprightJoint(own, [side * edge, 0, 0], { wide: rail * 1.5, deep: long })) : [],
    };
  },
);
