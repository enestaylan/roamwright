/**
 * The join of a head's neck and the body it stands on: the foot of the neck is moved onto the body's form and lit and lined as the
 * body is, so that the two skins are one.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { bodyForm } from './body-form.js';
import { FLESH } from './flesh-mesh.js';

/**
 * Where a person's head and neck meet their body, metres in the figure's own size. `HEAD_AT` is where the head's own middle stands:
 * its height, and how far forward; `BODY_SKIN` and `OPEN` say how the body's skin is cut open for the neck.
 */
const AXIS = -0.032, // how far forward the middle of the neck stands at its foot
  NEAR_ENOUGH = 2e-5, // metres
  SLANT = 0.42, // how much lower on the neck a point counts for each part it is out to the side, where the shoulders begin higher than the throat ends
  OVER = [0.0009, -0.0016, -166, -185], // how far over the body's skin the head's neck lies, sinking into it at its foot, between these heights
  THROAT = [-140, -174], // over which the pit of the throat passes onto the body's form at the latest
  MEETS = [-118, -160], // over which heights (the head's millimetres) the head's neck passes onto the body's form
  HEAD_AT = [1.665, -0.001], // where the middle of the sculpted head stands
  OPEN = 226, // how open to the light bare skin is, of 255
  BODY_SKIN = FLESH.skin + 0.05; // the tag of the body's bare skin: hardly lined

/**
 * How far down the neck a point of the figure counts, in the head's millimetres.
 *
 * @param {number} x Across, metres; `y` up and `z` forward likewise.
 * @param {number} y
 * @returns {number} Millimetres.
 */
export const low = (x, y) => (y - HEAD_AT[0]) * 1000 - SLANT * Math.abs(x) * 1000;
// How far a point of a head's neck has passed onto the body's form: how low it is (`low`) and how far forward, in the head's millimetres.
const passed = (down, forward) =>
  // (the lower the further forward: a chin and what hangs under it are left as they are, but not the pit of the throat)
  Math.max(sstep(MEETS[0], MEETS[1], down + 1.1 * Math.max(0, forward - 6)), sstep(THROAT[0], THROAT[1], down));

/**
 * Moves the foot of a head's neck onto the form of the body it stands on, so that the two skins are one.
 * @param {object} build - body-build.js's.
 * @returns {{ onto: function(number[]): number[], facing: function(object): void, facingAt: function(number[], number[]): number }} `onto`: of a point in the figure, moved in place;
 *   `facing`: gives the neck in a head's flesh (FleshMesh) the body's normals, and its light and lines, as its points were moved; `facingAt`: how far
 *   a point has passed onto the body's form, and the body's way out there, put into its second argument.
 */
export function ontoBody(build) {
  const field = bodyForm('body', build.fem),
    moved = [0, 0, 0],
    step = 0.002;
  // the build only widens the neck and deepens it: undone, a point is on the sculpted body
  const widened = y => {
    build.shape(0.05, y, 0.05, false, moved);
    return [moved[0] / 0.05, moved[2] / 0.05];
  };
  // and further out by less: where on the sculpted body a point of this one is
  const undone = (x, y, z) => {
    const [kx, kz] = widened(y);
    let [ux, uz] = [x / kx, z / kz];
    for (let round = 0; round < 3; round++) {
      build.shape(ux, y, uz, false, moved);
      ux += (x - moved[0]) / kx;
      uz += (z - moved[2]) / kz;
    }
    return [ux, uz];
  };
  const slope = (x, y, z) => [
    (field.at(x + step, y, z) - field.at(x - step, y, z)) / (2 * step),
    (field.at(x, y + step, z) - field.at(x, y - step, z)) / (2 * step),
    (field.at(x, y, z + step) - field.at(x, y, z - step)) / (2 * step),
  ];
  // How far a point of the neck in the figure has passed onto the body's form; if it has, `n` becomes the body's way out there.
  const facingAt = (point, n) => {
    const share = passed(low(point[0], point[1]), (point[2] - HEAD_AT[1]) * 1000);
    if (!share) return 0;
    const [kx, kz] = widened(point[1]),
      [x, z] = undone(point[0], point[1], point[2]),
      way = slope(x, point[1], z);
    way[0] /= kx;
    way[2] /= kz;
    const l = Math.hypot(...way) || 1;
    for (let k = 0; k < 3; k++) n[k] = way[k] / l;
    return share;
  };
  return {
    onto(point) {
      const down = low(point[0], point[1]),
        share = passed(down, (point[2] - HEAD_AT[1]) * 1000);
      if (!share) return point;
      const over = lerp(OVER[0], OVER[1], sstep(OVER[2], OVER[3], down)),
        [kx, kz] = widened(point[1]);
      // out from the neck's middle to the form, rising to the sides so that a point stays as low as it was: straight to the nearest
      // skin the points would crowd together where the neck's side runs out nearly flat into the shoulders
      const [ox, oz] = [point[0] / kx, point[2] / kz - AXIS],
        away = Math.hypot(ox, oz) || 1,
        [dx, dz] = [ox / away, oz / away],
        dy = SLANT * Math.abs(dx) * kx,
        foot = point[1] - dy * away;
      const from = t => field.at(dx * t, foot + dy * t, AXIS + dz * t);
      let t = away;
      for (let round = 0; round < 6; round++) {
        const here = from(t),
          by = (here - over) / Math.max(0.45, (from(t + step) - here) / step);
        t = Math.max(0.01, t - by);
        if (Math.abs(by) < NEAR_ENOUGH) break;
      }
      build.shape(dx * t, foot + dy * t, AXIS + dz * t, false, moved);
      for (let k = 0; k < 3; k++) point[k] = lerp(point[k], moved[k], share);
      return point;
    },
    facingAt,
    facing({ position, normal, aFace, aTag, count }) {
      const n = [0, 0, 0];
      for (let i = 0; i < count; i++) {
        const share = facingAt([position[i * 3], position[i * 3 + 1], position[i * 3 + 2]], n);
        if (!share) continue;
        const full = Math.hypot(normal[i * 4], normal[i * 4 + 1], normal[i * 4 + 2]);
        for (let k = 0; k < 3; k++) normal[i * 4 + k] = Math.round(lerp(normal[i * 4 + k], n[k] * full, share));
        const light = aFace[i * 4 + 2] & 255;
        aFace[i * 4 + 2] += Math.round((OPEN - light) * share);
        aTag[i] = lerp(aTag[i], BODY_SKIN, share);
      }
    },
  };
}

export { BODY_SKIN, HEAD_AT, OPEN };
