/**
 * The yard of a house in an old town, whole: its wall of stones or fence of boards, a path trodden to the door, and what the people of the house
 * have in it: a well, a vine on a trellis, a bed of greens, washing on a line, firewood with its block, a lean-to, jars and baskets, hens, and
 * the places of its trees. Tell it what it holds, or let chance take it by how `likely` each is. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { houseYard } from 'roamwright/geometry/towns/house-yard.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * const { trees } = houseYard(into, { wide: 9, deep: 8, seed: 5 }); // joints: plant what you like there
 * houseYard(into, { aside: 14, wide: 12, deep: 7, bound: 'boards', holds: ['bed', 'bed', 'bed', 'tree', 'hens'] }); // a kitchen garden
 * // its greens and its vine stand only on a site with a list of plants: `createWorldGarden`
 * houseYard(into, { aside: 30, wide: 7, deep: 7, bound: 'none', holds: ['well', 'washing', 'store'] }); // a common yard
 * ```
 *
 * @level whole
 * @need a yard behind a house with a well, a vine, washing, a vegetable bed, firewood and hens
 * @cost some 1,500 triangles near by without its plants; with `detail: 1` a fifth
 * @module
 */
import { Vector3 } from 'three';
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { planeThrough } from '../../math/plane/slopes.js';
import { assembleFitted, inFrame } from '../builder/assemble.js';
import { groundUnder, placedPart } from '../builder/placed-part.js';
import { TRS } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { standingBlock } from '../ground/standing-ground.js';
import { steppedLengths } from '../ground/stepped-lengths.js';
import { tilledBed } from '../land/tilled-bed.js';
import { THINGS } from '../props/thing-kinds.js';
import { pergola } from './arbour-parts.js';
import { woodOf } from './front-parts.js';
import { grownPlants } from './garden-parts.js';
import { LAP } from './fort-parts.js';
import { uprightJoint } from './house-parts.js';
import { shaded, stoneOf } from './stonework-parts.js';
import { laidGround, yardBird } from './yard-parts.js';

/** How likely each thing is in a yard that is not told what it holds, and more than one of it where the number passes 1. */
export const YARD_LIKELY = Object.freeze({
  tree: 1.1,
  bed: 0.9,
  washing: 0.45,
  vine: 0.4,
  wood: 0.4,
  shed: 0.35,
  store: 0.5,
  hens: 0.3,
  well: 0.16,
});

const SPOT = 2.6, // metres of ground each thing has
  LEAN = 0.24, // radians, how its shed's roof falls to the front
  BOARD = 0.24, // metres, the breadth of a board of its fence
  HEN = { long: 0.42, color: 0x8a5a34, neck: 0x6e4428, head: 0x7a3a2a, wing: 0x7d5230 },
  HEN_NECKS = [HEN.neck, 0x9a8f80, 0x2c2622], // each has one of these
  POSTS = 2.2, // metres of fence or wall that step down together
  THICK = 0.42; // metres, its wall of stones

// All under a roof that leans to the front: `middle`, how high its tiles are over the middle of the joint.
function underLeanTo(joint, middle) {
  const { wide, deep } = joint,
    fall = (deep / 2) * Math.tan(LEAN),
    corner = (x, y, z) => new Vector3(x, y, z).applyMatrix4(joint.at).toArray(),
    slope = planeThrough(
      corner(-wide / 2, middle + fall, -deep / 2),
      corner(wide / 2, middle + fall, -deep / 2),
      corner(0, middle - fall, deep / 2),
    );
  const { points, y0, y1 } = standingBlock(joint, [-0.2, middle - fall]);
  return { points, y0, y1, over: [{ points, y0: y1 - 0.01, slopes: [slope] }] };
}

/** The yard, the middle of its ground on the joint, its house to the front. Joints: `trees`, one for each tree that may stand in it; and `solids`. `roofs`: its sheds as they stop who flies, for `addHouses` (motion/solids/house-solids.js). */
export const houseYard = placedPart(
  'houseYard',
  {
    wide: [8, 2, 80, 'm'], // along its house
    deep: [7, 2, 80, 'm'],
    holds: [null], // a list of what is in it, by the names of `YARD_LIKELY`; null, by chance
    likely: [YARD_LIKELY],
    bound: ['stones'], // or 'boards', 'none'
    high: [1.7, 0.3, 6, 'm'], // of its wall
    front: [false], // it is walled to the front too, with a way in: a plot by itself on its lane
    stone: [null],
    wood: [null],
    soil: [0x5c4a34],
    crops: [['cabbage', 'onion', 'bean', 'gourd']], // what grows in its beds, by the names of `PLANT_NAMES`
    path: [1.5, 0, 20, 'm'], // how broad the earth is trodden to the door; 0, not at all
    trodden: [0x8d7b5f],
    roof: [0x8f6049], // of its lean-to
    solid: [true],
  },
  (into, own) => {
    const { wide, deep, seed, detail, bone } = own,
      isPlain = detail >= 1,
      chance = mulberry32(seed * 31 + 7),
      under = groundUnder(into, own),
      solids = [],
      roofs = [],
      trees = [],
      wood = woodOf(into, own.wood),
      joint = (x, z, turn = 0, more = {}) => uprightJoint(own, [x, under(x, z), z], more, turn),
      told = (x, z, turn = 0) => ({ at: joint(x, z, turn).at, bone, seed: seed + Math.round(x * 7 + z * 13), detail }),
      gather = made => solids.push(...(made?.solids ?? [])),
      stand = (thing, x, z, turn = 0, words = {}) =>
        assembleFitted(into, THINGS[thing].recipe, { ...THINGS[thing].usual, ...words, ...told(x, z, turn), detail: Math.max(1, detail) }),
      building = {
        tree: (x, z) => trees.push(joint(x, z)),
        well(x, z) {
          stand('well', x, z, chance() * 3);
          solids.push(joint(x, z, 0, { wide: 1.9, deep: 1.9, round: true }));
        },
        vine: (x, z) =>
          gather(pergola(into, { ...told(x, z, Math.PI / 2), long: SPOT * 1.1, wide: SPOT * 0.8, high: 2.3, thick: 0.1, laths: 0.5, apart: 1.6, wood: own.wood, covers: 'grapevine', climbs: 'grapevine', overgrown: isPlain ? 0.5 : 1, solid: own.solid })), // prettier-ignore
        washing: (x, z) => stand('clothesline', x, z, (chance() - 0.5) * 0.7, { long: SPOT }),
        wood(x, z) {
          stand('woodpile', x - 0.6, z, 0.1);
          if (!isPlain) stand('choppingBlock', x + 0.8, z + 0.4);
        },
        store(x, z) {
          for (const [thing, aside, ahead] of [
            ['barrel', -0.8, -0.5],
            ['jars', 0.1, -0.6],
            ['basket', 0.6, 0.3],
            ['handledCrate', -0.4, 0.5],
          ])
            // prettier-ignore
            if (chance() < 0.75) stand(thing, x + aside, z + ahead, chance() * 2);
        },
        hens(x, z) {
          if (isPlain) return;
          for (let i = 0; i < 4; i++)
            yardBird(into, { ...told(x + (chance() - 0.5) * 2.2, z + (chance() - 0.5) * 2.2, chance() * 6), ...HEN, neck: pickR(chance, HEN_NECKS) }); // prettier-ignore
        },
        bed(x, z) {
          const [broad, long] = [SPOT * 0.86, SPOT * 0.86],
            rows = 4;
          inFrame(into, own, () => {
            if (isPlain) into.cloth.box(x, under(x, z) - 0.1, z, broad, 0.16, long, paint(into, own.soil));
            else tilledBed(into.cloth, { x, z, wide: broad, deep: long, ground: under, rows, high: 0.07, lift: 0.03, bend: 0.04, soil: own.soil, planted: own.soil }); // prettier-ignore
          });
          const grows = [pickR(chance, own.crops)];
          for (let i = 0; i < rows; i++)
            grownPlants(into, { ...told(x + ((i + 0.3) / rows - 0.5) * broad, z), onGround: true, wide: 0.1, deep: long * 0.9, grows, count: isPlain ? 3 : 6, size: 1.1, least: 0.8 }); // prettier-ignore
        },
        shed(x, z) {
          const [broad, long, high] = [SPOT * 0.9, SPOT * 0.62, 1.9],
            tile = paint(into, own.roof);
          inFrame(into, own, () => {
            const foot = under(x, z) - 0.2,
              back = z - long * 0.4;
            into.wood.box(x, foot, back, broad, high + 0.35, 0.07, shaded(wood, 0.2, chance));
            for (const side of [-1, 1])
              into.wood.box(x + (side * broad) / 2, foot, z - 0.1, 0.07, high, long * 0.7, shaded(wood, 0.2, chance));
            into.roof.add(into.shapes.box, tile, TRS(x, foot + high + 0.12, z, broad + 0.4, 0.09, long * 1.15, 0, LEAN));
          });
          solids.push(joint(x, z, 0, { wide: broad, deep: long }));
          roofs.push(underLeanTo(joint(x, z, 0, { wide: broad + 0.4, deep: long * 1.15 * Math.cos(LEAN) }), high - 0.03));
        },
      };

    bounds();
    if (own.path) laidGround(into, { ...told(0, deep * 0.12), wide: own.path, deep: deep * 0.75, color: own.trodden, onGround: true, out: 0.02, sides: isPlain ? 8 : 20 }); // prettier-ignore
    const spots = spotsOf(),
      held = own.holds ?? byChance();
    const wrong = held.find(name => !Object.hasOwn(building, name));
    if (wrong) throw new Error(`houseYard: there is no "${wrong}": it holds ${Object.keys(building).join(', ')}`);
    held.slice(0, spots.length).forEach((name, i) => building[name](...spots[i]));
    return { trees, solids, roofs };

    // where things may stand: the wall's side first, the way to the door kept free
    function spotsOf() {
      const [across, along] = [wide, deep].map(length => Math.max(1, Math.floor((length - 0.9) / SPOT))),
        all = [];
      for (let row = 0; row < along; row++)
        for (let i = 0; i < across; i++) {
          const x = ((i + 0.5) / across - 0.5) * (wide - 0.9),
            z = ((row + 0.5) / along - 0.5) * (deep - 0.9);
          if (row > 0 && Math.abs(x) < 1 && across > 1) continue;
          all.push([x + (chance() - 0.5) * 0.3, z, chance()]);
        }
      return all.sort((a, b) => a[2] - b[2]);
    }
    function byChance() {
      const names = Object.entries(own.likely).flatMap(([name, often]) =>
        Array.from({ length: Math.ceil(often) }, (_, i) => (chance() < often - i ? name : null)),
      );
      return names.filter(Boolean).sort(() => chance() - 0.5);
    }
    function bounds() {
      if (own.bound === 'none') return;
      const [x, z] = [wide / 2, deep / 2],
        line = [[-x, z], [-x, -z], [x, -z], [x, z]], // prettier-ignore
        lines = own.front ? [[[-0.7, z], ...line], [[x, z], [0.7, z]]] : [line]; // prettier-ignore
      for (const points of lines) {
        if (own.bound === 'boards') boards(points);
        else stones(points);
      }
    }
    // a wall of rubble in lengths that step with the ground, its head laid with flat stones
    function stones(points) {
      const stone = stoneOf(into, own.stone);
      for (let i = 1; i < points.length; i++)
        for (const { x, z, turn, long } of steppedLengths(points[i - 1], points[i], isPlain ? 5 : POSTS)) {
          const foot = under(x, z),
            high = own.high * (0.94 + 0.1 * chance());
          inFrame(into, own, () => {
            into.rubble.box(x, foot - 0.5, z, long + LAP, high + 0.5, THICK, shaded(stone, 0.1, chance), turn);
            if (isPlain) return;
            const caps = Math.max(1, Math.round(long / 0.46));
            for (let k = 0; k < caps; k++) {
              const along = ((k + 0.5) / caps - 0.5) * long;
              into.rubble.box(x + Math.cos(turn) * along, foot + high - 0.02, z - Math.sin(turn) * along, (long / caps) * 0.97, 0.07 + 0.06 * chance(), THICK * (1.12 + 0.2 * chance()), shaded(stone, 0.2, chance), turn + (chance() - 0.5) * 0.12); // prettier-ignore
            }
          });
          if (own.solid) solids.push(joint(x, z, turn, { wide: long, deep: THICK }));
        }
    }
    function boards(points) {
      for (let i = 1; i < points.length; i++) {
        const [[ax, az], [bx, bz]] = [points[i - 1], points[i]],
          long = Math.hypot(bx - ax, bz - az),
          turn = Math.atan2(az - bz, bx - ax),
          many = Math.max(1, Math.round(long / (isPlain ? POSTS : BOARD))),
          at = share => [ax + (bx - ax) * share, az + (bz - az) * share];
        inFrame(into, own, () => {
          for (let k = 0; k < many; k++) {
            const [px, pz] = at((k + 0.5) / many),
              tall = own.high * (isPlain ? 1 : 0.9 + 0.14 * chance());
            into.wood.box(px, under(px, pz) - 0.15, pz, (long / many) * 0.95, tall + 0.15, 0.045, shaded(wood, 0.24, chance), turn);
          }
        });
        const [mx, mz] = at(0.5);
        if (own.solid) solids.push(joint(mx, mz, turn, { wide: long, deep: 0.2 }));
      }
    }
  },
);
