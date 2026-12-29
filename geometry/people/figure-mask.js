/**
 * A mask that covers a figure's face, cut to that very face.
 *
 * ```js
 * const masked = (figure, head) => addFaceMask(figure, head, { colour: 0xe3ded2, patina: 0.2 }); // where a builder dresses the head
 * ```
 *
 * @level part
 * @need somebody with a mask over the face, cut to it, with holes for the eyes
 * @module
 */

import * as THREE from 'three';
import { C } from '../builder/primitives.js';
import { sculptMesh } from './figure-sculpt.js';
import { garmentTag, KIND } from '../bodies/garment-tags.js';

const FRONT = 0.12,
  EYE_RADIUS = 0.145,
  LIFT = 1.035;

/**
 * @typedef {object} FaceMaskLook
 * @property {number} [colour=0xe3ded2] The mask's ground colour, sRGB hex.
 * @property {number} [markColour=0x282526] Colour of its painted marks, sRGB hex.
 * @property {Array<{ points: number[][], width?: number }>} [marks=[]] Polyline marks in face-direction coordinates (x across,
 *   y up); width is in the same units. These follow the fitted face rather than floating in front of it.
 * @property {number} [eyeRadius=0.145] Angular radius of each eye opening. Set zero for a mask with no eye openings.
 * @property {number} [wrap=0.12] How far round the cheeks the mask reaches; larger values reach further back.
 * @property {number} [projection=0.0025] Metres the shell stands clear of the skin.
 * @property {number} [patina=0.08] Strength of quiet lacquer/wood grain variation (0 is smooth).
 */

function segmentDistance(x, y, ax, ay, bx, by) {
  const dx = bx - ax,
    dy = by - ay,
    length = dx * dx + dy * dy,
    t = length ? THREE.MathUtils.clamp(((x - ax) * dx + (y - ay) * dy) / length, 0, 1) : 0;
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
}

function markAt(marks, x, y) {
  let strength = 0;
  for (const { points, width = 0.018 } of marks) {
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1],
        [bx, by] = points[i];
      strength = Math.max(strength, 1 - segmentDistance(x, y, ax, ay, bx, by) / width);
    }
  }
  return THREE.MathUtils.clamp(strength, 0, 1);
}

/**
 * Adds a fitted face mask to a figure's existing head geometry. Eye openings are cut around the actual eye positions of that
 * head, and the shell and its marks are part of the same skinned body, not separate meshes or materials.
 *
 * @param {object} fig The figure builder state supplied to its head-dressing hooks.
 * @param {object} head The built head returned by `buildHead`.
 * @param {FaceMaskLook} [look={}] The mask's colour, openings and painted marks.
 */
export function addFaceMask(fig, head, look = {}) {
  const { body, HY: headHeight } = fig,
    colour = C(look.colour ?? 0xe3ded2),
    marks = look.marks ?? [],
    markColour = C(look.markColour ?? 0x282526),
    eyeRadius = look.eyeRadius ?? EYE_RADIUS,
    projection = look.projection ?? 0.0025,
    patina = look.patina ?? 0.08,
    eyes = [];
  if (eyeRadius > 0 && head.fn.eye)
    for (const side of [-1, 1]) {
      const { x, y, z, r } = head.fn.eye,
        direction = new THREE.Vector3();
      head.fn.under(side * x, y, z + r, direction);
      eyes.push(direction);
    }
  const shape = (direction, out, channels) => {
      head.fn.skull(direction, out);
      out.multiplyScalar(LIFT);
      // The skull surface is under the features. Leave room over the brow and chin without
      // moving the eye openings away from the lids or pushing the sides off the cheeks.
      if (direction.z > 0) {
        const brow = THREE.MathUtils.smoothstep(direction.y, 0.04, 0.15) * THREE.MathUtils.smoothstep(-direction.y, -0.38, -0.25);
        const chin = THREE.MathUtils.smoothstep(-direction.y, 0.6, 0.82);
        out.z += projection + direction.z * (0.004 * brow + 0.006 * chin);
      }
      channels[0] = markAt(marks, direction.x, direction.y);
      channels[1] = 1 - patina * (0.5 + 0.5 * Math.sin(direction.x * 41 + direction.y * 23) * Math.sin(direction.z * 37));
    },
    cut = (x, y, z) => {
      if (z < (look.wrap ?? FRONT) || y < -0.91) return true;
      for (const eye of eyes) {
        const distance = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
        if (distance < eyeRadius) return true;
      }
      return false;
    },
    previousTag = body.tv,
    // The fitted surface depends on this person's head and marks, so it cannot share another mask's cached sculpt.
    cacheKey = `fitted-face-mask-${head.kind}-${JSON.stringify(head.H)}-${JSON.stringify(marks)}-${eyeRadius}-${projection}-${patina}`;
  body.tv = garmentTag(0, KIND.leather); // a hard lacquered or wooden shell, with no cloth weave
  head.hd.sc(sculptMesh(cacheKey, 10, shape), colour, markColour, cut, headHeight);
  body.tv = previousTag;
}
