/**
 * A tear in the air as high as a person, dark inside with a ragged, shining edge: a way out of the world that opens, waits and shuts.
 *
 * ```js
 * import { createAirRent } from 'roamwright/rendering/effects/air-rent.js';
 *
 * const { group, update } = createAirRent({ rim: 0x6b33d9 });
 * scene.add(group);
 * update(seconds, 1); // wholly open
 * ```
 *
 * @level part
 * @need a hole torn in the air that someone comes or goes through
 * @module
 */
import { Color, DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial, LinearSRGBColorSpace } from 'three';

const VERTEX = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  FRAGMENT = `
    varying vec2 vUv; uniform float uTime, uOpen; uniform vec3 uWithin, uRim;
    float hash(float x){ return fract(sin(floor(x) * 91.7) * 437.5); }
    float ragged(float x){ return mix(hash(x), hash(x + 1.0), smoothstep(0.0, 1.0, fract(x))); }
    void main(){
      float y = vUv.y * 2.0 - 1.0;
      float reach = 0.36 * uOpen * sqrt(max(0.0, 1.0 - y * y));
      float side = vUv.x < 0.5 ? 3.0 : 41.0;
      reach *= 0.72 + 0.34 * ragged(vUv.y * 11.0 + side) + 0.16 * ragged(vUv.y * 31.0 - uTime * 2.0 + side);
      float off = abs(vUv.x - 0.5 + 0.03 * sin(vUv.y * 9.0)) - reach;
      float inside = smoothstep(0.012, -0.012, off) * step(0.01, uOpen);
      float rim = exp(-abs(off) * 26.0) * uOpen * smoothstep(1.0, 0.82, abs(y));
      vec3 color = uWithin * inside + uRim * rim * (0.75 + 0.35 * ragged(uTime * 9.0 + vUv.y * 17.0));
      gl_FragColor = vec4(color, max(inside, rim * 0.85));
    }`;

// a colour given as 0xrrggbb goes into the shader as it stands, for this light is added to the picture, not lit
const asDrawn = color => (Array.isArray(color) ? new Color(...color) : new Color().setHex(color, LinearSRGBColorSpace));

/**
 * Makes one, its foot at the group's origin, facing z both ways.
 *
 * @param {object} [rent]
 * @param {number} [rent.wide=1.5] - Metres, of the whole plane: the hole itself takes about two thirds of it.
 * @param {number} [rent.high=2.1]
 * @param {number} [rent.foot=0.07] - Its lowest point over the ground.
 * @param {number | number[]} [rent.within=[0.012, 0.008, 0.022]] - The dark in it: 0xrrggbb, or red, green and blue as they are drawn.
 * @param {number | number[]} [rent.rim=[0.42, 0.2, 0.85]] - The shine of its edge.
 * @returns {{ group: Group, update: (seconds: number, open: number) => void }} The tear, and what is called each frame with the time and how
 *   far it is open, 0 to 1; at 0 it is not drawn.
 */
export function createAirRent({ wide = 1.5, high = 2.1, foot = 0.07, within = [0.012, 0.008, 0.022], rim = [0.42, 0.2, 0.85] } = {}) {
  const uniforms = { uTime: { value: 0 }, uOpen: { value: 0 }, uWithin: { value: asDrawn(within) }, uRim: { value: asDrawn(rim) } },
    material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
    }),
    tear = new Mesh(new PlaneGeometry(wide, high), material),
    group = new Group();
  tear.position.y = foot + high / 2;
  tear.renderOrder = 2;
  group.add(tear);
  return {
    group,
    update(seconds, open) {
      uniforms.uTime.value = seconds;
      uniforms.uOpen.value = open;
      tear.visible = open > 0;
    },
  };
}
