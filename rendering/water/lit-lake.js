/**
 * A lake lit from below: still as glass, in a cavern or under a keep, a light welling up through it unevenly and as slowly as breath. Seen aslant it is dark,
 * from above one looks into it.
 *
 * ```js
 * import { Scene } from 'three';
 * import { createLitLake } from 'roamwright/rendering/water/lit-lake.js';
 *
 * const scene = new Scene();
 * const lake = createLitLake({ wide: 40, long: 26, deep: [0.01, 0.11, 0.11], bright: [0.05, 0.5, 0.42], parent: scene });
 * lake.mesh.position.set(0, -12, 0);
 * lake.update(3); // each frame, the seconds
 * ```
 *
 * @level part
 * @need a lake or a pool in a cavern with a light under it
 * @module
 */
import { Color, Mesh, PlaneGeometry, ShaderMaterial } from 'three';

const vertexShader = /* glsl */ `
varying vec3 vWorld;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader = /* glsl */ `
uniform float uTime;
uniform vec3 uDeep, uBright, uAslant;
uniform vec2 uCovers;
varying vec3 vWorld;
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + 1.0), f.x), f.y); }
void main() {
  vec3 view = normalize(cameraPosition - vWorld);
  float aslant = pow(1.0 - clamp(view.y, 0.0, 1.0), 4.0);
  vec2 local = mod(vWorld.xz, 1000.0);
  float well = noise2(local * 0.11 + uTime * 0.012) * 0.65 + noise2(local * 0.31 - uTime * 0.02) * 0.35;
  vec3 colour = mix(mix(uDeep, uBright, smoothstep(0.25, 0.8, well)), uAslant, aslant * 0.85);
  gl_FragColor = vec4(colour, mix(uCovers.x, uCovers.y, aslant));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * Makes it, lying level about its middle.
 *
 * @param {object} options Metres.
 * @param {number} options.wide Along x.
 * @param {number} options.long Along z.
 * @param {number[]} options.deep Its linear colour where little of the light comes up.
 * @param {number[]} options.bright And where most does.
 * @param {number[]} [options.aslant=[0.006, 0.01, 0.012]] What it turns to where one looks along it.
 * @param {[number, number]} [options.covers=[0.74, 0.95]] How much it hides of what is under it, seen from above and aslant.
 * @param {number} [options.order=4] When it is drawn among what is seen through.
 * @param {import('three').Object3D} [options.parent] What it is added to.
 * @returns {{ mesh: Mesh, update: (seconds: number) => void }}
 */
export function createLitLake({ wide, long, deep, bright, aslant = [0.006, 0.01, 0.012], covers = [0.74, 0.95], order = 4, parent }) {
  const linear = color => ({ value: new Color(...color) }),
    uniforms = { uTime: { value: 0 }, uDeep: linear(deep), uBright: linear(bright), uAslant: linear(aslant), uCovers: { value: covers } },
    mesh = new Mesh(
      new PlaneGeometry(wide, long).rotateX(-Math.PI / 2),
      new ShaderMaterial({ transparent: true, depthWrite: false, uniforms, vertexShader, fragmentShader }),
    );
  mesh.name = 'A lake lit from below';
  mesh.renderOrder = order;
  parent?.add(mesh);
  return { mesh, update: seconds => void (uniforms.uTime.value = seconds) };
}
