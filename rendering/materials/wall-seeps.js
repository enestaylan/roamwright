/**
 * Water that runs down a cliff or a quarried face over a lake: it follows channels in the stone, wets it, and leaves pale fluted flowstone
 * where it has run for long. Laid over a surface material that lies on three planes (`createSurfaceMaterialFactory`, `kind: 'tri'`).
 *
 * ```js
 * import { createSurfaceMaterialFactory } from 'roamwright/rendering/materials/surface-material.js';
 * import { seepingWall } from 'roamwright/rendering/materials/wall-seeps.js';
 *
 * const { surfaceMaterial } = createSurfaceMaterialFactory(),
 *   stone = seepingWall(surfaceMaterial({ kind: 'tri', vc: true }), { bank: { x: 40, z: -120, half: 60, level: 3 }, time: { value: 0 } });
 * ```
 *
 * @level part
 * @need a cliff over a lake, wet where water runs down it, with pale flowstone in its channels
 * @module
 */
import { Vector4 } from 'three';
import { glslVec3 } from '../gpu/glsl-literal.js';

/** How the water runs unless told otherwise. */
export const WALL_SEEPS = Object.freeze({
  /** From where to where, in shares of the bank's half length, it thins out to either side. */
  ends: Object.freeze([0.58, 0.91]),
  /** From where to where along z it ends, metres in front of the bank's line: what faces further shores is dry. */
  front: Object.freeze([-2, 14]),
  /** The flowstone's colour, linear, over the brightness of the stone under it. */
  flowstone: Object.freeze([1.277, 1.254, 1.06]),
  /** How rough the stone is where a film of water lies on it. */
  wet: 0.18,
});

const metres = value => Number(value).toFixed(4);
const between = ([from, to], value) => `smoothstep(${metres(from)}, ${metres(to)}, ${value})`;

const seepsGLSL = ({ ends, front, flowstone, wet }) => `/* glsl */
#include <roughnessmap_fragment>
        vec2 bank = vCW - uSeepBank.xy;
        float seepFace = (1.0 - ${between(ends, 'abs(bank.x) / uSeepBank.z')}) *
          (1.0 - ${between(front, 'bank.y')}) * smoothstep(0.1, 0.68, normalize(vLN).z);
        if (seepFace > 0.0) {
          float h = vL.y - uSeepBank.w;
          float flutes = bank.x + 0.55 * sin(h * 0.25 + bank.x * 0.2) + 0.82 * sin(bank.x * 0.62 + h * 0.09);
          float channels = 0.49 + 0.27 * sin(flutes * 1.2) + 0.15 * sin(flutes * 3.0) + 0.08 * sin(flutes * 6.3);
          float fine = 1.0 - smoothstep(0.15, 0.65, fwidth(flutes));
          float bands = 0.62 + 0.25 * sin(bank.x * 0.17 + h * 0.026) + 0.12 * sin(bank.x * 0.47 - h * 0.061);
          float film = seepFace * smoothstep(0.15, 0.77, bands);
          float calcite = film * (0.46 + 0.49 * mix(0.49, channels, fine));
          float light = dot(diffuseColor.rgb, vec3(0.28, 0.57, 0.15));
          diffuseColor.rgb = mix(diffuseColor.rgb, ${glslVec3(flowstone)} * light, calcite);
          diffuseColor.rgb *= 1.0 - 0.22 * film * fine * smoothstep(0.65, 0.95, channels);
          roughnessFactor = mix(roughnessFactor, ${metres(wet)}, film);
          float filmDetail = 1.0 - smoothstep(0.06, 0.23, fwidth(h));
          gH += film * fine * (0.14 * channels + 0.012 * filmDetail * sin(h * 14.0 + uSeepTime * 2.0 + flutes));
        }`;

/**
 * Lets water run down the faces of `material` that look towards +z over a bank.
 * @param {import('three').Material} material A surface material on three planes; it is changed, and given back.
 * @param {object} told
 * @param {{ x: number, z: number, half: number, level: number }} told.bank The middle of the bank's line, half its length along x, and the
 *   water's height, metres of the world.
 * @param {{ value: number }} told.time The uniform of the world's seconds: the film on the stone ripples as it runs.
 * @param {Partial<typeof WALL_SEEPS>} [told.look] Changes to {@link WALL_SEEPS}.
 * @returns {import('three').Material} The same material.
 */
export function seepingWall(material, { bank, time, look = {} }) {
  const lay = material.onBeforeCompile,
    key = material.customProgramCacheKey(),
    glsl = seepsGLSL({ ...WALL_SEEPS, ...look });
  material.onBeforeCompile = (shader, renderer) => {
    lay.call(material, shader, renderer);
    shader.uniforms.uSeepBank = { value: new Vector4(bank.x, bank.z, bank.half, bank.level) };
    shader.uniforms.uSeepTime = time;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uSeepBank; uniform float uSeepTime;')
      .replace('#include <roughnessmap_fragment>', glsl);
  };
  material.customProgramCacheKey = () => `${key}:wall-seeps:${JSON.stringify(look)}`;
  return material;
}
