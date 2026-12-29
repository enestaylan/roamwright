/**
 * One bird near the visitor (a hawk on a glove, a crow on a sill), with a bearing and a voice of its own; a flock is
 * `rendering/animals/flocks.js`.
 *
 * ```js
 * const raven = createBirdFigure({ kind: 'raven', height: 0.6, material });
 * scene.add(raven.group);
 * ```
 *
 * @level whole
 * @need one bird close by: a raven on a sill, a hawk on a glove
 * @module
 */

import * as THREE from 'three';
import { birdBody, birdWork } from '../../geometry/animals/bird-body.js';
import { birdFrame } from '../../geometry/animals/bird-frame.js';
import { birdKind } from '../../geometry/animals/bird-breeds.js';
import { birdBearingState } from '../../motion/animals/bird-bearing.js';
import { POSE, poseBird, standPose } from '../../motion/animals/bird-pose.js';
import { overFrames } from '../../runtime/frames/in-steps.js';
import { birdGeometry } from './bird-geometry.js';
import { BirdSkeleton, birdMesh } from './bird-skeleton.js';

const kept = new Map(),
  MOST = 8; // looks whose bodies are kept
// The bodies of a look at the figure's two details: the lighter one now, the feathered one as soon as it is drawn, or both as somebody made them.
function bodiesOf(kind, look, prepared) {
  if (prepared) return { light: birdGeometry(prepared[0]), full: birdGeometry(prepared[1]) };
  const key = JSON.stringify([kind, look]);
  let bodies = kept.get(key);
  if (bodies) return bodies;
  bodies = { light: birdGeometry(birdBody(kind, 1, look)), full: null, waiting: null };
  bodies.waiting = overFrames(birdWork(kind, 2, look)).then(arrays => (bodies.full = birdGeometry(arrays)));
  kept.set(key, bodies);
  if (kept.size > MOST) kept.delete(kept.keys().next().value);
  return bodies;
}

/**
 * A bird as a figure of its own, nose to +z, its feet at the origin; `birdBearing` (motion/animals/bird-bearing.js) moves it.
 * @param {object} options
 * @param {string | object} options.kind A kind of geometry/animals/bird-kinds.js by its name, or a row like one.
 * @param {object} [options.look] Its own colours over its kind's (geometry/animals/bird-plumage.js, `plumageOf`).
 * @param {number} [options.height] How tall it stands, metres; its kind's own height if not given.
 * @param {[object, object]} [options.prepared] Its lighter and its feathered body as arrays (`birdWork` with a detail of 1 and of 2); made here if not given, the
 *   feathered one over the next frames.
 * @param {THREE.Material} options.material A figure material for a skinned mesh that reads the vertices' colours and surface tags.
 * @returns {{ group: THREE.Group, body: THREE.Group, hi: THREE.SkinnedMesh, lo: THREE.SkinnedMesh, height: number, bird: object, armL: null, armR: null }}
 */
export function createBirdFigure({ kind: named, look, height, material, prepared }) {
  const kind = birdKind(named),
    frame = birdFrame(kind),
    bodies = bodiesOf(kind, look, prepared),
    skeleton = new BirdSkeleton(),
    group = new THREE.Group(),
    body = new THREE.Group(),
    tall = height ?? frame.stands.height,
    size = tall / frame.stands.height,
    [near, far] = [bodies.full ?? bodies.light, bodies.light].map(geometry => {
      const mesh = birdMesh(geometry, material, skeleton);
      mesh.castShadow = mesh.receiveShadow = true;
      // its wings reach far out of the body the geometry shows
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, frame.stands.y, 0), kind.span * 0.62);
      mesh.boundingBox = new THREE.Box3().setFromCenterAndSize(
        mesh.boundingSphere.center,
        new THREE.Vector3(1, 1, 1).multiplyScalar(kind.span * 1.2),
      );
      body.add(mesh);
      return mesh;
    });
  far.visible = false;
  if (!bodies.full) bodies.waiting.then(full => (near.geometry = full));
  poseBird(frame, standPose(frame, new Float32Array(POSE.count)), skeleton.matrices);
  skeleton.sent();
  // the group's scale is the bird's height, by which a cast picks its detail; the body within has its living size
  group.scale.setScalar(tall);
  body.scale.setScalar(1 / frame.stands.height);
  group.add(body);
  return {
    group,
    body,
    hi: near,
    lo: far,
    height: tall,
    bird: { frame, skeleton, size, state: birdBearingState() },
    armL: null,
    armR: null,
  };
}
