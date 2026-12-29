/**
 * Measures what a part of the picture costs by leaving it out by turns.
 *
 * ```js
 * const parts = materialPartCuts({ samplers: ['map'] }).map(([leftOut]) => leftOut);
 * ```
 *
 * @level page
 * @need what the light, the shadows or a texture of a material cost
 * @module
 */

import { ShaderChunk } from 'three';
import { withoutPointLightShadows } from '../materials/land-variants.js';
import { leanLitFragment } from '../light/lean-lit.js';
import { withoutLocalLightLoops } from '../light/local-lights.js';
import { withShadowRead } from '../shadows/shadow-filter.js';

// Copies of materials with a part of their shader cut out, for the self-measuring probe (`perf-probe.js`) to price that part
// by turns, and the cuts that split a lit surface material's fragment work into its parts.

/**
 * Hides or restores objects for a probe trial by clearing both `visible` and `layers.mask`. Per-frame updaters
 * (crowds, herds, cell LOD, grass patches) overwrite `visible = count > 0` every frame; masking layers to 0 keeps
 * them out of main and shadow passes until restored.
 *
 * @param {import('three').Object3D[]} objects Objects whose draw visibility is toggled.
 * @param {boolean} on True to restore visibility and original layer masks, false to hide.
 * @param {Map<import('three').Object3D, number>} saved Stores original `layers.mask` per hidden object.
 */
export function setObjectsDrawn(objects, on, saved) {
  for (let i = 0; i < objects.length; i++) {
    const object = objects[i];
    object.visible = on;
    if (!on) {
      if (!saved.has(object)) saved.set(object, object.layers.mask);
      object.layers.mask = 0;
    } else if (saved.has(object)) {
      object.layers.mask = saved.get(object);
      saved.delete(object);
    }
  }
}

const keep = text => text;

/**
 * One copy of each mesh's material with its fragment shader cut, for measuring by turns what the cut part costs. A copy keeps
 * its original's defines (`clone` drops them) and live `userData` (`clone` JSON-copies it, breaking uniform wrappers), and runs its original's `onBeforeCompile`: `before` cuts the stock text the
 * original then patches (a stock part cut there never takes the original's own additions to it), `after` the text the
 * original leaves, and `vertex` the vertex shader the original leaves. Its program is keyed apart from the original's and from every other cut's. Meshes that share a material
 * share its copy.
 *
 * @param {import('three').Mesh[]} meshes Meshes of one material each.
 * @param {string} key Names the cut in the copies' program keys.
 * @param {object} [cut]
 * @param {(text: string) => string} [cut.before] Applied to the fragment shader before the original's `onBeforeCompile`.
 * @param {(text: string) => string} [cut.after] Applied to the fragment shader after it.
 * @param {(text: string) => string} [cut.vertex] Applied to the vertex shader after it.
 * @param {(copy: import('three').Material) => void} [cut.change] Applied to each copy once made (its defines, its precision).
 * @param {(shader: object, copy: import('three').Material) => void} [cut.compile] Applied to the complete shader after every text cut, for added uniforms.
 * @returns {import('three').Material[]} The copy for each mesh, in the meshes' order.
 */
export function shaderCutVariants(meshes, key, { before = keep, after = keep, vertex = keep, change = () => {}, compile = () => {} } = {}) {
  const made = new Map();
  return meshes.map(mesh => {
    const own = mesh.material;
    if (!made.has(own)) {
      const savedUserData = own.userData;
      own.userData = {};
      let copy;
      try {
        copy = own.clone();
      } finally {
        own.userData = savedUserData;
      }
      copy.defines = { ...own.defines };
      copy.userData = savedUserData;
      change(copy);
      copy.onBeforeCompile = (shader, renderer) => {
        shader.fragmentShader = before(shader.fragmentShader);
        own.onBeforeCompile(shader, renderer);
        shader.fragmentShader = after(shader.fragmentShader);
        shader.vertexShader = vertex(shader.vertexShader);
        compile(shader, copy);
      };
      copy.customProgramCacheKey = () => `${own.customProgramCacheKey()}:${key}`;
      made.set(own, copy);
    }
    return made.get(own);
  });
}

const FLAT_COLOUR = 'gl_FragColor = vec4(0.5, 0.5, 0.25, 1.0); return;';
const flatFragment = text => text.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${FLAT_COLOUR}`);
// the position alone: what follows the projection (the world position, the shadow coordinates, fog, a material's own
// varyings written after it) never runs
const positionAlone = text => text.replace('#include <project_vertex>', '#include <project_vertex>\nreturn;');
const SUN_SPECULAR = 'vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );';
// the direct lights' specular term at nothing; the share of light the surface's Fresnel keeps from the diffuse stays
const withoutDirectSpecular = text =>
  text.replace(
    '#include <lights_physical_pars_fragment>',
    ShaderChunk.lights_physical_pars_fragment.replace(SUN_SPECULAR, 'vec3 specularBRDF = vec3( 0.0 );'),
  );
const FLAT_READ = 'probeFlatRead';

/**
 * A cut that counts the shader texts it changed. Each program compiles once, so that is the number of programs.
 * @param {((text: string) => string) | undefined} step The cut; none stays none.
 * @param {{ programs: number }} tally Counted up in place.
 * @returns {((text: string) => string) | undefined} The cut, counting.
 */
export const countedCut = (step, tally) =>
  step &&
  (text => {
    const after = step(text);
    if (after !== text) tally.programs++;
    return after;
  });

/**
 * The cuts that price a lit standard material's fragment work part by part, each `[what it leaves out, key, cut]` for
 * {@link shaderCutVariants}. A stock part is cut before the material's own patch, so its additions there go with it:
 *
 * - `flat`: all fragment work (a flat colour from the first line; the vertex work stays);
 * - `flat-position`: all fragment work, and the vertex work past the projection;
 * - `unlit`: the light and all after it (the colour drawn as it stands once worked out);
 * - `colour`: the colour stage (`map_fragment` and what a material puts in its place);
 * - `reads`: the colour's texture reads, each a constant grey, the arithmetic round them kept (`samplers` names them);
 * - `normal`: the normal's perturbation (`normal_fragment_maps` and what a material adds after it);
 * - `roughness`: the roughness's variation (`roughnessmap_fragment` and its additions; the material's roughness stays);
 * - `direct-diffuse`: the direct lights' specular term (the sun's glints and sheen);
 * - `unfinished`: the finish (`emissivemap_fragment` and what a material adds after it);
 * - `vertex-unshadowed`: the vertex work of the shadow maps' coordinates (the shadows then read wrong: a price, not a picture);
 * - `discard`: every `discard` (alpha tests and cut-outs drawn whole);
 * - `mediump`: the whole fragment shader in medium precision.
 *
 * @param {object} [options]
 * @param {string[]} [options.samplers=['map']] The colour textures whose reads `reads` makes constant.
 * @returns {Array<[string, string, { before?: Function, after?: Function, change?: Function }]>}
 */
export function materialPartCuts({ samplers = ['map'] } = {}) {
  const reads = new RegExp(`texture2D\\(\\s*(${samplers.join('|')})\\s*,`, 'g');
  return [
    ['without any fragment work', 'flat', { after: flatFragment }],
    ['without any fragment work, its vertices projected alone', 'flat-position', { after: flatFragment, vertex: positionAlone }],
    [
      'without its light',
      'unlit',
      {
        after: text =>
          text.replace(
            '#include <roughnessmap_fragment>',
            'gl_FragColor = vec4(diffuseColor.rgb, 1.0); return;\n#include <roughnessmap_fragment>',
          ),
      },
    ],
    ['without its colour stage', 'colourless', { before: text => text.replace('#include <map_fragment>', '') }],
    [
      "without its colour's texture reads",
      'readless',
      {
        after: text =>
          text
            .replace(
              '#include <common>',
              `#include <common>\nvec4 ${FLAT_READ}(sampler2D s, vec2 uv) { return vec4(0.5); }\n` +
                `vec4 ${FLAT_READ}(sampler2D s, vec2 uv, float bias) { return vec4(0.5); }`,
            )
            .replace(reads, `${FLAT_READ}($1,`),
      },
    ],
    ["without its normal's perturbation", 'unperturbed', { before: text => text.replace('#include <normal_fragment_maps>', '') }],
    [
      "without its roughness's variation",
      'even-roughness',
      { before: text => text.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness;') },
    ],
    ['without its direct specular', 'direct-diffuse', { after: withoutDirectSpecular }],
    ['without its finish', 'unfinished', { before: text => text.replace('#include <emissivemap_fragment>', '') }],
    ["without its shadows' vertex work", 'vertex-unshadowed', { vertex: text => text.replace('#include <shadowmap_vertex>', '') }],
    ['without its discards', 'uncut', { after: text => text.replace(/\bdiscard\s*;/g, '{}') }],
    ['in medium precision', 'mediump', { change: copy => (copy.precision = 'mediump') }],
  ];
}

const FAST_RE_DIRECT = /* glsl */ `
void RE_Direct_Fast( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
  float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
  vec3 irradiance = dotNL * directLight.color;
  reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution );
  vec3 halfDir = normalize( directLight.direction + geometryViewDir );
  float dotNH = saturate( dot( geometryNormal, halfDir ) );
  float shininess = mix( 48.0, 4.0, material.roughness );
  float spec = pow( dotNH, shininess ) * ( 1.0 - material.roughness * 0.85 ) * 0.22;
  reflectedLight.directSpecular += irradiance * material.specularColorBlended * spec;
}
void RE_IndirectDiffuse_Fast( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
  reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution );
}
void RE_IndirectSpecular_Fast( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
  reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * 0.15;
}
#undef RE_Direct
#undef RE_IndirectDiffuse
#undef RE_IndirectSpecular
#define RE_Direct RE_Direct_Fast
#define RE_IndirectDiffuse RE_IndirectDiffuse_Fast
#define RE_IndirectSpecular RE_IndirectSpecular_Fast
`;

const ONE_TAP_SHADOW = /* glsl */ `
  if ( frustumTest ) {
    shadow = texture( shadowMap, shadowCoord.xyz );
  }
`;

function replaceFastBrdf(text) {
  return text
    .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${FAST_RE_DIRECT}`)
    .replace('#include <lights_fragment_maps>', '');
}

function replaceOneTapShadow(text) {
  let out = replaceFastBrdf(text);
  const pcfStart = ShaderChunk.shadowmap_pars_fragment;
  if (out.includes('#include <shadowmap_pars_fragment>')) {
    const slimShadow = withShadowRead(pcfStart, ONE_TAP_SHADOW).replace(
      /float nearVisibility = min\(close, farVisibility\(blockerCoord\)\);/,
      'float nearVisibility = close;',
    );
    out = out.replace('#include <shadowmap_pars_fragment>', slimShadow);
  }
  return out;
}

const LEAN_SUN_HEMI_HEAD = /* glsl */ `
  {
    vec3 leanIrr = vec3( 0.0 );
    #if NUM_HEMI_LIGHTS > 0
      leanIrr += getHemisphereLightIrradiance( hemisphereLights[ 0 ], normal );
    #endif
    #if NUM_DIR_LIGHTS > 0`;

const LEAN_SUN_UNSHADOWED = /* glsl */ `
      leanIrr += directionalLights[ 0 ].color * max( dot( normal, directionalLights[ 0 ].direction ), 0.0 );`;

const LEAN_SUN_ONE_TAP = /* glsl */ `
      float leanVis = 1.0;
      #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
        if ( receiveShadow && dot( normal, directionalLights[ 0 ].direction ) > 0.0 ) {
          DirectionalLightShadow leanNs = directionalLightShadows[ 0 ];
          leanVis = getShadow( directionalShadowMap[ 0 ], leanNs.shadowMapSize, leanNs.shadowIntensity, leanNs.shadowBias, leanNs.shadowRadius, vDirectionalShadowCoord[ 0 ] );
        }
      #endif
      leanIrr += directionalLights[ 0 ].color * ( max( dot( normal, directionalLights[ 0 ].direction ), 0.0 ) * leanVis );`;

function leanReturnBlock({ shadow = false, fog = false } = {}) {
  return `${LEAN_SUN_HEMI_HEAD}${shadow ? LEAN_SUN_ONE_TAP : LEAN_SUN_UNSHADOWED}
    #endif
    gl_FragColor = vec4( diffuseColor.rgb * leanIrr * RECIPROCAL_PI + totalEmissiveRadiance, diffuseColor.a );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>${fog ? '\n    #include <fog_fragment>' : ''}
    return;
  }`;
}

function insertAfterNormalBegin(text, block) {
  return text.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n${block}`);
}

// The lean lit program (lean-lit.js) and its parts, each a trial by itself: what each part it keeps costs beside the rest
function leanLitCuts() {
  const lean = (label, key, options) => [
    `lean program: ${label}`,
    key,
    { before: text => leanLitFragment(text, options), compile: shader => withoutPointLightShadows(shader) },
  ];
  return [
    lean('one-tap shadow, local lights, fog', 'lean', {}),
    lean('one-tap shadow, local lights, no fog', 'lean-clear', { fog: false }),
    lean('full sun shadow, local lights, fog', 'lean-full', { shadow: 'full' }),
    lean('no sun shadow, local lights, fog', 'lean-unshadowed', { shadow: 'none' }),
    lean('one-tap shadow, local lights, fog, relief', 'lean-relief', { relief: true }),
  ];
}

/**
 * The cuts of light, shadow and haze that {@link measureWholeSceneBrdf} tries over a whole scene, for a phone at Medium. BRDF: the
 * bidirectional reflectance distribution function, how a surface throws light back.
 *
 * @returns {Array<[string, string, { before?: Function, after?: Function }]>}
 */
export function mediumBrdfCuts() {
  return [
    [
      'lean sun + hemi + tone/sRGB (no shadow/fog/local)',
      'up-sun-hemi',
      { after: text => insertAfterNormalBegin(text, leanReturnBlock()) },
    ],
    [
      'lean sun + hemi + height-haze fog (no shadow/local)',
      'up-sun-hemi-fog',
      { after: text => insertAfterNormalBegin(text, leanReturnBlock({ fog: true })) },
    ],
    [
      'lean sun + hemi + 1-tap near shadow (no fog/local)',
      'up-sun-hemi-1sh',
      {
        before: replaceOneTapShadow,
        after: text => insertAfterNormalBegin(text, leanReturnBlock({ shadow: true })),
      },
    ],
    [
      'full shader without point & spot light loops',
      'no-local-loops',
      {
        before: text => text.replace('#include <lights_fragment_begin>', withoutLocalLightLoops(ShaderChunk.lights_fragment_begin)),
      },
    ],
    [
      // removed before the material's own patch, so what it hangs on the emissive step (cloud shade, wet sheen, lamp wash, glow) goes too
      'full shader without the emissive step and what materials add to it',
      'no-emissive',
      { before: text => text.replace('#include <emissivemap_fragment>', '') },
    ],
    [
      'full shader without the physical light end (indirect light, ambient occlusion)',
      'no-light-end',
      { before: text => text.replace('#include <lights_fragment_end>', '').replace('#include <aomap_fragment>', '') },
    ],
    ['fast Lambert+Blinn BRDF without PMREM CubeUV IBL', 'fast-brdf', { before: replaceFastBrdf }],
    ['fast BRDF + 1-tap single-cascade shadow', 'fast-brdf-1sh', { before: replaceOneTapShadow }],
    [
      'fast BRDF + 1-tap shadow + no relief/micro-roughness',
      'fast-brdf-slim',
      {
        before: text =>
          replaceOneTapShadow(text)
            .replace('#include <normal_fragment_maps>', '')
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness;'),
      },
    ],
    [
      'all lit materials unlit (diffuseColor ceiling)',
      'all-unlit',
      {
        after: text =>
          text.replace(
            '#include <roughnessmap_fragment>',
            'gl_FragColor = vec4(diffuseColor.rgb, diffuseColor.a); return;\n#include <roughnessmap_fragment>',
          ),
      },
    ],
    ...leanLitCuts(),
  ];
}

/**
 * Prices whole-scene cuts of the shading (its BRDF, the bidirectional reflectance distribution function) across every visible single-material `MeshStandardMaterial` mesh in `scene`
 * (crowds, figures, ground, instanced and single meshes together) by alternating turns against the originals.
 *
 * @param {{ byTurns: Function }} sampler
 * @param {object} options
 * @param {import('three').WebGLRenderer | null} options.renderer
 * @param {import('three').Scene} options.scene
 * @param {import('three').Camera} options.camera
 * @param {(ms: number) => Promise<void>} options.wait
 * @param {string[] | null} [options.only=null] Optional cut keys to run (defaults to the first four cuts).
 * @param {'all' | 'still' | 'surfaces'} [options.scope='all'] Which lit meshes are cut: all, the still ones (crowds and skinned
 *   figures left as they are), or the still ones but the ground (meshes named `ground`).
 * @param {number} [options.rebuiltMs=2000]
 * @returns {Promise<string[]>}
 */
export async function measureWholeSceneBrdf(sampler, { renderer, scene, camera, wait, only = null, rebuiltMs = 2000, scope = 'all' }) {
  const meshes = [];
  scene.traverseVisible(object => {
    if (scope !== 'all' && (object.isSkinnedMesh || object.name.startsWith('Crowd'))) return;
    if (scope === 'surfaces' && object.name === 'ground') return;
    if (
      object.isMesh &&
      object.material &&
      !Array.isArray(object.material) &&
      object.material.isMeshStandardMaterial &&
      object.material.colorWrite !== false
    ) {
      meshes.push(object);
    }
  });
  const worn = meshes.map(m => m.material),
    wear = list => {
      for (let i = 0; i < meshes.length; i++) meshes[i].material = list[i];
    },
    allCuts = mediumBrdfCuts(),
    cuts = only ? allCuts.filter(([, key]) => only.includes(key)) : allCuts.slice(0, 4),
    told = [`${meshes.length} lit standard meshes across the scene (${scope})`];
  for (const [label, key, cut] of cuts) {
    const copies = shaderCutVariants(meshes, `brdf-${key}`, cut);
    try {
      wear(copies);
      if (renderer) renderer.compile(scene, camera);
      await wait(rebuiltMs);
      wear(worn);
      told.push(
        `${label} ${await sampler.byTurns(
          () => wear(copies),
          () => wear(worn),
        )}`,
      );
    } finally {
      wear(worn);
      for (const m of new Set(copies)) m.dispose();
    }
  }
  return told;
}
