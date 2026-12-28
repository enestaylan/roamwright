/**
 * The head and tail lamps of what drives through a town, thrown on its streets: each vehicle's cones are drawn from above into a small
 * map round the viewer, which the town's ground and walls read beside that of the street lamps (`city-material.js`). So kerbs,
 * pavements and house fronts are lit as the road is, each in its own colour, and no lamp is added to the scene.
 *
 * ```js
 * const beams = createStreetBeams({ renderer, uniforms: cityUniforms() });
 * beams.begin(camera); // each frame
 * beams.put(4, -10, 0, 1.8, 4.4, { head: 1, tail: 0.4 }); // a car: where it is, the way it heads, its breadth and its length
 * beams.draw(true);
 * ```
 *
 * @level place
 * @need the headlamps of a town's traffic thrown on its streets
 * @module
 */

import * as THREE from 'three';

const ACROSS = 10; // metres to each side of a vehicle that its lamps light
const AHEAD = 28; // metres before it
const BEHIND = 7;
const CLEAR = 0.4; // metres over which the shade under a vehicle fades out beyond its sides

const vertexShader = /* glsl */ `
attribute vec4 iPlace, iLamps; attribute vec2 iSize;
uniform vec3 uRect;
varying vec2 vAt; flat varying vec2 vSize; flat varying vec4 vLamps;
void main() {
  // position: x across, y along, 0 to 1 each way
  vSize = iSize; vLamps = iLamps;
  float half_ = iSize.y * 0.5;
  vAt = vec2(mix(-${ACROSS.toFixed(1)}, ${ACROSS.toFixed(1)}, position.x), mix(-half_ - ${BEHIND.toFixed(1)}, half_ + (iLamps.x > 0.0 ? ${AHEAD.toFixed(1)} : 1.0), position.y));
  vec2 way = iPlace.zw, stands = iPlace.xy + way * vAt.y + vec2(way.y, -way.x) * vAt.x;
  gl_Position = vec4((stands - uRect.xy) * uRect.z * 2.0 - 1.0, 0.0, 1.0);
}`;

const fragmentShader = /* glsl */ `
varying vec2 vAt; flat varying vec2 vSize; flat varying vec4 vLamps;
// one head lamp: a flat fan, brightest some metres on, cut off where it would dazzle, reaching farther on the near side of the road
float fan(vec2 p) {
  float way = max(p.y, 0.05), turn = p.x / way;
  return smoothstep(0.5, 5.0, p.y) * exp(-turn * turn * 7.0) / (1.0 + p.y * p.y * 0.016) * (1.0 - smoothstep(12.0 + 5.0 * clamp(turn * 4.0, -1.0, 1.0), 27.0, p.y));
}
float pool(vec2 p, float wide) { return 1.0 / (1.0 + dot(p, p) / (wide * wide)); }
void main() {
  vec2 half_ = vSize * 0.5, lamp = vec2(half_.x * 0.76, half_.y);
  float head = vLamps.x > 0.0 ? (fan(vAt - lamp) + fan(vAt - vec2(-lamp.x, lamp.y))) * vLamps.x : 0.0;
  float rear = -half_.y - vAt.y, behind = smoothstep(-0.1, 0.4, rear) * (1.0 - smoothstep(4.0, ${BEHIND.toFixed(1)}, rear));
  float tail = (pool(vec2(vAt.x - lamp.x, rear - 0.5), 1.1) + pool(vec2(vAt.x + lamp.x, rear - 0.5), 1.1)) * behind * vLamps.y;
  // an indicator lights the road beside its corner, before and behind
  float side = vLamps.z * vAt.x > 0.0 ? 1.0 : 0.0, blink = abs(vLamps.z) * side * (pool(vec2(abs(vAt.x) - half_.x - 0.3, abs(vAt.y) - half_.y), 0.8)) * 0.5;
  vec2 past = max(abs(vAt) - half_ + 0.15, 0.0);
  float shade = (1.0 - smoothstep(0.0, ${CLEAR.toFixed(1)}, length(past))) * vLamps.w;
  gl_FragColor = vec4(head, tail, blink, shade);
}`;

/**
 * Makes the map and what draws it.
 *
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer The renderer.
 * @param {ReturnType<typeof import('../towns/city-material.js').cityUniforms>} options.uniforms What the town's surfaces share: takes the map.
 * @param {number} [options.span=150] How many metres of the town round the viewer the map covers, each way.
 * @param {number} [options.size=512] Its texels each way.
 * @param {number} [options.capacity=200] The most vehicles it draws.
 * @returns {{ ready: () => Promise<void>, begin: (camera: THREE.Camera) => void, put: (x: number, z: number, yaw: number, wide: number, long: number, lamps?: { head?:
 *   number, tail?: number, turn?: number }) => void, draw: (on: boolean) => void, dispose: () => void }} `ready` is kept once the card can draw it: a dusk that waits for it
 *   holds no frame. Once a frame `begin`, then `put`
 *   for every vehicle: its middle and the way it heads (`yaw`, 0 towards +z), its breadth and length in metres, and how bright its
 *   lamps are, `turn` 1 for the left indicator and -1 for the right; then `draw`, before the scene; not `on` by day, when nothing is
 *   drawn or read.
 */
export function createStreetBeams({ renderer, uniforms, span = 150, size = 512, capacity = 200 }) {
  const target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false }),
    geometry = new THREE.InstancedBufferGeometry(),
    attribute = (name, width) => {
      const made = new THREE.InstancedBufferAttribute(new Float32Array(capacity * width), width).setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(name, made);
      return made;
    },
    place = attribute('iPlace', 4),
    lamps = attribute('iLamps', 4),
    sizes = attribute('iSize', 2),
    rect = uniforms.uBeamRect.value,
    material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { uRect: { value: rect } },
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    mesh = new THREE.Mesh(geometry, material),
    scene = new THREE.Scene(),
    camera = new THREE.Camera(),
    ahead = new THREE.Vector3(),
    cleared = new THREE.Color(),
    off = uniforms.uBeamMap.value;
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 1, 3, 2]);
  mesh.frustumCulled = false;
  scene.add(mesh);
  let count = 0,
    midX = 0,
    midZ = 0;

  return {
    async ready() {
      const shown = renderer.getRenderTarget();
      renderer.setRenderTarget(target); // for a picture of its own the program is another than for the page
      const linked = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(shown);
      await linked;
    },
    begin(eye) {
      count = 0;
      eye.getWorldDirection(ahead);
      // whole texels, so that the light does not swim as the viewer walks
      const texel = span / size,
        on = span * 0.36;
      midX = Math.round((eye.position.x + ahead.x * on) / texel) * texel;
      midZ = Math.round((eye.position.z + ahead.z * on) / texel) * texel;
    },
    put(x, z, yaw, wide, long, { head = 0, tail = 0, turn = 0 } = {}) {
      const reach = span / 2 + (head ? AHEAD : BEHIND) + long;
      if (count === capacity || Math.abs(x - midX) > reach || Math.abs(z - midZ) > reach) return;
      place.setXYZW(count, x, z, Math.sin(yaw), Math.cos(yaw));
      lamps.setXYZW(count, head, tail, turn, 0.85);
      sizes.setXY(count, wide, long);
      count++;
    },
    draw(on) {
      if (!on) {
        rect.set(0, 0, 0);
        return;
      }
      uniforms.uBeamMap.value = off; // it must not be read while it is drawn
      rect.set(midX - span / 2, midZ - span / 2, 1 / span);
      geometry.instanceCount = count;
      place.needsUpdate = lamps.needsUpdate = sizes.needsUpdate = true;
      const alpha = renderer.getClearAlpha(),
        shadows = renderer.shadowMap.needsUpdate;
      renderer.getClearColor(cleared);
      renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.setClearColor(cleared, alpha);
      renderer.shadowMap.needsUpdate = shadows;
      uniforms.uBeamMap.value = target.texture;
    },
    dispose() {
      target.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
