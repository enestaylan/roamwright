/**
 * The shadows of a whole town of houses, for whoever looks at it from a roof or from the air: every house as a bare body in one picture from the sun, drawn anew only when the sun
 * has moved on. The world's own shadow stays as it is and is the sharper one near the visitor.
 *
 * ```js
 * import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
 * import { createCitySunShade } from 'roamwright/rendering/towns/city-sun-shade.js';
 *
 * const uniforms = cityUniforms(), // what the materials of that town share
 *   houses = [{ footprint: [[0, 0], [20, 0], [20, -20], [0, -20]], x: 10, z: -10, height: 90, use: 'office', age: 90, seed: 4 }],
 *   shade = createCitySunShade({ renderer, uniforms, houses });
 * shade.update(sky.env.lightDir); // once a frame, before the picture
 * ```
 *
 * @level place
 * @need long shadows of towers over a city seen from the air
 * @module
 */
import * as THREE from 'three';
import { prismsOf } from '../../geometry/towns/city-prisms.js';
import { onCardOnly } from '../gpu/textures.js';

const TURN = Math.cos(0.0045), // the sun moves on by a quarter of a degree before it is drawn again
  LEAST_SUN = 0.05, // the sine of its height under which the light is too low for a map to hold
  OVER = 40; // metres of room before and behind the houses

/**
 * @param {object} o
 * @param {THREE.WebGLRenderer} o.renderer
 * @param {object} o.uniforms What the town's materials share (`cityUniforms`): the shadow is handed to them there.
 * @param {import('../../geometry/towns/city-building.js').HouseSpec[]} o.houses The houses that throw it.
 * @param {number} [o.reach=1700] How far from `x`, `z` it goes, metres. @param {number} [o.x=0] @param {number} [o.z=0]
 * @param {number} [o.near=150] Metres round the visitor within which the world's own shadow is enough.
 * @param {number} [o.size=4096] Points across the map: with these figures one is less than a metre.
 * @returns {{ update: (sun: THREE.Vector3) => boolean, dispose: () => void }} `update` tells whether it drew.
 */
export function createCitySunShade({ renderer, uniforms, houses, reach = 1700, x = 0, z = 0, near = 150, size = 4096 }) {
  const inReach = houses.filter(house => Math.hypot(house.footprint[0][0] - x, house.footprint[0][1] - z) < reach),
    tallest = inReach.reduce((most, { y = 0, height }) => Math.max(most, y + height), 1),
    geometry = new THREE.BufferGeometry().setAttribute('position', onCardOnly(new THREE.BufferAttribute(prismsOf(inReach), 3))),
    material = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, fog: false }),
    mesh = new THREE.Mesh(geometry, material),
    scene = new THREE.Scene(),
    camera = new THREE.OrthographicCamera(-reach, reach, reach, -reach, 0, 1),
    depth = new THREE.DepthTexture(size, size, THREE.UnsignedShortType),
    target = new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat, depthTexture: depth, generateMipmaps: false }),
    drawn = new THREE.Vector3(),
    // from the map's own span, -1 to 1, to that of a texture
    toTexture = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  mesh.frustumCulled = false;
  scene.add(mesh);
  depth.minFilter = depth.magFilter = THREE.NearestFilter;
  uniforms.uShadeMap.value = depth;

  function fit(sun) {
    const high = Math.max(LEAST_SUN, sun.y),
      flat = Math.sqrt(1 - high * high),
      away = reach * flat + tallest * high + OVER;
    camera.position.set(x, 0, z).addScaledVector(sun, away);
    camera.up.set(0, 1, 0);
    if (flat < 0.02) camera.up.set(0, 0, -1);
    camera.lookAt(x, 0, z);
    // the ground is seen foreshortened, the towers stand over it
    camera.top = Math.min(reach * high + tallest * flat, reach + tallest);
    camera.bottom = -reach * high;
    camera.near = 0;
    camera.far = away + reach * flat + OVER;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    uniforms.uShadeAt.value.multiplyMatrices(toTexture, camera.projectionMatrix).multiply(camera.matrixWorldInverse);
  }

  return {
    update(sun) {
      if (sun.dot(drawn) > TURN) return false;
      drawn.copy(sun);
      uniforms.uShadeSun.value.copy(sun);
      fit(sun);
      const before = renderer.getRenderTarget(),
        { autoUpdate, needsUpdate } = renderer.shadowMap;
      renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(before);
      Object.assign(renderer.shadowMap, { autoUpdate, needsUpdate });
      uniforms.uShadeOn.value.set(reach, x, z, near);
      return true;
    },
    dispose() {
      uniforms.uShadeOn.value.x = 0;
      geometry.dispose();
      material.dispose();
      target.dispose();
      depth.dispose();
    },
  };
}
