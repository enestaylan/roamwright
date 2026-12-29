/**
 * What a land's rivers and lakes are cut to: how wide a valley, how steep a bank, how high a levee, how deep a gorge. A world changes any of
 * it where it makes its waters (`createLandWaters`).
 *
 * ```js
 * const shape = { reach: 120, fordDepth: 0.3 }; // over LAND_WATERS_SHAPE's, as createLandWaters takes it
 * const ford = shape.fordDepth ?? LAND_WATERS_SHAPE.fordDepth;
 * ```
 *
 * @level matter
 * @need how wide a river's valley is and how steep its banks, to change them for my land
 * @module
 */

/**
 * @typedef {object} River
 * @property {string | string[]} [ford] - The id of the place it is forded at, or of several (a river two roads cross); none where it is never waded.
 * @property {number} [inletRise] - Metres above the receiving lake over which raised riverbanks taper into its bed.
 * @property {[number, number][]} pts - Its line from source to mouth, as X/Z points.
 * @property {[number, number][]} [line] - The line it is cut along, at even steps, where that is known already: a smooth curve through `pts` when omitted.
 * @property {[number, number]} level - The water's level at its source and at its mouth.
 * @property {{ side: -1 | 1, t: [number, number] }} [dryBank] - A stretch of it (fractions of its length, from source to mouth) whose
 * one bank nobody waters: `side` the side of its line, from source to mouth, as `onDryBank` reads it (1 on its right
 * looking downstream in X/Z, -1 on its left), where an open plain's grass runs down to the water.
 * @property {[number, number][]} [marks] - Intermediate [fraction of channel length, water elevation] pairs in increasing fraction order, strictly between the source and mouth. Levels interpolate linearly between marks.
 * @property {number} width - Metres across at its full width.
 * @property {number} depth - Metres its channel is cut under the water.
 * @property {string} [into] - The id of the lake it runs into; the sea when omitted.
 * @property {Gorge} [gorge] - It runs in a chasm: no ford shallows it, no levee or broad valley is shaped beside it.
 * @property {[number, number]} [own] - The stretch of it (fractions of its length) whose width grows from its head to its full width, where
 *   it runs on past what was drawn of it (`river-run.js`): all of it when omitted.
 * @property {boolean} [dies] - It ends on dry land, its bed coming to nothing there, and in no sea or lake.
 * @property {number} [valley] - Metres from its line its valley is shaped over, for a stream in a narrow channel between
 *   cliffs that must not be cut back: {@link LAND_WATERS_SHAPE}'s `reach` when omitted. Not with `gorge`.
 * @property {boolean} [sheer] - Its falls stand in sheer rock: its valley takes the level of the water nearest a place, however far
 *   the water falls round a bend ({@link LAND_WATERS_SHAPE}'s `bendStep`).
 * @property {boolean} [stepEase] - It steps down steeply (over a falls, or down a mountain's flank between bends): its valley's
 *   floor takes the level of all its water round a place, the nearer the more, and not only of the water nearest it. The lip
 *   of a step stands sheer at the water and the valley's side falls over a slope that broadens away from it, broken by rock
 *   where it is steep, so no wall stands straight across the valley, nor where its reaches above and below a bend meet. That
 *   side, and the slope by which a floor held over the land beside it falls to that land, are ledges of rock with level
 *   benches between them ({@link LAND_WATERS_SHAPE}'s `stepLedge`). The bank never stands lower than the water. Not with `gorge`.
 */

/**
 * @typedef {object} Gorge
 * @property {number} rim - Metres the chasm's rim stands over the water; the land lower than that beside it is raised to it.
 * @property {number} walls - Metres from the water's edge to the rim's top: how sheer its walls are.
 * @property {number} shoulder - Metres over which the tableland falls back to the land's own height past the rim.
 * @property {number} [steep] - Metres the walls climb for each metre further out where the land stands higher than the rim
 *   (a gorge through hills): {@link LAND_WATERS_SHAPE}'s `gorgeSteep` when omitted.
 * @property {[number, number]} [shore] - Metres the land must stand over the sea before the tableland begins to raise it, and
 *   is wholly raised: how wide a strand is left at the foot of its sea cliff. {@link LAND_WATERS_SHAPE}'s `gorgeShore` when omitted.
 */

/** @typedef {{ x: number, z: number }} Ford - Where a river is waded: its channel shallows within about 100 m of it. */

/**
 * @typedef {object} Lake
 * @property {string} id - Its name in the land's data.
 * @property {number} x - World X of its middle.
 * @property {number} z - World Z of its middle.
 * @property {number} rx - Radius along X in metres.
 * @property {number} rz - Radius along Z in metres.
 * @property {number} level - The level of its water.
 * @property {number} depth - Metres deep at its middle.
 * @property {number} [ragged] - How far its shore wanders in and out, as a share of its radii: broad lobes, the bays and points on
 *   them and small inlets on those (ragged-outline.js `lakeReach`).
 * @property {boolean} [bare] - Nothing grows on its shore.
 * @property {boolean} [pit] - It lies in a quarried pit: a beach on the floor, and the wall standing at the water.
 * @property {{ x: number, z: number, r: number, y: number }[]} [shelves] - Raised shelves in a lake bed, including exposed islands.
 * @property {boolean} [reeds] - A pit lake with reed beds: the land's `mudAt` says where their mud lies.
 * @property {boolean} [silt] - A pit lake whose beach is silted.
 */

/** The shape of a land's waters, in metres unless said. */
export const LAND_WATERS_SHAPE = {
  /** A river that comes out of no other water begins as a spring: over so many metres its bed and valley grow from nothing,
   *  and (the last) the silt it is raised on where the land lies lower; */
  spring: [90, 40],
  /** and its bed widens from a rill, this share of its width, over so many of its widths; */
  rill: [0.25, 10],
  /** and one that ends on dry land (`dies`) comes to nothing over so many. */
  dying: 900,
  /** How far from a river its valley is shaped. */
  reach: 190,
  /** From a river's bank, how far the rise it runs on stays level where the land lies lower than the bank. */
  levee: 30,
  /** Metres of water over a river's bed at its ford, and at the least anywhere along it. */
  fordDepth: 0.45,
  /** A river into the sea keeps the floor of its channel this far over the sea's level (but never less than `fordDepth` under its
   *  water, where its level has come down nearly to the sea's before its mouth), */
  overSea: 0.4,
  /** until within this far of its mouth (opening from the second, wholly open by the first). */
  mouth: [180, 420],
  /** A river's channel is cut on this far past its mouth into the sea: through ground standing out of the sea there (a beach or
   *  bar across its mouth) down to `fordDepth` under the sea, and never below the sea's floor, */
  pastMouth: 320,
  /** over this far past its mouth rising from its bed to that, so its channel ends at the shore. */
  mouthEase: 60,
  /** Where a river's water, coming down to its mouth, is handed over to the sea's: from where its channel begins to open to the sea
   *  to where the sea's water is wholly its own (`mouth`), as its level comes down to the sea's (metres over it: the sea's by the
   *  first, the river's own by the second) and as its water grows deep (metres: the river's own by the first, the sea's by the
   *  second). A bank standing dry is handed over too, from 4 m out from the water to 10. The river's ribbon runs on whole over it to its mouth and fades out past it (`rendering/water/still-water.js`), so the
   *  sea's sheet comes in under the ribbon and its bed shows as the sea's shallows, with no dry ground between them. */
  atSea: { level: [0.1, 0.6], deep: [0.05, 0.4] },
  /** A lake in a pit: metres its beach rises over the water, to where it meets the floor (in its radii), */
  pitBeach: [2.2, 1.3],
  /** and past that, metres it rises a metre out, */
  pitWall: 2,
  /** and over how many metres of the ground's rise past the beach's top the wall is left standing at the water. */
  pitCliff: 2,
  /** How far up its beach a lake's silt is washed. */
  siltUp: 1.3,
  /** Over which a lake's shelf falls to its bed. */
  shelfEdge: 3,
  /** How far a lake's shore wanders in and out, as a share of its radii, unless the lake says. */
  lakeRagged: 0.2,
  /** A gorge's walls, where the land stands higher than its rim, climb this many metres for each metre further out. */
  gorgeSteep: 1.6,
  /** Metres the land must stand over the sea before a gorge's tableland raises it: the shore itself is never raised, so the
   *  tableland meets the sea in a cliff. */
  gorgeShore: [0.3, 1.5],
  /** Metres past a gorge's rim over which the site's `chasm` falls from 1 to 0 (the rock of the rim's lip). */
  chasmEdge: 3,
  /** Where a river's `stepEase` eases a step, or holds its floor over the land beside it: the metres its floor stands over the
   *  water there, or over the land, from which rock breaks it and at which it is wholly broken; the metres the rock rises and
   *  falls; and the rock's grain, per metre. */
  stepRock: [4, 30, 9, 0.045],
  /** Metres a river's water may stand higher in one reach than in the next beside a bend before its valley is eased between them:
   *  its floor then takes the level of all its water round a place, the nearer the more, so no straight step lies halfway between
   *  two reaches. A river of the plain falls less than that round a bend and is left as it is, and so is a `gorge` or a `sheer` one. */
  bendStep: 2,
  /** Metres added to every distance where a river's valley is eased by its water round a place, so its nearest points do not
   *  outweigh all the others at its bank. */
  stepNear: 12,
  /** Where a river's `stepEase` holds its floor high over the land beside it, the slope down is broken into ledges: the metres
   *  each ledge drops, the share of each that is a level bench (the rest a scarp of rock), the metres the ledges' lines wander,
   *  the shares of that slope (0 at its top, 1 at its foot) over which the ledges come in and over which they go out again,
   *  and the metres under the bank of the highest water round about over which they come in, so the floor's own meadow keeps a
   *  grassed edge. */
  stepLedge: [10, 0.55, 7, [0.1, 0.3], 0.3, [4, 16]],
  /** Where rivers join or cross, so no levee or bank of one fills another's bed: metres past a river's half-width (the top of
   *  its bank) within which the ground the others leave is held no higher than it left it, and the metres that ground may stand
   *  higher for each metre further out, so where another river's ground stands high over it, it is cut back in a slope. */
  joinBank: [7, 1],
};
