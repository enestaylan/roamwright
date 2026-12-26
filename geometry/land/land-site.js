/**
 * The record of the place a land is working out: what lies there and how much of it. A land's height function fills it as it goes
 * (its waters, `land-waters.js`, its towns, `towns/land-town-ground.js`, its earthworks, and the land itself), and what comes after
 * reads it: the colours and covers (`land-painter.js`), the rain's rule (`land-clearings.js`) and the worked fields
 * (`land-farms.js`). There is one record, written over at every point, because a land asks a million of them.
 *
 * ```js
 * import { createLandSite } from 'roamwright/geometry/land/land-site.js';
 *
 * const site = createLandSite();
 * site.sand = 0.6; // the place the land is working out is sixty hundredths loose sand
 * ```
 *
 * @level part
 * @need the record a land of my own notes down each place in, for its colours, its rain and its fields to read
 * @module
 */

/**
 * What a land notes of a place. Shares are 0 to 1, heights and distances metres.
 * @typedef {object} LandSite
 * @property {number} shore - From the shore, inland positive.
 * @property {number} relief - The land's higher ground raises the place by this much.
 * @property {number} shelter - How far it is a town's or beside one, whatever its ground is worn to.
 * @property {number} sand - Loose sand.
 * @property {number} sandSea - Inside the sand sea a dry basin lies in,
 * @property {number} desert - and how far the basin's own ground takes over there from the plain's.
 * @property {number} waste - Desert waste: sand and cracked pan where next to nothing grows.
 * @property {number} saltFlat - A salt pan, which the colours find and leave here.
 * @property {number} scree - Broken rock and wash at a range's foot and on its valleys' floors.
 * @property {number} chasm - Inside a gorge's walls.
 * @property {number} wet - How near water it is.
 * @property {number} silt - The silt of a lake's beach and bed.
 * @property {number} mud - The mud of reed beds.
 * @property {number} water - The level of the water that lies there: the sea's unless a lake's or a river's.
 * @property {number} toSea - How far a river's water is handed over to the sea's at its mouth.
 * @property {number} riverWater - The level of a river whose bed or bank it lies on, -Infinity elsewhere.
 * @property {number} riverD - From the nearest river's bank.
 * @property {number} town - A town's trodden ground.
 * @property {number} paved - Paving,
 * @property {number} track - a track worn through trodden ground,
 * @property {number} yard - ground outside a gate beaten bare,
 * @property {number} chalk - and cobbles under white dust.
 * @property {number} tel - The heaped debris of a dead city.
 * @property {number} turf - The grassed flank of an earthwork,
 * @property {number} bare - and ground blown bare on one.
 * @property {number} cut - Rock that is quarried.
 * @property {number} ditch - The floor of a road's ditch, where the rain that runs off the road stands.
 * @property {number} field - A city's, a river's or a farm's worked field,
 * @property {number} worked - and how far it could be one, whatever its parcel.
 */

/**
 * Makes the record of a land's places.
 * @param {object} [own] - Fields of a land's own beside those of {@link LandSite}.
 * @returns {LandSite} The record, a bare level plain with no water near it.
 */
export const createLandSite = (own = {}) => ({
  relief: 0,
  saltFlat: 0,
  paved: 0,
  track: 0,
  shore: 0,
  sand: 0,
  wet: 0,
  silt: 0,
  mud: 0,
  water: 0,
  toSea: 0,
  riverWater: -Infinity,
  chasm: 0,
  town: 0,
  shelter: 0,
  sandSea: 0,
  desert: 0,
  turf: 0,
  bare: 0,
  chalk: 0,
  tel: 0,
  waste: 0,
  cut: 0,
  ditch: 0,
  scree: 0,
  field: 0,
  worked: 0,
  riverD: Infinity,
  yard: 0,
  ...own,
});

/** What of a place no field is laid over: sand and waste, rock and scree, what is built, heaped or dug, and a lake's silt. */
export const UNFARMED = Object.freeze([
  ...['sand', 'desert', 'waste', 'scree', 'tel', 'cut', 'turf', 'bare', 'paved', 'town', 'track', 'ditch', 'silt'],
]);

/** What of a place the rain leaves as it lies: sand and waste, what is built, heaped, dug or worked, and wet ground. */
export const UNWORN = Object.freeze([
  ...['sand', 'desert', 'waste', 'town', 'track', 'tel', 'bare', 'cut', 'ditch', 'worked', 'wet', 'silt'],
]);

/**
 * The most a place is of any of several things.
 * @param {LandSite} site - The record.
 * @param {readonly string[]} what - The names of its shares, as {@link UNFARMED}.
 * @returns {number} The greatest of them, 0 to 1.
 */
export function mostOf(site, what) {
  let most = 0;
  for (let i = 0; i < what.length; i++) if (site[what[i]] > most) most = site[what[i]];
  return most;
}
