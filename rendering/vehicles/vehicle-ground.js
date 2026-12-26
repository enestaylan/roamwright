/**
 * The dark a vehicle leaves on the road under it, where the sky does not reach, deepest where its tyres touch. One flat thing each, all
 * in one draw; the light of its lamps on the road is `street-beams.js`' work.
 *
 * @level whole
 * @module
 */

import * as THREE from 'three';

const BEYOND = 0.6, // metres the dark reaches past a vehicle's edges
  LIFT = 0.02,
  TYRE = 0.11; // metres from the outside of a tyre to its middle

const vertexShader = /* glsl */ `
  attribute vec2 aCar; attribute vec4 aTyres; varying vec2 vAt; flat varying vec2 vCar; flat varying vec4 vTyres;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main() {
    vCar = aCar;
    vTyres = aTyres;
    vAt = position.xz * 2.0 * (aCar + ${BEYOND.toFixed(1)});
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(vAt.x, 0.0, vAt.y, 1.0);
    #include <logdepthbuf_vertex>
  }`;

const fragmentShader = /* glsl */ `
  varying vec2 vAt; flat varying vec2 vCar; flat varying vec4 vTyres;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  // the dark round the tyres of an axle: how far out they stand, less than nothing for none, and how far ahead
  float under(vec2 axle) {
    vec2 away = (vec2(abs(vAt.x), vAt.y) - axle) / vec2(0.2, 0.34);
    return axle.x < 0.0 ? 0.0 : 0.93 * exp(-dot(away, away));
  }
  void main() {
    #include <logdepthbuf_fragment>
    vec2 d = abs(vAt) - vCar;
    float off = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
    float dark = 0.82 * pow(1.0 - smoothstep(-0.35, ${BEYOND.toFixed(1)}, off), 1.5);
    gl_FragColor = vec4(0.0, 0.0, 0.0, max(dark, max(under(vTyres.xy), under(vTyres.zw))));
  }`;

/**
 * Tells where the tyres of a vehicle touch the road: those of its first axle and of its last.
 *
 * @param {import('../../geometry/vehicles/vehicle-build.js').VehicleShape} shape The vehicle's shape: its `length`, the place of its `axles` from the
 *   front and the breadth of their `tracks`, metres.
 * @returns {number[]} `[out, ahead, out, ahead]`, metres from its middle; `out` is 0 for a single wheel, and less than nothing for no wheel.
 */
export function tyresOf({ length, axles, tracks }) {
  if (!axles.length) return [-1, 0, -1, 0];
  return [0, axles.length - 1].flatMap(i => [Math.max(0, tracks[i] / 2 - TYRE), length / 2 - axles[i]]);
}

/**
 * Makes the dark under a fleet.
 *
 * @param {object} options
 * @param {number} options.capacity The most vehicles.
 * @returns {{ mesh: THREE.InstancedMesh, begin: () => void, put: Function, end: () => void, dispose: () => void }} Each frame `begin`, then
 *   `put(turn, half, long, tyres)` for each, then `end`. `turn(into, at, lift)` writes the vehicle's matrix, lifted so many metres;
 *   `half` and `long` are half its breadth and length, `tyres` what {@link tyresOf} says of it.
 */
export function createVehicleGround({ capacity }) {
  const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    }),
    mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material, capacity),
    told = size => new THREE.InstancedBufferAttribute(new Float32Array(capacity * size), size).setUsage(THREE.DynamicDrawUsage),
    car = told(2),
    rests = told(4);
  mesh.geometry.setAttribute('aCar', car).setAttribute('aTyres', rests);
  mesh.name = 'vehicles-ground';
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return {
    mesh,
    begin() {
      mesh.count = 0;
    },
    put(turn, half, long, tyres) {
      if (mesh.count === capacity) return;
      const i = mesh.count++;
      turn(mesh.instanceMatrix.array, i * 16, LIFT);
      car.setXY(i, half, long);
      rests.array.set(tyres, i * 4);
    },
    end() {
      mesh.visible = mesh.count > 0;
      if (!mesh.count) return;
      for (const attribute of [mesh.instanceMatrix, car, rests]) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0, mesh.count * attribute.itemSize);
        attribute.needsUpdate = true;
      }
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}
