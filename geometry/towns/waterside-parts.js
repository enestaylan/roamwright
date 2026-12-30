/**
 * The stonework along a harbour or a river in a town, as parts: a quay's front with its coping and fenders, a jetty with mooring posts, a bank
 * built up in brick with a walk of planks on piles before it, a bridge of one flat
 * arch or on piers. Each has its joint on what people walk on and goes down from there into the water,
 * its front to +z, and is built into a house's site (`houseKit.site`). A whole harbour from a line of data is `createHarbourKit`
 * (harbour-kit.js). Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { embankment, flatBridge, pierBridge, quayFront, stoneJetty } from 'roamwright/geometry/towns/waterside-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 4 });
 * quayFront(into, { long: 60, open: [[26, 34]] }); // no facing where the jetty meets it
 * stoneJetty(into, { long: 40, wide: 7 });
 * flatBridge(into, { aside: -55, ahead: 14, turn: Math.PI / 2, long: 28, span: 20 });
 * pierBridge(into, { aside: 40, up: 6, long: 30, climbs: 1.5, piers: [-6, 6] }); // over a dry moat
 * embankment(into, { line: [[-60, 0], [-50, 1], [-40, 0], [-30, 0]] });
 * ```
 *
 * @level part
 * @need a quay, a stone jetty with bollards, a river bank with a walk on piles, a town's stone bridge, a bridge on piers over a moat
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { groundUnder, placedPart } from '../builder/placed-part.js';
import { TRS } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { buildSegmentalBridge } from './bridge-masonry.js';
import { woodOf } from './front-parts.js';
import { uprightJoint } from './house-parts.js';
import { buildFlagstones } from './ruins-masonry.js';
import { shaded, stoneOf } from './stonework-parts.js';

const DAMP = 0x59564c, // stone that the water reaches
  MOUTH = 0x292521, // the inside of a drain
  SEAM = 0.015, // metres between two blocks
  DEEP = 5; // metres a pier goes down where the site does not say how the ground runs

/**
 * The front of a quay along x, its upper edge at the joint and the water ahead of it: blocks of facing before a core, a coping, and timbers down
 * its face for the ships to lie against.
 */
export const quayFront = placedPart(
  'quayFront',
  {
    long: [24, 1, 4000, 'm'],
    down: [7, 0.3, 200, 'm'], // how far its core goes down
    thick: [1.7, 0.2, 40, 'm'],
    block: [2, 0.2, 20, 'm'], // how long each block is
    faced: [2.4, 0, 100, 'm'], // how far down the facing goes
    coping: [0.28, 0.02, 4, 'm'],
    copingDeep: [0.85, 0.1, 10, 'm'],
    out: [0.04, 0, 2, 'm'], // how far coping and facing stand out over the water
    fender: [6, 0, 400, 'blocks'], // from one of the timbers to the next, 0 for none
    fenderDown: [3.4, 0.2, 60, 'm'], // how long they are
    open: [null], // a list of `[from, to]`, metres from its left end: a jetty meets it there, and it has no facing
    stone: [0x80786b], // the coping
    face: [DAMP],
    core: [DAMP],
    wood: [null],
    vary: [0.12, 0, 1],
    stuff: ['stone'],
    solid: [false],
  },
  (into, own) => {
    const { long, down, thick, faced, coping, copingDeep, out, fender, vary } = own,
      chance = mulberry32(own.seed),
      [stone, face, core] = [own.stone, own.face, own.core].map(told => stoneOf(into, told)),
      wood = woodOf(into, own.wood),
      builder = into[own.stuff],
      count = Math.max(1, Math.round(long / own.block)),
      each = long / count;
    inFrame(into, own, () => {
      builder.box(0, -down, -thick / 2, long, down - 0.02, thick, core);
      for (let i = 0; i < count; i++) {
        const along = (i + 0.5) * each,
          x = along - long / 2;
        builder.box(x, 0.02 - coping, out - copingDeep / 2, each - SEAM, coping, copingDeep, shaded(stone, vary, chance));
        if (own.open?.some(([from, to]) => along > from && along < to)) continue;
        if (faced) builder.box(x, -faced, out - 0.29, each - SEAM, faced - coping + 0.02, 0.58, shaded(face, vary, chance));
        if (fender && i % fender === 0)
          into.wood.box(x, 0.12 - own.fenderDown, 0.14, 0.3, own.fenderDown, 0.36, shaded(wood, vary, chance));
      }
    });
    return {
      edge: uprightJoint(own, [0, 0, out], { wide: long }),
      solids: own.solid ? [uprightJoint(own, [0, 0, -thick / 2], { wide: long, deep: thick })] : [],
    };
  },
);

/** A post of stone that ships are made fast to, its head wider than its shaft. */
export const bollard = placedPart(
  'bollard',
  { wide: [0.64, 0.05, 6, 'm'], high: [0.81, 0.1, 8, 'm'], stone: [0x5b5752], headStone: [0x47433c], stuff: ['stone'], solid: [true] },
  (into, own) => {
    const { wide, high } = own,
      head = high * 0.15,
      over = wide * 1.33,
      { cyl16 } = into.shapes;
    inFrame(into, own, () => {
      into[own.stuff].add(cyl16, stoneOf(into, own.stone), TRS(0, 0, 0, wide, high - head * 0.5, wide));
      into[own.stuff].add(cyl16, paint(into, own.headStone), TRS(0, high - head, 0, over, head, over));
    });
    return {
      top: uprightJoint(own, [0, high, 0]),
      solids: own.solid ? [uprightJoint(own, [0, 0, 0], { wide: over, deep: over, round: true })] : [],
    };
  },
);

/** A jetty of stone out into the water from the joint: a core, its edge in blocks under a coping, flags to walk on and bollards along both sides. */
export const stoneJetty = placedPart(
  'stoneJetty',
  {
    long: [40, 1, 2000, 'm'], // out over the water
    wide: [8, 1, 200, 'm'],
    down: [10, 0.3, 200, 'm'],
    flag: [1.8, 0.1, 20, 'm'], // one flag's side
    block: [2, 0.2, 20, 'm'],
    faced: [3, 0.3, 100, 'm'], // how far down the blocks of its edge go
    first: [6, 0, 400, 'm'], // from the shore to the first bollards
    apart: [10, 0, 400, 'm'], // from one to the next, 0 for none
    stone: [0x80786b], // its flags
    copingStone: [0xa49a88],
    face: [DAMP],
    core: [DAMP],
    vary: [0.1, 0, 1],
    stuff: ['stone'],
  },
  (into, own) => {
    const { long, wide, down, faced, first, apart, vary } = own,
      chance = mulberry32(own.seed),
      [stone, coping, face, core] = [own.stone, own.copingStone, own.face, own.core].map(told => stoneOf(into, told)),
      builder = into[own.stuff],
      count = Math.max(1, Math.round(long / own.block)),
      each = long / count,
      edge = wide / 2 - 0.22,
      solids = [];
    inFrame(into, own, () => {
      builder.box(0, -down, long / 2, wide - 0.28, down - 0.1, long, core);
      buildFlagstones(builder, { x0: -wide / 2, z0: 0, x1: wide / 2, z1: long, size: own.flag, seed: own.seed, color: () => stone });
      for (const side of [-1, 1])
        for (let i = 0; i < count; i++) {
          const z = (i + 0.5) * each;
          builder.box(side * edge, -faced, z, 0.51, faced - 0.15, each - SEAM, shaded(face, vary, chance));
          builder.box(side * edge, -0.17, z, 0.52, 0.2, each - SEAM, shaded(coping, vary, chance));
        }
    });
    if (apart)
      for (let z = first; z < long; z += apart)
        for (const side of [-1, 1])
          solids.push(...bollard(into, { at: uprightJoint(own, [side * (edge - 0.27), 0, z]).at, seed: own.seed }).solids);
    return { head: uprightJoint(own, [0, 0, long], { wide }), solids };
  },
);

/**
 * A bank built up along a line: a wall of brick, and before it a walk of planks on piles with its beam, over a shelf of earth or mud. The joint is
 * on the walk's level and `line` is where the wall's middle runs. `water` is the way to the water, by which all of it is laid out, so
 * that what is before the wall lies over ground that is told by one of the two ways, x or z.
 */
export const embankment = placedPart(
  'embankment',
  {
    line: [
      [
        [-10, 0],
        [0, 0],
        [10, 0],
      ],
    ], // `[x, z]` metres from the joint, a piece of wall and a pile from each to the next
    water: [[0, 1]],
    thick: [1.18, 0.1, 20, 'm'], // the wall
    down: [4.4, 0.3, 200, 'm'],
    walk: [4, 0, 60, 'm'], // how wide the walk is, 0 for none
    plank: [0.32, 0.02, 4, 'm'],
    piles: [6.4, 0.3, 200, 'm'], // how far down they go
    shelf: [null], // `(piece, middle) => metres` the shelf's face lies over the joint, null where there is none; null for no shelf at all
    shelfWide: [3.6, 0.2, 60, 'm'],
    but: [null], // `(piece, middle) => boolean`: where there is no walk, for a bridge or a stair
    drain: [0, 0, 400, 'pieces'], // from one to the next, broken bricks on the shelf before each; 0 for none
    drainUp: [-1.5, -100, 10, 'm'],
    brick: [0x794f41],
    earth: [0x61513e],
    wood: [0x72614c],
    beamWood: [0x493932],
    vary: [0.12, 0, 1],
  },
  (into, own) => {
    const { line, thick, down, walk, plank, piles, shelfWide, drain, vary } = own,
      [wx, wz] = own.water,
      chance = mulberry32(own.seed),
      [brick, earth, wood, beam] = [own.brick, own.earth, own.wood, own.beamWood].map(told => paint(into, told)),
      { stone, wood: timber } = into,
      face = thick / 2,
      shelfAt = walk ? walk + 1.2 : face + shelfWide / 2; // from the wall's middle, as all that follows
    inFrame(into, own, () => {
      for (let i = 1; i < line.length; i++) {
        const [ax, az] = line[i - 1],
          [bx, bz] = line[i],
          middle = [(ax + bx) / 2, (az + bz) / 2],
          run = Math.hypot(bx - ax, bz - az),
          angle = Math.atan2(az - bz, bx - ax),
          at = off => [middle[0] + wx * off, middle[1] + wz * off],
          lay = (builder, off, up, high, deep, color, more = 0.12) => {
            const [x, z] = at(off);
            // lengths go into each other at a bend, and each has its own tone: every other one is a hair larger
            const larger = (i % 2) * 0.01;
            builder.box(x, up, z, run + more, high + larger, deep + 2 * larger, color, angle);
          };
        lay(stone, 0, -down, down - 0.04, thick, shaded(brick, vary, chance));
        if (own.but?.(i - 1, middle)) continue;
        const level = own.shelf?.(i - 1, middle) ?? null;
        if (level !== null) lay(stone, shelfAt, -down, down + level, shelfWide, shaded(earth, vary, chance));
        if (drain && (i - 1) % drain === 0) {
          const [x, z] = at(face + 0.07);
          stone.box(x, own.drainUp, z, 1.1, 0.72, 0.31, paint(into, MOUTH), angle);
          for (let k = 0; k < 4 && level !== null; k++) {
            const [u, v] = at(shelfAt - 0.7 + 1.5 * chance());
            stone.box(u + 1.8 * (chance() - 0.5), level - 0.04, v, 0.36, 0.2, 0.17, shaded(brick, 0.18, chance), chance() * 3);
          }
        }
        if (!walk) continue;
        lay(timber, walk / 2 - 0.5, -plank, plank, walk + 0.04, shaded(wood, vary, chance), 0.06);
        lay(timber, walk - face, -plank * 1.5, plank * 1.6, 0.22, beam);
        const [x, z] = at(walk - 0.9);
        timber.add(into.shapes.cyl6, shaded(beam, vary, chance), TRS(x, -piles, z, 0.36, piles + 0.24, 0.36));
      }
    });
    return {};
  },
);

/** A bridge of stone along x with one flat arch, a wall on either side of its roadway and wings at its ends. The joint is on the middle of the roadway. */
export const flatBridge = placedPart(
  'flatBridge',
  {
    long: [24, 4, 200, 'm'],
    wide: [7.6, 1, 60, 'm'], // the roadway
    span: [17, 1, 190, 'm'], // the arch's
    rise: [1.4, 0.2, 60, 'm'],
    deck: [0.34, 0.05, 4, 'm'], // how thick the roadway is
    over: [0.32, 0.05, 20, 'm'], // the stone between it and the arch's crown
    bank: [0, -40, 60, 'm'], // how far the ground at its ends lies under the roadway
    stone: [0x80786b],
    vary: [0.12, 0, 1],
    stuff: ['stone'],
    solid: [true],
  },
  (into, own) => {
    const walls = [];
    inFrame(into, own, () =>
      buildSegmentalBridge(
        into[own.stuff],
        { x: 0, z: 0, y: 0, w: own.wide / 2, len: own.long },
        {
          random: mulberry32(own.seed),
          archSpan: own.span,
          rise: own.rise,
          deckThickness: own.deck,
          crownClearance: own.over,
          ground: () => -own.bank,
          tagGround: false,
          stoneColor: own.stone,
          stoneJitter: own.vary,
          addCollider: (x, z, halfWide, halfDeep) => walls.push(uprightJoint(own, [x, 0, z], { wide: halfWide * 2, deep: halfDeep * 2 })),
        },
      ),
    );
    return { solids: own.solid ? walls : [] };
  },
);

/**
 * A slim bridge of stone on piers, along its joint's front as `plankBridge` lies, the middle of its roadway at the joint: level, or climbing from one bank
 * to the other. It is laid length by length, with a parapet on either side, and its piers go down to whatever the ground does under it. Joints: `ends`,
 * the front one first, `solids`, its parapets, and `treads`.
 */
export const pierBridge = placedPart(
  'pierBridge',
  {
    wide: [5.5, 0.6, 60, 'm'], // parapets and all
    long: [24, 2, 400, 'm'],
    climbs: [0, -60, 60, 'm'], // how much higher its front end is than its back
    deck: [1.1, 0.1, 10, 'm'], // how thick the roadway is
    piece: [2.6, 0.3, 40, 'm'], // each length of it, about
    parapet: [1.05, 0, 6, 'm'], // how high; 0 for none
    parapetThick: [0.5, 0.05, 4, 'm'],
    piers: [[-4, 4]], // where each stands, metres ahead of the middle
    pier: [2.2, 0.2, 30, 'm'], // how thick one is along the way
    pierIn: [0.3, 0, 10, 'm'], // how far it stands in from the sides
    sunk: [0.5, 0, 40, 'm'], // how far down it goes under the ground
    stone: [0x80786b],
    vary: [0.08, 0, 1],
    stuff: ['stone'],
    solid: [true],
  },
  (into, own) => {
    const { wide, long, climbs, deck, parapet, parapetThick, pier, pierIn, sunk, vary } = own,
      chance = mulberry32(own.seed),
      stone = stoneOf(into, own.stone),
      tone = () => shaded(stone, vary, chance),
      grade = climbs / long,
      count = Math.max(1, Math.round(long / own.piece)),
      each = long / count,
      edge = (wide - parapetThick) / 2,
      groundAt = into.groundAt ? groundUnder(into, { at: own.at ?? new Matrix4(), onGround: true }) : () => -DEEP;
    inFrame(into, own, () => {
      const lay = (x, up, z, across, high) =>
        into[own.stuff].box(x, grade * z + up, z, across, high, each * Math.hypot(1, grade) + 0.01, tone(), 0, -Math.atan(grade));
      for (let i = 0; i < count; i++) {
        const z = (i + 0.5) * each - long / 2;
        lay(0, -deck, z, wide, deck);
        if (parapet) for (const side of [-1, 1]) lay(side * edge, 0, z, parapetThick, parapet);
      }
      for (const z of own.piers) {
        const head = grade * z - deck + 0.05,
          foot = Math.min(groundAt(0, z), head) - sunk;
        into[own.stuff].box(0, foot, z, wide - 2 * pierIn, head - foot, pier, tone());
      }
    });
    return {
      ends: [1, -1].map(end => uprightJoint(own, [0, (end * climbs) / 2, (end * long) / 2], { wide }, end > 0 ? 0 : Math.PI)),
      solids: own.solid && parapet ? [-1, 1].map(side => uprightJoint(own, [side * edge, 0, 0], { wide: parapetThick, deep: long })) : [],
      treads: [uprightJoint(own, [0, 0, 0], { wide: wide - 2 * parapetThick, deep: long, slope: grade })],
    };
  },
);

/** Handholds of iron let into a wall one over another, to climb it by. They stand out of a wall's front, the lowest at the joint. */
export const wallRungs = placedPart(
  'wallRungs',
  {
    wide: [0.72, 0.1, 6, 'm'],
    count: [5, 1, 400],
    step: [0.27, 0.05, 4, 'm'],
    out: [0.42, 0.02, 4, 'm'],
    thick: [0.055, 0.005, 1, 'm'],
    iron: [0x534335],
  },
  (into, own) => {
    const { wide, count, step, out, thick } = own,
      iron = paint(into, own.iron);
    inFrame(into, own, () => {
      for (let i = 0; i < count; i++) {
        into.trim.box(0, i * step, out, wide, thick, thick * 1.1, iron);
        for (const side of [-1, 1]) into.trim.box((side * (wide - thick)) / 2, i * step, out / 2, thick, thick, out, iron);
      }
    });
    return { top: uprightJoint(own, [0, (count - 1) * step, 0]) };
  },
);
