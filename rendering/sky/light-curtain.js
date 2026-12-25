/**
 * A light that stands over the horizon and flickers in curtains, brightest at its foot, with a bolt in it now and then: a storm that is not of
 * this world, or the lights of the far north.
 *
 * ```js
 * import { createLightCurtain } from 'roamwright/rendering/sky/light-curtain.js';
 *
 * const { group, update } = createLightCurtain({ far: 900, high: 430, bolts: 0 });
 * scene.add(group);
 * update(seconds);
 * ```
 *
 * @level part
 * @need a light in the sky over the horizon, to one side of the world
 * @module
 */
import { AdditiveBlending, Color, CylinderGeometry, DoubleSide, Group, Mesh, ShaderMaterial } from 'three';

const VERTEX = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  FRAGMENT = `
    varying vec2 vUv; uniform float uTime, uBolts, uStrength; uniform vec3 uHigh, uLow;
    float hash(float x){ return fract(sin(floor(x) * 91.7) * 437.5); }
    float wave(float x){ return mix(hash(x), hash(x + 1.0), smoothstep(0.0, 1.0, fract(x))); }
    void main(){
      float side = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x);
      float curtain = 0.55 + 0.3 * wave(vUv.x * 24.0 + uTime * 0.35) + 0.25 * wave(vUv.x * 61.0 - uTime * 0.6);
      float high = pow(1.0 - vUv.y, 1.7) * smoothstep(0.0, 0.03, vUv.y);
      float bolt = uBolts * pow(wave(uTime * 1.7), 7.0) * smoothstep(0.16, 0.0, abs(vUv.x - 0.25 - 0.5 * hash(uTime * 1.7)));
      gl_FragColor = vec4(mix(uHigh, uLow, high * high) * side * high * (curtain + bolt) * uStrength, 1.0);
    }`;

/**
 * Makes it about the group's origin, which lies at the level of the horizon; its middle stands toward -z.
 *
 * @param {object} [look]
 * @param {number} [look.far=900] - Metres to it.
 * @param {number} [look.high=430] - Metres from its foot to its top.
 * @param {number} [look.foot=-20] - Where its foot is over the origin; a little under the horizon.
 * @param {number} [look.wide=2.3] - Radians it takes of the horizon; it fades out towards both ends.
 * @param {number[]} [look.low=[0.4, 0.95, 0.55]] - Its colour at its foot, red, green and blue as they are drawn.
 * @param {number[]} [look.top=[0.05, 0.36, 0.2]] - And above.
 * @param {number} [look.bolts=1.1] - How bright its bolts are, times its own light; 0 for none.
 * @param {number} [look.strength=0.8]
 * @returns {{ group: Group, update: (seconds: number) => void }} The light, and what moves it, to be called each frame.
 */
export function createLightCurtain({
  far = 900,
  high = 430,
  foot = -20,
  wide = 2.3,
  low = [0.4, 0.95, 0.55],
  top = [0.05, 0.36, 0.2],
  bolts = 1.1,
  strength = 0.8,
} = {}) {
  const uniforms = {
      uTime: { value: 0 },
      uBolts: { value: bolts },
      uStrength: { value: strength },
      uLow: { value: new Color(...low) },
      uHigh: { value: new Color(...top) },
    },
    material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
    }),
    wall = new Mesh(new CylinderGeometry(far, far, high, 72, 1, true, -wide / 2, wide), material),
    group = new Group();
  wall.position.y = foot + high / 2;
  wall.rotation.y = Math.PI;
  wall.frustumCulled = false;
  wall.renderOrder = 1;
  group.add(wall);
  return { group, update: seconds => void (uniforms.uTime.value = seconds) };
}
