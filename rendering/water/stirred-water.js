/**
 * A sheet of still water that something stirs from below: a few steps of it whirl, heap up and foam about one place, and the rest lies calm to the
 * horizon. The outer squares of the same sheet are stretched, so that it is one draw and has no seam. It is drawn with a material of water that reads
 * a stream's current (`aCurrent`, `aFlow`, `aBank`; `streamWater` of terrain and rendering/water).
 *
 * ```js
 * import { stirredWater } from 'roamwright/rendering/water/stirred-water.js';
 *
 * const sheet = stirredWater({ wide: 4, span: 400, reach: 1.6 }); // a geometry, about the place that is stirred
 * console.log(sheet.attributes.aCurrent.count);
 * ```
 *
 * @level part
 * @need water in turmoil over one spot of a pond or a mere: something sinks, drowns or rises there
 * @module
 */
import * as THREE from 'three';
import { sstep } from '../../math/numbers/scalar.js';
import { waterPlane } from './water-material.js';

const HEAPS = 0.034, // metres its small waves stand up where it is stirred the most
  EYE = 0.24; // metres of calm at its middle

/**
 * Makes the sheet, flat on y = 0 but for its waves.
 *
 * @param {object} [options]
 * @param {number} [options.wide=4] The part that is drawn finely, metres on a side.
 * @param {number} [options.span=400] The whole sheet, metres on a side.
 * @param {number} [options.cells=40] Squares along the fine part's side.
 * @param {number} [options.reach=1.61] How far from the middle the water is stirred, metres; within a third of that it is at its wildest.
 * @returns {THREE.BufferGeometry}
 */
export function stirredWater({ wide = 4, span = 400, cells = 40, reach = 1.61 } = {}) {
  const sheet = waterPlane(wide, wide, cells, cells),
    { position } = sheet.attributes,
    attribute = size => new THREE.BufferAttribute(new Float32Array(position.count * size), size),
    [current, flow, bank] = [2, 3, 4].map(attribute),
    outer = value => (Math.abs(value) === wide / 2 ? (value * span) / wide : value);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i),
      bend = z + x * 0.21 + Math.sin(x * 6) * 0.12,
      far = Math.hypot(x, bend * 1.34),
      force = sstep(reach, reach * 0.36, far) * sstep(0, EYE, far),
      crest = Math.sin(far * 14 + x * 5) + Math.sin(17 * z - 7 * x),
      curl = Math.sin(8 * bend - 4 * x + 2 * Math.cos(5 * x));
    position.setXYZ(i, outer(x), force * crest * HEAPS, outer(z));
    current.setXY(i, -bend * force, x * force);
    flow.setXYZ(i, far - reach / 3, 64 * z + 27 * x + 3 * crest, force * (0.69 + crest * 0.23 + 0.28 * curl));
    bank.setXYZW(i, 4, 1, 100, 67 * far + 15 * bend + 4 * curl);
  }
  sheet.setAttribute('aCurrent', current);
  sheet.setAttribute('aFlow', flow);
  sheet.setAttribute('aBank', bank);
  return sheet;
}
