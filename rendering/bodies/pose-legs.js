/**
 * What a drawn beast has beside the poses of its body (rendering/bodies/pose-table.js): each of its legs goes by itself, at its own place in the cast
 * stride and with its foot where that stands (motion/animals/herd-feet.js), and the whole beast is bent along its way.
 *
 * @level matter
 * @module
 */

import * as THREE from 'three';
import { clamp } from '../../math/numbers/scalar.js';

// An instance's eight whole numbers, two to a leg. The first has the leg's place in the stride in its lower half and how much of that pose it takes in
// the eight bits over that; the other the foot's shift each way, a half to each. The eight bits left in each leg's first are the beast's own: how
// it is bent before its middle and behind it, twelve bits each, and how far its legs go by themselves.
const WORDS = 8,
  HALF = 32767.5,
  REACH = 2, // units of its skeleton, the furthest a foot can be from its pose's
  BENT = 1; // radians for each unit, the most it can be bent

/** The names of what is a posed beast's own in a geometry. */
export const LEG_ATTRIBUTES = Object.freeze(['poseLegsA', 'poseLegsB']);

/** Goes before the vertex shader's text, after what reads the table. */
export const legDeclarations = /* glsl */ `
uniform int strideFirst, strideCount, legNotes;
uniform float legHigh;
attribute uvec4 poseLegsA, poseLegsB;
void addLegPose(const int pose, const float share, inout vec3 place, inout vec3 facing) {
  vec4 at = vec4(0.0);
  vec3 way = vec3(0.0);
  readPose(pose, share, at, way);
  place += at.xyz;
  facing += way;
}
void goByLeg(inout vec3 place, inout vec3 facing) {
  int point = legNotes * poseVertices + gl_VertexID, wide = textureSize(poseTable, 0).x;
  uint leg = texelFetch(poseTable, ivec2(point % wide, point / wide), 0).x;
  float own = float(leg >> 2) / 255.0 * float(poseLegsB.z >> 24) / 255.0;
  if (own <= 0.0) return;
  uvec4 pair = (leg & 2u) == 0u ? poseLegsA : poseLegsB;
  uvec2 word = (leg & 1u) == 0u ? pair.xy : pair.zw;
  float at = float(word.x & 65535u) / 65536.0 * float(strideCount), share = float((word.x >> 16) & 255u) / 255.0, u = fract(at);
  int k = int(at);
  vec3 legPlace = vec3(0.0), legFacing = vec3(0.0);
  if (share > 0.0) {
    // the same curve through four moments as the body's stride goes on
    addLegPose(strideFirst + (k + strideCount - 1) % strideCount, share * 0.5 * u * (u * (2.0 - u) - 1.0), legPlace, legFacing);
    addLegPose(strideFirst + k % strideCount, share * 0.5 * (u * u * (3.0 * u - 5.0) + 2.0), legPlace, legFacing);
    float v = 1.0 - u;
    addLegPose(strideFirst + (k + 1) % strideCount, share * 0.5 * (v * v * (3.0 * v - 5.0) + 2.0), legPlace, legFacing);
    addLegPose(strideFirst + (k + 2) % strideCount, share * 0.5 * v * (v * (2.0 - v) - 1.0), legPlace, legFacing);
  }
  if (share < 1.0) addLegPose(0, 1.0 - share, legPlace, legFacing);
  legPlace = poseLow + legPlace * (poseSpan / 16383.0);
  vec2 off = (vec2(word.y & 65535u, word.y >> 16) / ${HALF.toFixed(1)} - 1.0) * ${REACH.toFixed(1)};
  legPlace.xz += off * smoothstep(0.8 * legHigh, 0.2 * legHigh, legPlace.y);
  place = mix(place, legPlace, own);
  facing = mix(normalize(facing), normalize(legFacing), own);
}
void bendAlong(inout vec3 place, inout vec3 facing) {
  uint low = poseLegsA.x >> 24, middle = poseLegsA.z >> 24, high = poseLegsB.x >> 24;
  uint bend = place.z > 0.0 ? low | ((middle & 15u) << 8) : (middle >> 4) | (high << 4);
  float turn = place.z * (float(bend) - 2048.0) / 2047.0 * ${BENT.toFixed(1)};
  float c = cos(turn), s = sin(turn), z = place.z, x = place.x;
  place.x = 0.5 * z * turn * (1.0 - turn * turn / 12.0) + x * c;
  place.z = z * (1.0 - turn * turn / 6.0) - x * s;
  facing.xz = vec2(facing.x * c + facing.z * s, facing.z * c - facing.x * s);
}
`;

/** Goes after the body's mix is read, into \`position\` and \`normal\`. */
export const legsOverBody = /* glsl */ `
  goByLeg(position, normal);
  bendAlong(position, normal);
`;

/**
 * @param {{ walk: [number, number], poses: number, high: number }} stride The rows of the cast stride in the table, how many poses that has,
 *   and the leg's length.
 * @returns {object} The uniforms the shader's text reads.
 */
export const legUniforms = ({ walk, poses, high }) => ({
  legNotes: { value: poses },
  strideFirst: { value: walk[0] },
  strideCount: { value: walk[1] },
  legHigh: { value: high },
});

/** The numbers of many beasts' legs, on the card. */
export class LegInstances {
  /**
   * @param {THREE.BufferGeometry} geometry Given the attributes.
   * @param {number} room Instances it can hold.
   */
  constructor(geometry, room) {
    this.words = new THREE.InstancedInterleavedBuffer(new Uint32Array(room * WORDS), WORDS).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('poseLegsA', new THREE.InterleavedBufferAttribute(this.words, 4, 0));
    geometry.setAttribute('poseLegsB', new THREE.InterleavedBufferAttribute(this.words, 4, 4));
  }

  /**
   * Writes one beast's.
   * @param {number} slot Which instance.
   * @param {object} step Its step (`stepOn` of motion/herds/herd-step.js).
   */
  set(slot, step) {
    const { feet, own } = step,
      { array } = this.words,
      fore = twelveBits(step.fore),
      aft = twelveBits(step.aft);
    let at = slot * WORDS;
    for (let k = 0; k < 4; k++) {
      const { pose, share, offX, offZ } = feet.legs[k],
        spare = k === 0 ? fore & 255 : k === 1 ? (fore >> 8) | ((aft & 15) << 4) : k === 2 ? aft >> 4 : Math.round(clamp(own, 0, 1) * 255);
      array[at++] = Math.floor((pose - Math.floor(pose)) * 65536) | (Math.round(clamp(share, 0, 1) * 255) << 16) | (spare << 24);
      array[at++] = sixteenBits(offX) | (sixteenBits(offZ) << 16);
    }
  }

  /**
   * Sends the card the first so many.
   * @param {number} count
   */
  send(count) {
    this.words.clearUpdateRanges();
    this.words.addUpdateRange(0, count * WORDS);
    this.words.needsUpdate = true;
  }
}

const sixteenBits = off => Math.round((clamp(off / REACH, -1, 1) + 1) * HALF),
  twelveBits = bend => Math.round(clamp(bend / BENT, -1, 1) * 2047) + 2048;
