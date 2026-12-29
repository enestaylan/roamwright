/**
 * A bird whole, at a level of detail, as arrays for a geometry with an index: one skin from the bill to the tail under its feathers, the wings both folded and open (the pose
 * shows one or the other: motion/animals/bird-pose.js), tail and legs, each point following its bones.
 *
 * ```js
 * const raven = birdBody('raven', 1); // 2 near, 1 middle, 0 far
 * const geometry = geometryOf(raven);
 * ```
 *
 * @level whole
 * @need the shape of an eagle, an owl or a sparrow with every feather, to draw it myself
 * @module
 */

import { atOnce } from '../../runtime/frames/in-steps.js';
import { birdKind } from './bird-breeds.js';
import { drawFoldedWing } from './bird-folded-wing.js';
import { BIRD_BONE, birdFrame, sideBone } from './bird-frame.js';
import { billOf, drawHead } from './bird-head.js';
import { drawLeg } from './bird-legs.js';
import { BIRD_TAG, BirdMesh } from './bird-mesh.js';
import { plumageOf } from './bird-plumage.js';
import { bodyShape, drawContour, drawSkin } from './bird-skin.js';
import { drawOpenWing, drawTail } from './bird-wing.js';

const NEAR = 2,
  FIRST = sideBone(0, 0),
  SIDE = sideBone(1, 0) - FIRST,
  otherSide = bone => (bone >= FIRST && bone < FIRST + SIDE ? bone + SIDE : bone); // the bone of the side -x for one of the side +x
// Places along the body its rings stand at, and points to a ring, for each level of detail.
const RINGS = [
    [0, 0.35, 0.8, 1.3, 2, 2.4, 2.8, 3.1, 4],
    [0, 0.25, 0.65, 1.15, 1.65, 2, 2.1, 2.2, 2.35, 2.6, 2.85, 3.1, 3.55, 4],
    [
      0, 0.05, 0.12, 0.2, 0.3, 0.42, 0.55, 0.7, 0.85, 1, 1.15, 1.3, 1.45, 1.6, 1.75, 1.9, 2.02, 2.12, 2.24, 2.36, 2.48, 2.6, 2.7, 2.8, 2.9,
      3, 3.15, 3.35, 3.6, 3.85, 4,
    ],
  ],
  AROUND = [5, 18, 20];

/**
 * @param {string | object} kind A kind of bird-kinds.js by its name, or a row like one.
 * @param {number} detail 2 near, every feather; 1 middle; 0 far.
 * @param {object} [look] One bird's own colours (`plumageOf`).
 * @param {{ wings?: 'both' | 'folded' }} [o] `folded` leaves out the open wings, for a bird that never flies where it is shown.
 * @returns {Generator<void, { position: Float32Array, normal: Int8Array, color: Uint8Array, aTag: Float32Array, aThin: Uint8Array, skinIndex: Uint8Array, skinWeight: Uint8Array, index: Uint16Array | Uint32Array }>} In steps (runtime/frames/in-steps.js).
 */
export function* birdWork(kind, detail, look, { wings = 'both' } = {}) {
  const row = birdKind(kind),
    frame = birdFrame(row),
    shape = bodyShape(frame),
    plumage = plumageOf(row, look),
    mesh = new BirdMesh();
  const bill = billOf(frame);
  frame.jaw = [0, bill.y, frame.nape[2] + row.head[0] * 0.55];
  yield* drawSkin(mesh, shape, plumage, RINGS[detail], AROUND[detail]);
  if (detail === NEAR) yield* drawContour(mesh, { frame, shape, plumage, size: frame.r * 0.17 });
  drawHead(mesh, frame, shape, plumage, detail);
  yield;
  drawTail(mesh, frame, plumage, detail);
  for (const draw of [
    side => drawLeg(mesh, frame, plumage, side, detail),
    side => drawFoldedWing(mesh, { frame, shape, plumage, side, detail }),
    ...(wings === 'both' ? [side => drawOpenWing(mesh, frame, plumage, side, detail)] : []),
  ]) {
    yield;
    mesh.bothSides(() => draw(0), otherSide);
  }
  yield;
  return mesh.arrays();
}

/**
 * `birdWork` done at once.
 *
 * @param {...any} args What `birdWork` takes.
 */
export const birdBody = (...args) => atOnce(birdWork(...args));

/**
 * A bird as a speck far off: a trunk and two bent wings, fourteen triangles.
 *
 * @param {string | object} kind
 * @param {object} [look]
 * @returns {object} Its arrays, for `geometryOf`.
 */
export function birdSpeck(kind, look) {
  const row = birdKind(kind),
    frame = birdFrame(row),
    plumage = plumageOf(row, look),
    mesh = new BirdMesh(),
    { r, nape, rear, wing, tailRoot } = frame,
    T = BIRD_BONE.trunk,
    ring = [
      [r * 0.8, 0, 0],
      [0, r * 0.8, 0.8],
      [-r * 0.8, 0, 0],
      [0, -r * 0.9, -0.8],
    ].map(([x, y, up]) =>
      mesh.point([x, y, -row.trunk * 0.25], [Math.sign(x), Math.sign(y), 0], plumage.body(2.4, up, 0.5), BIRD_TAG.feather, T),
    ),
    head = mesh.point([0, nape[1], nape[2] + row.head[0]], [0, 0.6, 0.8], plumage.body(0.6, 0.3, 0.5), BIRD_TAG.feather, BIRD_BONE.head),
    tail = mesh.point([0, tailRoot[1], rear - row.tail], [0, 1, 0], plumage.rectrix(0, 0.9, 1, 0.5), BIRD_TAG.feather, BIRD_BONE.rump);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    mesh.triangle(ring[i], ring[j], head);
    mesh.triangle(ring[j], ring[i], tail);
  }
  mesh.bothSides(() => {
    const place = (at, colour, bone) => mesh.point(at, [0, 1, 0], colour, BIRD_TAG.feather, bone, bone, 1, 0.6),
      end = f =>
        place(
          [f.root[0] + Math.cos(f.turn) * f.length, f.root[1], f.root[2] - Math.sin(f.turn) * f.length],
          plumage.quill(f, 0.97, 1, 0.5),
          f.bone,
        ),
      skin = plumage.covert(0, 0.5, 0.5, 0.5, 1),
      primaries = wing.feathers.filter(f => f.kind === 'primary'),
      root = place([0, wing.shoulder[1], wing.shoulder[2] + wing.chord * 0.1], skin, sideBone(0, BIRD_BONE.humerus)),
      wrist = place([wing.wrist[0], wing.wrist[1], wing.wrist[2] + wing.chord * 0.08], skin, sideBone(0, BIRD_BONE.forearm)),
      inner = end(wing.feathers[wing.feathers.length - 1]),
      middle = end(primaries[1]),
      tip = end(primaries[8]);
    mesh.triangle(root, wrist, inner);
    mesh.triangle(inner, wrist, middle);
    mesh.triangle(middle, wrist, tip);
  }, otherSide);
  return mesh.arrays();
}
