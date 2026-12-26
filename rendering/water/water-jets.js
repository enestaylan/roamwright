/**
 * Jets of water out of a wall (`geometry/land/water-jet.js` says how each is thrown), with the mist where they strike, drawn in the
 * materials of falling water, all of them in two draws.
 *
 * ```js
 * import * as THREE from 'three';
 * import { createWaterJets } from 'roamwright/rendering/water/water-jets.js';
 *
 * const time = { value: 0 },
 *   { strikes } = createWaterJets({ parent: new THREE.Group(), jets: [{ x: 0, y: 7, z: 2, speed: 3, thick: 0.5, foot: 0 }], time });
 * time.value += 1 / 60; // each frame
 * ```
 *
 * @level place
 * @need a leaking dam, a failing dyke or spouts, moving and with their spray
 * @module
 */
import * as THREE from 'three';
import { waterJetArrays } from '../../geometry/land/water-jet.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { FALLING_WATER_DEFAULTS, createFallMaterials, fallMistGeometry } from './falling-water.js';

const PUFFS = 5; // where one strikes

/**
 * Assembles jets that are seen together.
 * @param {object} options
 * @param {THREE.Object3D | null} [options.parent] - What the meshes join.
 * @param {object[]} options.jets - As `waterJetArrays` takes them: where each leaves its hole, its `speed`, `thick`, `foot` and `turn`.
 * @param {{ value: number }} [options.time] - The clock, seconds.
 * @param {Partial<typeof FALLING_WATER_DEFAULTS>} [options.look] - Changes to {@link rendering/water/falling-water!FALLING_WATER_DEFAULTS | FALLING_WATER_DEFAULTS}: silt in the water, for one.
 * @param {import('./falling-water.js').FallMaterials} [options.materials] - What they are drawn with, in place of `time` and `look`.
 * @returns {{ meshes: THREE.Mesh[], strikes: object[], dispose: () => void }} `strikes`: where each lands, how broad and with what speed.
 */
export function createWaterJets({ parent = null, jets, time = { value: 0 }, look, materials = createFallMaterials({ time, look }) }) {
  const { position, fall, index, strikes } = waterJetArrays(jets),
    water = new THREE.BufferGeometry(),
    chance = mulberry32(jets.length + 1),
    at = [],
    puff = [];
  water.setAttribute('position', new THREE.BufferAttribute(position, 3));
  water.setAttribute('aFall', new THREE.BufferAttribute(fall, 4));
  water.setIndex(new THREE.BufferAttribute(index, 1));
  water.computeVertexNormals();
  for (const { x, y, z, thick, speed } of strikes)
    for (let i = 0; i < PUFFS; i++) {
      at.push(x + (chance() - 0.5) * thick, y + 0.1, z + (chance() - 0.5) * thick);
      puff.push(thick * (0.6 + 0.8 * chance()), Math.min(1, speed / 14), chance(), chance());
    }
  const meshes = [
    [water, materials.water, 0],
    [fallMistGeometry({ at: new Float32Array(at), puff: new Float32Array(puff) }), materials.mist, 1],
  ].map(([geometry, material, after]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = FALLING_WATER_DEFAULTS.renderOrder + after;
    mesh.matrixAutoUpdate = false;
    parent?.add(mesh);
    return mesh;
  });
  return {
    meshes,
    strikes,
    dispose() {
      for (const mesh of meshes) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
      }
    },
  };
}
