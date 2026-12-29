/** The hill of Galata down to the water of today, for the page and its workers alike: the ground both Galatas share, levelled by the water as it is now, with the streets there. @module */
import { workedHeights } from 'roamwright/geometry/ground/ground-heights.js';
import { createGalataGround } from '../galata-ground/ground.js';
import { STREETS_BELOW, gradesBelow } from './karakoy.js';
import { layTown } from './streets.js';

const shared = createGalataGround();

/** The ground: `heightAt`, `shoreAt` and its `map`, whose streets go on to the water. */
export const hill = {
  ...shared,
  heightAt: workedHeights({ heightAt: shared.heightAt, grades: gradesBelow(shared.shoreAt) }),
  map: { ...shared.map, streets: [...shared.map.streets, ...STREETS_BELOW] },
};
/** What is laid on it. @returns {object} For `createLaidLand`, and for the workers that build its tiles. */
export const landOptions = () => layTown(hill);
