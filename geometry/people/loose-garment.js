/**
 * What somebody throws on over all they wear and casts off again: a wide cloak with an open hood. It hangs from the foot of
 * the neck, so that it can be put on, taken off and left on the ground.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { hoodedCloak } from 'roamwright/geometry/people/loose-garment.js';
 *
 * const into = new GeometryBuilder();
 * hoodedCloak(into, { cloth: 0x968467, detail: 1 });
 * ```
 *
 * The first cloak takes most of a second, for its cloth is let fall and settles (garment-part.js): build it in a worker where a page is running.
 *
 * @level part
 * @need a cloak to throw on and cast off
 * @module
 */

import { Matrix4 } from 'three';
import { definePart, inFrame, jointAt } from '../builder/assemble.js';
import { paint } from '../builder/stuff.js';
import { loft } from './figure-sculpt.js';
import { garment } from './garment-part.js';

const NECK = 1.53, // metres from the ground to where it hangs, on whoever it is cut for
  HOOD = [
    // height, half its breadth, half its depth, how far back
    [-0.13, 0.3, 0.2, 0], // it lies over the shoulders of the cloak
    [-0.08, 0.264, 0.185, 0],
    [-0.035, 0.212, 0.168, 0],
    [0.005, 0.17, 0.158, 0],
    [0.056, 0.15, 0.159, 0],
    [0.17, 0.148, 0.155, 0],
    [0.23, 0.134, 0.143, 0],
    [0.275, 0.106, 0.117, -0.005],
    [0.305, 0.064, 0.076, -0.015],
    [0.318, 0.01, 0.014, -0.022],
  ],
  OPEN = { a0: 2.32, a1: 7.11 }; // the way round that a hood goes, open at the face
const ringsOf = (rows, colour) => rows.map(([y, across, deep, back]) => [y, across, deep, 0, back, colour]);

/** A cloak with a hood: `cloth` is its colour, `build` how broad whoever it goes over is with all they wear, `hem` its height over the ground. */
export const hoodedCloak = definePart(
  'hoodedCloak',
  { cloth: [0x8a7a62], build: [1.45, 0.6, 2, 'times'], hem: [0.36, 0.05, 1.3, 'm'] },
  (into, own) => {
    const { cloth, build, hem, detail, seed } = own;
    inFrame(into, own, () => loft(into, 0, 0, 0, ringsOf(HOOD, paint(into, cloth)), 26, OPEN));
    const at = (own.at ?? new Matrix4()).clone().multiply(new Matrix4().makeTranslation(0, -NECK, 0));
    garment(into, { cut: 'cloak', colour: cloth, build, hem, detail, seed, at, bone: own.bone });
    return { neck: jointAt(own, 0) };
  },
);
