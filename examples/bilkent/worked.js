/**
 * What of the campus's ground is worked out once and written down, for it takes seconds and never changes by itself: `node scripts/write-worked.mjs examples/bilkent` writes `data/worked.js`
 * anew, whenever a road, a car park or a door of the houses has changed. A test says when that was forgotten.
 * @module
 */
import { packLines } from 'roamwright/math/plane/packed-lines.js';
import { layCountry } from 'roamwright/geometry/ground/laid-country.js';
import { laidPlans } from './buildings.js';
import { askedOfWays, campusGround } from './ground.js';
import { bareLand, gradeCampus } from './levels.js';
import { groundSpots } from 'roamwright/geometry/premises/house-ground.js';
import { staffHouses, workKerbs } from './outskirts.js';
import { workBays } from './roads.js';

function groundAtHouses() {
  const { heightAt } = layCountry(campusGround(laidPlans));
  return staffHouses(bareLand).map(({ place }) => groundSpots(place.walls, place.door).map(([x, z]) => [heightAt(x, z)]));
}

let anew = null;
const notedAnew = () => (anew ??= campusGround(laidPlans, true).noted);

/** Each by its name: what is written. In this order, for the later ones read the ones before. */
export const WORKED = {
  /** The one kerb round all roads and car parks, `[x, z]`. */
  KERBS: () => packLines(workKerbs()),
  /** Which bays of each car park have room, a figure for each. */
  BAYS_FIT: () => workBays(),
  /** The roads as they are levelled, `[x, y, z]`. */
  STREETS: () => packLines(gradeCampus({ ...askedOfWays(laidPlans).asked, isAnew: true }).levelled),
  /** How high each car park lies, at the points its ground is held at. */
  LOT_HEIGHTS: () => packLines(gradeCampus({ ...askedOfWays(laidPlans).asked, isAnew: true }).lots.map(lot => lot.heldAt().map(y => [y]))),
  /** Where no other road comes near each road, place by place as what is painted on them asks. */
  ROADS_ALONE: () => notedAnew().alone.text(),
  /** Which kerbs go round a reservation, and where a pavement may lie beside the others. */
  WALKS_OPEN: () => notedAnew().walks.text(),
  /** The finished ground round each of the staff's houses and before its door, at the places `groundSpots` names, to the centimetre. */
  LOJMAN_GROUND: () => packLines(groundAtHouses(), 0.01),
};
