/**
 * Raises the great buildings of a town from rows of data: each a kind of house on a plot, turned as its row says, built into the town's batches,
 * and what comes of it told to the town: what stops a visitor, the steps and floors that carry one, who waits before it, the lamps and fires, the
 * trees of its garden, and how it has sunk since it was built. A world gives its kit, its plots and its own props once. Worker-safe.
 *
 * ```js
 * import { GeometryBuilder, createHouseKit, createUnitShapes } from 'roamwright';
 * import { gableRoof } from 'roamwright/geometry/towns/house-parts.js';
 * import { createLandmarks } from 'roamwright/geometry/towns/landmarks.js';
 * import { doorSteps, wallMass } from 'roamwright/geometry/towns/stonework-parts.js';
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 * import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
 *
 * defineKind('house', 'countingHouse', {
 *   title: 'Counting house',
 *   recipe: {
 *     hall: { part: wallMass, wide: 12, deep: 9, high: 7 },
 *     roof: { part: gableRoof, on: 'hall.top', rise: 3 },
 *     steps: { part: doorSteps, on: 'hall.front' },
 *   },
 * });
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const { raise } = createLandmarks({ houses, plots: { market: { u: 40, v: 25 } } });
 * const solids = [];
 * const town = {
 *   kit: houses.kitNew(), // small things, for near by
 *   grey: new GeometryBuilder(), // stone that is seen from as far as the town is
 *   f: { world: (u, v) => [u, -v] },
 *   Y: () => 0,
 *   solid: (...solid) => solids.push(solid),
 *   sp: { decks: [] },
 *   doors: [],
 *   workers: [],
 *   orders: [],
 * };
 * const waiting = [{ aside: 2, ahead: 8 }];
 * raise(town, [{ plot: 'market', kind: 'countingHouse', seed: 4, turn: Math.PI / 2, waiting, lamps: [[1.4, 3, 5, 0]] }], mulberry32(9));
 * ```
 *
 * @level whole
 * @need the great buildings of a town from a list, with their guards, lamps, steps and gardens
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { stander } from '../../motion/crowds/crowd-stander.js';
import { checkWholeRows } from '../../runtime/kinds/check-rows.js';
import { nearestWord } from '../../runtime/kinds/nearest-word.js';
import { kindOf } from '../../runtime/kinds/kinds.js';
import { buildSubsidence, settleBuilder, settlePoint, subsidenceRotation } from '../land/subsidence.js';
import { TRS } from '../builder/primitives.js';
import { standingGround } from '../ground/standing-ground.js';
import { furnitureTop } from '../props/furniture-tops.js';
import { buildHouse } from './house-kinds.js';

/**
 * A building on its plot, as a world writes it down.
 *
 * @typedef {object} Landmark
 * @property {string} [plot] Its plot, by its name among the world's `plots`; left out, the middle of the town's plan.
 * @property {number[]} [at] Metres east and south of the middle of the plot at which it stands.
 * @property {string} kind Its kind of house.
 * @property {number} seed Which one of that kind: its tones, its lit windows.
 * @property {number} [turn=0] The way it faces, radians: 0 to the south, `Math.PI / 2` to the east.
 * @property {number} [ahead=0] Metres its middle stands before the plot's.
 * @property {number} [footing=0] Metres before its middle at which the ground it is set on is measured, where that is not level.
 * @property {number[]} [level] The piece of ground round its middle that it is set level over, `[wide, deep]` metres: its foot is as high as the highest
 *   corner of that, and `up` is counted from there. For what stands on a platform or a hill of its own (`batteredPlatform`).
 * @property {number} [up=0] Metres its foot stands over the ground: on a wall's head, a terrace, a roof.
 * @property {number} [y] How high up in the world its foot is, metres, in place of the height of the ground there.
 * @property {boolean} [street=false] Whether it stands level with the streets, whatever the ground under its middle is.
 * @property {string} [lampsOn] The part of its recipe whose joints `lamps` say where more of them hang.
 * @property {string} [surface] What its steps and floors are of underfoot, where they are not of stone.
 * @property {number} [wide] How wide it is and, `deep`, how far back it goes, where its kind leaves that to the row.
 * @property {number} [deep]
 * @property {number} [high] Its height, likewise.
 * @property {Object<string, object | null>} [parts] What differs in a part of its recipe, by the part's name; null leaves it out.
 * @property {{ aside: number, ahead: number, turn?: number, up?: number, role?: string, home?: number | number[] }[]} [waiting] Who stands before it: metres from its
 *   middle, the way they look (its middle, where nothing is said), and the share of the night at which they go in, if they do, or two shares
 *   between which chance picks one. Those who are told
 *   `up` stand on it, so high over its foot; `role` is what they do there.
 * @property {number[][]} [lamps] Lamps before it: `[aside, up, ahead, reach]`, metres, and how far it is turned from the way the building
 *   faces; a reach of 0 is a lamp's own.
 * @property {number[][]} [fires] Braziers: `[aside, ahead]`.
 * @property {Object<string, number>} [tops] The parts of its recipe on whose `top` people lay their arms or lean, a bench or a bier, each with how
 *   thick its board is, metres; told to the town's `sp.tops`, where it keeps them. What a `placedThing` has is called by its way there:
 *   `'settles.back.crest'`.
 * @property {number[][]} [trees] Trees of its garden: `[aside, ahead, size]`.
 * @property {{ axis: number[], depth: number, angle: number }} [settled] How it has sunk since it was built (`settleBuilder`); with a `joint`, a
 *   `skirt` and `water` the ground round it has given way too (`buildSubsidence`), and the row says how `wide` and `deep` that is.
 */

/**
 * What a town takes them into.
 *
 * @typedef {object} Town
 * @property {object} kit Its near kit (`houses.kitNew()`).
 * @property {object} grey The builder of its stone that is seen from afar, and, where it has them, `wood` of its timber (`farWood` in a recipe),
 *   `stone` of rougher stone (`farStone`), `rock` of bare rock (`farRock`, and what a part puts into `rock`: a boulder, a standing stone) and
 *   `earth` of bare ground (`farEarth`).
 * @property {object} [wood]
 * @property {object} [stone]
 * @property {object} [rock]
 * @property {object} [earth]
 * @property {{ world: (u: number, v: number) => number[], yaw?: number }} f From its plan, `v` to the north, to the world's x and z, and how far
 *   the plan is turned there.
 * @property {(u: number, v: number) => number} Y How high the ground is there.
 * @property {{ streetY: number }} [p] Its plan, with the height of its streets, for what stands `street`.
 * @property {(u: number, v: number, halfWide: number, halfDeep: number, turn: number, round: boolean) => void} solid Told each block that stops a
 *   walker, and whether it is round, `halfWide` its radius.
 * @property {{ decks: object[] }} sp Its steps and floors.
 * @property {object[]} doors Lamps and fires, `workers` its people, `orders` its plants and trees.
 * @property {object[]} workers
 * @property {object[]} orders
 */

/** What a row may hold: any of these and no other word. */
const ROW = Object.freeze({
  'plot?': 'text',
  'at?': 'numbers',
  kind: 'text',
  seed: 'number',
  'turn?': 'number',
  'ahead?': 'number',
  'footing?': 'number',
  'up?': 'number',
  'y?': 'number',
  'street?': 'boolean',
  'level?': 'numbers',
  'lampsOn?': 'text',
  'surface?': 'text',
  'wide?': 'number',
  'deep?': 'number',
  'high?': 'number',
  'parts?': 'object',
  'waiting?': 'any',
  'lamps?': 'any',
  'fires?': 'any',
  'tops?': 'object',
  'trees?': 'any',
  'settled?': 'object',
});

const BRAZIER = 0.5, // metres from the middle of a brazier, and of a tree, at which a visitor stops
  TRUNK = 0.22,
  ROOTS = 0.09, // metres a tree stands in the ground
  THIN = 0.2, // metres: narrower than this, a top is an edge
  MIDDLE = { u: 0, v: 0 },
  FAR = { grey: 'grey', wood: 'farWood', stone: 'farStone', rock: 'farRock', earth: 'farEarth' }; // the town's own builders, seen from as far as
// the town is, and what a recipe calls each

// How far the town's plan is turned in the world.
const yawOf = ({ f }) => f.yaw ?? 0;

// Those of them it has, by what a recipe calls them. Its rock is what a boulder or a standing stone is of too, for the near kit has only stone that is
// laid in courses.
const farOf = kit => ({
  ...Object.fromEntries(Object.entries(FAR).map(([name, stuff]) => [stuff, kit[name]])),
  ...(kit.rock && { rock: kit.rock }),
});

// Lays another frame over the builders that are the town's own while `draw` draws; null, none: what is drawn is told in the world's metres.
function framed(kit, frame, draw) {
  const own = Object.keys(FAR)
      .map(name => kit[name])
      .filter(Boolean),
    frames = own.map(({ M }) => M);
  for (const builder of own) builder.M = frame;
  draw();
  for (const [i, builder] of own.entries()) builder.M = frames[i];
}

// The ground under a building has given way: it sinks and leans, its joint to what stood firm behind it breaks open, mud is pushed up round it.
function sink(kit, builders, from, [x, y, z], { kind, wide, deep, turn = 0, settled }) {
  if (!(wide > 0 && deep > 0)) throw new Error(`A "${kind}" round which the ground gave way needs its "wide" and "deep" in its row`);
  const { joint, ...sunk } = settled,
    c = Math.cos(yawOf(kit) + turn),
    s = Math.sin(yawOf(kit) + turn),
    behind = aside => [x + c * aside - (s * deep) / 2, z - s * aside - (c * deep) / 2];
  buildSubsidence(
    { builders, from, ground: kit.grey, stone: kit.grey, orders: kit.orders },
    {
      ...sunk,
      footprint: { x, z, width: wide, depth: deep, yaw: yawOf(kit) + turn },
      joint: { ...joint, a: behind(-wide / 2), b: behind(wide / 2) },
      groundAt: () => y,
    },
  );
}

// What grows on a building that has sunk leans with it: planted when it has, each where its root came to stand.
function leanWith(grown, plant, sunk) {
  const m = subsidenceRotation(sunk.axis, sunk.angle),
    leaning = new Matrix4().set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1),
    foot = new Vector3();
  for (const [name, tone, matrix] of grown) {
    foot.setFromMatrixPosition(matrix);
    plant(name, tone, matrix.premultiply(leaning).setPosition(...settlePoint(foot.toArray(), sunk)));
  }
}

// A step or a floor of it as the town keeps them.
function deckOf(kit, { place, turn, y }, tread, surface) {
  const [x, z] = kit.f.world(...place(tread.x, tread.z)),
    way = yawOf(kit) + turn + tread.turn,
    size = { hx: tread.halfWide, hz: tread.halfDeep, c: Math.cos(way), s: Math.sin(way), ...(tread.slope && { k: tread.slope }) };
  return { ...(surface && { surface }), x, z, y: y + tread.y, ...size };
}

// Who waits at it. One who is given two shares of the night to go in between has one of his own.
function people(kit, { place, turn, y, groundAt }, { waiting = [] }, random) {
  for (const { aside, ahead, turn: way = Math.atan2(-aside, -ahead), up, role = 'wait', home } of waiting) {
    const goesIn = Array.isArray(home) ? home[0] + random() * (home[1] - home[0]) : home,
      ground = y + (up ?? groundAt(aside, ahead));
    kit.workers.push(stander(...kit.f.world(...place(aside, ahead)), yawOf(kit) + turn + way, random, { role, home: goesIn, ground }));
  }
}

// Its lamps, those of its row and those that hang on a part of it, and its braziers, which stop a walker.
function lights(kit, { place, turn, y }, { lamps = [], fires = [], lampsOn }, joints) {
  const hung = lampsOn ? [joints[lampsOn].lamps].flat().map(({ at }) => [...new Vector3().setFromMatrixPosition(at), 0]) : [],
    burning = fires.map(([aside, ahead]) => place(aside, ahead));
  for (const fire of burning) kit.solid(...fire, BRAZIER, BRAZIER);
  if (lamps.length + hung.length + fires.length)
    kit.doors.push({
      lamps: [...lamps, ...hung].map(([aside, up, ahead, reach, way = 0]) => [...place(aside, ahead), y + up, reach, turn + way]),
      fires: burning,
    });
}

// The boards of it that people keep their arms on and out of.
function furnished(kit, { place, turn, y }, { tops = {} }, joints) {
  for (const name in kit.sp?.tops && tops) {
    const [part, ...inside] = name.split('.'),
      way = inside.length ? inside : ['top'];
    for (const made of [joints[part]].flat()) {
      const top = way.reduce((joint, step) => joint[step], made);
      const { elements: e } = top.at,
        [x, z] = kit.f.world(...place(e[12], e[14])),
        high = y + e[13];
      kit.sp.tops.push(
        furnitureTop({
          ...{ x, z, hx: top.wide / 2, hz: top.deep / 2, turn: yawOf(kit) + turn + Math.atan2(e[8], e[10]) },
          ...{ top: high, under: high - tops[name], ...(top.deep < THIN && { thin: true }) },
        }),
      );
    }
  }
}

// The trees of its garden, each on the ground where it stands.
function garden(kit, { place, y, groundAt }, { trees = [] }, random) {
  if (!trees.length) return;
  const rows = trees.flatMap(([aside, ahead, size]) => {
    const spot = place(aside, ahead),
      [x, z] = kit.f.world(...spot);
    kit.solid(...spot, TRUNK, TRUNK);
    return TRS(x, y + groundAt(aside, ahead) - ROOTS, z, size, size, size, random() * 6).elements.slice();
  });
  kit.orders.push({ trees: new Float32Array(rows) });
}

/**
 * Makes what raises them.
 *
 * @param {object} o
 * @param {object} o.houses The world's house kit (`createHouseKit`).
 * @param {Object<string, { u: number, v: number }>} o.plots Where one may stand, by name: metres in the town's plan.
 * @param {Object<string, Function>} [o.props] What the recipes call by name (`kitProp`).
 * @param {() => Function} [o.plants] A new list to plant with (`createPlantList`); left out, nothing grows about them.
 * @returns {{ raise: (town: Town, rows: Landmark[], random: () => number) => void }} Raises a list of them, in its order; `random` is the stream
 *   their people are drawn from. It refuses, before anything is built, a row with a word that is not one of a landmark's.
 */
export function createLandmarks({ houses, plots, props = {}, plants = () => null }) {
  // A building's walls and roofs go into the town's own stone, which is seen from as far as the town is; its small things into the near kit,
  // where `plaster` is the smooth stuff of a common house's walls.
  function buildInto(kit, builders, { kind, seed, wide, deep, high, parts }, more) {
    const { recipe, usual } = kindOf('house', kind),
      site = houses.site({ ...builders, plaster: builders.wall, wall: kit.grey, roof: kit.grey, props, ...more }, { seed });
    return buildHouse(site, recipe, { seed, w: wide, d: deep, h: high, parts }, { usual });
  }

  // Its frame in the town: from metres aside and ahead of its middle to the town's plan and to the ground there.
  function standsAt(
    kit,
    { plot: name, kind, at: [east, south] = [0, 0], ahead = 0, turn = 0, footing = 0, level, up = 0, street, y: told },
  ) {
    const plot = name === undefined ? MIDDLE : plots[name];
    if (!plot) throw new Error(`No plot "${name}" for a "${kind}". Did you mean "${nearestWord(String(name), Object.keys(plots))}"?`);
    const c = Math.cos(turn),
      s = Math.sin(turn),
      place = (aside, out) => [plot.u + east + c * aside + s * (out + ahead), plot.v - south + s * aside - c * (out + ahead)],
      highest = ([wide, deep]) => Math.max(...[-1, 1].flatMap(s => [-1, 1].map(k => kit.Y(...place((s * wide) / 2, (k * deep) / 2))))),
      ground = () => (level ? highest(level) : kit.Y(...place(0, footing))),
      y = (told ?? (street ? kit.p.streetY : ground())) + up;
    return { place, turn, y, groundAt: (aside, out) => kit.Y(...place(aside, out)) - y };
  }

  // Builds one where it stands and gives back its joints. What the town has of its own takes the kit's frame meanwhile.
  function build(kit, landmark, { place, turn, y, groundAt }, plant) {
    const [x, z] = kit.f.world(...place(0, 0));
    let joints;
    framed(kit, houses.kitFrame, () =>
      houses.kitAt(kit.kit, x, y, z, yawOf(kit) + turn, false, into => {
        joints = buildInto(kit, into, landmark, { plant, groundAt, ...farOf(kit) });
      }),
    );
    return joints;
  }

  // Raises one of them: what grows about it is planted with the list `plant`, its people are drawn from the stream `random`.
  function raiseOne(kit, landmark, random, plant) {
    const { settled } = landmark,
      stands = standsAt(kit, landmark),
      { place, turn, y } = stands,
      [x, z] = kit.f.world(...place(0, 0)),
      builders = [kit.grey, ...houses.KIT_KEYS.map(key => kit.kit[key])],
      from = builders.map(({ count }) => count),
      sunk = settled && !settled.joint && { pivot: [x, y, z], ...settled },
      grown = [],
      later = (name, tone, matrix) => grown.push([name, tone, new Matrix4().multiplyMatrices(houses.kitFrame, matrix)]),
      joints = build(kit, landmark, stands, plant && sunk ? later : plant),
      { solids, treads } = standingGround(joints);
    for (const solid of solids) kit.solid(...place(solid.x, solid.z), solid.halfWide, solid.halfDeep, turn + solid.turn, solid.round);
    if (settled?.joint) framed(kit, null, () => sink(kit, builders, from, [x, y, z], landmark));
    else if (sunk) {
      settleBuilder(builders, { from, ...sunk });
      leanWith(grown, plant, sunk);
    } else for (const tread of treads) kit.sp.decks.push(deckOf(kit, stands, tread, landmark.surface));
    people(kit, stands, landmark, random);
    lights(kit, stands, landmark, joints);
    furnished(kit, stands, landmark, joints);
    garden(kit, stands, landmark, random);
  }

  return {
    raise(kit, rows, random) {
      const plant = plants();
      for (const row of checkWholeRows('createLandmarks, raise', 'rows', rows, ROW)) raiseOne(kit, row, random, plant);
      if (plant) kit.orders.push(...plant.orders());
    },
  };
}
