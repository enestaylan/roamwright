/**
 * Irises that turn in their sockets to follow someone: the open eyes of the dead that still see (a heap of severed heads whose
 * countless eyes shift toward whoever moves past). One instanced mesh for all of them; `look` turns each toward a point, as
 * far as its socket lets it, and leaves an eye still when the point is behind it. The sockets are given as
 * `geometry/props/remains.js` `severedHead` returns them, in the frame of the object the mesh is added to.
 *
 * ```js
 * const eyes = createWatchingEyes([{ centre: [0, 1.6, 0], forward: [0, 0, 1], radius: 0.012 }]);
 * scene.add(eyes);
 * eyes.userData.look(new THREE.Vector3(1, 1.6, 2));
 * ```
 *
 * @level whole
 * @need a painting or a severed head whose eyes follow the visitor
 * @module
 */
import * as THREE from 'three';

/**
 * Eyes that follow the viewer (a statue's, a beast's in the dark): how broad the iris is, how far and how fast they turn, and their
 * colours. Pass changes to `createWatchingEyes`.
 */
export const WATCHING_EYES = Object.freeze({
  /** The iris's breadth as a share of its eyeball's radius. */
  iris: 1.15,
  /** The farthest an eye turns from straight ahead, radians. */
  reach: 0.75,
  /** The iris's linear colour [r, g, b]. */
  colour: Object.freeze([0.03, 0.025, 0.02]),
});

const _toward = new THREE.Vector3(),
  _ahead = new THREE.Vector3(),
  _axis = new THREE.Vector3(),
  _turn = new THREE.Quaternion(),
  _at = new THREE.Vector3(),
  _size = new THREE.Vector3(),
  _matrix = new THREE.Matrix4(),
  _z = new THREE.Vector3(0, 0, 1);

/**
 * Makes the irises for a set of eyes, looking straight ahead.
 * @param {{ centre: number[], forward: number[], radius: number }[]} eyes Each eyeball's middle, the way its face looks (a
 * unit vector) and its radius.
 * @param {object} [options] Any of {@link WATCHING_EYES}.
 * @returns {THREE.InstancedMesh} The irises; `userData.look(point)` turns them toward `point`, given in the frame of the
 * mesh's parent.
 */
export function createWatchingEyes(eyes, options = {}) {
  const { iris, reach, colour } = { ...WATCHING_EYES, ...options };
  const disc = new THREE.SphereGeometry(0.5, 8, 6),
    material = new THREE.MeshStandardMaterial({ color: new THREE.Color(...colour), roughness: 0.35 }),
    mesh = new THREE.InstancedMesh(disc, material, Math.max(1, eyes.length));
  mesh.count = eyes.length;
  const dirs = eyes.map(eye => new THREE.Vector3(...eye.forward).normalize());
  const set = (i, dir) => {
    const eye = eyes[i];
    _at.fromArray(eye.centre).addScaledVector(dir, eye.radius * 0.9);
    _turn.setFromUnitVectors(_z, dir);
    _size.set(eye.radius * iris, eye.radius * iris, eye.radius * 0.35);
    mesh.setMatrixAt(i, _matrix.compose(_at, _turn, _size));
  };
  mesh.userData.look = point => {
    for (let i = 0; i < eyes.length; i++) {
      _ahead.fromArray(eyes[i].forward).normalize();
      _toward.copy(point).sub(_at.fromArray(eyes[i].centre));
      if (_toward.lengthSq() < 1e-8 || _toward.normalize().dot(_ahead) < -0.2) continue; // behind it: it stays as it was
      const angle = _ahead.angleTo(_toward);
      if (angle > reach) {
        _axis.crossVectors(_ahead, _toward).normalize();
        _toward.copy(_ahead).applyAxisAngle(_axis, reach);
      }
      dirs[i].copy(_toward);
      set(i, dirs[i]);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  for (let i = 0; i < eyes.length; i++) set(i, dirs[i]);
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  return mesh;
}
