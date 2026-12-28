/**
 * A burial ground without a wall: graves scattered over a field or a slope as they were dug, near one another and none in another, all lying the same way,
 * the old ones sunk and leaning, some without a stone any more. Its stones are told by weight, so that it is a churchyard, a field of the dead before a
 * town of long ago, or a few cairns on a hill. `onGround` as all parts: each grave stands on the ground under it. A walled one, in rows, is `createTownCemetery`.
 *
 * ```js
 * const houses = createHouseKit({ shapes: createUnitShapes() }),
 *   into = houses.site(houses.kitNew(), { seed: 3 });
 * openGraves(into, { points: [[-20, -12], [18, -16], [24, 14], [-14, 10]], count: 60, turn: 0.6 }); // slabs at head and foot
 * openGraves(into, { aside: 60, count: 24, stones: { cross: 2, round: 3 }, foot: 0, mound: 0.3 }); // a churchyard
 * openGraves(into, { aside: -60, count: 9, stones: { none: 1 }, cairn: 1, apart: 3 }); // heaps of stones over the dead
 * ```
 *
 * @level place
 * @need old graves in the open: leaning headstones, sunken mounds, cairns
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { paint } from '../builder/stuff.js';
import { groundUnder } from './rampart.js';
import { standingSlab } from './slab-parts.js';
import { shaded, stoneOf } from './stonework-parts.js';

const TRIES = 40, // for each grave
  /** What may stand at a head: a slab with that head, `wound`, a slim post under a turban of stone, `cross`, or `none`. */
  STONES = ['round', 'pointed', 'shouldered', 'square', 'wound', 'cross', 'none'],
  WOUND = [ [0.105, 0.05], [0.155, 0.09], [0.17, 0.09], [0.14, 0.07], [0.075, 0.09] ]; // prettier-ignore

/** The ground, its middle at the joint. It gives `graves`, a joint on each, and `solids`, none unless `solid`. */
export const openGraves = placedPart(
  'openGraves',
  {
    points: [null], // its outline, `[x, z]` from the joint; null for a square of `wide`
    wide: [30, 2, 2000, 'm'],
    count: [40, 0, 5000],
    apart: [2.1, 0.5, 40, 'm'], // the least between the middles of two
    facing: [0, -7, 7, 'radians'], // which way their feet point, from +z towards +x
    strays: [0.12, 0, 3, 'radians'], // how far one is out of that
    long: [1.9, 0.5, 8, 'm'],
    stones: [{ pointed: 3, round: 2, wound: 3, square: 1, none: 2 }], // by weight
    high: [0.95, 0.1, 6, 'm'], // a headstone, about
    foot: [0.6, 0, 1], // the share that have a smaller stone at the foot
    mound: [0.16, 0, 2, 'm'],
    cairn: [0, 0, 1], // the share with stones heaped on them
    lean: [0.16, 0, 1.2, 'radians'], // how far a stone may lean
    color: [0xb7b0a2],
    earth: [0x7a6a50],
    vary: [0.14, 0, 1],
    earthStuff: ['rubble'], // the builder of its mounds; null for none
    solid: [false],
  },
  (into, own) => {
    const chance = mulberry32(own.seed),
      ground = groundUnder(into, own.at),
      half = own.wide / 2,
      points = own.points ?? [[-half, -half], [half, -half], [half, half], [-half, half]], // prettier-ignore
      [xs, zs] = [0, 1].map(axis => points.map(point => point[axis])),
      [west, north, east, south] = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)],
      weights = Object.entries(own.stones),
      whole = weights.reduce((sum, [, weight]) => sum + weight, 0),
      graves = [];
    for (const [kind] of weights)
      if (!STONES.includes(kind)) throw new Error(`openGraves: there is no stone "${kind}", only: ${STONES.join(', ')}`);
    const kindOf = () => {
      let left = chance() * whole;
      return weights.find(([, weight]) => (left -= weight) <= 0)?.[0] ?? weights[0][0];
    };
    for (let tries = 0; graves.length < own.count && tries < own.count * TRIES; tries++) {
      const [x, z] = [west + (east - west) * chance(), north + (south - north) * chance()];
      if (!insidePolygon(points, x, z) || graves.some(grave => Math.hypot(grave.x - x, grave.z - z) < own.apart)) continue;
      graves.push({ x, z, turn: own.facing + (chance() - 0.5) * 2 * own.strays, age: chance() });
    }
    const joints = graves.map(grave => dig(grave));
    return { graves: joints, solids: own.solid ? joints : [] };

    function dig({ x, z, turn, age }) {
      const local = new Matrix4().makeRotationY(turn).setPosition(x, ground(x, z), z),
        at = own.at ? local.premultiply(own.at) : local,
        size = 0.8 + chance() * 0.4,
        long = own.long * (0.85 + chance() * 0.2),
        stone = shaded(stoneOf(into, own.color), own.vary, chance),
        leaning = () => (chance() - 0.5) * 2 * own.lean * (0.3 + age),
        joint = { at, bone: own.bone, wide: 0.8, deep: long };
      if (own.mound && own.earthStuff)
        inFrame(into, joint, () => {
          // three slabs of earth, each smaller: a low back that the grass closes over
          const high = own.mound * (1.1 - age * 0.8);
          for (const [share, up] of [[1, 0.5], [0.8, 0.8], [0.55, 1]]) into[own.earthStuff].box(0, -0.25, 0, 0.8 * share, 0.25 + high * up, long * (0.75 + share * 0.25), shaded(paint(into, own.earth), 0.08, chance)); // prettier-ignore
        });
      if (chance() < own.cairn) heap(joint, long);
      const kind = kindOf();
      if (kind === 'none') return joint;
      stand(kind, joint, -long / 2, own.high * size, stone, leaning);
      if (chance() < own.foot) stand(kind === 'wound' ? 'pointed' : kind, joint, long / 2, own.high * size * 0.6, stone, leaning);
      return joint;
    }
    function stand(kind, { at, bone }, ahead, high, stone, leaning) {
      const lean = leaning(),
        roll = leaning();
      if (kind === 'cross')
        return inFrame(into, { at: at.clone().multiply(new Matrix4().makeRotationZ(roll).setPosition(0, 0, ahead)), bone }, () => {
          into.stone.box(0, -0.3, 0, 0.16, high * 1.25 + 0.3, 0.13, stone);
          into.stone.box(0, high * 0.78, 0, high * 0.68, 0.15, 0.13, stone);
        });
      if (kind !== 'wound')
        return standingSlab(into, { at, bone, ahead, wide: high * (0.34 + chance() * 0.16), high, thick: 0.09, head: kind, lean, sunk: 0.3, stone, roll }); // prettier-ignore
      inFrame(into, { at: at.clone().multiply(new Matrix4().makeRotationX(-lean).setPosition(0, 0, ahead)), bone }, () => {
        into.stone.box(0, -0.3, 0, 0.17, high + 0.3, 0.13, stone);
        let up = high;
        for (const [reach, tall] of WOUND) {
          into.stone.add(into.shapes.cyl16, stone, new Matrix4().makeScale(reach * 2, tall, reach * 2).setPosition(0, up, 0));
          up += tall * 0.82;
        }
      });
    }
    function heap(joint, long) {
      inFrame(into, joint, () => {
        for (let k = 0; k < 26; k++) {
          const [across, along] = [chance() - 0.5, chance() - 0.5],
            inner = 1 - Math.max(Math.abs(across), Math.abs(along)) * 2,
            size = 0.16 + chance() * 0.22;
          into.stone.box(across * 1.1, inner * 0.45 - 0.05, along * long, size * 1.3, size, size, shaded(stoneOf(into, own.color), own.vary, chance), chance() * 3, chance() * 0.5); // prettier-ignore
        }
      });
    }
  },
);
