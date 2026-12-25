/**
 * What the parts of a creature write into, as the parts of a tool write into a `GeometryBuilder`: a creature is not put together from finished surfaces but
 * sculpted as one skin, so each part leaves its bones, its flesh and what lies on its skin here, and the whole is melted together afterwards
 * (geometry/animals/limbed-body.js for a hide, coated-body.js for a coat of hair).
 *
 * Everything is told in metres, the ground at y = 0 and the nose to +z.
 *
 * @level part
 * @module
 */

/** How high the hips' bone lies on a beast one hip height high, as every build of a limbed beast has it (geometry/animals/limbed-builds.js). */
const HIPS = 0.9;
const LENGTHS = 7; // hip heights from end to end of a beast without legs, which has no hip to be measured by: as a drake is long
const LEAST_STEP = 0.004; // metres each station of the trunk lies ahead of the one before it at the least, so that they can be told apart by it

/**
 * @typedef {object} CreatureShape What the parts of one creature have written so far, in metres. A part writes with the methods below.
 * @property {Object<string, [number, number]>} joints Where the bones of the middle begin, [up, along].
 * @property {{ tail: number[][], trunk: number[][], neck: number[][] }} runs The body's stations from the tail's tip to the skull, in three runs that become one:
 *   [up, along, how far to the back, how far to the belly, half its width, how square above, how square below, the bone].
 * @property {import('./limbed-landmarks.js').LimbedLimb[]} limbs Its limbs.
 * @property {import('./limbed-wing.js').LimbedWing[]} wings Its pairs of wings, the foremost first.
 * @property {boolean} legless Whether it lies along the ground on its belly.
 * @property {object[]} flesh Masses of its own, `{ points: [[x, y, z, radius]], bone }`.
 * @property {{ at: [number, number], high: number, reach: number, horn: number }[]} hooves Where horn shoes its toes: [across, along], up to what height, how far
 *   round, and its color.
 * @property {import('./beast-skull.js').BeastHead | null} head The table of its head; `long` in metres.
 * @property {{ line: number[][], bare: boolean, brush: number } | null} tail The line of its tail, [up, along, radius] from the root.
 * @property {Array<(builder: object, body: object) => void>} worn What is drawn on its skin once that is sculpted: horns, hooves, claws, blades.
 * @property {object | null} cover What it wears: `{ hair: ... }` or `{ hide: ... }`.
 * @property {Object<string, object>} rest What else its build has: `ridge`, `mane`, `slack`, `gaunt`, `fat`, `brawn`.
 */

/**
 * What the parts of one creature write into, one after another, before `buildOfShape` reads it. Each creature gets its own.
 *
 * @returns {CreatureShape} With nothing in it yet.
 */
function createCreatureShape() {
  return {
    joints: {},
    runs: { tail: [], trunk: [], neck: [] }, // each from its hindmost station forward
    limbs: [],
    wings: [],
    legless: false,
    flesh: [],
    hooves: [],
    head: null,
    tail: null,
    worn: [],
    cover: null,
    mane: null,
    rest: {},
  };
}

// The stations in one run, each ahead of the last: a neck that stands upright and a tail that hangs straight down have theirs all but above one another.
function inOneRun({ tail, trunk, neck }) {
  const rows = [...tail, ...trunk, ...neck].map(row => [...row]),
    middle = tail.length + (trunk.length >> 1);
  for (let i = middle + 1; i < rows.length; i++) rows[i][1] = Math.max(rows[i][1], rows[i - 1][1] + LEAST_STEP);
  for (let i = middle - 1; i >= 0; i--) rows[i][1] = Math.min(rows[i][1], rows[i + 1][1] - LEAST_STEP);
  return rows;
}

// When each leg steps, where its part does not say: in a wave from the hindmost pair on, and in a gallop the fore ones half a stride behind the hind ones.
function inStep(limbs) {
  const legs = limbs.filter(limb => !limb.hangs).sort((a, b) => a.at[3][2] - b.at[3][2]);
  return limbs.map(limb => {
    const i = legs.indexOf(limb);
    return i < 0 ? limb : { phase: (0.5 * i) / legs.length, run: legs.length > 1 ? (0.5 * i) / (legs.length - 1) : 0, ...limb };
  });
}

const inOrder = wings => [...wings].sort((a, b) => b.arm.at[0][2] - a.arm.at[0][2]);

// One pair of wings, its lengths told by `less` and its shares left as they are.
const inHips = ({ arm, tips, flank, thick, claw, leather, ...wing }, less) => {
  const all = rows => rows.map(row => row.map(less));
  return {
    ...wing,
    arm: { ...arm, at: all(arm.at), flesh: arm.flesh.map(less), blade: all(arm.blade) },
    tips: all(tips),
    flank: all(flank),
    thick: less(thick),
    claw: less(claw),
    leather: less(leather),
  };
};

// The table of its head without what only the parts that dress it read.
function bareHead({ wears: _, ...table }, less) {
  return { ...table, long: less(table.long) };
}

/**
 * The build of a shape: the numbers its sculptor, its skeleton and its movement read.
 *
 * @param {CreatureShape} shape What its parts have written.
 * @returns {import('./limbed-landmarks.js').LimbedBuild & { cover: object, worn: Function[], tail: object }} In hip heights, as every limbed beast is; `hip`, the
 *   metres to one of them.
 */
function buildOfShape({ joints, runs, limbs, wings, legless, flesh, hooves, head, tail, worn, cover, mane, rest }) {
  const rows = inOneRun(runs),
    hip = legless ? (rows.at(-1)[1] - rows[0][1]) / LENGTHS : (joints.hips?.[0] ?? Math.max(...limbs.map(limb => limb.at[0][1]))) / HIPS,
    less = v => v / hip,
    all = row => row.map(less),
    station = ([up, along, back, belly, half, ...square]) => [...all([up, along, back, belly, half]), ...square];
  return {
    hip,
    joints: Object.fromEntries(Object.entries(joints).map(([name, at]) => [name, all(at)])),
    trunk: rows.map(station),
    limbs: inStep(limbs).map(({ at, flesh: thick, blade, digits, ...limb }) => ({
      ...limb,
      at: at.map(all),
      flesh: all(thick),
      ...(blade && { blade: blade.map(all) }),
      ...(digits && { digits: { ...digits, long: less(digits.long), thick: less(digits.thick), claw: digits.claw && less(digits.claw) } }),
    })),
    ...(wings.length && { wings: inOrder(wings).map(wing => inHips(wing, less)) }),
    ...(legless && { legless }),
    flesh: flesh.map(({ points, k, ...mass }) => ({ ...mass, points: points.map(all), ...(k && { k: less(k) }) })),
    hooves: hooves.map(({ at, high, reach, horn }) => ({ at: all(at), high: less(high), reach: less(reach), horn })),
    head: head && bareHead(head, less),
    tail: tail && { ...tail, line: tail.line.map(all), brush: less(tail.brush) },
    ...rest,
    worn,
    cover,
    ...(!cover?.hair && { hide: cover?.hide ?? {} }),
    locks: mane,
  };
}

export { buildOfShape, createCreatureShape };
