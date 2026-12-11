import { ShaderChunk } from 'three';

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
      const copy = own.clone();
      copy.defines = { ...own.defines };
      copy.userData = own.userData;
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
