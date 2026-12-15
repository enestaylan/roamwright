import { MeshLambertMaterial, MeshStandardMaterial } from 'three';
import { glslVec3 } from './glsl-literal.js';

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
        vLN = normal;${assign}`,
  );
  shader.vertexShader = shader.vertexShader.replace(
    '#include <project_vertex>',
    '#include <project_vertex>\n{ vec4 cw = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\ncw = instanceMatrix * cw;\n#endif\nvCW = (modelMatrix * cw).xz; }',
  );
}

// Multiplies the standard material colour and sets the height used for relief.
// Each instance samples from its own place on the tile, sideways only (vSeed is 0 off instancing): instances project from
// their own origin, so a piece a few centimetres thick would otherwise read one sliver of texture at the tile's origin, where
// a texture's seam (a plank joint, a mortar line) is most likely to fall, and draw it dark from end to end.
export const triplanarColor = ({ texture, scale, gain, height }) => `/* glsl */
      vec3 bw = abs(vLN); bw *= bw; bw /= (bw.x + bw.y + bw.z);
      vec3 tq = vL + vec3(vSeed, 0.0, vSeed * 0.618);
      vec3 tx = texture2D(${texture}, tq.zy * ${scale}).rgb * bw.x + texture2D(${texture}, tq.xz * ${scale}).rgb * bw.y + texture2D(${texture}, tq.xy * ${scale}).rgb * bw.z;
      ${height} = dot(tx, vec3(0.333));
      diffuseColor.rgb *= tx * ${gain};`;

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

// Close-up micro-roughness variation driven by procedural grain height so mortar joints, wood pores, and canvas hollows stay matte
// while worn block crowns and timber ridges catch a subtle grazing sheen, fading cleanly before sub-pixel distances.
export const surfaceMicroRoughness = ({ height = 'gH', strength = '0.14', fadeStart = '8.0', fadeEnd = '38.0' } = {}) => `/* glsl */
        {
          float microFade = 1.0 - smoothstep(${fadeStart}, ${fadeEnd}, length(vViewPosition));
          roughnessFactor = clamp(roughnessFactor + (${strength}) * (0.5 - ${height}) * microFade, 0.08, 0.99);
        }`;

// Subtle ground-level contact darkening and settled dust near the base of tagged kit geometry (crates, casks, walls, tents, furniture).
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

// A standard (or diffuse Lambert) material with metre-scale projection. Uniform wrappers are shared across compilations.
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
