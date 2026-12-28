/**
 * The buildings that are walked into, one file each: `<name>.js` has a plan (docs/walk-in-buildings.md), or a list of plans, as its default, in the
 * campus's own metres. A building appears by its file and its name here; the closed body with that name as its `file` in `data/houses.js` then goes.
 * @module
 */

/** The files by their names. */
export const BUILDINGS = {};

/** Their plans, each with what stands round it. */
export const plans = Object.values(BUILDINGS).flatMap(file =>
  [file.default].flat().map((plan, i) => ({ ...plan, around: plan.around ?? [file.around].flat()[i] })),
);
