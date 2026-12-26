/**
 * A painted surface that stands in a room's baked light: metal, iron, hide, whatever is no wall. Damp things give the lamps back when they are seen
 * aslant; the baked light has no direction of its own, so their sheen goes by the eye, stronger on what lies level, as water does.
 *
 * ```js
 * import { createInteriorLightUniforms } from 'roamwright/rendering/light/interior-bake.js';
 * import { createRoomPaint } from 'roamwright/rendering/materials/room-paint.js';
 *
 * const light = createInteriorLightUniforms();
 * const bronze = createRoomPaint(light, { rough: 0.36, metal: 0.12, damp: 0.35 });
 * const curtain = createRoomPaint(light, { rough: 0.82, both: true });
 * ```
 *
 * @level part
 * @need metal, hide or wet stone in a cellar, a cave or a hall, lit by its lamps
 * @module
 */
import { DoubleSide, FrontSide, MeshStandardMaterial } from 'three';
import { patchInteriorMaterial } from '../light/interior-bake.js';

const sheen = share => /* glsl */ `
{
  float wetOpen = vInteriorSky.x < 0.01 ? 1.0 : vInteriorSky.x,
    wetAslant = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 4.0),
    wetLower = 0.5 + 0.5 * clamp(normal.y, 0.0, 1.0);
  reflectedLight.indirectSpecular += vInteriorLamp * uLampGlow * ${share.toFixed(3)} * (0.03 + wetAslant) * wetLower * wetOpen;
}`;

/**
 * Makes one, its colours read at its corners.
 *
 * @param {object} uniforms The room's light (`createInteriorLightUniforms`).
 * @param {object} [options]
 * @param {number} [options.rough=0.8] 1 gives nothing of a light back.
 * @param {number} [options.metal=0] 1 is bare metal.
 * @param {number} [options.damp=0] How much of the lamps' light it gives back aslant, 0 to 1.
 * @param {boolean} [options.both=false] Seen from both sides, as a hide or a sheet is.
 * @returns {MeshStandardMaterial}
 */
export function createRoomPaint(uniforms, { rough = 0.8, metal = 0, damp = 0, both = false } = {}) {
  const made = patchInteriorMaterial(
    new MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, side: both ? DoubleSide : FrontSide }),
    uniforms,
    { cacheKey: `room-paint-${damp}` },
  );
  if (!damp) return made;
  const compile = made.onBeforeCompile,
    beside = '#include <aomap_fragment>'; // beside the baked light, by the include they share: a build compacts the lines themselves
  made.onBeforeCompile = (shader, renderer) => {
    compile.call(made, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(beside, `${beside}\n${sheen(damp)}`);
  };
  return made;
}
