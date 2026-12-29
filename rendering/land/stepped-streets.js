/**
 * Streets that climb in steps, laid over the land: the paving of their treads and the stones at their edges, two draws a street, and how high one stands there.
 *
 * ```js
 * const earth = createStreetSurfaces().earth;
 * const streets = [{ line: [[-20, 0], [20, 0]], width: 4, riser: 0.16, surface: earth }];
 * const heightAt = laySteppedStreets({ streets, parent: scene, ground: (x, z) => 0.1 * x, size: 100, stone: new THREE.Color(0x958b7a) });
 * ```
 *
 * @level place
 * @need a street that climbs a hill in steps
 * @module
 */
import * as THREE from 'three';
import { steppedStreet } from '../../geometry/towns/stepped-street.js';
import { createDeckSurface } from '../../motion/solids/deck-surface.js';
import { createPavedGroundMaterial } from './paved-ground.js';

const CELL = 4, // metres, about as deep as a tread
  OVER_PAVING = { transparent: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12 }; // nearer than what `createStreetSurfaces` lays

/**
 * @param {object} options
 * @param {{ line: number[][], width: number, riser: number, surface: { material: THREE.Material, tone: THREE.Color } }[]} options.streets What each is paved with
 *   (`createStreetSurfaces`), and the rest as `steppedStreet` takes it.
 * @param {THREE.Object3D} options.parent What the meshes join.
 * @param {(x: number, z: number) => number} options.ground The land's height, metres.
 * @param {number} options.size The land's side, metres, round the origin.
 * @param {THREE.Color} options.stone The colour of the stones at the edges.
 * @param {number} [options.seed=0]
 * @returns {(x: number, z: number) => number} How high one stands: on a tread, or on the land.
 */
export function laySteppedStreets({ streets, parent, ground, size, stone, seed = 0 }) {
  const decks = [],
    dressed = Object.assign(createPavedGroundMaterial({ cobble: 0 }), OVER_PAVING);
  streets.forEach(({ surface: { material, tone }, ...way }, i) => {
    const made = steppedStreet({ ...way, seed: seed + i }, ground);
    decks.push(...made.decks);
    for (const [faces, drawnWith, colour] of [
      [made.treads, material, tone],
      [made.stones, dressed, stone],
    ]) {
      const geometry = new THREE.BufferGeometry(),
        colours = new Float32Array(faces.tone.length * 4);
      faces.tone.forEach((share, k) => colours.set([colour.r * share, colour.g * share, colour.b * share, 1], k * 4));
      geometry.setAttribute('position', new THREE.BufferAttribute(faces.position, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(faces.normal, 3));
      geometry.setAttribute('color', new THREE.BufferAttribute(colours, 4));
      geometry.computeBoundingSphere();
      const mesh = new THREE.Mesh(geometry, drawnWith);
      Object.assign(mesh, { receiveShadow: true, renderOrder: 3, matrixAutoUpdate: false }); // over the ribbon of the street, whose edge fades into the land
      parent.add(mesh);
    }
  });
  return createDeckSurface(decks, ground, { x0: -size / 2, z0: -size / 2, size, cellSize: CELL });
}
