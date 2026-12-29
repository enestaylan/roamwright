/**
 * The part of a crowd's vertex shaders that makes each one their own: the one resting body of a look, bent by the person's last texel
 * (geometry/people/crowd-own.js) into their face and girth, without what others of the look wear, and in their second colour.
 *
 * @level place
 * @module
 */

import { MIDDLE, OWN_AT } from '../../geometry/people/crowd-own.js';
import { PAINTED_SKIN, PAINT_AT } from '../../geometry/people/crowd-weld.js';
import { TAG_STEPS } from '../../geometry/bodies/garment-tags.js';
import { HAIR_FAR, HAIR_THIN } from '../../geometry/people/hair-tags.js';
import { ARM_L, ARM_R, FOREARM, FORE_L, FORE_R, HAND_L, HAND_R, HEAD, SHOULDERS, UPPER_ARM } from '../../geometry/bodies/figure-bones.js';

const SHOWN = `((int(aPalette) >> ${PAINT_AT}) & 255)`, // how much of their skin shows under paint, or how short their hair is, of 255
  SECOND = 4, // the palette's slot of the second colour (crowd-weld.js)
  ELBOW_AT = SHOULDERS - UPPER_ARM, // metres from the ground, of the resting body
  FULL_HAIR = Math.round(HAIR_FAR * TAG_STEPS), // a point's tag as a crowd carries it, in whole steps
  NO_HAIR = Math.round(HAIR_THIN * TAG_STEPS),
  SKIN_SHADE = 0.7, // the skin at the root of the hair lies in its shadow
  SKIN_LIT = '1.0', // and in none where the hair has run out
  CUFF_AT = ELBOW_AT - FOREARM + 0.02; // the skin above a wrist, where an arm has come back to the hand that ends it, which no breadth moves

/**
 * Declares `crowdSlot()`, the palette's slot of a point; `crowdShort()`, how short its hair is; `crowdWorn()`, whether this person wears it; and `crowdDye(vec3)`, its colour. Needs
 * `aPalette`, `crowdTexel` and `uCrowdPose` (crowd-skinning.js).
 * @param {number} paletteOffset Where a person's colours start in its row.
 * @param {boolean} [softHairline=false] Whether the skin is lighter the less hair is over it, up to its own colour where that has run out; else it is as dark as
 *   under full hair until there, and an edge is seen.
 * @returns {string}
 */
export const ownColours = (paletteOffset, softHairline = false) => `/* glsl */
    vec4 crowdOwn() { return texelFetch(uCrowdPose, crowdTexel(${paletteOffset + OWN_AT / 4}, int(aCrowdRows.y)), 0); }
    int crowdSlot() { return int(aPalette) & 7; }
    float crowdShort() { return crowdSlot() == ${PAINTED_SKIN} ? 0.0 : float(${SHOWN}) / 255.0; }
    // the choices of a look in which a point is not seen: four bits to each group (crowd-either.js)
    bool crowdWorn() {
      int hidden = (int(aPalette) >> 3) & 4095;
      if (hidden == 0) return true;
      int choices = int(crowdOwn().w);
      ivec3 at = ivec3(choices & 3, 4 + ((choices >> 2) & 3), 8 + ((choices >> 4) & 3));
      return ((hidden >> at.x | hidden >> at.y | hidden >> at.z) & 1) == 0;
    }
    vec3 crowdDye(vec3 colour) {
      int slot = crowdSlot();
      if (slot == ${SECOND}) {
        int own = int(crowdOwn().z);
        vec3 root = vec3(own & 255, (own >> 8) & 255, own >> 16) / 255.0;
        colour *= root * root;
      } else if (slot == ${PAINTED_SKIN})
        colour += float(${SHOWN}) / 255.0 * texelFetch(uCrowdPose, crowdTexel(${paletteOffset} + 1, int(aCrowdRows.y)), 0).rgb;
      else if (slot > 0) colour *= texelFetch(uCrowdPose, crowdTexel(${paletteOffset} + slot - 1, int(aCrowdRows.y)), 0).rgb;
      return colour;
    }
    // hair that thins out shows the skin it grows from
    vec3 crowdThinned(vec3 colour, float tag) {
      if (crowdSlot() != 3 || tag <= ${FULL_HAIR}.0 || tag > ${NO_HAIR}.0) return colour;
      float bare = (tag - ${FULL_HAIR}.0) / ${NO_HAIR - FULL_HAIR}.0;
      vec3 skin = ${softHairline ? `mix(${SKIN_SHADE}, ${SKIN_LIT}, bare)` : SKIN_SHADE} * texelFetch(uCrowdPose, crowdTexel(${paletteOffset} + 1, int(aCrowdRows.y)), 0).rgb;
      return mix(colour, skin, bare);
    }
    // road dust and wear, from the hem up
    vec3 crowdDust(vec3 colour, float height) {
      int slot = crowdSlot();
      if (slot == 2 || slot == 3 || slot == ${PAINTED_SKIN}) return colour;
      float wear = float((int(crowdOwn().w) >> 6) & 15) / 15.0 * smoothstep(0.75, 0.04, height);
      return mix(colour, vec3(0.115, 0.087, 0.06) * (0.55 + dot(colour, vec3(1.1))), 0.6 * wear);
    }`;

const shareOf = bones => `(${bones.map(bone => `step(abs(aJoints.x - ${bone}.0), 0.5)`).join(' + ')}) * aWeight +
        (${bones.map(bone => `step(abs(aJoints.y - ${bone}.0), 0.5)`).join(' + ')}) * (1.0 - aWeight)`;

/**
 * Declares `ownBody(vec3)`: a point of the resting body, metres, where this person has it. Everything on the head or about the trunk moves as
 * the flesh under it does, so that nothing worn comes to lie inside. Needs `ownColours`, `aJoints` and `aWeight`.
 */
export const OWN_BODY = `/* glsl */
    vec4 crowdSix(float bits) { int n = int(bits); return vec4(n & 63, (n >> 6) & 63, (n >> 12) & 63, (n >> 18) & 63) / ${MIDDLE}.0 - 1.0; }
    float bump(vec3 at, vec3 middle, vec3 reach) { vec3 d = (at - middle) / reach; return exp(-dot(d, d)); }
    vec3 ownBody(vec3 at) {
      vec4 own = crowdOwn(), face = crowdSix(own.x), more = crowdSix(own.y);
      float girth = more.z, head = ${shareOf([HEAD])}, side = sign(at.x);
      if (head > 0.0) {
        // the face: metres from the ground, the eyes at 1.665, the chin at 1.55, the nose's tip at 1.632 and 0.11 out
        vec3 made = at;
        float front = smoothstep(-0.03, 0.05, at.z), low = min(1.665 - at.y, 0.12);
        at.x *= 1.0 + 0.055 * face.x + front * (0.11 * face.z * smoothstep(1.635, 1.565, made.y) + 0.06 * girth * bump(made, vec3(side * 0.05, 1.605, 0.06), vec3(0.04)));
        at.y -= 0.11 * face.y * (low > 0.0 ? low : 0.45 * low);
        float nose = bump(made, vec3(0.0, 1.634, 0.112), vec3(0.02, 0.03, 0.026));
        at.x *= 1.0 + 0.28 * more.x * nose;
        at.z += 0.0075 * face.w * nose + 0.004 * more.y * bump(made, vec3(side * 0.026, 1.684, 0.085), vec3(0.03, 0.014, 0.03)) +
          0.006 * face.z * bump(made, vec3(0.0, 1.56, 0.085), vec3(0.03, 0.025, 0.04));
        if (crowdSlot() == 3) {
          float full = 0.09 * more.w * smoothstep(0.075, 0.035, made.z) * smoothstep(1.5, 1.6, made.y);
          at += (at - vec3(0.0, 1.69, 0.0)) * full;
        }
        at = mix(made, at, head);
      }
      float arm = ${shareOf([ARM_L, ARM_R])}, fore = ${shareOf([FORE_L, FORE_R])}, hand = ${shareOf([HAND_L, HAND_R])},
        trunk = max(0.0, 1.0 - head - arm - fore - hand),
        broad = 0.011 * girth + float((int(own.w) >> 10) & 63) / ${MIDDLE}.0 * 0.013 - 0.013;
      at.x += side * broad * (arm + 0.5 * fore * smoothstep(${CUFF_AT.toFixed(3)}, ${ELBOW_AT.toFixed(3)}, at.y));
      if (trunk > 0.0) {
        float belly = (at.y - 1.07) / 0.17, hips = (at.y - 0.88) / 0.16, chest = (at.y - 1.34) / 0.13;
        belly = exp(-belly * belly); hips = exp(-hips * hips); chest = exp(-chest * chest);
        float legs = smoothstep(0.4, 0.75, at.y) * smoothstep(0.95, 0.75, at.y);
        at.x += trunk * at.x * girth * (0.09 * belly + 0.06 * hips + 0.02 * chest + 0.05 * legs) + trunk * side * broad * chest * min(1.0, abs(at.x) / 0.16);
        at.z += trunk * at.z * girth * ((at.z > 0.0 ? 0.2 : 0.07) * belly + 0.08 * hips + 0.08 * chest + 0.05 * legs);
      }
      return at;
    }`;
