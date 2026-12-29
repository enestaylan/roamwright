/**
 * What a crowd's shaders do for its near heads (crowd-heads.js): a body whose own plain head is stood in for draws that head in under
 * the near one, and a near head comes in grain by grain. Which body it is and how far that has gone lie in the spare fourth numbers
 * of the colours that end its row of the pose texture (crowd-skinning.js).
 *
 * @level place
 * @module
 */

import { PAINTED_SKIN } from '../../geometry/people/crowd-weld.js';
import { TAG_STEPS } from '../../geometry/bodies/garment-tags.js';
import { HAIR_FAR, HAIR_THIN } from '../../geometry/people/hair-tags.js';
import { HAND_L, HAND_R, HEAD, SHOULDERS } from '../../geometry/bodies/figure-bones.js';

const DRAWN_IN = [0.35, 1], // the parts of a near head's coming in over which the plain one is drawn in
  UNDER = [0.12, -0.03], // where to: metres above the height it is cut off at, and behind the middle of the neck
  SKIN = 2, // the slots of the palette that are the person's own (crowd-weld.js)
  HAIR = 3,
  SKINS = `(slot == ${SKIN} || slot == ${PAINTED_SKIN})`,
  // hair of one colour, which has no slot of the palette, is known by its tag; it goes in with the skin, or what lies between the two is drawn out long
  OWN_HAIR = `(slot == 0 && aJoints.x == ${HEAD}.0 && aTag > ${(HAIR_FAR * TAG_STEPS - 0.5).toFixed(2)} && aTag < ${(HAIR_THIN * TAG_STEPS + 0.5).toFixed(2)})`,
  HANDS = [HAND_L - 0.5, HAND_R + 0.5], // the bones of the two hands
  IN_ARM = SHOULDERS - 0.6; // the height within an arm to which a hand is drawn in, metres

/**
 * The number that tells a crowd's body both from what height its plain head is stood in for, and how far out the arms hang whose plain hands are.
 * @param {number} from Metres, told to the millimetre.
 * @param {number} [arms=0] Metres, less than 1; 0 where the hands stay.
 * @returns {number}
 */
export const headAndArms = (from, arms = 0) => Math.round(from * 1000) + arms;

/**
 * Draws the plain head of a crowd's body, and its plain hands, in where a near one stands in for it. Used after `applyCrowdSkinning`.
 * @param {object} shader The shader being built.
 * @param {object} options
 * @param {number} options.paletteOffset Where a person's colours start in its row.
 */
export function drawHeadsIn(shader, { paletteOffset }) {
  // told of before all else and written after it: a build may squeeze what lies between, so nothing in there is looked for but the point
  // (a pass that draws depth alone asks for the tag here: hair left standing in it alone would hide the strands of the near head)
  const tag = shader.vertexShader.includes('attribute float aTag') ? '' : '\nattribute float aTag;',
    vertex = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvec3 ownHead(vec3 at);' + tag)
      .replaceAll(/ownBody\(\s*position\s*\)/g, 'ownBody(ownHead(position))');
  const hair = `(slot == ${HAIR} || ${OWN_HAIR})`;
  const drawnIn = `/* glsl */
    vec3 ownHead(vec3 at) {
      int slot = crowdSlot();
      if (!${SKINS} && !${hair}) return at;
      int row = int(aCrowdRows.x);
      float told = texelFetch(uCrowdPose, crowdTexel(${paletteOffset + 1}, row), 0).a, from = floor(told) * 0.001, arms = fract(told);
      if (from == 0.0) return at;
      if (${SKINS} && aJoints.x > ${HANDS[0]} && aJoints.x < ${HANDS[1]})
        return arms == 0.0 ? at : mix(at, vec3(sign(at.x) * arms, ${IN_ARM.toFixed(3)}, 0.0), smoothstep(${DRAWN_IN.map(v => v.toFixed(2)).join(', ')}, texelFetch(uCrowdPose, crowdTexel(${paletteOffset}, row), 0).a));
      if ((${SKINS} && (at.y < from || abs(at.x) > texelFetch(uCrowdPose, crowdTexel(${paletteOffset + 2}, row), 0).a))) return at;
      float come = texelFetch(uCrowdPose, crowdTexel(${paletteOffset}, row), 0).a;
      return mix(at, vec3(0.0, from + ${UNDER[0].toFixed(3)}, ${UNDER[1].toFixed(3)}), smoothstep(${DRAWN_IN.map(v => v.toFixed(2)).join(', ')}, come));
    }`;
  shader.vertexShader = `${vertex}\n${drawnIn}`;
}

/**
 * Lets a near head's material come in grain by grain.
 * @param {import('three').Material} material It is patched, and gets `userData.uCome`: how far it has come in, 0 to 1.
 * @returns {import('three').Material} `material`.
 */
export function comesIn(material) {
  const compile = material.onBeforeCompile,
    key = material.customProgramCacheKey,
    uCome = { value: 0 };
  material.userData.uCome = uCome;
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    shader.uniforms.uCome = uCome;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uCome;').replace(
      '#include <clipping_planes_fragment>',
      `/* glsl */\n#include <clipping_planes_fragment>
        if (uCome < 1.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= uCome) discard;`,
    );
  };
  material.customProgramCacheKey = () => key.call(material) + ':comes-in';
  return material;
}
