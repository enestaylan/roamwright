/**
 * The monument's island inside the main gate, set into the land: its ground, its lamps, and the two bronzes on it, of which the man is cast by a worker when somebody comes near.
 * @module
 */
import * as THREE from 'three';
import { facetedCast } from 'roamwright/geometry/props/faceted-cast.js';
import { rectangleCorners } from 'roamwright/math/plane/rectangles.js';
import { createStatue } from 'roamwright/rendering/people/statue.js';
import { CLOTH, DRAPERY, GATE_CIRCLE, HERALD, HERALD_AT, SLAB } from './data/gate-circle.js';
import { placeOnIsland } from './gate-circle-ground.js';

const NEAR = 450; // metres from it within which the man is there

/**
 * @param {object} world Of `createWorld`.
 * @param {THREE.Group} group What it is added to.
 * @returns {{ solids: object[], update: (stands: boolean) => void }} `update` is told each frame whether all else stands.
 */
export function standGateCircle(world, group) {
  const { yaw } = GATE_CIRCLE,
    y = GATE_CIRCLE.y + SLAB,
    on = ([u, v, up]) => ({ ...placeOnIsland(u, v), y: y + up, yaw, base: null }),
    cloth = createStatue({ ...CLOTH, ...on([0, 0, 0]), figure: new THREE.Mesh(facetedCast(DRAPERY)) }),
    { x, z } = placeOnIsland(-1.9, 0);
  group.add(cloth.group);
  let man = null;
  return {
    solids: [{ points: rectangleCorners(x, z, 6.4, 7.2, yaw - Math.PI / 2), y0: y - 1, y1: y + 6 }],
    update(stands) {
      if (man || !stands || Math.hypot(world.camera.position.x - x, world.camera.position.z - z) > NEAR) return;
      man = createStatue({ ...HERALD, ...on(HERALD_AT), shape: world.workers.run('statue shape', { name: 'herald' }) });
      group.add(man.group);
    },
  };
}
