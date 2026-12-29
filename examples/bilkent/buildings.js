/**
 * The buildings that are walked into, one file each: `buildings/<name>.js` has a plan (docs/walk-in-buildings.md), or a list of plans, as its default, in
 * the campus's own metres, and what stands round it as `around`. A building appears by its file and its name here; the closed body with that name as its
 * `file` in `data/houses.js` then goes.
 * @module
 */
import * as eb from './buildings/eb.js';
import * as ee from './buildings/ee.js';
import * as ff from './buildings/ff.js';
import * as foodCourt from './buildings/food-court.js';
import * as marmara from './buildings/marmara.js';
import * as rectorate from './buildings/rectorate-ea.js';
import * as sa from './buildings/sa.js';
import * as saygun from './buildings/saygun.js';
import * as sportsHall from './buildings/sports-hall.js';
import * as v from './buildings/v.js';

/** The files by their names: what makes a closed body give way to a building with rooms. */
export const BUILDINGS = {
  eb,
  ee,
  ff,
  'food-court': foodCourt,
  marmara,
  'rectorate-ea': rectorate,
  sa,
  saygun,
  'sports-hall': sportsHall,
  v,
};

/** The plan of every one of them, each with what stands round it: for the ground (`campusGround`) and for `standWorldPremises`. */
export const plans = Object.values(BUILDINGS).flatMap(file =>
  [file.default].flat().map((plan, i) => ({ ...plan, around: plan.around ?? [file.around].flat()[i] })),
);
