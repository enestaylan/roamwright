// Copies of materials with a part of their shader cut out, for the self-measuring probe (`perf-probe.js`) to price that part
// by turns, and the cuts that split a lit surface material's fragment work into its parts.

const keep = text => text;

/**
 * One copy of each mesh's material with its fragment shader cut, for measuring by turns what the cut part costs. A copy keeps
 * its original's defines (`clone` drops them) and runs its original's `onBeforeCompile`: `before` cuts the stock text the
 * original then patches (a stock part cut there never takes the original's own additions to it), `after` the text the
 * original leaves. Its program is keyed apart from the original's and from every other cut's. Meshes that share a material
 * share its copy.
 *
 * @param {import('three').Mesh[]} meshes Meshes of one material each.
 * @param {string} key Names the cut in the copies' program keys.
 * @param {object} [cut]
 * @param {(text: string) => string} [cut.before] Applied to the fragment shader before the original's `onBeforeCompile`.
 * @param {(text: string) => string} [cut.after] Applied to the fragment shader after it.
 * @param {(copy: import('three').Material) => void} [cut.change] Applied to each copy once made (its defines, its precision).
 * @returns {import('three').Material[]} The copy for each mesh, in the meshes' order.
 */
export function shaderCutVariants(meshes, key, { before = keep, after = keep, change = () => {} } = {}) {
  const made = new Map();
  return meshes.map(mesh => {
    const own = mesh.material;
    if (!made.has(own)) {
      const copy = own.clone();
      copy.defines = { ...own.defines };
      change(copy);
      copy.onBeforeCompile = (shader, renderer) => {
        shader.fragmentShader = before(shader.fragmentShader);
        own.onBeforeCompile(shader, renderer);
        shader.fragmentShader = after(shader.fragmentShader);
      };
      copy.customProgramCacheKey = () => `${own.customProgramCacheKey()}:${key}`;
      made.set(own, copy);
    }
    return made.get(own);
  });
}

const FLAT_COLOUR = 'gl_FragColor = vec4(0.5, 0.5, 0.25, 1.0); return;';
const FLAT_READ = 'probeFlatRead';

/**
 * The cuts that price a lit standard material's fragment work part by part, each `[what it leaves out, key, cut]` for
 * {@link shaderCutVariants}. A stock part is cut before the material's own patch, so its additions there go with it:
 *
 * - `flat`: all fragment work (a flat colour from the first line; the vertex work stays);
 * - `unlit`: the light and all after it (the colour drawn as it stands once worked out);
 * - `colour`: the colour stage (`map_fragment` and what a material puts in its place);
 * - `reads`: the colour's texture reads, each a constant grey, the arithmetic round them kept (`samplers` names them);
 * - `normal`: the normal's perturbation (`normal_fragment_maps` and what a material adds after it);
 * - `roughness`: the roughness's variation (`roughnessmap_fragment` and its additions; the material's roughness stays);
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
    [
      'without any fragment work',
      'flat',
      { after: text => text.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${FLAT_COLOUR}`) },
    ],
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
    ['without its discards', 'uncut', { after: text => text.replace(/\bdiscard\s*;/g, '{}') }],
    ['in medium precision', 'mediump', { change: copy => (copy.precision = 'mediump') }],
  ];
}
