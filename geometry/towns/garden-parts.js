/**
 * What grows about a building, as parts of its recipe: a creeper up its wall, weeds along a path, reeds at the water's edge, tubs with small trees and bushes on a roof, fruit
 * trees in tubs on a terrace, beds walled in stone, a clipped hedge, weeds and flowers over a piece of ground. The plants themselves go into the site's `plant`, a list of plants (`createPlantList`, geometry/plants/plant-garden.js) that the
 * world grows with its others; without one the stems, tubs and walls stand alone. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { createPlantList } from 'roamwright/geometry/plants/plant-garden.js';
 * import { climber, clippedHedge, fruitTub, grownPlants, planter, reedClumps, tubPlant, weedTufts } from 'roamwright/geometry/towns/garden-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const plant = createPlantList({ frame: houses.kitFrame });
 * const into = houses.site({ ...houses.kitNew(), plant }, { seed: 2 });
 * climber(into, { wide: 5, high: 6, runners: 9 });
 * weedTufts(into, { ahead: 2, wide: 6, deep: 2, count: 30 });
 * reedClumps(into, { ahead: 3, wide: 6, deep: 1, count: 9 });
 * tubPlant(into, { ahead: 5, row: 4, gap: 1.8 });
 * planter(into, { ahead: 8, wide: 2.3, deep: 5 });
 * fruitTub(into, { ahead: 11, aside: 2, pair: true });
 * clippedHedge(into, { ahead: 13, long: 6 });
 * grownPlants(into, { ahead: 18, wide: 6, round: true, grows: ['nettle', 'sedge'], count: 30 });
 * const orders = plant.orders(); // for the world's plants
 * ```
 *
 * @level part
 * @need ivy up a wall, weeds by a path, reeds by the water, plants in tubs or in walled beds beside a house, a clipped hedge, weeds or flowers over a piece of ground
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { groundUnder, placedPart } from '../builder/placed-part.js';
import { broadened } from '../plants/plant-parts.js';
import { tuftGeometry } from '../plants/plant-tuft.js';
import { AS_GROWN, bedPlant, gardenTree, hedgeAlong, ivyUp, onLeaves } from '../plants/plant-ways.js';
import { TRS, stick } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { woodOf } from './front-parts.js';
import { uprightJoint } from './house-parts.js';
import { shaded, solidsOf, stoneOf, wallMass } from './stonework-parts.js';

const nothing = () => {}; // a site without a list of plants
const plantOf = into => into.plant ?? nothing;

/** A creeper that has climbed a wall: bare stems that wander up it and the leaves on them. It lies on the wall's front, its foot at the joint. */
export const climber = placedPart(
  'climber',
  {
    wide: [4, 0.1, 400, 'm'],
    high: [6, 0.3, 100, 'm'], // the highest of them
    uneven: [0.6, 0, 1], // how much lower the lowest is, a share
    runners: [8, 1, 400],
    lengths: [9, 1, 60], // of stem in each
    thick: [0.044, 0.005, 1, 'm'],
    leafy: [1.05, 0, 10], // how broad its leaves lie, times one plant's own; 0, bare
    stem: [0x6a5a44],
    stuff: ['wood'],
  },
  (into, own) => {
    const { wide, high, uneven, lengths, thick, leafy } = own,
      chance = mulberry32(own.seed),
      stem = paint(into, own.stem);
    inFrame(into, own, () => {
      for (let runner = 0; runner < own.runners; runner++) {
        const reach = high * (1 - uneven * chance()),
          rooted = (chance() - 0.5) * wide;
        if (leafy) ivyUp(plantOf(into), [rooted, 0, 0.02], 0, reach, { wide: leafy });
        for (let i = 0, x = rooted; i < lengths; i++) {
          const next = x + (chance() - 0.5) * 0.2 * wide;
          stick(
            into[own.stuff],
            [x, (reach * i) / lengths, 0.03],
            [next, (reach * (i + 1)) / lengths, 0.03],
            thick,
            stem,
            into.shapes.taper,
          );
          x = next;
        }
      }
    });
    return {};
  },
);

let tuft = null; // one shape for every tuft, made when first asked for
const tuftShape = () => (tuft ??= broadened(tuftGeometry({ detail: 2, shape: { stalks: 2 } })));

/** Weeds and rank grass, `count` tufts strewn over a piece of ground; where it stands `onGround` each finds its own height. */
export const weedTufts = placedPart(
  'weedTufts',
  {
    wide: [4, 0.05, 400, 'm'],
    deep: [2, 0.05, 400, 'm'],
    count: [24, 1, 4000],
    size: [0.9, 0.05, 10, 'm'], // across one of them
    high: [0.6, 0.05, 6, 'm'], // the highest of them
    color: [0x726937],
    vary: [0.28, 0, 1],
    stuff: ['cloth'],
  },
  (into, own) => {
    const { wide, deep, size, high, vary } = own,
      chance = mulberry32(own.seed),
      color = paint(into, own.color),
      under = groundUnder(into, own);
    inFrame(into, own, () => {
      for (let i = 0; i < own.count; i++) {
        const x = (chance() - 0.5) * wide,
          // one after another along the piece, so that no part of it is left bare
          z = ((i + chance()) / own.count - 0.5) * deep,
          tall = high * (0.45 + 0.55 * chance());
        into[own.stuff].add(tuftShape(), shaded(color, vary, chance), TRS(x, under(x, z), z, size, tall, size, chance() * 6));
      }
    });
    return {};
  },
);

/**
 * Reeds at the edge of water, `count` clumps strewn over a piece of its bed, each of stout blades that lean out from its foot. With `water`, the
 * height at which that lies, a clump stands only where the bed is near it, and a pad floats over each whose foot is wet.
 */
export const reedClumps = placedPart(
  'reedClumps',
  {
    wide: [2, 0.05, 400, 'm'],
    deep: [2, 0.05, 400, 'm'],
    count: [4, 1, 4000],
    blades: [5, 1, 60], // in a clump
    high: [1.09, 0.05, 8, 'm'], // the highest of them
    thick: [0.065, 0.005, 1, 'm'],
    lean: [0.29, 0, 2, 'rad'], // from each blade to the next
    sunk: [0.14, 0, 4, 'm'],
    water: [null, -100, 100, 'm'], // over the foot of the building, as its ground is told
    deepest: [0.7, 0, 20, 'm'], // the water one still grows in, and how far up the bank
    bank: [0.4, 0, 20, 'm'],
    color: [0x6e713c],
    dead: [0x8f8546], // the blade in the middle
    pad: [0x66683c],
    vary: [0.23, 0, 1],
    stuff: ['wood'],
  },
  (into, own) => {
    const { wide, deep, blades, high, thick, sunk, vary } = own,
      water = own.water === null ? null : own.water - own.at.elements[13],
      chance = mulberry32(own.seed),
      [color, dead, pad] = [own.color, own.dead, own.pad].map(one => paint(into, one)),
      { cone6 } = into.shapes,
      under = groundUnder(into, own),
      middle = (blades - 1) / 2,
      grows = bed => water === null || (bed >= water - own.deepest && bed <= water + own.bank);
    function clump(x, bed, z) {
      const way = chance() * 6;
      for (let blade = 0; blade < blades; blade++) {
        const tall = high * (0.38 + 0.62 * chance()),
          tone = shaded(blade === Math.floor(middle) ? dead : color, vary, chance);
        into[own.stuff].add(cone6, tone, TRS(x, bed - sunk, z, thick, tall, thick, way + chance(), 0, (blade - middle) * own.lean));
      }
      if (water !== null && bed < water)
        into[own.stuff].add(cone6, pad, TRS(x, water, z, 0.25 + chance() * 0.84, 0.047, 0.22 + chance() * 0.35, way));
    }
    inFrame(into, own, () => {
      for (let i = 0; i < own.count; i++) {
        const x = (chance() - 0.5) * wide,
          z = (chance() - 0.5) * deep,
          bed = under(x, z);
        if (grows(bed)) clump(x, bed, z);
      }
    });
    return {};
  },
);

/** A clay tub with a small tree or a bush in it, by chance. In a row or a grid each stands a little out of line (`stray`). */
export const tubPlant = placedPart(
  'tubPlant',
  {
    wide: [1.21, 0.1, 20, 'm'], // the tub
    high: [0.9, 0.05, 20, 'm'],
    stray: [0.38, 0, 20, 'm'],
    trees: [0.67, 0, 1], // the share that holds a tree
    grows: [2.1, 0.2, 20, 'm'], // how high the tallest trunk is
    bush: [1.05, 0.05, 10, 'm'], // how high what grows in one without a tree is, about
    leaf: [0x586b3d],
    flower: [null], // the color of its blossom, where it has any
    vary: [0.22, 0, 1],
    clay: [0xaa654b],
    wood: [null],
    stuff: ['stone'],
  },
  (into, own) => {
    const { wide, high, stray, grows, bush, flower } = own,
      chance = mulberry32(own.seed),
      plant = plantOf(into),
      bark = woodOf(into, own.wood),
      { taper } = into.shapes,
      x = (chance() - 0.5) * 2 * stray,
      z = (chance() - 0.5) * 2 * stray,
      leaf = shaded(paint(into, own.leaf), own.vary, chance);
    inFrame(into, own, () => {
      into[own.stuff].add(taper, paint(into, own.clay), TRS(x, 0, z, wide, high, wide));
      if (chance() < own.trees)
        gardenTree(plant, (matrix, shade) => into.wood.add(taper, dim(bark, shade), matrix), [x, high * 0.89, z], {
          trunk: grows * (0.35 + 0.65 * chance()),
          crown: wide * (0.9 + 0.5 * chance()),
          leaf,
          rng: chance,
        });
      else
        bedPlant(plant, [x, high * 0.89, z], {
          leaf,
          ...(flower !== null && { flower: paint(into, flower) }),
          wide: wide * (0.9 + 0.4 * chance()),
          tall: bush * (2 / 3 + (2 / 3) * chance()),
          turn: chance() * 6,
        });
    });
    return {};
  },
);

/** A bed walled in stone, with its coping, its soil and two lines of bushes along it. Its joint: `top`; what stops a walker is its coping. */
export const planter = placedPart(
  'planter',
  {
    wide: [2.3, 0.3, 100, 'm'],
    deep: [5, 0.3, 400, 'm'],
    high: [0.65, 0.05, 10, 'm'], // to its coping
    sunk: [0.3, 0, 20, 'm'],
    coping: [0.2, 0.02, 4, 'm'],
    wall: [null],
    stone: [null],
    soil: [0x5e4535],
    leaf: [0x5a6538],
    vary: [0.23, 0, 1],
    tall: [1.3, 0.1, 10, 'm'], // the tallest bush
    apart: [1, 0.2, 20, 'm'], // from one to the next along it
    stuff: ['wall'],
  },
  (into, own) => {
    const { wide, deep, high, coping, tall, apart } = own,
      chance = mulberry32(own.seed),
      plant = plantOf(into),
      leaf = paint(into, own.leaf),
      out = 0.1,
      many = Math.max(1, Math.floor(deep / apart)),
      { at, bone, sunk, wall, stuff } = own;
    const { solids } = wallMass(into, {
      ...{ at, bone, wide, deep, high, sunk, stuff },
      ...(wall !== null && { wall }),
      bands: [[high - 0.02, coping, out, own.stone === null ? stoneOf(into, null) : own.stone]],
      solid: out,
    });
    inFrame(into, own, () => {
      into.stone.add(into.shapes.boxF, paint(into, own.soil), TRS(0, high + coping - 0.02, 0, wide - 0.25, 0.05, deep - 0.17));
      for (let i = 0; i < many; i++)
        for (const side of [-1, 1])
          plant(
            'bush',
            shaded(leaf, own.vary, chance),
            TRS(
              side * wide * 0.18,
              high + coping - 0.04,
              (i - (many - 1) / 2) * apart,
              1.05,
              tall * (0.6 + 0.4 * chance()),
              1.05,
              chance() * 6,
            ),
          );
    });
    return { top: uprightJoint(own, [0, high + coping, 0], { wide, deep }), solids };
  },
);

/** A small tree grown in a square tub, as an orangery sets out on a terrace in summer, with its fruit hanging among the leaves. */
export const fruitTub = placedPart(
  'fruitTub',
  {
    wide: [0.8, 0.1, 20, 'm'], // the tub
    high: [0.68, 0.05, 20, 'm'], // to the top of its rim
    trunk: [0.95, 0.1, 20, 'm'],
    crown: [0.82, 0.1, 20, 'm'],
    leaf: [0x3e6030],
    fruit: [0xd8822a], // null, none
    count: [7, 0, 400], // of them
    size: [0.1, 0.01, 2, 'm'], // one
    vary: [0.08, 0, 1],
    tub: [0xb88a62],
    rim: [null], // null, the house's trimmings
    bark: [0x5a4632],
    stuff: ['stone'],
    solid: [true],
  },
  (into, own) => {
    const { wide, high, trunk, crown, count, size, vary } = own,
      chance = mulberry32(own.seed),
      builder = into[own.stuff],
      bark = paint(into, own.bark),
      lip = 0.06;
    inFrame(into, own, () => {
      builder.box(0, 0, 0, wide, high - lip, wide, shaded(paint(into, own.tub), vary, chance));
      builder.box(0, high - lip, 0, wide + 0.08, lip, wide + 0.08, stoneOf(into, own.rim));
      const heads = gardenTree(plantOf(into), (matrix, shade) => into.wood.add(into.shapes.taper, dim(bark, shade), matrix), [0, high, 0], {
        trunk,
        crown,
        leaf: shaded(paint(into, own.leaf), vary, chance),
        rng: chance,
      });
      if (own.fruit === null) return;
      for (let i = 0; i < count; i++) {
        // each on the outside of one of the crown's heads of leaves, most of them where the light is
        const place = onLeaves(heads[i % heads.length], (chance() + chance() - 1) * 1.3, 0.2 + 0.4 * chance());
        into.cloth.add(into.shapes.sph, shaded(paint(into, own.fruit), vary, chance), TRS(...place, size, size, size));
      }
    });
    return { solids: solidsOf(own, wide + 0.2, wide + 0.2, { round: true }) };
  },
);

/** A clipped hedge along x, its middle on the joint. Its plants lie on the ground under them where it stands `onGround`. */
export const clippedHedge = placedPart(
  'clippedHedge',
  {
    long: [4, 0.3, 2000, 'm'],
    deep: [0.62, 0.1, 10, 'm'],
    high: [0.6, 0.1, 10, 'm'],
    leaves: [[0x2f4a2a, 0x36532e, 0x2b4527]], // its tones, one after another along it
    bed: [0, 0, 4, 'm'], // how high a kerb of stone it grows in, 0 for none
    stone: [null],
    solid: [false],
  },
  (into, own) => {
    const { long, deep, high, bed } = own,
      ground = groundUnder(into, own);
    inFrame(into, own, () => {
      if (bed) into.stone.box(0, 0, 0, long + 0.12, bed, deep + 0.12, stoneOf(into, own.stone));
      hedgeAlong(plantOf(into), [-long / 2, 0], [long / 2, 0], {
        ground: (x, z) => bed + ground(x, z),
        tones: own.leaves.map(leaf => paint(into, leaf)),
        wide: deep,
        tall: high,
      });
    });
    return { solids: solidsOf(own, long, deep) };
  },
);

/**
 * Small plants that grow about a building: weeds in a broken court, dry sedge round a tower, a bed of flowers, bushes in fruit. They stand anywhere on a piece
 * of ground, or in a ring round what stands in its middle, no two of one size, and go into the site's `plant`.
 */
export const grownPlants = placedPart(
  'grownPlants',
  {
    grows: [['bush']], // the plants by their names in the world's list, chance taking one
    wide: [4, 0, 400, 'm'], // the piece of ground; 0, all on the joint
    deep: [null, 0, 400, 'm'], // null, as `wide`
    round: [false], // it is round, or an oval
    inner: [0, 0, 0.99], // the share of its breadth, from the middle, where nothing grows
    count: [12, 1, 4000],
    size: [0.6, 0.02, 20, 'm'], // the largest
    least: [0.5, 0.02, 1], // the smallest, a share of that
    tall: [1, 0.05, 10], // how high beside its breadth
    leaf: [null], // a colour, or a list for chance to take from; null, as the plant grows
    flowers: [null], // likewise, of a bush that blossoms; null, none does
    flowering: [0.5, 0, 1], // the share of them in flower
    fruit: [null], // the colours of the fruit that hangs in each; null, none does
    fruits: [7, 0, 200], // of it, in each
    berry: [0.09, 0.005, 1, 'm'], // across one
    vary: [0.15, 0, 1],
  },
  (into, own) => {
    const { grows, wide, round, inner, size, least, vary } = own,
      deep = own.deep ?? wide,
      chance = mulberry32(own.seed),
      plant = plantOf(into),
      under = groundUnder(into, own),
      any = told => shaded(paint(into, [told].flat()[Math.floor(chance() * [told].flat().length)]), vary, chance);
    inFrame(into, own, () => {
      for (let i = 0; i < own.count; i++) {
        const angle = chance() * Math.PI * 2,
          out = Math.sqrt(inner * inner + (1 - inner * inner) * chance()) / 2,
          x = (round ? Math.sin(angle) * out : chance() - 0.5) * wide,
          z = (round ? Math.cos(angle) * out : chance() - 0.5) * deep,
          across = size * (least + (1 - least) * chance()),
          name = grows[Math.floor(chance() * grows.length)],
          matrix = TRS(x, under(x, z) - 0.02, z, across, across * own.tall * (0.85 + 0.3 * chance()), across, chance() * 6);
        plant(name, own.leaf === null ? AS_GROWN : any(own.leaf), matrix);
        if (own.flowers !== null && chance() < own.flowering) plant('blossom', any(own.flowers), matrix);
        for (let k = 0; own.fruit !== null && k < own.fruits; k++) {
          const [round, off] = [chance() * Math.PI * 2, across * (0.28 + 0.16 * chance())],
            up = across * own.tall * (0.25 + 0.5 * chance());
          into.cloth.add(into.shapes.sph, any(own.fruit), TRS(x + Math.sin(round) * off, under(x, z) + up, z + Math.cos(round) * off, own.berry, own.berry, own.berry)); // prettier-ignore
        }
      }
    });
    return {};
  },
);
