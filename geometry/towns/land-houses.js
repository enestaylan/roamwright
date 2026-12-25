/**
 * Houses that belong to one kind of land: a longhouse, a keep, a hut of reeds, a round house under turf. The house kit does not know them by
 * itself, so that a page which stands none does not load them: a world tells the ones it wants, and names them in a house's `form` from then on.
 * What a spec says of such a house in words of its own (`keep`, `hangings`, `doorWidth`) its row hands to the parts. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { KEEP, tellLandHouses } from 'roamwright/geometry/towns/land-houses.js';
 * import { createKindList, defineKind, kindOf } from 'roamwright/runtime/kinds/kinds.js';
 *
 * tellLandHouses(['longhouse']); // in a module that the page and its workers both import
 * defineKind('house', 'gatehouse', { ...KEEP, title: 'Gatehouse', recipe: { ...KEEP.recipe, foot: null } }); // a kind of one's own, from one of them
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const hall = { form: 'longhouse', x: 0, y: 0, z: 0, w: 8, d: 20, h: 3.2, rise: 3.6, rot: 0, seed: 4, hangings: 'shields' };
 * const { kits } = houses.housesFromSpecs([hall]);
 * ```
 *
 * @level whole
 * @need a longhouse, a keep, a hut of reeds or a round house under turf
 * @module
 */
import { createKindList, defineKind, kindOf } from '../../runtime/kinds/kinds.js';
import { C } from '../builder/primitives.js';
import { domeRoof, wallDoor } from './house-parts.js';
import { batteredFoot, crenellatedHead, deepWall, greatDoor, leadWalk } from './keep-parts.js';
import { crossedGables, eavesHangings, HALL_COLORS, longHearth, smokeLouvre, tieredRoof, timberHall } from './longhouse-parts.js';
import { reedWall, thatchRoof } from './reed-parts.js';
import { boulderRing, logRing, turfRoof } from './turf-parts.js';

const HALL = { wide: 8.4, deep: 18 }, // metres, where a place says nothing
  HALL_SHARE = 0.65, // a hall is no wider than this share of its length, and so at least 1.4 times as long as the place is wide
  HALL_LONG = 1.4,
  TURF_SHARE = 0.92, // a turf house is this much of the shorter side of its place
  DOME_SHARE = 0.43; // a keep's dome, its radius a share of the shorter side

/**
 * A long hall of timber on a sill of stone. Its spec may say `length` and `width` (else `d` and `w`), `bays`, `eaves` and `gableOverhang` (how
 * far the roof stands out), `stoneBase`, `roof` (`shingle` or `bark`), `ridgeCol`, `barkCol`, `hangings` (`eavesHangings`) and `hearth: true`.
 */
export const LONGHOUSE = Object.freeze({
  title: 'Longhouse',
  oneStream: true,
  recipe: {
    walls: { part: timberHall },
    gables: { part: crossedGables, on: 'walls.eaves' },
    door: { part: wallDoor, on: 'walls.front', varies: 0.2, canopy: 'some' },
    roof: { part: tieredRoof, on: 'walls.eaves' },
    louvre: { part: smokeLouvre, on: 'roof.ridge' },
    hangings: { part: eavesHangings, on: 'walls.floor' },
    hearth: { part: longHearth, on: 'walls.floor' },
  },
  words(spec, { R: random }) {
    const { w = HALL.wide, d = HALL.deep, roof: laid, hangings, hearth } = spec,
      deep = spec.length ?? Math.max(d, w * HALL_LONG),
      wide = spec.width ?? Math.min(w, deep * HALL_SHARE),
      roof = laid === 'bark' ? (spec.barkCol ?? C(HALL_COLORS.bark, 0.12, random)) : spec.rc,
      ridge = spec.ridgeCol ?? C(HALL_COLORS.ridge, 0.06, random),
      bone = C(HALL_COLORS.bone, 0.08, random),
      over = { rise: spec.rise, eave: spec.eaves, over: spec.gableOverhang };
    return {
      ground: { wide, deep, high: spec.h, found: spec.found, sill: spec.stoneBase, bays: spec.bays },
      all: { ...over, laid, roof, ridge, bone, wall: spec.col, hung: hangings === true ? 'bones' : hangings },
      parts: { ...(hangings ? {} : { hangings: null }), ...(hearth ? {} : { hearth: null }) },
    };
  },
});

/**
 * The great tower of an old stronghold. Its spec may say in `keep` how it is made: `talus` (its battered foot, a share of its height) and
 * `batter` (how far that leans), `bay`, `buttress`, `level`, `slit`, `window` and `reveal` (`deepWall`), `parapet`, `corbel` and `broken`
 * (`crenellatedHead`), `door` (`[wide, spring]`, or null for none) and `steps`, and `roof: 'dome'` for a dome behind the parapet, `dome` its radius
 * as a share of the shorter side. `domeStone` lays that in stone.
 */
export const KEEP = Object.freeze({
  title: 'Keep',
  oneStream: true,
  recipe: {
    walls: { part: deepWall },
    head: { part: crenellatedHead, on: 'walls.eaves' },
    foot: { part: batteredFoot, on: 'walls.floor' },
    walk: { part: leadWalk, on: 'head.deck' },
    dome: { part: domeRoof, on: 'head.top', drum: true },
    door: { part: greatDoor, on: 'walls.front' },
  },
  words({ w: wide, d: deep, h: high, found, col: wall, rc: roof, domeStone, domeUnfinished, keep = {} }) {
    const { talus: foot, batter, parapet, corbel, broken, door, steps, dome = DOME_SHARE, roof: covered, ...own } = keep,
      domed = covered === 'dome',
      doorway = door === null ? false : door;
    return {
      ground: { wide, deep, high, found, foot, doorway, ...own },
      all: { wall, roof },
      parts: {
        head: { high: parapet, out: corbel, broken },
        foot: { lean: batter },
        walk: { laidStone: domed },
        dome: domed ? { wide: Math.min(wide, deep) * dome * 2, laidStone: !!domeStone, unfinished: domeUnfinished } : null,
        door: door === null ? null : { steps },
      },
    };
  },
});

/** A hut of woven reeds under thatch, with neither stone nor a chimney. */
export const REED_HUT = Object.freeze({
  title: 'Reed hut',
  oneStream: true,
  recipe: { walls: { part: reedWall }, roof: { part: thatchRoof, on: 'walls.eaves' } },
});

// What a round house under turf is told: its spec's `r`, or a share of its place, `doorWidth`, and `footColour`, its boulders'.
const turfWords = ({ r, w, d, h: high, rise, col: wall, rc: roof, found, doorWidth: doorway, footColour: stone }) => ({
  ground: { wide: r ? r * 2 : Math.min(w, d) * TURF_SHARE, found, stone },
  all: { high, rise, wall, roof, doorway },
});

/** A round house of logs on a ring of boulders, under a thick roof of sod. */
export const TURF_HOUSE = Object.freeze({
  title: 'Turf house',
  oneStream: true,
  recipe: {
    ring: { part: boulderRing },
    walls: { part: logRing, on: 'ring.floor' },
    roof: { part: turfRoof, on: 'walls.eaves' },
  },
  words: turfWords,
});

/** What a fire left of one: the ring with gaps in it, and the stumps of its posts. */
export const TURF_FOOTING = Object.freeze({
  title: 'Burned turf house',
  oneStream: true,
  recipe: { ring: { part: boulderRing, burned: true } },
  words: turfWords,
});

/** All of them, by the names `tellLandHouses` gives them. */
export const LAND_HOUSES = Object.freeze({
  longhouse: LONGHOUSE,
  keep: KEEP,
  reedHut: REED_HUT,
  turfHouse: TURF_HOUSE,
  turfFooting: TURF_FOOTING,
});

/**
 * Tells these houses to the kits of a world, so that a house's `form` can name them. Whoever stands one may tell it: twice does no harm.
 *
 * @param {string[]} [names] Which of {@link LAND_HOUSES}; all of them unless said.
 * @param {object} [options] As `defineKind` takes them.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.list] The world's own list, where a page has more than one world.
 */
export function tellLandHouses(names = Object.keys(LAND_HOUSES), options = {}) {
  for (const name of names) defineKind('house', name, kindOf('house', name, { builtIn: LAND_HOUSES, list: createKindList() }), options);
}
