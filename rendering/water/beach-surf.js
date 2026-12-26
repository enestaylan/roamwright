/**
 * The beaches of a bay whose shore is a formula: the swash runs up the sand and drains back over wet, glossy sand with a lace of foam at its front and
 * a tide line at its highest reach, and the swell breaks into white water over the last metres of the shoals, in time with the swash. For a place of
 * its own whose ground is one mesh; a whole land's sea has its surf in its water (`sea-shaders.js`).
 *
 * ```js
 * import * as THREE from 'three';
 * import { createBeachSurf } from 'roamwright/rendering/water/beach-surf.js';
 *
 * const surf = createBeachSurf({
 *   coast: x => 40 + 6 * Math.sin(x / 30), // the shore's z at x: the sea lies beyond it
 *   groundAt: (x, z) => (40 - z) * 0.08,
 *   uniforms: { uTime: { value: 0 }, uNight: { value: 0 } },
 * });
 * const sand = surf.sand(); // its mesh carries `aBeach`, from surf.beachAt
 * const bay = new THREE.Group();
 * surf.breakers(bay, [[-200, -20], [20, 200]]); // none before the quay between them
 * ```
 *
 * @level part
 * @need waves that break on the beach of a small bay, and run up its sand
 * @module
 */
import * as THREE from 'three';
import { sstep } from '../../math/numbers/scalar.js';
import { FOAM_GLSL, SHORE_GLSL, SWELL_GLSL } from './sea-shaders.js';
import { STONES_GLSL } from './shore-shaders.js';

const SURF = {
  step: 4, // metres between the white water's columns along the shore
  lift: 0.02, // metres over the bay's plane
  rows: [10, 8, 6, 4, 2, 0, -2, -4, -7, -10, -14, -19, -26], // metres inland of the coast line (negative: out to sea), where the depth is taken
};

// The strip's geometry: columns along the coast, rows from the sand out over the shoals, each point holding the water's depth there.
function surfStrip({ origin, level, coast, groundAt }, x0, x1) {
  const cols = Math.max(2, Math.round((x1 - x0) / SURF.step) + 1),
    rows = SURF.rows.length,
    pos = new Float32Array(cols * rows * 3),
    depth = new Float32Array(cols * rows),
    index = [];
  for (let i = 0; i < cols; i++) {
    const x = x0 + ((x1 - x0) * i) / (cols - 1),
      c = coast(x);
    for (let j = 0; j < rows; j++) {
      const k = i * rows + j,
        z = c - SURF.rows[j];
      pos[k * 3] = origin.x + x;
      pos[k * 3 + 1] = level + SURF.lift;
      pos[k * 3 + 2] = origin.z + z;
      depth[k] = level - groundAt(x, z);
    }
  }
  for (let i = 0; i < cols - 1; i++)
    for (let j = 0; j < rows - 1; j++) {
      const a = i * rows + j,
        b = a + rows;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const up = new Float32Array(cols * rows * 3);
  for (let k = 1; k < up.length; k += 3) up[k] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(up, 3));
  g.setAttribute('aDepth', new THREE.BufferAttribute(depth, 1));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

/**
 * Makes the surf of a bay.
 *
 * @param {object} bay
 * @param {(x: number) => number} bay.coast The shore's z at x, metres from `origin`; the sea lies beyond it.
 * @param {(x: number, z: number) => number} bay.groundAt The ground's height there, under the water too.
 * @param {{ uTime: object, uNight: object }} bay.uniforms The page's clock and its night, 0 to 1, as uniforms.
 * @param {number} [bay.level=0] The water's height, metres.
 * @param {{ x: number, z: number }} [bay.origin] Where the bay stands in the world.
 * @param {number} [bay.exposed=0.65] How open it is to the swell: 1 the open sea, 0.03 a harbour behind its mole.
 * @param {number[]} [bay.beach] Metres inland of the coast between which the shore's reach fades out.
 * @param {number} [bay.foam=0xd6dcd8] The white water's colour.
 * @returns {{ beachAt: (inland: number) => number, sand: (material?: THREE.Material) => THREE.Material, breakers: Function }} `beachAt` is how much
 *   of the shore a point so many metres inland is, for the ground's `aBeach`; `sand` lays the swash into the ground's standard material (a plain one of vertex colours, if none is given), before
 *   anything else patches it; `breakers(parent, [[from, to], ...], dress)` lays the white water along those stretches of the shore, its material
 *   handed to `dress` first.
 */
export function createBeachSurf({
  coast,
  groundAt,
  uniforms,
  level = 0,
  origin = { x: 0, z: 0 },
  exposed = 0.65,
  beach = [34, 18],
  foam = 0xd6dcd8,
}) {
  function sand(material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })) {
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, {
        uSea: { value: level },
        uTime: uniforms.uTime,
        uNight: uniforms.uNight,
        uLandR: { value: new THREE.Vector4(origin.x, origin.z, 0, 0) },
      });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aBeach; varying vec3 vWP; varying float vBeach;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vBeach = aBeach;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `/* glsl */
#include <common>
          varying vec3 vWP; varying float vBeach; uniform float uSea, uTime, uNight; uniform vec4 uLandR;
          const vec2 uWind = vec2(0.0, 1.0);
#define SHORE_EXPOSED ${exposed.toFixed(3)}
          ${FOAM_GLSL}
          ${STONES_GLSL}
          ${SWELL_GLSL}`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `/* glsl */
#include <normal_fragment_maps>
          { float uShore = vBeach, gTH = 0.5; vec3 gWN = normalize(inverseTransformDirection(normal, viewMatrix)); float vd = length(vViewPosition); vec2 landUv = vec2(0.0);
            ${SHORE_GLSL}
            normal = normalize(normal + (viewMatrix * vec4(shoreLean, 0.0)).xyz);
            roughnessFactor = mix(roughnessFactor, 0.35, shoreDamp * 0.7);
            roughnessFactor = mix(roughnessFactor, 0.08, shoreGloss); }`,
        );
    };
    material.customProgramCacheKey = () => `beach-sand:${exposed}`;
    return material;
  }

  // The white water over the shoals: a strip along each beach on the bay's surface, its depth taken from the ground under it, white where the crests
  // break (the sea's own surf, sea-shaders.js SEA_WAVES, without the walls).
  function whiteWater() {
    const material = new THREE.MeshStandardMaterial({ color: foam, roughness: 0.55, transparent: true, depthWrite: false });
    material.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { uTime: uniforms.uTime, uSeaO: { value: new THREE.Vector2(origin.x, origin.z) } });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aDepth; varying float vDep; varying vec3 vWP;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDep = aDepth; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          `/* glsl */
#include <common>
          varying float vDep; varying vec3 vWP; uniform float uTime; uniform vec2 uSeaO;
          ${FOAM_GLSL}
          ${SWELL_GLSL}`,
        )
        .replace(
          '#include <color_fragment>',
          `/* glsl */
#include <color_fragment>
          { vec2 sq = vWP.xz - uSeaO; float h = max(vDep, 0.0), setH = swellSet(sq, uTime);
            float breakAt = (1.6 + 0.6 * sin(sq.x * 0.029 + sq.y * 0.023)) * setH;
            float surf = smoothstep(breakAt, breakAt * 0.5, h);
            float lace = seaLace(sq + vec2(0.0, uTime * 0.6), uTime, length(fwidth(sq)));
            float behind = fract(swellPhase(sq, h, uTime) / SEA_TAU);
            float white = surf * (exp(-behind * 10.0) * (0.65 + 0.35 * lace) + exp(-behind * 2.2) * lace * 0.9 + 0.35 * lace + smoothstep(0.92, 1.0, behind) * 0.5);
            diffuseColor.a *= clamp(white, 0.0, 1.0) * ${exposed.toFixed(3)}; }`, // as exposed as the swash
        );
    };
    material.customProgramCacheKey = () => `beach-surf:${exposed}`;
    return material;
  }

  function breakers(parent, stretches, dress = material => material) {
    const material = dress(whiteWater());
    for (const [from, to] of stretches) {
      const strip = new THREE.Mesh(surfStrip({ origin, level, coast, groundAt }, from, to), material);
      strip.renderOrder = 6; // over the bay's water
      strip.matrixAutoUpdate = false;
      parent.add(strip);
    }
  }

  return { beachAt: inland => sstep(beach[0], beach[1], inland), sand, breakers };
}
