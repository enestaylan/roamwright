/**
 * Parts of a bird to be had alone: its head, an open or a shut wing, a leg, its tail, one feather. Any kind's, or one's told in place: an eagle's wings for a statue, a
 * goose's feather for a pen or a hat, a cock's tail on a mask. Each comes about the place where it joins: the neck, the shoulder, the knee, the root of the tail, the
 * end of the quill. Metres, the bird's nose to +z.
 *
 * ```js
 * import * as THREE from 'three';
 * import { birdPart } from 'roamwright/geometry/animals/bird-parts.js';
 * import { birdGeometry } from 'roamwright/rendering/animals/bird-geometry.js';
 * import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
 *
 * const wing = new THREE.Mesh(birdGeometry(birdPart({ like: 'hawk', size: 3 }, 'wing')), creatureMaterial());
 * ```
 *
 * @level part
 * @need a wing, a feather or a bird's head by itself
 * @module
 */
import { nearestWord } from '../../runtime/kinds/nearest-word.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { NO_ANIMAL_OPTIONS } from './animal-options.js';
import { birdKind } from './bird-breeds.js';
import { drawFoldedWing } from './bird-folded-wing.js';
import { BIRD_BONE, birdFrame } from './bird-frame.js';
import { billOf, drawHead } from './bird-head.js';
import { drawLeg } from './bird-legs.js';
import { BirdMesh, feather, straight } from './bird-mesh.js';
import { plumageOf } from './bird-plumage.js';
import { bodyShape, drawContour, drawSkin } from './bird-skin.js';
import { drawOpenWing, drawTail } from './bird-wing.js';

const NECK = 1.35, // how far down the neck a head comes with it: 1 the nape, 2 the root of the neck
  FACE = [0, 0.05, 0.12, 0.2, 0.3, 0.42, 0.55, 0.7, 0.85, 1, 1.15, NECK],
  AROUND = [5, 18, 20],
  THIGH = [4, 8, 14]; // points to a ring of a leg's feathers

// Each draws itself, for the side +x if there are two, and gives the place where it joins.
const PARTS = {
  head(mesh, { frame, shape, plumage, detail }) {
    frame.jaw = [0, billOf(frame).y, frame.nape[2] + frame.kind.head[0] * 0.55];
    atOnce(drawSkin(mesh, shape, plumage, FACE, AROUND[detail]));
    closed(mesh, mesh.tag.length - AROUND[detail], AROUND[detail], -1);
    if (detail > 1) atOnce(drawContour(mesh, { frame, shape, plumage, size: frame.r * 0.17, until: NECK - 0.2 }));
    drawHead(mesh, frame, shape, plumage, detail);
    return frame.nape;
  },
  wing(mesh, { frame, plumage, detail }) {
    drawOpenWing(mesh, frame, plumage, 0, detail);
    return frame.wing.shoulder;
  },
  foldedWing(mesh, { frame, shape, plumage, detail }) {
    drawFoldedWing(mesh, { frame, shape, plumage, side: 0, detail });
    return frame.wing.shoulder;
  },
  leg(mesh, { frame, plumage, detail }) {
    drawLeg(mesh, frame, plumage, 0, detail);
    closed(mesh, 0, THIGH[detail], 1);
    return frame.knee;
  },
  tail(mesh, { frame, plumage, detail }) {
    drawTail(mesh, frame, plumage, detail);
    return frame.tailRoot;
  },
  feather(mesh, { frame, plumage, detail }) {
    const { kind, wing } = frame,
      quill = wing.feathers.find(f => f.kind === 'primary' && f.at > 0.5),
      from = [0, 0, 0];
    feather(mesh, {
      path: straight(from, [0, 0, -1], [0, 1, 0], quill.length, 0.05 * quill.length),
      half: 0.085 * kind.chord,
      rows: detail > 1 ? 14 : 5,
      colour: (t, k) => plumage.quill(quill, t, k, 0.5),
      bind: { bone: BIRD_BONE.trunk },
      uneven: 0.45,
      tip: 0.8,
    });
    return from;
  },
};

// Shuts a ring of points where the part is cut from the bird: 1 above it, -1 behind it.
function closed(mesh, first, around, way) {
  const middle = [0, 1, 2].map(axis => {
      let sum = 0;
      for (let i = first; i < first + around; i++) sum += mesh.position[i * 3 + axis];
      return sum / around;
    }),
    colour = mesh.color.slice(first * 3, first * 3 + 3),
    centre = mesh.point(
      middle.map((v, axis) => (axis ? v : v * (mesh.flip ? -1 : 1))),
      way > 0 ? [0, 1, 0] : [0, 0, -1],
      colour,
      mesh.tag[first],
      BIRD_BONE.head,
    );
  for (let j = 0; j < around; j++) {
    const next = first + ((j + 1) % around);
    if (way > 0) mesh.triangle(centre, first + j, next);
    else mesh.triangle(centre, next, first + j);
  }
}

/**
 * One part of a bird.
 *
 * @param {string | object} kind The bird, as `birdKind` (bird-breeds.js) takes it.
 * @param {'head' | 'wing' | 'foldedWing' | 'leg' | 'tail' | 'feather'} part Which; a wing is spread level.
 * @param {object} [options]
 * @param {number} [options.side=1] 1 for the one of the side +x, -1 for the other.
 * @param {number} [options.detail=2] 2 near, every feather; 1 middle; 0 far.
 * @param {object} [options.look] Its own colours over its kind's (`plumageOf` of bird-plumage.js).
 * @param {import('./animal-options.js').AnimalKitOptions} [animals] What the world tells the kit: here its `kinds`.
 * @returns {{ position: Float32Array, normal: Int8Array, color: Uint8Array, aTag: Float32Array, aThin: Uint8Array, index: Uint16Array | Uint32Array }} Its arrays, for
 *   `birdGeometry`.
 */
export function birdPart(kind, part, { side = 1, detail = 2, look } = {}, animals = NO_ANIMAL_OPTIONS) {
  if (!Object.hasOwn(PARTS, part)) throw new Error(`A bird has no "${part}". Did you mean "${nearestWord(part, Object.keys(PARTS))}"?`);
  const row = birdKind(kind, animals),
    frame = birdFrame(row),
    mesh = new BirdMesh();
  mesh.flip = side < 0;
  const [x, y, z] = PARTS[part](mesh, { frame, shape: bodyShape(frame), plumage: plumageOf(row, look), detail }),
    { skinIndex: _bones, skinWeight: _shares, ...arrays } = mesh.arrays(),
    { position } = arrays;
  for (let i = 0; i < position.length; i += 3) {
    position[i] -= side * x;
    position[i + 1] -= y;
    position[i + 2] -= z;
  }
  return arrays;
}
