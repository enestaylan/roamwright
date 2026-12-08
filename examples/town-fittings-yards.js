// The town-fittings example's shipwrights' and fishers' yards on the beach east of the quay: two slipways down into the bay, a
// hull in frame on one, squared timber stacked to season, round logs piled, a saw trestle, log rafts moored off the beach, and
// racks of fish and hides drying above the tide line (createCraftYards).
import * as THREE from 'three';
import { createCraftYards, GeometryBuilder, mulberry32 } from 'roamwright';
import { TRS } from 'roamwright/geometry/primitives.js';

/** Where the yards lie: the middle of their beach, and how far along it they run. */
export const YARDS = { x: 250, z: -14, reach: 52 };

/**
 * Builds the yards into the scene group, each part at its place on the ground.
 * @param {object} o
 * @param {THREE.Group} o.worldGroup - Where their meshes go.
 * @param {(x: number, z: number) => number} o.groundAt - The ground's height.
 * @param {object} o.shapes - The unit shapes.
 * @param {number} o.seed - The page's seed.
 */
export function buildYards({ worldGroup, groundAt, shapes, seed }) {
  const yards = createCraftYards({ shapes }),
    B = { wood: new GeometryBuilder(), stone: new GeometryBuilder(), trim: new GeometryBuilder(), cloth: new GeometryBuilder() },
    R = mulberry32(seed * 23 + 5),
    // each part built round its own origin, then set down at (x, y, z) turned by ry
    at = (x, y, z, ry, part, options) => {
      const frame = TRS(x, y, z, 1, 1, 1, ry).clone();
      for (const b of Object.values(B)) b.M = frame;
      const out = yards[part](B, R, options);
      for (const b of Object.values(B)) b.M = null;
      return out;
    },
    onGround = (x, z, ry, part, options) => at(x, groundAt(x, z), z, ry, part, options);
  onGround(YARDS.x - 28, -6, 0, 'slipway', { length: 30, drop: 4.4, bed: 2.6, hull: { length: 22, beam: 6 } });
  onGround(YARDS.x - 14, -6, 0, 'slipway', { length: 30, drop: 4.4, bed: 2.6 });
  onGround(YARDS.x - 42, -26, Math.PI / 2, 'sawTrestle');
  onGround(YARDS.x + 2, -30, Math.PI / 2, 'logPile', { length: 9, rows: 5 });
  onGround(YARDS.x + 6, -21, Math.PI / 2, 'timberStack', { length: 8 });
  onGround(YARDS.x + 17, -22, Math.PI / 2 + 0.05, 'timberStack', { length: 7, layers: 4 });
  at(YARDS.x + 8, 0, 8, 0.2, 'logRaft', { length: 12, logs: 9 });
  at(YARDS.x + 22, 0, 18, -0.1, 'logRaft', { length: 11, logs: 8 });
  for (const [x, z, hung] of [
    [YARDS.x + 24, -20, 'fish'],
    [YARDS.x + 25, -13, 'fish'],
    [YARDS.x + 33, -22, 'hides'],
  ])
    onGround(x, z, 0.1, 'dryingRack', { length: 8, hung });
  const materials = {
    wood: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    stone: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
    trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.2 }),
    cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }),
  };
  for (const [kind, b] of Object.entries(B)) {
    const mesh = b.mesh(materials[kind], worldGroup);
    if (mesh) mesh.castShadow = mesh.receiveShadow = true;
  }
}
