/**
 * A creature's skin made ready to move: its net (creature-net.js) thinned to each level of detail, every point following up to four
 * bones (skin-weights.js).
 *
 * ```js
 * const field = createCreatureField([{ ball: [0, 0.6, 0], r: [0.2, 0.25, 0.4], bone: 0 }, { ball: [0, 0.8, 0.45], r: [0.12, 0.12, 0.15], bone: 1, k: 0.05 }]);
 * const even = { x: () => 0.04, y: () => 0.04, z: () => 0.04 };
 * const plan = { field, spacing: even, bones: 2, mirror: bone => bone, fine: () => 0.02, supple: () => 0.05 };
 * const { position, index, skinWeight } = atOnce(skinFrom(plan, 1200, atOnce(skinNet(plan)))); // 1200 triangles
 * ```
 *
 * @level matter
 * @need the skin drawn over a creature's muscles and bones, ready to bend
 * @module
 */

import { creatureNet, latticeLines, settle, touch } from '../bodies/creature-net.js';
import { relax, turnEdges } from '../meshes/mesh-even.js';
import { thinMesh } from '../meshes/mesh-thin.js';
import { SHARES, skinWeights } from '../bodies/skin-weights.js';

const SHADE_REACH = [0.02, 0.05, 0.1, 0.17], // how far out along its normal a point looks for the body closing over it
  SHADE_FADE = 0.6, // how much less each further look tells
  OPEN_REACH = 0.1, // the look that settles most points: one with room about its end is in the open, and is asked no further
  ROOM = 0.94, // of a look's length free about its end: nothing closes over the point
  SHADE = 1.9, // and how dark that leaves it
  FAR_LEVEL = 5000, // triangles: a skin of fewer spends them on the whole body, not on the face it is too far off to show
  EVENED = 3, // times a thinned skin's triangles are evened
  TURN = 512, // points between two yields
  WHOLE = 255;

/**
 * @typedef {object} CreaturePlan
 * @property {object} field A field (createCreatureField).
 * @property {{ x: (at: number) => number, y: (at: number) => number, z: (at: number) => number }} spacing The net's spacing along each axis.
 * @property {number} bones How many bones it has.
 * @property {(bone: number) => number} mirror The bone on the other side of the body (the same one, for a bone of the middle).
 * @property {(x: number, y: number, z: number) => number} fine How small a feature of the field the skin shows there.
 * @property {(x: number, y: number, z: number) => number} supple How far the skin gives there: the reach the weights are spread over.
 * @property {(x: number, y: number, z: number) => number} [care] How much of the shape a thinner level must keep there (1).
 * @property {number} [closes] A skin of no more triangles than this is seen as an outline alone, and loses the small holes and bridges of the body to reach its number.
 */

const roomAt = (field, P, N, q, h) => field.at(P[q] + N[q] * h, P[q + 1] + N[q + 1] * h, P[q + 2] + N[q + 2] * h);

// How open to the sky and the ground round it each point is: 1 in the open, less where the body closes over it.
function* opennessOf(field, { position: P, normal: N }) {
  const open = new Float32Array(P.length / 3);
  for (let i = 0; i < open.length; i++) {
    if (i % TURN === 0) yield;
    open[i] = openAt(field, P, N, i * 3);
  }
  return open;
}

/**
 * The same of one point, the one at q in the places P and their unit ways out N.
 *
 * @param {{ at: Function }} field The creature's shape.
 * @param {ArrayLike<number>} P The places, three numbers each.
 * @param {ArrayLike<number>} N The unit ways out there.
 * @param {number} [q=0] Where in them the point begins.
 * @returns {number} How open it is to the light, 0 to 1.
 */
function openAt(field, P, N, q = 0) {
  // a ball that touches the skin at a point holds every smaller one that does: with room for one there is room for all within it
  let shut = 0,
    share = SHADE_FADE ** (SHADE_REACH.length - 1);
  if (roomAt(field, P, N, q, OPEN_REACH) >= OPEN_REACH * ROOM) {
    return 1;
  }
  for (let r = SHADE_REACH.length - 1; r >= 0; r--) {
    const h = SHADE_REACH[r],
      d = roomAt(field, P, N, q, h);
    if (d >= h * ROOM) break;
    shut += (share * Math.max(0, h - d)) / h;
    share /= SHADE_FADE;
  }
  return Math.max(0, 1 - (SHADE * shut) / 2.2);
}

/**
 * The net of one side of a creature, for `skinFrom` to thin.
 *
 * @param {CreaturePlan} plan
 * @param {number} [coarse] How many times wider than the plan's its spacing is: a skin of a few thousand triangles needs no finer net
 *   than it can keep, and a net's time goes by the square of its spacing.
 * @returns {Generator<void, object>} Its value at the end: the net.
 */
function* skinNet(plan, coarse = 1) {
  const [, x1, y0, y1, z0, z1] = plan.field.box,
    { x, y, z } = Object.fromEntries(Object.entries(plan.spacing).map(([axis, of]) => [axis, at => of(at) * coarse]));
  return yield* creatureNet(plan.field, {
    x: latticeLines(-x(0) / 2, x1 + 0.03, x),
    y: latticeLines(y0 - 0.02, y1 + 0.03, y),
    z: latticeLines(z0 - 0.03, z1 + 0.03, z),
  });
}

/**
 * A creature's skin of a number of triangles, both sides of the body together.
 * @param {CreaturePlan} plan
 * @param {number} target How many triangles.
 * @param {{ position: Float64Array, index: Uint32Array, middle: Uint8Array }} side The side it is thinned from: a net (`skinNet`), or the
 *   `half` of a finer skin, which is several times quicker.
 * @returns {Generator<void, { position: Float32Array, normal: Float32Array, index: Uint32Array, skinIndex: Uint8Array, skinWeight: Uint8Array,
 *   open: Float32Array, half: object }>} In the creature's own lengths; `open` is how open to the light each point is, and `half` the side
 *   it was mirrored from.
 */
function* skinFrom(plan, target, { position, index, middle }) {
  const { field, fine } = plan,
    reach = plan.spacing.x(0), // the furthest a point is moved at a time
    whole = target * 3 >= index.length * 2,
    // a far level is seen as an outline: it spends little on what the near one keeps
    care = plan.care && (target < FAR_LEVEL ? (...at) => Math.sqrt(plan.care(...at)) : plan.care),
    thin = whole
      ? { position, index: index.slice() }
      : yield* thinMesh(position, index, target / 2, {
          middle,
          closes: target <= plan.closes,
          care: care && Float32Array.from(middle, (_, i) => care(position[i * 3], position[i * 3 + 1], position[i * 3 + 2])),
        }),
    half = {
      position: Float64Array.from(thin.position),
      normal: new Float64Array(thin.position.length),
      middle: whole ? middle : Uint8Array.from(thin.from, i => middle[i]),
      index: thin.index,
    };
  yield* settle(field, half, reach, fine);
  if (!whole)
    for (let i = 0; i < EVENED; i++) {
      turnEdges(half.position, half.index);
      yield;
      relax(half.position, half.normal, half.index, half.middle);
      yield* touch(field, half, reach);
    }
  yield* settle(field, half, reach, fine);
  return mirrored(half, plan, yield* skinWeights(plan, half), yield* opennessOf(field, half));
}

// Both sides of the body from the one drawn, the points of the middle plane shared.
function mirrored(level, { bones, mirror }, weights, open) {
  const { index } = level,
    half = level.middle.length,
    other = new Uint32Array(half); // each point's image
  let count = half;
  for (let i = 0; i < half; i++) other[i] = level.middle[i] ? i : count++;
  const out = {
      position: new Float32Array(count * 3),
      normal: new Float32Array(count * 3),
      index: new Uint32Array(index.length * 2),
      skinIndex: new Uint8Array(count * 4),
      skinWeight: new Uint8Array(count * 4),
      open: new Float32Array(count),
      half: level,
    },
    slots = Math.max(4, bones), // a body of fewer than four bones fills the rest with none
    order = [...Array(slots).keys()],
    share = new Float64Array(slots);
  for (let i = 0; i < half; i++) {
    const w = i * SHARES,
      own = level.middle[i];
    share.fill(0);
    for (let u = w; u < w + SHARES && weights.bones[u] >= 0; u++) {
      const v = weights.shares[u],
        b = weights.bones[u];
      if (own && mirror(b) !== b) {
        share[b] += v / 2;
        share[mirror(b)] += v / 2;
      } else share[b] += v;
    }
    order.sort((a, b) => share[b] - share[a]);
    const sum = share[order[0]] + share[order[1]] + share[order[2]] + share[order[3]] || 1;
    for (const [v, side] of own
      ? [[i, 1]]
      : [
          [i, 1],
          [other[i], -1],
        ]) {
      for (let c = 0; c < 3; c++) {
        const flip = c === 0 ? side : 1;
        out.position[v * 3 + c] = level.position[i * 3 + c] * flip;
        out.normal[v * 3 + c] = level.normal[i * 3 + c] * flip;
      }
      out.open[v] = open[i];
      let rest = WHOLE;
      for (let c = 3; c >= 0; c--) {
        const bone = order[c],
          part = c ? Math.round((share[bone] / sum) * WHOLE) : rest;
        rest -= part;
        out.skinIndex[v * 4 + c] = part === 0 ? 0 : side < 0 ? mirror(bone) : bone;
        out.skinWeight[v * 4 + c] = part;
      }
    }
  }
  for (let t = 0; t < index.length; t += 3) {
    out.index.set([index[t], index[t + 1], index[t + 2]], t);
    out.index.set([other[index[t]], other[index[t + 2]], other[index[t + 1]]], index.length + t);
  }
  return out;
}

export { openAt, skinFrom, skinNet };
