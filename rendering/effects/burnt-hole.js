/**
 * A hole burnt through a floor, a deck or a sail: black where it is gone, a rim that glows and cools, and char about it.
 *
 * ```js
 * import { createBurntHole } from 'roamwright/rendering/effects/burnt-hole.js';
 *
 * const hole = createBurntHole({ gone: 0.16, seed: 3, parent: scene });
 * hole.cool(2.5); // in every frame, the seconds since it was burnt
 * ```
 *
 * @level part
 * @need a hole burnt through a floor, its edge still alight
 * @module
 */
import { Group } from 'three';
import { raggedRing } from '../../geometry/shapes/laid-outlines.js';
import { createLaidShapes } from '../land/laid-marks.js';

/** Its breadths and its heat unless told otherwise: metres, seconds, colours. */
export const BURNT_HOLE = Object.freeze({
  gone: 0.16, // from its middle to where nothing is left
  alight: 0.19, // to where it glows
  charred: 0.34, // to where it is black
  char: 0x1a1512, // the colour of that, sRGB hex
  through: 0x050505, // and of what is seen through it
  glow: [1.5, 0.6, 0.12], // the light of the rim while it is hottest, linear
  ash: [0.08, 0.04, 0.03], // and its colour when it is cold
  cools: 5, // the seconds in which it loses two thirds of its heat
});

/**
 * Makes one, lying at its parent's ground.
 *
 * @param {object} [options] What `BURNT_HOLE` holds, each its own if left out, and:
 * @param {number} [options.seed=1] What makes its edges its own.
 * @param {string} [options.name] Its name.
 * @param {Object3D} [options.parent] What it lies on.
 * @returns {{ group: Group, cool: (seconds: number) => void }} The hole, and what sets it for the seconds since it was burnt.
 */
export function createBurntHole({ seed = 1, name = 'Burnt hole', parent = null, ...given } = {}) {
  const { gone, alight, charred, char, through, glow, ash, cools } = { ...BURNT_HOLE, ...given },
    group = new Group(),
    ring = (radius, color, up, n) => createLaidShapes([raggedRing(radius, { seed: seed + 10 * n })], { color, up }),
    rim = ring(alight, 0xffffff, 0.008, 1);
  group.add(ring(charred, char, 0.004, 0), rim, ring(gone, through, 0.012, 2));
  group.name = name;
  parent?.add(group);
  return {
    group,
    cool(seconds) {
      const heat = Math.exp(-seconds / cools) * (0.85 + 0.15 * Math.sin(seconds * 11));
      rim.material.color.setRGB(...ash.map((cold, i) => cold + glow[i] * heat));
    },
  };
}
