/**
 * The draws of a crowd far off: light bodies and the shapes that stand for their shadows, and who of a mass is moved on in which frame.
 *
 * @level place
 * @module
 */

import * as THREE from 'three';
import { geometryView } from '../../geometry/meshes/geometry-view.js';
import { createCrowdBatch } from './crowd-skinning.js';

/**
 * Creates a shadowed / unshadowed pair of baked-walk instanced far crowd batches for one LOD cut. Strips skinning attributes once the walk
 * texture is baked so no unused joint buffers remain on the GPU.
 * @param {THREE.Scene} scene
 * @param {THREE.BufferGeometry} far The cut's body.
 * @param {object} options
 * @param {string} options.name The name of the pair's shadowed mesh.
 * @param {number} options.capacity People each of the two can hold.
 * @param {THREE.DataTexture} options.walk The baked walk of that body.
 * @param {(pass: string, walk: THREE.DataTexture, colourWrites?: boolean) => THREE.Material} options.crowdMaterial Makes a crowd material for a pass.
 * @param {boolean} [options.prepass=true] Whether its depth is drawn before its colour.
 * @returns {[THREE.InstancedMesh, THREE.InstancedMesh]} `[unshadowed, shadowed]`
 */
export function createFarCrowdPair(scene, far, { name, capacity, walk, crowdMaterial, prepass = true }) {
  far.deleteAttribute('aJoints');
  far.deleteAttribute('aWeight');
  const material = crowdMaterial('colour', walk),
    depthFirst = prepass ? crowdMaterial('colour', walk, false) : null,
    casting = [crowdMaterial('depth', walk), crowdMaterial('distance', walk)],
    drawn = { capacity, material, casting, depthFirst };
  return [
    createCrowdBatch(scene, geometryView(far), { ...drawn, name: name + ' outside shadow map', casts: false }),
    createCrowdBatch(scene, far, { ...drawn, name }),
  ];
}

/**
 * Allocates distant, remote, and (when `press > 0` / `mass > 0`) press and mass far crowd batch pairs, appends them to
 * `batches`, and returns the named batch handles. The minimal distant mass pair is `createCrowdBatches`' `farMass`.
 * @param {THREE.Object3D} scene What the batches are added to.
 * @param {object} bodies
 * @param {THREE.BufferGeometry[]} bodies.fars The far bodies, from the finest to the plainest.
 * @param {THREE.Texture[]} bodies.walkTextures The baked walk of each.
 * @param {Function} bodies.crowdMaterial Makes a crowd material for a pass.
 * @param {object} rows How many people each pair has room for.
 * @param {number} rows.people The distant and the remote.
 * @param {number} rows.press The press.
 * @param {number} [rows.mass=0] The mass.
 * @param {object[]} batches The crowd's batches.
 */
export function buildFarCrowdBatches(
  scene,
  { fars, walkTextures, crowdMaterial },
  { people, press: pressRows, mass: massRows = 0 },
  batches,
) {
  const pair = (cut, name, capacity, prepass) =>
    createFarCrowdPair(scene, fars[cut], { name, capacity, walk: walkTextures[cut], crowdMaterial, prepass });
  const [unshadowed, distant] = pair(0, 'Crowd distant', people, true);
  const [remoteUnshadowed, remote] = pair(1, 'Crowd remote', people, true);
  batches.push(distant, unshadowed, remote, remoteUnshadowed);
  const hasPress = fars.length > 2 && pressRows > 0;
  // Packed press crowds skip the depth-first prepass so dense gatherings do not double their vertex submissions.
  const [pressUnshadowed, press] = hasPress ? pair(2, 'Crowd press', pressRows, false) : [remoteUnshadowed, remote];
  if (hasPress) batches.push(press, pressUnshadowed);
  const hasMass = fars.length > 3 && massRows > 0;
  const [massUnshadowed, mass] = hasMass ? pair(3, 'Crowd mass', massRows, false) : [pressUnshadowed, press];
  if (hasMass) batches.push(mass, massUnshadowed);
  return { distant, unshadowed, remote, remoteUnshadowed, press, pressUnshadowed, mass, massUnshadowed };
}

/**
 * Tracks when distant `Crowd mass` GPU buffers may be reused (`every > 1`) versus rebuilt immediately.
 * @returns {(every: number, camera: THREE.Camera, groups: object[], spaceId: string, sig: number, force: boolean) => boolean} Tells each
 *   frame whether the far mass has to be written again: always when the view, the place or the groups changed, else every `every` frames.
 */
export function createMassPacer() {
  const lastPos = new THREE.Vector3(NaN, NaN, NaN),
    lastDir = new THREE.Vector3(),
    curDir = new THREE.Vector3();
  let left = 0,
    lastSpace = null,
    lastSig = 0,
    lastFov = 0,
    lastGroups = -1;
  return function shouldRefresh(every, camera, groups, spaceId, sig, force) {
    if (every <= 1) return ((left = 0), true);
    camera.getWorldDirection(curDir);
    // Only force early refresh on camera cuts (>8 m, >16 deg, >2 deg FOV); smooth pans stay on cadence inside the padded frustum.
    const cp = camera.position,
      moved = cp.distanceToSquared(lastPos) > 64 || curDir.dot(lastDir) < 0.96 || Math.abs((camera.fov || 0) - lastFov) > 2;
    if (force || moved || groups !== lastGroups || spaceId !== lastSpace || sig !== lastSig || --left <= 0) {
      lastPos.copy(cp);
      lastDir.copy(curDir);
      lastFov = camera.fov || 0;
      lastGroups = groups;
      lastSpace = spaceId;
      lastSig = sig;
      left = force && every > 3 ? every - 1 : every; // stagger steady rebuilds off shadow/bloom/eye frames
      return true;
    }
    return false;
  };
}
