/**
 * Lays a texture over any shape by metres and not by its own coordinates, so that stones and planks keep their size, with relief and
 * dust at its foot.
 *
 * ```js
 * const stone = createProjectedMaterial({ roughness: 0.92 }, {
 *   cacheKey: 'my-stone',
 *   uniforms: { grain: { value: texture } },
 *   declarations: projectedVaryings + '\nuniform sampler2D grain;',
 *   color: triplanarColor({ texture: 'grain', scale: '0.5', gain: '1.0', height: '0.0' }),
 * });
 * ```
 *
 * @level matter
 * @need stone or planks laid over any shape at their true size
 * @module
 */

import { MeshLambertMaterial, MeshStandardMaterial } from 'three';
import { glslVec3 } from '../gpu/glsl-literal.js';
import { exactNormal } from './worn-edges.js';

/**
 * What the fragment shader of a projected material must declare to read what the vertex shader hands it: the place and the normal in
 * the piece's own metres, its half size and its number.
 */
export const projectedVaryings = 'varying vec3 vL; varying vec3 vLN; varying vec3 vHalf; varying float vSeed; varying vec2 vCW;';

// Project unit-instance geometry in local metres and track world XZ after deformation.
function projectSurfaceVertex(shader, { declarations = '', deformInstance = '', assign = '' } = {}) {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + projectedVaryings + declarations).replace(
    '#include <begin_vertex>',
    `/* glsl */
#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 iS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
          vL = position * iS; vHalf = iS * 0.5;
          vSeed = fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.291) * 8.0;
          ${deformInstance}
        #else
          vL = position; vHalf = vec3(1000.0); vSeed = 0.0;
        #endif
        vLN = ${exactNormal};${assign}`,
  );
  shader.vertexShader = shader.vertexShader.replace(
    '#include <project_vertex>',
    '#include <project_vertex>\n{ vec4 cw = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\ncw = instanceMatrix * cw;\n#endif\nvCW = (modelMatrix * cw).xz; }',
  );
}

/**
 * Texture coordinates for a piece that may lie along the ground: the two are changed about where it does, so that a beam's grain runs
 * along it.
 *
 * @param {string} uv The two coordinates, a shader's `vec2`.
 * @param {string} level A shader `float`, 0 or 1: whether the piece lies along the ground. Empty for never.
 * @returns {string} The expression.
 */
export const turned = (uv, level) => (level ? `mix(${uv}, ${uv}.yx, ${level})` : uv);
/** A read of the texture a little softer there: a beam's long seams run nearly level across the pixels, where a sharp one breaks into dashes. */
export const softer = level => (level ? `, 1.4 * ${level}` : '');
/**
 * Multiplies the standard material colour and sets the height used for relief.
 * Each instance samples from its own place on the tile, sideways only (vSeed is 0 off instancing): instances project from
 * their own origin, so a piece a few centimetres thick would otherwise read one sliver of texture at the tile's origin, where
 * a texture's seam (a plank joint, a mortar line) is most likely to fall, and draw it dark from end to end.
 * `level` (a GLSL float, 0 or 1), where given, turns the texture on its side on the upright faces: a beam's grain runs along it.
 * Seen from outside the pattern runs one way round the piece, or on a round wall it would mirror itself wherever two faces blend.
 * `athwart` likewise turns it on the level faces, where the piece lies along x: the planks of a table's top run its length, not across it.
 *
 * @param {object} options
 * @param {number | string} options.scale Repeats of the texture in a metre.
 * @param {number | string} options.gain What its colour is multiplied by.
 */
export const triplanarColor = ({ texture, scale, gain, height, level = '', athwart = '' }) => `/* glsl */
      vec3 bw = abs(vLN); bw *= bw; bw /= (bw.x + bw.y + bw.z);
      vec3 tq = vL + vec3(vSeed, 0.0, vSeed * 0.618);
      vec2 faceX = vec2(vLN.x < 0.0 ? 1.0 : -1.0, 1.0), faceZ = vec2(vLN.z < 0.0 ? -1.0 : 1.0, 1.0);
      vec3 tx = texture2D(${texture}, ${turned('(tq.zy * faceX)', level)} * ${scale}${softer(level)}).rgb * bw.x + texture2D(${texture}, ${turned('tq.xz', athwart)} * ${scale}).rgb * bw.y + texture2D(${texture}, ${turned('(tq.xy * faceZ)', level)} * ${scale}${softer(level)}).rgb * bw.z;
      ${height} = dot(tx, vec3(0.333));
      diffuseColor.rgb *= tx * ${gain};`;

/**
 * Shader statements that raise a surface by a height the shader knows, without a normal map, fading with distance so that far walls do
 * not glitter.
 *
 * @param {object} options Each a shader expression.
 * @param {string} options.height The height, 0 to 1.
 * @param {string} options.strength How far it stands out.
 * @param {string} options.fadeStart Metres from the eye at which the relief begins to fade.
 * @param {string} options.fadeEnd Metres at which it is gone.
 * @returns {string} The statements, which change `normal`.
 */
export const surfaceRelief = ({ height, strength, fadeStart, fadeEnd }) => `/* glsl */
        { // relief from the procedural height ${height}, fading with distance
          float bs = ${strength} * (1.0 - smoothstep(${fadeStart}, ${fadeEnd}, length(vViewPosition)));
          if (bs > 0.01) {
            vec3 sgx = dFdx(-vViewPosition), sgy = dFdy(-vViewPosition); float lx = length(sgx), ly = length(sgy);
            if (lx > 1e-7 && ly > 1e-7) {
              sgx /= lx; sgy /= ly;
              vec3 r1 = cross(sgy, normal), r2 = cross(normal, sgx); float det = dot(sgx, r1);
              vec3 nb = abs(det) * normal - bs * sign(det) * (dFdx(${height}) * r1 + dFdy(${height}) * r2); float l2 = dot(nb, nb);
              if (l2 > 1e-8) normal = nb * inversesqrt(l2);          // never normalise a zero vector: one bad pixel becomes a black block after bloom
            }
          }
        }`;

/**
 * How a flat-shaded piece really lies, where its normals say only how it was meant to: a settled roof keeps its slope's plain
 * normals, so its tiles run on unbroken, and is lit as its panels lie. A rounded form, whose normals change across it, is left as it is.
 */
export const trueLie = `/* glsl */
        if (dot(fwidth(vLN), vec3(1.0)) < 1e-4) {
          vec3 lie = cross(dFdx(vViewPosition), dFdy(vViewPosition)); float ll = dot(lie, lie);
          if (ll > 1e-16) { lie *= inversesqrt(ll); if (dot(lie, nonPerturbedNormal) > 0.97) normal = normalize(normal + lie - nonPerturbedNormal); }
        }`;

/**
 * Close-up micro-roughness variation driven by procedural grain height so mortar joints, wood pores, and canvas hollows stay matte
 * while worn block crowns and timber ridges catch a subtle grazing sheen, fading cleanly before sub-pixel distances.
 *
 * @param {object} [options] Each a shader expression.
 * @param {string} [options.height='gH'] The height, 0 to 1.
 * @param {string} [options.strength='0.14'] How much smoother the highest places are than the lowest.
 * @param {string} [options.fadeStart='8.0'] Metres from the eye at which it begins to fade.
 * @param {string} [options.fadeEnd='38.0'] Metres at which it is gone.
 * @returns {string} Shader statements, which change `roughnessFactor`.
 */
export const surfaceMicroRoughness = ({ height = 'gH', strength = '0.14', fadeStart = '8.0', fadeEnd = '38.0' } = {}) => `/* glsl */
        {
          float microFade = 1.0 - smoothstep(${fadeStart}, ${fadeEnd}, length(vViewPosition));
          roughnessFactor = clamp(roughnessFactor + (${strength}) * (0.5 - ${height}) * microFade, 0.08, 0.99);
        }`;

/**
 * Subtle ground-level contact darkening and settled dust near the base of tagged kit geometry (crates, casks, walls, tents,
 * furniture).
 *
 * @param {object} options Each a shader expression.
 * @param {string} options.height Metres above the thing's foot.
 * @param {string} [options.dustSpan='0.95'] How high dust lies on it, metres.
 * @param {string} [options.dustStrength='0.13'] How much of its colour dust takes at the foot.
 * @param {string} [options.dustTint] The dust's colour, linear.
 * @param {string} [options.contactSpan='0.24'] How high the dark of the ground reaches, metres.
 * @param {string} [options.contactDarken='0.20'] How dark it is.
 * @returns {string} Shader statements, which change `diffuseColor`.
 */
export const groundDustGradient = ({
  height,
  dustSpan = '0.95',
  dustStrength = '0.13',
  dustTint = 'vec3(0.5, 0.5, 0.5)',
  contactSpan = '0.24',
  contactDarken = '0.20',
} = {}) => {
  if (typeof height !== 'string' || !height) {
    throw new TypeError('groundDustGradient requires a GLSL height expression');
  }
  const tintExpr = typeof dustTint === 'string' ? dustTint : glslVec3(dustTint);
  return `/* glsl */
        {
          float hAboveBase = max(${height}, 0.0);
          float contactBand = (1.0 - smoothstep(0.0, ${contactSpan}, hAboveBase)) * (1.0 - 0.55 * max(vLN.y, 0.0));
          float dustBand = (1.0 - smoothstep(0.04, ${dustSpan}, hAboveBase)) * (0.45 + 0.55 * max(vLN.y, 0.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, ${tintExpr} * (0.72 + 0.45 * gH), dustBand * (${dustStrength}));
          diffuseColor.rgb *= 1.0 - contactBand * (${contactDarken});
        }`;
};

/**
 * A standard (or diffuse Lambert) material with metre-scale projection. Uniform wrappers are shared across compilations.
 *
 * @param {object} parameters The material's own settings, as Three.js takes them.
 * @param {object} options
 * @param {string} options.cacheKey A name for this shader: two materials with the same name share a program, so it must change with
 *   the text.
 * @param {Record<string, { value: unknown }>} options.uniforms What the shader reads.
 * @param {object} options.vertex How the piece's own metres are found, as `projectSurfaceVertex` takes it.
 * @param {string} [options.declarations] What the fragment shader declares.
 * @param {string} [options.color] Its statements for the colour ({@link triplanarColor}).
 * @param {string} [options.normal] Its statements for the normal ({@link surfaceRelief}).
 * @param {(shader: object, renderer: import('three').WebGLRenderer) => void} [options.finish] Called last, for a change of one's own.
 * @param {boolean} [options.lambert=false] A material without shine, which costs less.
 * @returns {import('three').Material} The material.
 */
export function createProjectedMaterial(
  parameters,
  { cacheKey, uniforms, vertex, declarations = projectedVaryings, color, normal, finish, lambert = false },
) {
  if (typeof cacheKey !== 'string' || !cacheKey) throw new TypeError('A projected material needs a shader variant key');
  const material = lambert
    ? new MeshLambertMaterial(Object.fromEntries(Object.entries(parameters).filter(([k]) => k !== 'roughness' && k !== 'metalness')))
    : new MeshStandardMaterial(parameters);
  material.customProgramCacheKey = () => cacheKey;
  material.onBeforeCompile = (shader, renderer) => {
    Object.assign(shader.uniforms, uniforms);
    projectSurfaceVertex(shader, vertex);
    if (lambert) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vProjView;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvProjView = - mvPosition.xyz;');
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + declarations);
    if (color) shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', color);
    if (normal)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\n' + normal,
      );
    finish?.(shader, renderer);
    if (lambert) {
      const baseRough = (parameters.roughness ?? 0.95).toFixed(2);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vProjView;\nfloat roughnessFactor = ${baseRough};`)
        .replaceAll('vViewPosition', 'vProjView');
    }
  };
  return material;
}
