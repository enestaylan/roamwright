/**
 * The steppe camp of the set-pieces example (`examples/set-pieces.js`): yurts of hide and felt in a loose ring round a hearth
 * ring, clan standards before the largest, a line of skulls on poles along the rise behind, plainer yurts further out, a tree
 * the storm threw down at the camp's edge and a dry conduit on piers striding past it (createSteppeCampProps, toppledTree,
 * conduitRun), and behind the rise a stand of trees long turned to stone, whole, broken and fallen into rounds
 * (createStoneTreeProps).
 */

import * as THREE from 'three';
import { GeometryBuilder } from 'roamwright';
import { conduitRun } from 'roamwright/geometry/dry-conduit.js';
import { TRS } from 'roamwright/geometry/primitives.js';
import { createSteppeCampProps } from 'roamwright/geometry/prop-steppe-camp.js';
import { createStoneTreeProps } from 'roamwright/geometry/prop-stone-trees.js';
import { toppledTree } from 'roamwright/geometry/toppled-tree.js';
import { TAU } from 'roamwright/math/scalar.js';

/** Where the camp lies: the middle of its ring. */
export const STEPPE = Object.freeze({ x: 70, z: -110 });

const HIDES = [0x7a634a, 0x6b5640, 0x86705a, 0x5e4c3a],
  FELT = [0x9c8c70, 0x8a7c64, 0xa69478];

/**
 * Builds the camp into the scene group.
 * @param {object} o
 * @param {THREE.Group} o.worldGroup - Where its meshes go.
 * @param {(x: number, z: number) => number} o.groundAt - The ground's height.
 * @param {object} o.shapes - The unit shapes.
 * @param {() => number} o.rng - The page's stream.
 * @param {{ wood: THREE.Material, stone: THREE.Material }} o.materials
 * @returns {{ view: { eye: number[], target: number[] } }}
 */
export function buildSteppe({ worldGroup, groundAt, shapes, rng, materials }) {
  const { x, z } = STEPPE,
    camp = createSteppeCampProps({ shapes }),
    B = { wood: new GeometryBuilder(), cloth: new GeometryBuilder(), trim: new GeometryBuilder(), stone: new GeometryBuilder() },
    // each prop built about its own origin, then set down on the ground at (px, pz) turned by yaw
    place = (px, pz, yaw, build) => {
      const frame = TRS(px, groundAt(px, pz), pz, 1, 1, 1, yaw).clone();
      for (const b of Object.values(B)) b.M = frame;
      build(B, rng);
      for (const b of Object.values(B)) b.M = null;
    };
  place(x, z, 0, camp.hearthRing);
  // the ring of yurts, each door toward the hearth; the chief's the largest, its standards before its door
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.3,
      r = 12 + rng() * 3,
      px = x + Math.cos(a) * r,
      pz = z + Math.sin(a) * r,
      rad = i === 2 ? 4 : 2.4 + rng() * 0.8,
      yaw = Math.atan2(x - px, z - pz),
      tone = i % 2 ? FELT[i % FELT.length] : HIDES[i % HIDES.length];
    place(px, pz, yaw, (b, R) => camp.yurt(b, R, rad, tone));
    if (i === 2)
      for (const side of [-1, 1]) {
        const sx = px + Math.sin(yaw) * (rad + 2.2) + Math.cos(yaw) * side * 2.6,
          sz = pz + Math.cos(yaw) * (rad + 2.2) - Math.sin(yaw) * side * 2.6;
        place(sx, sz, yaw, (b, R) => camp.clanStandard(b, R, side < 0 ? 0x7a5a3a : 0x4a5a3e));
      }
  }
  // plainer yurts further out, toward the haze
  for (let i = 0; i < 12; i++) {
    const a = rng() * TAU,
      r = 30 + rng() * 22,
      px = x + Math.cos(a) * r,
      pz = z + Math.sin(a) * r;
    place(px, pz, rng() * TAU, (b, R) => camp.yurt(b, R, 2.2 + rng() * 0.8, HIDES[i % HIDES.length], true));
  }
  // the skulls on their poles along the rise behind the camp
  for (let i = 0; i < 26; i++) {
    const px = x - 26 + i * 2 + (rng() - 0.5) * 0.6,
      pz = z - 24 + (rng() - 0.5) * 1.2;
    place(px, pz, (rng() - 0.5) * 0.4, camp.skullPole);
  }
  // a tree the storm threw down at the camp's edge, and a dry conduit on piers past it, in a frame of the world's own axes
  const K = {
    rock: B.stone,
    wood: B.wood,
    stone: B.stone,
    Y: (u, v) => groundAt(u, -v),
    solid: () => {},
  };
  toppledTree(K, rng, shapes, x + 22, -(z + 8), 2.4);
  // the stone trees behind the rise, standing and fallen
  const stoneTrees = createStoneTreeProps({ shapes }),
    rubble = B.stone;
  for (let i = 0; i < 9; i++) {
    const px = x - 30 + i * 4.5 + (rng() - 0.5) * 2,
      pz = z - 40 + (rng() - 0.5) * 8;
    place(px, pz, rng() * TAU, (b, R) =>
      i % 3 === 2
        ? stoneTrees.stoneLog({ ...b, rubble }, R, 6 + R() * 4)
        : i % 3 === 1
          ? stoneTrees.stoneStump({ ...b, rubble }, R, 2.5 + R() * 3)
          : stoneTrees.stoneTree({ ...b, rubble }, R, 6 + R() * 3),
    );
  }
  const level = groundAt(x + 30, z) + 4.5;
  conduitRun(K, rng, x + 32, -(z - 40), x + 32, -(z + 40), level);
  const meshes = {
    wood: materials.wood,
    stone: materials.stone,
    trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0 }),
    cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }),
  };
  for (const [kind, b] of Object.entries(B)) {
    const mesh = b.mesh(meshes[kind], worldGroup);
    if (mesh) mesh.castShadow = mesh.receiveShadow = true;
  }
  return { view: { eye: [x - 14, groundAt(x - 14, z + 26) + 6, z + 26], target: [x + 4, groundAt(x, z) + 1.5, z - 6] } };
}
