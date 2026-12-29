/**
 * The light of a town's street lamps on what stands and moves under them (its people): read from the map of the lamps' light over the
 * ground that the town's own surfaces read (city-material.js).
 *
 * ```js
 * const coat = new THREE.MeshStandardMaterial();
 * const lamps = { uNight: { value: 1 }, uLampMap: { value: texture }, uLampRect: { value: new THREE.Vector4(-20, -20, 1 / 40, 1 / 40) }, uLampColour: { value: new THREE.Color(1, 0.7, 0.4) } };
 * coat.onBeforeCompile = shader => standUnderLamps(shader, lamps);
 * ```
 *
 * @level matter
 * @need people who are lit as they walk under a street lamp at night
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';

import { screenLightRead } from './screen-light-read.js';

const SPILL_NEAR = 4.5, // which of the map's smaller pictures is read: one whose points are some seventeen metres apart,
  SPILL_FAR = 6.5, // and one of a whole block
  SPILL_CLIMBS = 0.045; // how fast it is lost by the metre up a front

/**
 * How a surface in a street takes the light that the whole street round it throws back by night: what the lamps and the shop windows lay on the
 * ground comes up again from it and goes to and fro between the fronts, so that nothing between two lamps is black. It is read from the
 * map of the lamps' light itself (`uLampMap`), blurred by its own smaller pictures; a town says how much of it there is by `uSpill`. GLSL that
 * declares `vec3 lampSpillAt(vec3 at, float height, vec3 way)`, to stand after `uLampMap`, `uLampRect`, `uLampColour` and `uGlowColours`: the light at a
 * place of the world, so many metres over the street, on a face turned that way; without any it costs one comparison.
 */
export const lampSpillRead = /* glsl */ `
uniform float uSpill;
vec3 lampSpillAt(vec3 at, float height, vec3 way) {
  if (uSpill <= 0.0) return vec3(0.0);
  vec2 spot = (at.xz - uLampRect.xy) * uLampRect.zw;
  vec4 round_ = mix(textureLod(uLampMap, spot, ${SPILL_NEAR.toFixed(1)}), textureLod(uLampMap, spot, ${SPILL_FAR.toFixed(1)}), 0.4);
  return (uLampColour * round_.r + uGlowColours * round_.gba) * uSpill * exp(-max(height, 0.0) * ${SPILL_CLIMBS}) * (0.8 - 0.2 * way.y);
}
`;

// the light a little before a surface, so that a wall has none from behind it, and none from over the lantern it comes from
const LIT_FROM = /* glsl */ `vec4 pool = texture2D(uLampMap, (vStands.xz + turned.xz * 0.9 - uLampRect.xy) * uLampRect.zw);
          float lamp = pool.r * (1.0 - smoothstep(-0.4, 2.4, vStands.y - uLampRise.x - uLampRise.y * pool.g));`;

// How the light of lamps and shops stands round somebody in a street. `apart`: how far off to each side the map is asked where it is brighter, and `read` in
// which of its smaller pictures, so that light has one side it comes from and a face its nose, sockets and cheeks. `aside`: how low it comes from
// there. `least`: what goes round to the far side. `eyes`: the light from which on an eye has got used to it, and sees no more of it than form.
const ROUND = { apart: 2.5, read: 1.5, aside: 1.9, least: 0.3, most: 1, eyes: 2.6 };

// Low over a street the shops' windows and signs shine on whoever goes by, and the sky over a town is never quite dark.
const LIT_AMONG_SHOPS = /* glsl */ `
          vec2 spot = (vStands.xz - uLampRect.xy) * uLampRect.zw, stepX = vec2(${ROUND.apart.toFixed(1)} * uLampRect.z, 0.0), stepZ = vec2(0.0, ${ROUND.apart.toFixed(1)} * uLampRect.w);
          vec3 east = lampsOver(spot + stepX), west = lampsOver(spot - stepX), south = lampsOver(spot + stepZ), north = lampsOver(spot - stepZ);
          vec3 told = vec3(0.3333), falls = 0.25 * (east + west + south + north) + lampSpillAt(vStands, 0.0, turned);
          vec2 side = vec2(dot(east - west, told) / (dot(east + west, told) + 0.05), dot(south - north, told) / (dot(south + north, told) + 0.05));
          vec3 comes = normalize(vec3(side.x * ${ROUND.aside.toFixed(1)}, 0.8, side.y * ${ROUND.aside.toFixed(1)}));
          falls *= (${ROUND.least.toFixed(1)} + ${ROUND.most.toFixed(1)} * max(0.0, 0.3 + 0.7 * dot(turned, comes))) / (1.0 + dot(falls, told) / ${ROUND.eyes.toFixed(1)});
          falls += vec3(0.42, 0.42, 0.5) * (0.6 + 0.4 * over);`;
// what the lamps and the shops lay on the ground at a place of their map, seen from a little off
const LAMPS_OVER = /* glsl */ `
vec3 lampsOver(vec2 spot) {
  vec4 pool = textureLod(uLampMap, spot, ${ROUND.read.toFixed(1)});
  return uLampColour * pool.r * 0.8 + uGlowColours * pool.gba * 0.6;
}`;
const LIT_FLAT = 'float lamp = texture2D(uLampMap, (vStands.xz - uLampRect.xy) * uLampRect.zw).r;',
  // the lamps hang over the street: light falls on what is turned up, and the road throws some of it back
  FALLS = 'vec3 falls = uLampColour * lamp * (0.62 + 0.38 * over);';
const SIDED = 0.15; // how much more: with twice that a fair face with the sun behind it was a brown one
// Between two rows of houses the light of the sky comes from the strip over the street, and more of it from the side of the sun: whoever stands there
// is dark under the chin and under an arm, and one cheek is brighter than the other.
const FORMED_BY_STREET = /* glsl */ `
          float sided = 0.0;
          #if NUM_DIR_LIGHTS > 0
            vec3 sunward = inverseTransformDirection(directionalLights[0].direction, viewMatrix);
            sided = dot(turned.xz, sunward.xz) / max(length(sunward.xz), 0.05);
          #endif
          reflectedLight.indirectDiffuse *= mix(0.66, 1.16, smoothstep(-0.95, 0.65, over)) * (1.0 + ${SIDED.toFixed(2)} * sided);`;
const DUSK = [0.15, 0.65]; // how dark it is as the first and the last flame is lit

/**
 * How brightly the lamps of a place burn, on the whole.
 *
 * @param {number} darkness How dark it is, 0 by day to 1.
 * @returns {number} 0 to 1.
 */
export const lampsAt = darkness => sstep(DUSK[0], DUSK[1], darkness);

/** The way to the world from what is drawn, whether it is drawn once, in instances or in a batch: for `standUnderLamps`. */
export const ANY_WORLD = `modelMatrix
#ifdef USE_BATCHING
  * batchingMatrix
#endif
#ifdef USE_INSTANCING
  * instanceMatrix
#endif
`;

/**
 * Lets a lit material's shader take the lamps' light by night. One that takes such light already is left as it is.
 *
 * @param {object} shader The shader being built, as `onBeforeCompile` is given it.
 * @param {{ uNight: object, uLampMap: object, uLampRect: object, uLampColour: object, uLampRise?: object, uGlowColours?: object, uSpill?: object, uScreenLight?: object, uScreenLightRect?: object, uScreenLightGrid?: object }} uniforms The town's own (`cityUniforms`,
 *   city-material.js); with `uLampRise`, what the heights in the map stand for (`lampTexels`), nothing over the lamps is lit, and a wall only
 *   on the side the lamps are on; with those of `screenLightUniforms`, the light of screens falls on it too; with `uGlowColours` and without
 *   `uLampRise`, shop windows and signs shine on it, as on people in a street.
 * @param {string} [world] The shader's matrix from what is drawn to the world.
 */
export function standUnderLamps(
  shader,
  {
    uNight,
    uLampMap,
    uLampRect,
    uLampColour,
    uLampRise,
    uGlowColours,
    uSpill = { value: 0 },
    uScreenLight,
    uScreenLightRect,
    uScreenLightGrid,
  },
  world = 'modelMatrix',
) {
  if (/\buLampMap\b/.test(shader.fragmentShader)) return; // it reads the lamps of a town already (city-material.js), or is told twice
  const amongShops = !!uGlowColours && !uLampRise,
    more = [uLampRise && ' uniform vec2 uLampRise;', amongShops && ` uniform mat3 uGlowColours;\n${lampSpillRead}${LAMPS_OVER}`]
      .filter(Boolean)
      .join('');
  Object.assign(shader.uniforms, {
    uNight,
    uLampMap,
    uLampRect,
    uLampColour,
    ...(uLampRise && { uLampRise }),
    ...(amongShops && { uGlowColours, uSpill }),
    ...(uScreenLight && { uScreenLight, uScreenLightRect, uScreenLightGrid }),
  });
  // A shader that puts its points in the world itself says where, as STANDS_IN_WORLD and TURNED_IN_WORLD, and keeps the place of the line
  // below (tree-impostor.js): with neither, no light is known, not even that there is none.
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vStands, vTurned;').replace(
    /#include <project_vertex>|\/\/ stands in the world/,
    /* glsl */ `$&
#ifdef STANDS_IN_WORLD
        vStands = STANDS_IN_WORLD;
        vTurned = TURNED_IN_WORLD;
#else
        vStands = (${world} * vec4(transformed, 1.0)).xyz;
        vTurned = mat3(${world}) * objectNormal;
#endif`,
  );
  const night = /uniform[^;]*\buNight\b/.test(shader.fragmentShader) ? '' : ' uniform float uNight;';
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>\nvarying vec3 vStands, vTurned; uniform sampler2D uLampMap; uniform vec4 uLampRect; uniform vec3 uLampColour;${night}${more}\n${uScreenLight ? screenLightRead : ''}`,
    )
    .replace(
      '#include <lights_fragment_end>',
      /* glsl */ `#include <lights_fragment_end>
        {
          vec3 turned = normalize(vTurned) * (gl_FrontFacing ? 1.0 : -1.0);
          float over = turned.y;
          ${amongShops ? LIT_AMONG_SHOPS + FORMED_BY_STREET : `${uLampRise ? LIT_FROM : LIT_FLAT} ${FALLS}`}
          reflectedLight.directDiffuse += BRDF_Lambert(diffuseColor.rgb) * falls * uNight;${uScreenLight ? '\n          reflectedLight.directDiffuse += diffuseColor.rgb * screenLightAt(vStands + turned * 0.2, turned);' : ''}
        }`,
    );
}

/**
 * Lets a tree's or a bush's material take the lamps' light by night: its foot, its trunk and the leaves about a lamp are lit by it, what is higher less and less, and
 * a little comes up from the ground round it. Before it is first drawn; whatever the material does to its shader itself stays.
 *
 * @param {import('three').Material} material Of plants that stand upright, each with its origin at its foot.
 * @param {Parameters<typeof standUnderLamps>[1]} uniforms As `standUnderLamps` takes them, with `uGlowColours`.
 * @param {object} [o]
 * @param {number} [o.high=4.5] How high the lamps hang over the ground, metres.
 * @param {string} [o.world] As `standUnderLamps` takes it.
 * @returns {import('three').Material} The same one.
 */
export function putPlantsUnderLamps(
  material,
  { uNight, uLampMap, uLampRect, uLampColour, uGlowColours, uSpill = { value: 0 } },
  { high = 4.5, world = ANY_WORLD } = {},
) {
  const compile = material.onBeforeCompile,
    key = Object.hasOwn(material, 'customProgramCacheKey') ? material.customProgramCacheKey : () => compile.toString();
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    Object.assign(shader.uniforms, { uNight, uLampMap, uLampRect, uLampColour, uGlowColours, uSpill });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vUnderLamps;').replace(
      '#include <project_vertex>',
      `/* glsl */\n#include <project_vertex>
        vUnderLamps.xyz = (${world} * vec4(transformed, 1.0)).xyz;
        vUnderLamps.w = vUnderLamps.y - (${world} * vec4(0.0, 0.0, 0.0, 1.0)).y;`,
    );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec4 vUnderLamps; uniform sampler2D uLampMap; uniform vec4 uLampRect; uniform vec3 uLampColour; uniform mat3 uGlowColours; uniform float uNight;\n${lampSpillRead}`,
      )
      .replace(
        '#include <lights_fragment_end>',
        /* glsl */ `#include <lights_fragment_end>
        if (uNight > 0.0) {
          // leaves hang every way: what falls on them is taken for the same on all sides, and dims with the way from the lamp
          vec4 pool = texture2D(uLampMap, (vUnderLamps.xz - uLampRect.xy) * uLampRect.zw);
          float off = max(0.0, vUnderLamps.w - ${high.toFixed(2)});
          vec3 lampLit = uLampColour * pool.r * 0.36 / (1.0 + off * off * 0.12) + uGlowColours * pool.gba * 0.36 / (1.0 + vUnderLamps.w * vUnderLamps.w * 0.12);
          reflectedLight.directDiffuse += diffuseColor.rgb * RECIPROCAL_PI * uNight * (lampLit + 0.55 * lampSpillAt(vUnderLamps.xyz, vUnderLamps.w, vec3(0.0)));
        }`,
      );
  };
  material.customProgramCacheKey = () => `${key.call(material)}:plants-under-lamps-${high}`;
  return material;
}

/**
 * Lets a lit material of any make take the lamps' light by night, over whatever it does to its shader itself. Before it is first drawn.
 *
 * @param {import('three').Material} material
 * @param {Parameters<typeof standUnderLamps>[1]} uniforms
 * @param {string} [world] As `standUnderLamps` takes it.
 * @returns {import('three').Material} The same one.
 */
export function putUnderLamps(material, uniforms, world) {
  const compile = material.onBeforeCompile,
    key = Object.hasOwn(material, 'customProgramCacheKey') ? material.customProgramCacheKey : () => compile.toString();
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    standUnderLamps(shader, uniforms, world);
  };
  material.customProgramCacheKey = () =>
    key.call(material) +
    (uniforms.uLampRise ? ':under-high-lamps' : uniforms.uGlowColours ? ':among-shops' : ':under-lamps') +
    (uniforms.uScreenLight ? ':and-screens' : '');
  return material;
}
