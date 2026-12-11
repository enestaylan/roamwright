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
// Axis-aligned faces skip zero-weight projections via precomputed screen-space derivatives so flat roofs and vertical walls
// avoid degenerate anisotropic fetches on axes whose blend weight is zero.
export const triplanarColor = ({ texture, scale, gain, height }) => `/* glsl */
      vec3 bw = abs(vLN); bw *= bw; bw = step(0.002, bw) * bw; bw /= max(bw.x + bw.y + bw.z, 1e-6);
      vec3 tpTri = vL * ${scale}, tpTriX = dFdx(tpTri), tpTriY = dFdy(tpTri);
      vec3 tx = vec3(0.0);
      if (bw.x > 0.0) tx += textureGrad(${texture}, tpTri.zy, tpTriX.zy, tpTriY.zy).rgb * bw.x;
      if (bw.y > 0.0) tx += textureGrad(${texture}, tpTri.xz, tpTriX.xz, tpTriY.xz).rgb * bw.y;
      if (bw.z > 0.0) tx += textureGrad(${texture}, tpTri.xy, tpTriX.xy, tpTriY.xy).rgb * bw.z;
      ${height} = dot(tx, vec3(0.333));
      diffuseColor.rgb *= tx * ${gain};`;

export const surfaceRelief = ({ height, strength, fadeStart, fadeEnd }) => `/* glsl */
        { // relief from the procedural height ${height}, fading with distance
          float vd2 = dot(vViewPosition, vViewPosition);
          if (vd2 < (${fadeEnd}) * (${fadeEnd})) {
            float bs = ${strength} * (1.0 - smoothstep(${fadeStart}, ${fadeEnd}, sqrt(vd2)));
            if (bs > 0.01) {
              vec3 sgx = dFdx(-vViewPosition), sgy = dFdy(-vViewPosition); float lx = length(sgx), ly = length(sgy);
              if (lx > 1e-7 && ly > 1e-7) {
                sgx /= lx; sgy /= ly;
                vec3 r1 = cross(sgy, normal), r2 = cross(normal, sgx); float det = dot(sgx, r1);
                vec3 nb = abs(det) * normal - bs * sign(det) * (dFdx(${height}) * r1 + dFdy(${height}) * r2); float l2 = dot(nb, nb);
                if (l2 > 1e-8) normal = nb * inversesqrt(l2);          // never normalise a zero vector: one bad pixel becomes a black block after bloom
              }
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
