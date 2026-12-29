/**
 * A looking-glass on a room's wall (`createMirrorGlass`) that shows the room in it without drawing the scene again: each pixel
 * follows the view reflected off the glass across the room's box to the floor, a wall or the ceiling it meets, and takes that
 * surface's colour there (boards on the floor, a dado low on the walls, the walls darkening towards a shadowed ceiling), so the
 * room in the glass moves as the eye does. The glass is old silvered glass: a cool cast, its silvering gone dull towards its
 * edges and in a few spots. The room's furniture and people are not in it. One draw, no texture.
 *
 * ```js
 * const glass = createMirrorGlass({ width: 0.8, height: 1.4, min: [-3, 0, -2], max: [3, 2.8, 2] }); // the room's two corners
 * scene.add(glass.mesh);
 * ```
 *
 * @level part
 * @need a looking-glass on a wall
 * @module
 */

import * as THREE from 'three';
import { driftNoiseGLSL } from '../materials/drift-noise-glsl.js';

/** Default look of a looking-glass and the room it shows. Colours are linear RGB, as lit in the room. */
export const MIRROR_GLASS_LOOK = Object.freeze({
  floor: Object.freeze([0.2, 0.12, 0.07]), // the floor, boards
  wall: Object.freeze([0.36, 0.27, 0.2]), // the walls above the dado
  low: Object.freeze([0.22, 0.15, 0.11]), // the dado, below `dado`
  ceiling: Object.freeze([0.1, 0.07, 0.05]), // the ceiling, in the shadow of the lamps
  silver: Object.freeze([0.86, 0.9, 0.92]), // the glass's own cast
  dado: 1, // metres of the dado over the floor
  board: 0.18, // metres across a floor board
  dim: 0.05, // how much darker a surface shows for each metre the reflected view crosses the room to it
});

const vertexShader = /* glsl */ `
varying vec3 vWorld, vNormal;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const fragmentShader = /* glsl */ `
uniform vec3 uMin, uMax, uFloor, uWall, uLow, uCeiling, uSilver;
uniform float uDado, uBoard, uDim, uLight;
varying vec3 vWorld, vNormal;
varying vec2 vUv;
${driftNoiseGLSL}
void main() {
  vec3 view = normalize(vWorld - cameraPosition), normal = normalize(vNormal), ray = reflect(view, normal);
  // where the reflected view leaves the room's box: the nearest of the three walls it runs towards
  vec3 safe = ray + vec3(equal(ray, vec3(0.0))) * 1e-4;
  vec3 out3 = max((uMax - vWorld) / safe, (uMin - vWorld) / safe);
  float t = min(min(out3.x, out3.y), out3.z);
  vec3 hit = vWorld + ray * t;
  vec3 colour;
  if (t == out3.y) {
    if (ray.y < 0.0) {
      // boards, their joints fading where they would shimmer far off
      float along = hit.x / uBoard, joint = abs(fract(along) - 0.5) * 2.0, w = fwidth(along),
        seam = smoothstep(0.9 - w, 1.0, joint) * (1.0 - min(w * 4.0, 1.0));
      colour = uFloor * (0.88 + 0.24 * hash2(vec2(floor(along), 3.0))) * (1.0 - 0.4 * seam);
    } else colour = uCeiling;
  } else {
    float height = hit.y - uMin.y;
    colour = height < uDado ? uLow : uWall * mix(1.0, 0.55, smoothstep(0.55, 1.0, height / (uMax.y - uMin.y)));
  }
  colour *= 1.0 / (1.0 + uDim * t);
  // the glass: its cast, its silvering dulled towards its edges and in a few spots
  float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)),
    spots = smoothstep(0.72, 0.95, noise2(vUv * vec2(9.0, 14.0)) * noise2(vUv * vec2(23.0, 31.0) + 4.0) * 1.8),
    // a soft sheen across the glass, the light from the room lying on its face
    sheen = 0.06 * smoothstep(0.22, 0.0, abs(vUv.x * 0.8 + vUv.y * 0.45 - 0.62));
  colour *= uSilver * (0.6 + 0.4 * smoothstep(0.0, 0.07, edge)) * (1.0 - 0.14 * spots) * uLight;
  colour += uSilver * sheen * uLight;
  // seen aslant, the glass gives back more of the room's light and less of its colour, a grey silver sheen
  float aslant = pow(1.0 - abs(dot(view, normal)), 3.0);
  colour = mix(colour, uSilver * uLight * 0.42, aslant * 0.55);
  gl_FragColor = vec4(colour, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * Creates a looking-glass `width` by `height` metres, its face in the x-y plane facing +z about its middle (place and turn its
 * `mesh` on the wall), showing the room whose box is `min` to `max` in world metres. Call `update(light)` when the room's light
 * changes (1 as its colours are given, 0 dark).
 *
 * @param {object} options
 * @param {number} options.width - Metres across the glass.
 * @param {number} options.height - Metres from its foot to its head.
 * @param {number[]} options.min - The room box's lowest corner, [x, y, z] in world metres (y its floor).
 * @param {number[]} options.max - Its highest corner (y its ceiling).
 * @param {number[]} [options.floor] - Linear RGB of the floor ({@link MIRROR_GLASS_LOOK} for these and the rest).
 * @param {number[]} [options.wall] - Of the walls above the dado.
 * @param {number[]} [options.low] - Of the dado.
 * @param {number[]} [options.ceiling] - Of the ceiling.
 * @param {number[]} [options.silver] - The glass's cast.
 * @param {number} [options.dado] - Metres of the dado.
 * @param {number} [options.board] - Metres across a floor board.
 * @param {number} [options.dim] - How much darker a surface shows for each metre of the room crossed to it.
 * @param {THREE.Object3D | null} [options.parent=null] - Where to add the mesh.
 * @returns {{ mesh: THREE.Mesh, update: (light?: number) => void, dispose: () => void }}
 */
export function createMirrorGlass(options) {
  const look = { ...MIRROR_GLASS_LOOK, ...options },
    v3 = c => new THREE.Vector3(...c),
    geometry = new THREE.PlaneGeometry(options.width, options.height),
    material = new THREE.ShaderMaterial({
      uniforms: {
        uMin: { value: v3(options.min) },
        uMax: { value: v3(options.max) },
        uFloor: { value: v3(look.floor) },
        uWall: { value: v3(look.wall) },
        uLow: { value: v3(look.low) },
        uCeiling: { value: v3(look.ceiling) },
        uSilver: { value: v3(look.silver) },
        uDado: { value: look.dado },
        uBoard: { value: look.board },
        uDim: { value: look.dim },
        uLight: { value: 1 },
      },
      vertexShader,
      fragmentShader,
      fog: false,
    }),
    mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = false;
  if (options.parent) options.parent.add(mesh);
  return {
    mesh,
    update: (light = 1) => {
      material.uniforms.uLight.value = light;
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
