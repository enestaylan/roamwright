/**
 * The ground of a settled country in one material: turf and scree in the colours its mesh carries, bare rock on its steeps, farmland, dry
 * washes and herds' trails, a paved town with its gardens and lamps, a camp, the shore and the bottom of a lake, and the same plain running
 * on past the border to the haze. Every part but the grain and the cover is laid only where a world gives it.
 *
 * The shading of the farmland, the trails and the camp is long, and a card may run it for every pixel of the ground whether or not the
 * pixel lies there; so it is compiled only into the programs of the pieces that reach those parts: `materialFor` picks them.
 *
 * ```js
 * import { createCloudField } from 'roamwright/rendering/sky/cloud-field.js';
 * import { createGroundLight } from 'roamwright/rendering/land/ground-light.js';
 * import { groundMap } from 'roamwright/rendering/land/ground-maps.js';
 * import { createSettledGround } from 'roamwright/rendering/land/settled-ground.js';
 *
 * const { uniforms, packedShadowGLSL } = createCloudField(),
 *   ground = createSettledGround({
 *     size: 2000,
 *     grain: groundMap(new Uint8Array(4).fill(180), 1, 1),
 *     cover: { map: groundMap(new Uint8Array(4), 1, 1), points: 1 },
 *     weather: { uniforms: { ...uniforms, uTime: { value: 0 }, uDamp: { value: 0 } }, shadeGLSL: packedShadowGLSL },
 *     light: createGroundLight({ uniforms: { uGroundLift: { value: 0.2 } } }),
 *     horizonLight: { value: [0, 0, 0, 1] },
 *   });
 * // ground.materialFor() for a mesh with `color`, `uv`, `aHorizon0` and `aHorizon1` attributes
 * ```
 *
 * @level part
 * @need a whole land's ground: turf, rock, fields, trails, a paved town, a camp, a lake's shore, and the plain past its border
 * @module
 */

import * as THREE from 'three';
import { HORIZON_SUN_FRAGMENT_PARS, HORIZON_SUN_VERTEX, HORIZON_SUN_VERTEX_PARS } from '../../geometry/land/horizon-angles.js';
import { glslVec3 } from '../gpu/glsl-literal.js';
import { landMaterialVariant, patchLandMaterial, withoutPointLights, withoutPointLightShadows } from '../materials/land-variants.js';
import { FOAM_GLSL } from '../water/sea-shaders.js';
import { STONES_GLSL } from '../water/shore-shaders.js';
import { ROCK_RAGGED, bareRockGLSL, rockFootEarthGLSL } from './bare-rock.js';
import { COVER_TONES, LAKE_BED_LIGHT, LAMP_LIGHT, READ_FLECK, READ_GRIT, groundCoverGLSL } from './ground-cover.js';
import { FAR_GRAIN_GLSL, NEAR_GRAIN_GLSL, groundGrainGLSL } from './ground-grain.js';
import { groundWeatherGLSL } from './ground-light.js';
import { createLandMaterial } from './land-material.js';
import { avenueUniforms, gardenGLSL, streetSettsGLSL } from './street-setts.js';
import { farRockGLSL, groundBumpGLSL, rockLeanGLSL } from './terrain-rock.js';

/** The colour of a ground worn bare between the fields, in linear light. */
export const WORN_EARTH = Object.freeze([0.202, 0.155, 0.104]);

// The regions a program of the ground may hold, in the order of its key.
const REGIONS = { fields: 'GROUND_FIELDS', trails: 'GROUND_TRAILS', camp: 'GROUND_CAMP' };

const VERTEX = {
  common: `#include <common>\n${HORIZON_SUN_VERTEX_PARS}\nvarying vec3 vWP; varying vec3 vWN;`,
  begin_vertex: `#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz; vWN = normal;\n${HORIZON_SUN_VERTEX}`,
};

const inRegion = (define, text) => (text ? `#ifdef ${define}\n      ${text}\n      #endif` : '');

const declarations = ({ weather, shore, town, camp, fields, trails, lamps, country }) => `#define HAS_HORIZON_SUN 1
#include <common>
uniform float uTime, uDamp;
${lamps ? 'uniform sampler2D uLampMap; uniform vec4 uLampR; uniform float uNight; uniform vec3 uGas;' : ''}
${weather.shadeGLSL}
${HORIZON_SUN_FRAGMENT_PARS}
${farRockGLSL}
${shore ? `${FOAM_GLSL}\n${STONES_GLSL}` : ''}
${NEAR_GRAIN_GLSL}
varying vec3 vWP; varying vec3 vWN;
uniform sampler2D uLandCover;
${town ? 'uniform sampler2D uTownMap; uniform vec4 uTownR; uniform vec3 uAvenues, uCrossings, uCrossingsLean;' : ''}
${camp ? 'uniform vec3 uBesieged;' : ''}
${inRegion(REGIONS.camp, camp?.declarations)}
${fields ? 'uniform sampler2D uFields, uLots, uFieldBend; uniform vec4 uFieldR; uniform float uFieldBendRange; uniform vec2 uWindDrift;' : ''}
${trails ? 'uniform sampler2D uPlain; uniform vec4 uPlainR;' : ''}
float gTH = 0.5;
#ifdef GROUND_PAST
${country?.glsl ?? ''}
#endif
`;

// The farmland, from its maps: `farm` holds the fields' own in its red and green, worn earth in blue and how much is field in alpha.
const fieldsGLSL = ({ glsl, above, worn = WORN_EARTH }) => `vec2 fu = (vWP.xz - uFieldR.xy) * uFieldR.zw;
      if (vWP.y > ${above.toFixed(1)} && min(fu.x, fu.y) > 0.0 && max(fu.x, fu.y) < 1.0) {
        vec4 farm = textureLod(uFields, fu, 0.0);
        if (farm.a > 0.004) {
          ${READ_FLECK}
          ${READ_GRIT}
          ${glsl}
        }
        if (farm.b > 0.0) {
          ${READ_FLECK}
          diffuseColor.rgb = mix(diffuseColor.rgb, ${glslVec3(worn)} * (0.63 + 0.62 * fleck), farm.b * 0.85);
        }
      }`;

// How much of a place is paved: by the town's mask, and all of a besieged town within its walls; not where it is steep, low or a garden.
const pavedGLSL = ({ above }, isBesieged) => `float cm = 0.0;
      if (vd < 240.0) {
        vec2 cuv = (vWP.xz - uTownR.xy) * uTownR.zw;
        cm = max(min(cuv.x, cuv.y) > 0.0 && max(cuv.x, cuv.y) < 1.0 ? textureLod(uTownMap, cuv, 0.0).r : 0.0, ${
          isBesieged ? 'smoothstep(uBesieged.z, uBesieged.z - 8.0, length(vWP.xz - uBesieged.xy))' : '0.0'
        }) * smoothstep(0.7, 0.88, vWN.y) * step(${above.toFixed(1)}, vWP.y) * (1.0 - lawn);
      }`;

const colourGLSL = ({ size, cover, rock, town, camp, fields, trails, country }) => `/* glsl */
#ifdef USE_MAP
${groundGrainGLSL({ half: size / 2 })}
${country ? `#ifdef GROUND_PAST\n${country.step}\n#endif` : ''}
      ${groundCoverGLSL({ points: cover.points, size }, { ...COVER_TONES, ...cover.tones })}
      ${inRegion(REGIONS.fields, fields && fieldsGLSL(fields))}
      ${inRegion(REGIONS.trails, trails?.glsl)}
      vec2 bare = rockShare(vWN.y, 0.55, 0.82, ${ROCK_RAGGED})${
        rock.above ? ` * smoothstep(${rock.above[0].toFixed(1)}, ${rock.above[1].toFixed(1)}, vWP.y)` : ''
      };
      float steep = bare.x;
      ${rockFootEarthGLSL('(bare.y * 0.6)', `${glslVec3(cover.tones?.earth ?? COVER_TONES.earth)} / max(vColor.rgb, vec3(0.02))`)}
      ${bareRockGLSL('vWN', { ground: '(mix(0.45, 0.65, fine0) + mix(0.3, 0.43, fine1))', tones: rock.tones })}
      ${town ? [gardenGLSL(town.tones), pavedGLSL(town, !!camp), streetSettsGLSL(town)].join('\n      ') : 'float cm = 0.0;'}
      ${inRegion(REGIONS.camp, camp?.step)}
#endif`;

const uniformsOf = ({ cover, horizonLight, weather, town, camp, fields, trails, lamps, country }) => ({
  uLandCover: { value: cover.map },
  uHorizonLight: horizonLight,
  ...weather.uniforms,
  ...(town && { uTownMap: { value: town.paved.texture }, uTownR: { value: town.paved.rect }, ...avenueUniforms(town.avenues) }),
  ...camp?.uniforms,
  ...fields?.uniforms,
  ...(trails && { uPlain: trails.uniforms.tex, uPlainR: trails.uniforms.rect }),
  ...lamps,
  ...country?.uniforms,
});

function nearMaterial(options, parameters, uniforms) {
  const { shore, lamps, light } = options;
  return createLandMaterial({
    parameters,
    uniforms: [uniforms],
    vertex: VERTEX,
    fragment: {
      common: declarations(options),
      map_fragment: colourGLSL(options),
      // the strand's own colours are laid once the ground's baked colour is in
      color_fragment: shore ? `#include <color_fragment>\n#ifdef USE_MAP\n${shore}\n#endif` : '#include <color_fragment>',
      normal_fragment_maps: `/* glsl */
#include <normal_fragment_maps>
      #ifndef LAKE_BED
      ${rockLeanGLSL}
      ${groundBumpGLSL}
      ${
        shore
          ? `#ifdef USE_MAP
      normal = normalize(normal + (viewMatrix * vec4(shoreLean, 0.0)).xyz);   // the shore's stones are round
      #endif`
          : ''
      }
      #endif`,
      lights_physical_fragment: LAKE_BED_LIGHT,
      emissivemap_fragment: `/* glsl */
#include <emissivemap_fragment>
      ${groundWeatherGLSL()}
      ${
        shore
          ? `#ifdef USE_MAP
      roughnessFactor = mix(mix(roughnessFactor, 0.36, shoreDamp), 0.08, shoreGloss);   // the lake's wet strand, and the ripples' film on it
      #endif`
          : ''
      }
      ${lamps ? LAMP_LIGHT : ''}`,
    },
    after: [light],
    cacheKey: 'settled-ground',
  });
}

// The plain from a few hundred metres past the border on: the same grain, light, weather and country, and nothing of what is near. No lamp
// or fire reaches so far.
const farMaterial = ({ size, weather, country, light }, parameters, uniforms) =>
  createLandMaterial({
    parameters,
    uniforms: [uniforms],
    vertex: VERTEX,
    fragment: {
      common: `/* glsl */
#define HAS_HORIZON_SUN 1
#define GROUND_PAST
#define GROUND_FAR
#include <common>
${HORIZON_SUN_FRAGMENT_PARS}
      varying vec3 vWP; uniform float uDamp;
      ${FAR_GRAIN_GLSL}
      ${weather.shadeGLSL}
      ${country.glsl}`,
      map_fragment: groundGrainGLSL({ half: size / 2 }) + country.step,
      emissivemap_fragment: `#include <emissivemap_fragment>\n${groundWeatherGLSL()}`,
    },
    after: [light, withoutPointLights],
    cacheKey: 'settled-ground-far',
  });

/**
 * Makes the ground of a land.
 * @param {object} options
 * @param {number} options.size - Metres along a side of the land, whose middle is the world's.
 * @param {THREE.Texture} options.grain - The grain of the soil (a cloud field's `grainTexture`).
 * @param {{ map: THREE.Texture, points: number, tones?: object }} options.cover - What grows and lies on it: a map over the whole land of
 *   damp grass, bare soil, scree and scrub, its texels along a side, and its colours where they are not {@link rendering/land/ground-cover!COVER_TONES COVER_TONES}.
 * @param {{ uniforms: object, shadeGLSL: string }} options.weather - `uTime`, `uDamp` and the clouds' uniforms, and the clouds' shadow
 *   (`packedShadowGLSL` of a cloud field).
 * @param {(shader: object) => void} options.light - How it is lit (`createGroundLight`).
 * @param {{ value: THREE.Vector4 }} options.horizonLight - Where the sun stands along the mesh's baked horizon angles (`horizonLightUniform`).
 * @param {{ above?: number[], tones?: object }} [options.rock={}] - Its rock: the heights between which rock begins to show, for a land
 *   whose shores have none, and its colours (`ROCK_TONES`).
 * @param {object} [options.fields] - Its farmland: `glsl` (`fieldSurfaceGLSL`), the `uniforms` it reads with `uFields` and `uFieldR`, and
 *   `above`, the height below which none is.
 * @param {{ glsl: string, uniforms: object }} [options.trails] - Its washes and trails (`createTrailMarks`, with `TRAIL_GRAIN`).
 * @param {object} [options.town] - Its paved town: `paved` (`bakeGroundMask`), `above`, the height below which nothing is paved, its
 *   `avenues` ({@link rendering/land/street-setts!avenueUniforms avenueUniforms}), and what `streetSettsGLSL` takes.
 * @param {object} [options.camp] - Its camp (`createCampGround`): the town the camp lies before is paved within its walls.
 * @param {string} [options.shore] - The step that lays a lake's shore on it (`lakeShore`, with `1.0 - cm` for `open`).
 * @param {object} [options.lamps] - The uniforms of the lamps' light: `uLampMap`, `uLampR`, `uNight` and `uGas`.
 * @param {{ glsl: string, step: string, uniforms: object, drawWith: Function }} [options.country] - The country past its border:
 *   `wildCountryGLSL`, `wildCountryOverGrainGLSL` and what `createWildCountryMap` returns.
 * @param {boolean} [options.doubleSided=true] - Whether its underside is drawn too.
 * @returns {{ material: THREE.Material, bed: THREE.Material, materialFor: Function, past: () => THREE.Material[], patch: Function }}
 *   The ground's plain material; `bed`, for the bottom of a lake; `materialFor({ fields, trails, camp })`, the material of a piece that
 *   reaches those parts; `past()`, the materials of the plain past the border, near and far; and `patch(step, key)`, which adds a step to
 *   the shader of the ground and of all its variants (`patchLandMaterial`).
 */
export function createSettledGround({ rock = {}, doubleSided = true, ...rest }) {
  const options = { rock, ...rest },
    parameters = {
      vertexColors: true,
      map: options.grain,
      roughness: 0.96,
      metalness: 0,
      side: doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    },
    uniforms = uniformsOf(options),
    material = nearMaterial(options, parameters, uniforms),
    bed = new THREE.MeshStandardMaterial(parameters);
  bed.defines.LAKE_BED = '';
  bed.onBeforeCompile = material.onBeforeCompile;
  bed.customProgramCacheKey = () => 'settled-ground-lake-bed';
  return {
    material,
    bed,
    materialFor(reached = {}) {
      const regions = Object.keys(REGIONS).filter(region => reached[region] && options[region]);
      if (!regions.length) return material;
      return landMaterialVariant(material, regions.map(region => `:${region}`).join(''), {
        defines: Object.fromEntries(regions.map(region => [REGIONS[region], ''])),
        // the farmland's and the trails' shading together leave a program no room for a lamp's shadow
        after: reached.fields && reached.trails ? withoutPointLightShadows : undefined,
      });
    },
    past() {
      const near = landMaterialVariant(material, ':past', { defines: { GROUND_PAST: '' } }),
        far = farMaterial(options, parameters, uniforms);
      for (const plain of [near, far]) options.country.drawWith(plain);
      return [near, far];
    },
    patch: (step, key) => patchLandMaterial(material, step, key),
  };
}
