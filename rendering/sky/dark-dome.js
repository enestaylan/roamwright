/**
 * A dome of darkness over a town or a wood, seen from outside: thickest where one looks straight through it and gone at its rim and its crown, so that what is under it
 * sinks into the night while the sky over it stays clear. In a pale colour it is a haze of dust or smoke that lies over a place.
 *
 * ```js
 * import { createDarkDome } from 'roamwright/rendering/sky/dark-dome.js';
 *
 * const night = createDarkDome({ wide: 580, high: 24 });
 * night.position.set(town.x, groundAt(town.x, town.z) - 4, town.z);
 * scene.add(night);
 * ```
 *
 * @level part
 * @need a darkness, a haze or smoke that lies over a whole town, seen from a hill
 * @module
 */
import { Color, Mesh, ShaderMaterial, SphereGeometry } from 'three';

const VERTEX = /* glsl */ `
    varying float vFacing;
    void main() {
      vec4 world = modelMatrix * vec4(position, 1.0);
      vec3 n = normalize(mat3(modelMatrix) * normal);
      vFacing = abs(dot(n, normalize(cameraPosition - world.xyz)));
      gl_Position = projectionMatrix * viewMatrix * world;
    }`,
  FRAGMENT = /* glsl */ `
    uniform vec3 uColor;
    uniform float uMost;
    varying float vFacing;
    void main() {
      gl_FragColor = vec4(uColor, uMost * smoothstep(0.05, 0.6, vFacing));
      #include <colorspace_fragment>
    }`;

/**
 * Makes it, its middle at the origin on the ground.
 *
 * @param {object} options
 * @param {number} options.wide Metres across.
 * @param {number} options.high Metres to its crown.
 * @param {number} [options.color=0x010204]
 * @param {number} [options.most=0.9] How much of what is behind it is lost where it is thickest, 0 to 1.
 * @param {number} [options.order=20] When it is drawn among what is seen through: after a town's flames, so that they sink under it too.
 * @returns {Mesh}
 */
export function createDarkDome({ wide, high, color = 0x010204, most = 0.9, order = 20 }) {
  const material = new ShaderMaterial({
      ...{ transparent: true, depthWrite: false, fog: false, vertexShader: VERTEX, fragmentShader: FRAGMENT },
      uniforms: { uColor: { value: new Color(color) }, uMost: { value: most } },
    }),
    dome = new Mesh(new SphereGeometry(1, 64, 16, 0, Math.PI * 2, 0, Math.PI / 2), material);
  dome.scale.set(wide / 2, high, wide / 2);
  dome.renderOrder = order;
  dome.frustumCulled = false; // it stands over the horizon of whoever looks at it
  return dome;
}
