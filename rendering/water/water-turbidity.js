/**
 * Optional inland water turbidity specialization for open-water shader variants.
 *
 * @level matter
 * @module
 */

import * as THREE from 'three';

/**
 * Strengthen absorption past `clearEdge`, hide the bed by `opaqueDepth`, and scale grazing sky reflection on an
 * inland water material variant. All four parameters are passed as a uniform so turbid variants share one program.
 * @param {THREE.ShaderMaterial} variant - Cloned open-water material variant to specialize.
 * @param {{ absorption?: number, reflection?: number, opaqueDepth?: number, clearEdge?: number }} turbidity
 *   Absorption multiplier beyond the edge, sky-reflection scale (0–1), and metre depths bounding the clearer shoreline.
 * @returns {THREE.ShaderMaterial} The specialized material variant.
 */
export function applyWaterTurbidity(variant, turbidity) {
  const { absorption = 12, reflection = 0.2, opaqueDepth = 0.5, clearEdge = 0.05 } = turbidity;
  if (!(absorption > 0) || !(reflection >= 0 && reflection <= 1) || !(clearEdge >= 0 && opaqueDepth > clearEdge))
    throw new RangeError('Turbidity needs positive absorption, reflection in [0, 1], and opaqueDepth greater than clearEdge');
  variant.uniforms.uTurbidity = { value: new THREE.Vector4(absorption, reflection, opaqueDepth, clearEdge) };
  const replace = (pattern, after) => {
    const found = typeof pattern === 'string' ? variant.fragmentShader.includes(pattern) : pattern.test(variant.fragmentShader);
    if (!found) throw new Error(`Water shader no longer contains: ${pattern}`);
    variant.fragmentShader = variant.fragmentShader.replace(pattern, after);
  };
  replace(/uniform\s+vec3\s+uTint\s*;/, 'uniform vec3 uTint;\nuniform vec4 uTurbidity;');
  replace(
    /float\s+opticalPath\s*=\s*waterline\s*\/\s*max\(V\.y,[^;]+;/,
    `float opticalPath = waterline / max(V.y, 0.28);
        #ifndef SEA
        opticalPath *= mix(1.0, uTurbidity.x, smoothstep(uTurbidity.w, uTurbidity.z, waterline));
        #endif
`,
  );
  replace(
    /float\s+fres\s*=\s*WATER_F0\s*\+\s*\(grazingMax\s*-\s*WATER_F0\)\s*\*\s*pow\([^;]+;/,
    'float fres = WATER_F0 + (grazingMax - WATER_F0) * pow(1.0 - NoV, 5.0) * uTurbidity.y;',
  );
  replace(
    /gl_FragColor\s*=\s*vec4\(col,\s*mix\(opacity,[^;]+;/,
    `
#ifndef SEA
        opacity = max(opacity, smoothstep(uTurbidity.w, uTurbidity.z, waterline));
        #endif

        gl_FragColor = vec4(col, mix(opacity, 1.0, max(max(fres, foam * 0.45), rapid)) * edge * riverEdge);`,
  );
  // All four turbidity terms are uniforms, so every turbid water variant shares one compiled program.
  const baseKey = variant.customProgramCacheKey.bind(variant);
  variant.customProgramCacheKey = () => `${baseKey()}:turbid`;
  return variant;
}
