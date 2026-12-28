/**
 * The join of a head and the neck it stands on: below the jaw and the skull a head's skin is laid on the body's neck, and lit and lined as the
 * body is, so that the two skins are one.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { bodyForm } from './body-form.js';
import { FLESH } from './flesh-mesh.js';
import { HEAD_AT } from './head-form.js';
import { AXIS } from './neck-form.js';
import { neckFollow } from './neck-follow.js';
import { RISES, skinAlong } from './neck-shape.js';
import { CHEST, HEAD, NECK } from '../bodies/figure-bones.js';

const OVER = [0.0009, -0.0016, -158, -178], // how far over the body's skin the head's neck lies, sinking into it at its foot, between these heights
  SLANT = 0.42, // how much lower on the neck a point counts for each part it is out to the side, where the shoulders begin higher than the throat ends
  // where the head ends and its neck begins, in the head's millimetres: at the middle of its depth, how much lower for each one forward, up to the chin, and how much
  // higher for each one back, up to the hollow under the skull; and over how many the one passes into the other
  BEGINS = { at: -80, fore: 0.85, back: 0.42, over: 36 },
  STEP = 0.0015, // metres
  // the shade of the jaw lies on the throat, how much of it is kept, and between which heights it ends; and the folds round a neck, how far one's skin is told to be lined for them, and
  // between which heights that goes over to the body's
  SHADED = [-112, -152],
  IN_SHADE = 0.25,
  FOLDED = 0.9,
  BARE = [-158, -180],
  NECK_BONES = [HEAD, NECK, CHEST],
  HOLDS = { [HEAD]: 1, [NECK]: 0, [CHEST]: -1 },
  _follows = [1, 0],
  UNDONE = 6; // rounds in which a point's place on the sculpted body is found
/** How open to the light the body's bare skin is, of 255. */
const OPEN = 226;
/** The tag of the body's bare skin: hardly lined. */
const BODY_SKIN = FLESH.skin + 0.05;

/**
 * How far down the neck a point of the figure counts, in the head's millimetres.
 *
 * @param {number} x Across, metres; `y` up and `z` forward likewise.
 * @param {number} y
 * @returns {number} Millimetres.
 */
export const low = (x, y) => (y - HEAD_AT[0]) * 1000 - SLANT * Math.abs(x) * 1000;
// How far a point of the head's skin has passed onto the neck: by how low it is and how far forward, in the head's millimetres.
const passed = (y, z) => {
  const begins = BEGINS.at - (z > 0 ? BEGINS.fore : BEGINS.back) * z;
  return sstep(begins, begins - BEGINS.over, y);
};

/**
 * Lays the skin of a head's neck on the neck of the body it stands on (neck-form.js), so that the two skins are one.
 * @param {object} build - body-build.js's.
 * @returns {{ onto: function(number[]): number[], facing: function(object): void, facingAt: function(number[], number[]): number, heldAt: function(number, number): number[] }} `onto`: of a point in the figure, moved in place;
 *   `facing`: gives the neck in a head's flesh (FleshMesh) the body's normals, and its light and lines, as its points were moved; `facingAt`: how far
 *   a point has passed onto the body's form, and the body's way out there, put into its second argument; `heldAt`: the two bones it then follows, and the share of the first.
 */
export function ontoBody(build) {
  const field = bodyForm('body', build.fem),
    moved = [0, 0, 0],
    from = [0, 0, 0],
    way = [0, 0, 0],
    beside = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
  const shareOf = point => passed((point[1] - HEAD_AT[0]) * 1000, (point[2] - HEAD_AT[1]) * 1000);
  // where on the sculpted body a point of this one is
  const undone = point => {
    for (let k = 0; k < 3; k++) from[k] = point[k];
    for (let round = 0; round < UNDONE; round++) {
      build.shape(from[0], from[1], from[2], false, moved);
      for (let k = 0; k < 3; k++) from[k] += point[k] - moved[k];
    }
    return from;
  };
  // The way out of this body's skin at a place of the sculpted one: square to two ways along it there, moved as the build moves them.
  function wayOut([x, y, z], out) {
    way[0] = field.at(x + STEP, y, z) - field.at(x - STEP, y, z);
    way[1] = field.at(x, y + STEP, z) - field.at(x, y - STEP, z);
    way[2] = field.at(x, y, z + STEP) - field.at(x, y, z - STEP);
    const l = Math.hypot(...way) || 1,
      n = way.map(v => v / l),
      along = Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [1, 0, 0],
      a = Math.hypot(...along),
      u = along.map(v => v / a),
      v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]],
      [here, first, second] = beside;
    build.shape(x, y, z, false, here);
    build.shape(x + u[0] * STEP, y + u[1] * STEP, z + u[2] * STEP, false, first);
    build.shape(x + v[0] * STEP, y + v[1] * STEP, z + v[2] * STEP, false, second);
    for (let k = 0; k < 3; k++) {
      first[k] -= here[k];
      second[k] -= here[k];
    }
    out[0] = first[1] * second[2] - first[2] * second[1];
    out[1] = first[2] * second[0] - first[0] * second[2];
    out[2] = first[0] * second[1] - first[1] * second[0];
    const long = Math.hypot(...out) || 1,
      sign = out[0] * n[0] + out[1] * n[1] + out[2] * n[2] < 0 ? -1 : 1;
    for (let k = 0; k < 3; k++) out[k] *= sign / long;
  }
  // How far a point of the neck in the figure has passed onto the body's form; if it has, `n` becomes the body's way out there.
  const facingAt = (point, n) => {
    const share = shareOf(point);
    if (share) wayOut(undone(point), n);
    return share;
  };
  // What a point of the neck follows, as twoBones (far-face.js) gives it: `own` is what it follows where it was sculpted, 1 the head and -1 the chest and between them the
  // neck's bone; as far as it has passed onto the body it follows what the skin there does. Asked right after facingAt.
  const heldAt = (own, share) => {
    const [head, chest] = neckFollow(from[0] * 1000, (from[1] - HEAD_AT[0]) * 1000, (from[2] - HEAD_AT[1]) * 1000, _follows),
      goes = lerp(own, head - chest, share);
    return goes > 0 ? [HEAD, NECK, goes] : [CHEST, NECK, -goes];
  };
  return {
    onto(point) {
      const share = shareOf(point);
      if (!share) return point;
      const over = lerp(OVER[0], OVER[1], sstep(OVER[2], OVER[3], low(point[0], point[1]))),
        fore = point[2] - AXIS,
        away = Math.hypot(point[0], fore) || 1,
        [dx, dz] = [point[0] / away, fore / away],
        rise = RISES * Math.abs(dx),
        foot = point[1] - rise * away,
        // straight to the nearest skin the points would crowd together where the neck's side runs out nearly flat into the shoulders
        t = skinAlong(field, foot, Math.abs(dx), dz);
      build.shape(dx * (t + over), foot + rise * (t + over), AXIS + dz * (t + over), false, moved);
      for (let k = 0; k < 3; k++) point[k] = lerp(point[k], moved[k], share);
      return point;
    },
    facingAt,
    heldAt,
    facing({ position, normal, aFace, aTag, skinIndex, skinWeight, count }) {
      const n = [0, 0, 0],
        { creases } = build.neck;
      for (let i = 0; i < count; i++) {
        const point = [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]],
          share = facingAt(point, n);
        if (!share) continue;
        const full = Math.hypot(normal[i * 4], normal[i * 4 + 1], normal[i * 4 + 2]);
        for (let k = 0; k < 3; k++) normal[i * 4 + k] = Math.round(lerp(normal[i * 4 + k], n[k] * full, share));
        const light = aFace[i * 4 + 2] & 255,
          down = low(point[0], point[1]);
        aFace[i * 4 + 2] += Math.round((OPEN - light) * share * lerp(IN_SHADE, 1, sstep(SHADED[0], SHADED[1], down)));
        // it goes with the body's skin beside it as the head turns, wherever on the head it was sculpted
        const bones = [0, 1, 2, 3].filter(k => skinWeight[i * 4 + k]).map(k => skinIndex[i * 4 + k]);
        if (bones.every(bone => NECK_BONES.includes(bone))) {
          let own = 0;
          for (let k = 0; k < 4; k++) own += (skinWeight[i * 4 + k] / 255) * HOLDS[skinIndex[i * 4 + k]] || 0;
          const [bone, , part] = heldAt(own, share);
          for (let k = 0; k < 4; k++) {
            skinIndex[i * 4 + k] = k ? NECK : bone;
            skinWeight[i * 4 + k] = k > 1 ? 0 : Math.round(255 * (k ? 1 - part : part));
          }
        }
        aTag[i] = lerp(aTag[i], lerp(FLESH.skin + FOLDED * creases ** 0.7, BODY_SKIN, sstep(BARE[0], BARE[1], down)), share);
      }
    },
  };
}

export { BODY_SKIN, HEAD_AT, OPEN };
