/**
 * What every sculpted creature is put together with (a horse, a dog, an ox): a store of the bodies already sculpted, one to a build whatever
 * its colours, and the skin coloured and laid before the parts a builder has drawn on it.
 *
 * @level part
 * @module
 */

import { openAt, skinFrom, skinNet } from './creature-skin.js';
import { wayOut } from './creature-hair.js';
import { keepPatch } from './coat-shares.js';

const NO_PATCH = [0, 0, 0],
  AT_ONCE = 1500; // points of a skin coloured between two yields

/**
 * A store of sculpted bodies. A build's shape is drawn once and thinned to each detail it is asked for; the last few are kept.
 * @param {object} o
 * @param {(build: object) => (import('./creature-skin.js').CreaturePlan & { landmarks: object, outline?: () => object })} o.plan `outline` makes a field
 *   with nothing finer than the net of the two lighter details can follow; without it they are drawn from the near one's.
 * @param {(build: object) => string} o.key What a build's shape is made of: two builds of one key share a body.
 * @param {number[]} o.triangles How many a skin has at each detail, 0 far to 2 near.
 * @param {[number, number]} o.coarse How much wider than its plan's the net of the two lighter details is, and the near one's.
 * @param {number} [o.most] How many bodies are kept.
 * @returns {(build: object) => { plan: object, field: object, landmarks: object, skin: (detail: number, finer?: number) => Generator<void, object> }}
 *   `skin` draws the body at a detail. Whoever wears a finer one too names it (`finer`), and the lighter is thinned from that one, with no
 *   net of its own.
 */
function createBodyStore({ plan: planOf, key: keyOf, triangles, coarse, most = 6 }) {
  const bodies = new Map();
  return build => {
    const key = keyOf(build);
    let body = bodies.get(key);
    if (body) bodies.delete(key);
    else {
      const plan = planOf(build),
        skins = new Map();
      let light = null, // the net the two lighter details are thinned from; the near one's serves once
        far = null; // and the plan they are drawn by
      function* skin(detail, finer = detail) {
        const of = finer === detail ? detail : finer + '>' + detail;
        if (skins.has(of)) return skins.get(of);
        let made;
        if (finer !== detail) made = yield* skinFrom(plan, triangles[detail], (yield* skin(finer)).half);
        else if (detail > 1) made = yield* skinFrom(plan, triangles[detail], yield* skinNet(plan, coarse[1]));
        else {
          far ??= plan.outline ? { ...plan, field: plan.outline() } : plan;
          made = yield* skinFrom(far, triangles[detail], (light ??= yield* skinNet(far, coarse[0])));
        }
        skins.set(of, made);
        return made;
      }
      body = { plan, field: plan.field, landmarks: plan.landmarks, skin };
    }
    bodies.set(key, body); // back in as the last one used
    if (bodies.size > most) bodies.delete(bodies.keys().next().value);
    return body;
  };
}

/**
 * The two bones a skin follows most at the point of it nearest to `at`, and the first one's share of them.
 *
 * @param {object} o
 * @param {ArrayLike<number>} o.position The skin's points.
 * @param {ArrayLike<number>} o.skinIndex Their bones, four each.
 * @param {ArrayLike<number>} o.skinWeight And the bones' shares.
 * @param {number[]} at The point.
 * @returns {[number, number, number]} The two bones, and the first one's share of both.
 */
function bonesAt({ position, skinIndex, skinWeight }, at) {
  let nearest = 0,
    least = Infinity;
  for (let i = 0; i < position.length; i += 3) {
    const d = (position[i] - at[0]) ** 2 + (position[i + 1] - at[1]) ** 2 + (position[i + 2] - at[2]) ** 2;
    if (d < least) {
      least = d;
      nearest = (i / 3) * 4;
    }
  }
  const [a, b] = [0, 1, 2, 3].map(k => nearest + k).sort((m, n) => skinWeight[n] - skinWeight[m]);
  return [skinIndex[a], skinIndex[b], skinWeight[a] / (skinWeight[a] + skinWeight[b])];
}

/**
 * Puts a skin's triangles, coloured, before what a builder has made, as the compact arrays `GB.parts` gives.
 * @param {object} skin A skin of `skinFrom` (`geometry/animals/creature-skin.js`).
 * @param {(col: number[], x: number, y: number, z: number, nx: number, ny: number, nz: number, open: number) => void} colour Writes the
 *   colour and the tag at a point of it.
 * @param {number} scale Metres to one of the creature's own lengths.
 * @param {object} rest The builder's arrays.
 * @param {(colour: number[], ...point: number[]) => number} [patch] For a coat with patches: writes the colour a point has within one, asked as
 *   `colour` is, and gives how far within it is (`keepPatch` of geometry/animals/coat-shares.js).
 * @returns {Generator<void, object>} In steps, so that no frame waits for a whole coat: the arrays of both, and with `patch` the corners' `aRest`.
 */
function* withSkin(skin, colour, scale, rest, patch) {
  const { position, normal, index, open } = skin,
    corners = index.length,
    more = rest.position.length / 3,
    out = {};
  for (const name of Object.keys(rest)) out[name] = new rest[name].constructor((corners + more) * (rest[name].length / more));
  const col = [0, 0, 0, 0],
    count = open.length,
    colours = new Uint8Array(count * 3),
    tags = new Float32Array(count),
    patches = patch && new Int16Array(count * 4);
  for (let i = 0; i < count; i++) {
    if (i % AT_ONCE === AT_ONCE - 1) yield;
    const q = i * 3;
    colour(col, position[q], position[q + 1], position[q + 2], normal[q], normal[q + 1], normal[q + 2], open[i]);
    for (let c = 0; c < 3; c++) colours[q + c] = Math.max(0, Math.min(255, Math.round(col[c] * 255)));
    tags[i] = col[3];
    if (patch) {
      const within = patch(col, position[q], position[q + 1], position[q + 2], normal[q], normal[q + 1], normal[q + 2], open[i]);
      keepPatch(patches, i, col, within);
    }
  }
  for (let corner = 0; corner < corners; corner++) {
    const i = index[corner];
    for (let k = 0; k < 3; k++) {
      out.position[corner * 3 + k] = (k === 1 ? Math.max(0, position[i * 3 + 1]) : position[i * 3 + k]) * scale; // its feet stand flat
      out.normal[corner * 3 + k] = Math.round(normal[i * 3 + k] * 127);
      out.color[corner * 3 + k] = colours[i * 3 + k];
    }
    out.aTag[corner] = tags[i];
    for (let k = 0; k < 4; k++) {
      out.skinIndex[corner * 4 + k] = skin.skinIndex[i * 4 + k];
      out.skinWeight[corner * 4 + k] = skin.skinWeight[i * 4 + k];
    }
  }
  for (const name of Object.keys(rest)) out[name].set(rest[name], corners * (rest[name].length / more));
  if (patch) {
    out.aRest = new Int16Array((corners + more) * 4);
    for (let c = 0; c < corners; c++) for (let k = 0; k < 4; k++) out.aRest[c * 4 + k] = patches[index[c] * 4 + k];
    for (let c = corners; c < corners + more; c++) keepPatch(out.aRest, c, NO_PATCH, -1); // eyes, teeth and locks have their own colours whole
  }
  return out;
}

/**
 * What a hide wears at a point in the open, as a new [r, g, b, tag]: `at` writes it as `withSkin` asks for it.
 *
 * @returns {(p: number[], n: number[]) => number[]} The hide, asked with a point and the way out there.
 */
const hideAt =
  ({ at }) =>
  (p, n) => {
    const col = [0, 0, 0, 0];
    at(col, p[0], p[1], p[2], n[0], n[1], n[2], 1);
    return col;
  };

/**
 * The same of a sheet that lies on the body: lit and shaded as the skin of the body's field is there, whatever way the sheet is asked
 * for.
 *
 * @param {object} o
 * @param {Function} o.at The hide.
 * @param {object} field The shape of the body.
 * @returns {(p: number[]) => number[]} The hide, asked with a point.
 */
const hideOn =
  ({ at }, field) =>
  p => {
    const col = [0, 0, 0, 0],
      n = [0, 0, 0];
    wayOut(field, p[0], p[1], p[2], n);
    at(col, p[0], p[1], p[2], n[0], n[1], n[2], openAt(field, p, n));
    return col;
  };

/**
 * v with its share along the unit vector n taken out, made a unit again.
 *
 * @param {number[]} v The vector.
 * @param {number[]} n A unit vector.
 * @returns {number[]} A new vector.
 */
function squareTo(v, n) {
  const d = v[0] * n[0] + v[1] * n[1] + v[2] * n[2],
    u = v.map((c, i) => c - n[i] * d),
    l = Math.hypot(...u) || 1;
  return u.map(c => c / l);
}

/**
 * How much of each point of a sculpted skin follows the bones of its limbs and not those of the middle.
 *
 * @param {object} skin The skin (`skinFrom`).
 * @param {ArrayLike<number>} skin.skinIndex The bones each point follows, four to a point.
 * @param {ArrayLike<number>} skin.skinWeight And how much it follows each, 0 to 255.
 * @param {number} middle How many bones the middle has, counted first.
 * @returns {(i: number) => number} The share at a point, 0 to 1.
 */
const limbShare =
  ({ skinIndex, skinWeight }, middle) =>
  i => {
    let sum = 0;
    for (let k = i * 4; k < i * 4 + 4; k++) if (skinIndex[k] >= middle) sum += skinWeight[k];
    return sum / 255;
  };

export { bonesAt, createBodyStore, hideAt, hideOn, limbShare, squareTo, withSkin };
