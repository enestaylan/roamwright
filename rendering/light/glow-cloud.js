/**
 * A light that hangs in the air with no lamp in it and no edge to it: what rises out of a dying saint, a spirit before it takes a shape, the warmth over a
 * holy spring. It gathers over some seconds, drifts within itself, and lights what is round it.
 *
 * ```js
 * import { createGlowCloud } from 'roamwright/rendering/light/glow-cloud.js';
 *
 * const { group, light, update } = createGlowCloud({ color: [1, 0.68, 0.24], gathers: 9 });
 * scene.add(group);
 * update(4); // seconds from its beginning; `light.power` is what a lamp there would give now
 * ```
 *
 * @level part
 * @need a glow in the air, holy or uncanny, that gathers and lights what is round it
 * @module
 */
import { AdditiveBlending, Group, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { lerp, sstep } from '../../math/numbers/scalar.js';

const VERTEX = `
varying vec3 vNormalSeen; varying vec3 vToEye; varying float vHigh;
void main() {
  vec4 seen = modelViewMatrix * vec4(position, 1.0);
  vNormalSeen = normalize(normalMatrix * normal);
  vToEye = normalize(-seen.xyz);
  vHigh = position.y;
  gl_Position = projectionMatrix * seen;
}`,
  // brightest where one looks through the whole of it, so that no rim is seen
  FRAGMENT = `
varying vec3 vNormalSeen; varying vec3 vToEye; varying float vHigh;
uniform float uShare; uniform float uTime; uniform vec3 uLight;
void main() {
  float core = pow(max(0.0, dot(normalize(vNormalSeen), normalize(vToEye))), 2.6);
  float drift = 0.86 + 0.14 * sin(vHigh * 7.0 - uTime * 1.6);
  gl_FragColor = vec4(uLight * core * drift * uShare, 1.0);
}`;

/**
 * Makes one, over its origin on the ground.
 *
 * @param {object} [options]
 * @param {number[]} [options.color=[1, 0.68, 0.24]] Its linear colour.
 * @param {number} [options.bright=0.62] How bright its middle is.
 * @param {number} [options.gathers=9] Seconds until it is whole.
 * @param {[number[], number[]]} [options.sizes] Half its breadth and half its height, metres: as it begins and when it is whole.
 * @param {[number, number]} [options.up=[0.2, 0.95]] How high its middle is, likewise.
 * @param {{ offset?: number[], color?: number[], power?: number, reach?: number }} [options.lights] The light it sheds when it is whole: from where, metres from
 *   the origin, in which colour, how strongly (as three's point lights count it) and how far.
 * @param {number} [options.order=40] When it is drawn among what is seen through: over water that lies behind it.
 * @returns {{ group: Group, light: { offset: number[], color: number[], power: number, reach: number }, update: (seconds: number) => void }} The glow, the light it
 *   sheds, for a lamp of the world's own to follow, and what sets both as they are so long after its beginning.
 */
export function createGlowCloud({
  color = [1, 0.68, 0.24],
  bright = 0.62,
  gathers = 9,
  sizes = [
    [1, 0.35],
    [1.9, 1.5],
  ],
  up = [0.2, 0.95],
  lights = {},
  order = 40,
} = {}) {
  const uniforms = { uShare: { value: 0 }, uTime: { value: 0 }, uLight: { value: new Vector3(...color).multiplyScalar(bright) } },
    material = new ShaderMaterial({
      ...{ transparent: true, depthWrite: false, blending: AdditiveBlending },
      ...{ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT },
    }),
    ball = new Mesh(new SphereGeometry(1, 28, 20), material),
    group = new Group(),
    whole = { offset: [0, up[1], 0], color, power: 24, reach: 17, ...lights },
    light = { ...whole, power: 0 },
    [[wide0, high0], [wide1, high1]] = sizes;
  ball.renderOrder = order;
  group.add(ball);
  function update(seconds) {
    const share = sstep(0, gathers, seconds),
      wide = lerp(wide0, wide1, share);
    uniforms.uShare.value = share;
    uniforms.uTime.value = seconds;
    ball.position.y = lerp(...up, share);
    ball.scale.set(wide, lerp(high0, high1, share), wide);
    // never quite nought: a lamp that goes out and comes on again is a change of the picture's lights
    light.power = 0.01 + whole.power * share * (0.95 + 0.05 * Math.sin(seconds * 2.1));
  }
  update(0);
  return { group, light, update };
}
