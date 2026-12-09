import * as THREE from 'three';
import { createInstanceWindow, farFormGeometry } from 'roamwright/rendering/instance-window.js';
import { farFormMatrix, fitKitFarForm } from 'roamwright/geometry/far-forms.js';
import { C } from 'roamwright/geometry/primitives.js';
import { mulberry32 } from 'roamwright/math/random.js';

// A horde's ground (south, x = -40, z = -180): six hundred shelters and tents of a few looks, each drawn as instances, in
// full only within 60 metres of the eye and beyond that as its far form, a dozen triangles. Orbit out over it to watch the
// near ground follow the eye.
export const FIELD = Object.freeze({ x: -40, z: -180, rx: 110, rz: 70, count: 600, range: 60 });

const RAGS = [0x6a5a48, 0x5a4c3c, 0x7a6a54, 0x4e4438, 0x857358, 0x635647];

/**
 * Builds the field and gives its window, to draw round the eye each frame.
 * @param {{ worldGroup: THREE.Group, groundAt: (x: number, z: number) => number, houseKit: object, kitMeshes: object, props: object, rng: () => number }} options
 * @returns {{ update: (eye: THREE.Vector3) => boolean, view: { eye: number[], target: number[] } }}
 */
export function buildField({ worldGroup, groundAt, houseKit, kitMeshes, props, rng }) {
  const looks = Array.from({ length: 6 }, (_, look) => ({
      // four lean-tos of rags and two low ridge tents
      build: (B, R) => (look < 4 ? props.propLeanTo(B, R, C(RAGS[look]), false) : props.propTentS(B, R, C(RAGS[look]), 2.6, 3.2, 1.7)),
      form: look < 4 ? 'lean' : 'ridge',
      spots: [],
    })),
    window = createInstanceWindow({ range: FIELD.range }),
    farMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }),
    spot = new THREE.Matrix4(),
    turn = new THREE.Euler();
  for (let i = 0; i < FIELD.count; i++) {
    const a = rng() * Math.PI * 2,
      d = Math.sqrt(rng()),
      x = FIELD.x + Math.cos(a) * d * FIELD.rx,
      z = FIELD.z + Math.sin(a) * d * FIELD.rz;
    looks[(rng() * looks.length) | 0].spots.push([x, groundAt(x, z), z, rng() * Math.PI * 2]);
  }
  looks.forEach(({ build, form, spots }, look) => {
    const kit = houseKit.kitNew();
    houseKit.kitAt(kit, 0, 0, 0, 0, false, build, mulberry32(look * 7919 + 41));
    const fit = fitKitFarForm(kit),
      meshes = kitMeshes.kitInstanced(kit, spots.length, worldGroup);
    spots.forEach(([x, y, z, yaw], i) => {
      spot.makeRotationFromEuler(turn.set(0, yaw, 0)).setPosition(x, y, z);
      for (const mesh of meshes) mesh.setMatrixAt(i, spot);
    });
    for (const mesh of meshes) mesh.count = spots.length;
    window.add(meshes, { geometry: farFormGeometry(form), material: farMaterial, matrix: farFormMatrix(fit), color: fit.color });
  });
  window.build(worldGroup);
  return { update: window.update, view: { eye: [-40, 16, -96], target: [-40, 2, -172] } };
}
