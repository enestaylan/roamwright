// The town-fittings example's fishers' strand on the beach west of the harbour walls: huts and smokeshacks of grey boards
// under reed thatch along the bank, frames of drying nets, shacks on stilts out in the shallows joined by plank walkways, a
// line of poles marking a channel, a plank platform on piles with a causeway down to it, a road with its tether rail, banks
// of mud and clumps of reeds (createRiversideKit).
import * as THREE from 'three';
import { createRiversideKit, GeometryBuilder, mulberry32 } from 'roamwright';
import { TRS } from 'roamwright/geometry/primitives.js';

/** Where the strand lies: the middle of its bank (the shore runs along x, the water lies toward +z). */
export const STRAND = { x: -250, z: 0 };

// The strand's plan in the kit's frame: `u` runs out toward the water (world z), `v` along the bank (world x from STRAND.x).
const huts = [-46, -36, -26, -16, -6, 4, 14, 24].map((v, i) => [
  ['hut', 'nets', 'smoke', 'hut', 'nets', 'hut', 'smoke', 'hut'][i],
  -11 + (i % 3) * 1.6,
  v,
  ((i * 7) % 3) * 0.08,
]);
const stilts = [-38, -29, -20, -11, -2, 7].map((v, i) => [11 + (i % 2) * 2.5, v, 2.3 + (i % 3) * 0.2, i % 2 ? 0 : 0.29]);
const PLAN = {
  riverside: huts,
  stilts,
  landings: [
    [0, -1, -38],
    [3, -1, -11],
    [5, -1, 7],
  ],
  trench: [Array.from({ length: 12 }, (_, i) => [24 + (i % 2) * 0.6, -52 + i * 8, 0])],
  platforms: [[-3, 9, 32, 52, 1.7]],
  causeway: [
    [-36, 42, 3.4],
    [-22, 42, 3.3],
    [-10, 42, 2.9],
    [-6, 42, 2.6],
    [-3, 42, 1.72],
  ],
  ramp: -6,
  track: [
    [-8, 55],
    [-9, 66],
    [-10, 78],
  ],
  tether: [-12.5, 58, 74],
  mud: [
    [17, -46, 0.7, 9, 3.6, 0.2],
    [19, -16, 0.6, 12, 4, 1.4],
    [16, 20, 0.7, 7, 3.2, 2.6],
  ],
  reeds: [
    [5, -50, 0],
    [6, -43, 0],
    [4.5, -31, 0],
    [7, -24, 0],
    [5.5, 13, 0],
    [6.5, 20, 0],
    [4, 26, 0],
    [12, 58, 0],
    [13, 63, 0],
  ],
};

/**
 * Builds the strand into the scene group.
 * @param {object} o
 * @param {THREE.Group} o.worldGroup - Where its meshes go.
 * @param {(x: number, z: number) => number} o.groundAt - The ground's height.
 * @param {object} o.shapes - The unit shapes.
 * @param {number} o.seed - The page's seed.
 */
export function buildRiverside({ worldGroup, groundAt, shapes, seed }) {
  const { buildRiverside: build } = createRiversideKit({ shapes }),
    // the kit's frame turned a quarter so its river side (+u) faces the bay (+z)
    frame = TRS(STRAND.x, 0, STRAND.z, 1, 1, 1, -Math.PI / 2).clone(),
    world = (u, v) => [STRAND.x + v, STRAND.z + u],
    K = {
      wood: new GeometryBuilder(),
      stone: new GeometryBuilder(),
      Y: (u, v) => groundAt(...world(u, v)),
      solid: () => {},
      sp: { decks: [] },
      f: { world, yaw: -Math.PI / 2 },
    };
  K.wood.M = K.stone.M = frame;
  build(K, mulberry32(seed * 31 + 7), PLAN);
  const materials = {
    wood: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
    stone: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 }),
  };
  for (const kind of ['wood', 'stone']) {
    const mesh = K[kind].mesh(materials[kind], worldGroup);
    if (mesh) mesh.castShadow = mesh.receiveShadow = true;
  }
}
