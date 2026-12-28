/**
 * The material of what is barely there: a hill or a town seen through another world's air, a ghost of a house. It is lit as things are, takes the
 * builders' colors, lets what is behind it through, and thins away towards its foot, so that it stands on nothing.
 *
 * ```js
 * import { createFaintMaterial } from 'roamwright/rendering/materials/faint-material.js';
 *
 * const ghost = createFaintMaterial({ opacity: 0.12, foot: 0, whole: 20 });
 * ```
 *
 * @level part
 * @need something seen through mist or magic, half there
 * @module
 */
import { DoubleSide, MeshStandardMaterial } from 'three';

/**
 * Makes one.
 * @param {object} [o]
 * @param {number} [o.opacity=0.1] How much of one surface is there, 0 to 1. Where several lie one behind another there is more.
 * @param {number} [o.foot=0] The height at which there is nothing of it, metres.
 * @param {number} [o.whole=0] The height from which it is as much there as it gets. Not over `foot`: it does not thin away.
 * @param {boolean} [o.both=false] Seen from both sides, as rags and veils are.
 * @returns {MeshStandardMaterial} It writes no depth, so that nothing behind it is lost.
 */
export function createFaintMaterial({ opacity = 0.1, foot = 0, whole = 0, both = false } = {}) {
  const material = new MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, opacity, roughness: 1 });
  if (both) material.side = DoubleSide;
  if (whole <= foot) return material;
  material.onBeforeCompile = shader => {
    shader.uniforms.faintFrom = { value: [foot, whole] };
    shader.vertexShader = `varying float vFaintUp;\n${shader.vertexShader}`.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nvFaintUp = (modelMatrix * vec4(transformed, 1.0)).y;',
    );
    shader.fragmentShader = `uniform vec2 faintFrom;\nvarying float vFaintUp;\n${shader.fragmentShader}`.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.a *= smoothstep(faintFrom.x, faintFrom.y, vFaintUp);',
    );
  };
  material.customProgramCacheKey = () => 'faint';
  return material;
}
