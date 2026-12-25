/**
 * Lightweight single-plane procedural water without planar reflections: vertex-coloured depth
 * tinting from a caller-supplied bed depth function plus animated gentle surface wave shimmer.
 *
 * ```js
 * const water = createSimpleWater({ width: 400, depth: 400, level: 0, depthAt: (x, z) => Math.max(0, z * 0.1) });
 * scene.add(water.mesh);
 * water.timeUniform.value = seconds; // once a frame
 * ```
 *
 * @level matter
 * @need a sheet of water, clear at its edge and dark where it is deep
 * @module
 */

import * as THREE from 'three';
import { glslVec3 } from '../gpu/glsl-literal.js';

const WATER_VERTEX_PARS = /* glsl */ `varying vec2 vWaterXZ;
`;
const WATER_VERTEX_BEGIN = /* glsl */ `#include <begin_vertex>
vWaterXZ = position.xz;`;

const WATER_FRAGMENT_PARS = /* glsl */ `uniform float uWaterTime;
varying vec2 vWaterXZ;
`;

const MIDDLE_SHARE = 0.8; // of the grid's lines, drawn together across its middle

// A line of an even grid `side` metres across, moved so that the middle's share of them lies in the middle.
function drawnTogether(at, side, middle) {
  const half = side / 2,
    out = Math.abs(at) / half,
    moved =
      out < MIDDLE_SHARE
        ? (out / MIDDLE_SHARE) * (middle / 2)
        : middle / 2 + ((out - MIDDLE_SHARE) / (1 - MIDDLE_SHARE)) * (half - middle / 2);
  return Math.sign(at) * moved;
}

/**
 * Builds a single horizontal water plane tinted by water depth with gentle animated wave glint,
 * requiring no planar reflection pass or depth render target.
 *
 * @param {object} [options]
 * @param {number} [options.width=800] Plane width along X (metres).
 * @param {number} [options.depth=800] Plane extent along Z (metres).
 * @param {number} [options.segs=128] Grid subdivisions along each axis.
 * @param {number} [options.middle] Metres across the middle, along each axis, into which four fifths of the grid's lines are drawn
 *   together: for a wide sea whose shores, where its colour changes, all lie there. Evenly spaced if left out.
 * @param {number} [options.level=0] Water surface elevation Y (metres).
 * @param {(x: number, z: number) => number} [options.depthAt] Water depth in metres at local `(x, z)`; defaults to constant `6`.
 * @param {number} [options.shallowColor=0x6ea6a0] Shallow-water colour (sRGB hex).
 * @param {number} [options.deepColor=0x245d6d] Deep-water colour (sRGB hex).
 * @param {number} [options.shallowDepth=0.1] Depth (metres) where colour begins transitioning from shallow to deep.
 * @param {number} [options.deepDepth=4.5] Depth (metres) where colour reaches full deep tint.
 * @param {number} [options.roughness=0.24] Surface roughness for specular sun highlights.
 * @param {number} [options.metalness=0.08] Surface metalness.
 * @param {number} [options.opacity=0.9] Surface opacity (`< 1` enables alpha blending).
 * @param {[number, number, number]} [options.glintColor=[0.08, 0.13, 0.14]] Additive RGB crest shimmer tint.
 * @returns {{ mesh: THREE.Mesh, material: THREE.MeshStandardMaterial, timeUniform: { value: number }, update: (elapsed: number) => void, dispose: () => void }}
 */
export function createSimpleWater({
  width = 800,
  depth = 800,
  segs = 128,
  middle = Infinity,
  level = 0,
  depthAt = () => 6,
  shallowColor = 0x6ea6a0,
  deepColor = 0x245d6d,
  shallowDepth = 0.1,
  deepDepth = 4.5,
  roughness = 0.24,
  metalness = 0.08,
  opacity = 0.9,
  glintColor = [0.08, 0.13, 0.14],
} = {}) {
  const geometry = new THREE.PlaneGeometry(width, depth, segs, segs).rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position;
  if (middle < Math.min(width, depth))
    for (let i = 0; i < positions.count; i++)
      positions.setXYZ(i, drawnTogether(positions.getX(i), width, middle), 0, drawnTogether(positions.getZ(i), depth, middle));
  const colors = new Float32Array(positions.count * 3);
  const shallow = new THREE.Color(shallowColor);
  const deep = new THREE.Color(deepColor);
  const tint = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    const waterDepth = depthAt(positions.getX(i), positions.getZ(i));
    const mix = THREE.MathUtils.smoothstep(waterDepth, shallowDepth, deepDepth);
    tint
      .copy(shallow)
      .lerp(deep, mix)
      .toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness,
    metalness,
    transparent: opacity < 1,
    opacity,
  });
  const timeUniform = { value: 0 };
  const glintLiteral = glslVec3(glintColor);
  const fragmentColor = /* glsl */ `#include <color_fragment>
vec2 wp = vWaterXZ;
float warp = sin(wp.x * 0.17 + wp.y * 0.13 + uWaterTime * 0.35) * 2.1
           + cos(wp.x * 0.09 - wp.y * 0.23 - uWaterTime * 0.28) * 1.6;
float swell = sin(wp.y * 0.85 + warp + uWaterTime * 1.05) * 0.52
            + sin(wp.y * 1.75 + wp.x * 0.19 - warp * 0.65 - uWaterTime * 1.35) * 0.33
            + sin(wp.y * 3.4 - wp.x * 0.27 + warp * 0.4 + uWaterTime * 1.8) * 0.15;
float shimmer = 0.45 + 0.55 * smoothstep(-0.3, 0.75, sin(wp.x * 0.29 + warp * 0.65));
float glint = smoothstep(0.54, 0.94, swell) * shimmer;
float vis = 1.0 - smoothstep(0.08, 0.5, fwidth(wp.y));
diffuseColor.rgb += ${glintLiteral} * glint * vis;`;

  material.onBeforeCompile = shader => {
    shader.uniforms.uWaterTime = timeUniform;
    shader.vertexShader = WATER_VERTEX_PARS + shader.vertexShader.replace('#include <begin_vertex>', WATER_VERTEX_BEGIN);
    shader.fragmentShader = WATER_FRAGMENT_PARS + shader.fragmentShader.replace('#include <color_fragment>', fragmentColor);
  };
  material.customProgramCacheKey = () => `roamwright-simple-water-v1:${glintLiteral}`;

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = level;
  mesh.receiveShadow = true;

  function update(elapsed) {
    timeUniform.value = elapsed;
  }

  function dispose() {
    geometry.dispose();
    material.dispose();
  }

  return { mesh, material, timeUniform, update, dispose };
}
