/**
 * The walk of a far crowd, posed once and kept as rows of a texture.
 *
 * ```js
 * const pose = () => {}; // a crowd's own is `crowdPose`
 * const [walk] = bakeCrowdWalks([farCrowdFigure('distant')], { tall: 1 }, pose); // a texture to each far body
 * ```
 *
 * @level place
 * @need far people who walk though nobody works out their steps
 * @module
 */

import * as THREE from 'three';
import { TAU } from '../../math/numbers/scalar.js';
import { CrowdFigure } from '../../motion/crowds/crowd-figure.js';
import { crowdMotion } from '../../motion/crowds/crowd-pose.js';
import { crowdStride } from '../../motion/walking/crowd-stride.js';
import { CROWD_FAR_CYCLE, CROWD_FAR_FRAMES, CROWD_FAR_SIT, CROWD_FAR_SPEEDS, CROWD_FAR_STILL, CROWD_FAR_STILLS } from './crowd-rig.js';
import { CROWD_POSE_WIDTH } from '../../geometry/people/crowd-own.js';
import { bakeCrowdFrame } from './crowd-skinning.js';

/**
 * Bakes all distant/remote gait clips (`CROWD_FAR_SPEEDS`) plus the packed still poses (`CROWD_FAR_STILLS`) into one `THREE.DataTexture`
 * per geometry in `geos`.
 * @param {THREE.BufferGeometry[]} geos Far figure geometries (typically `[distant, remote]`).
 * @param {object} variant Built walker variant (`{ head, lidA, cloak, rig, clear, tall? }`); `tall` is the look's height scale.
 * @param {Function} crowdPose Poser function writing a pose row into a `Float32Array`.
 * @returns {THREE.DataTexture[]}
 */
export function bakeCrowdWalks(geos, variant, crowdPose) {
  const stills = CROWD_FAR_STILL * CROWD_FAR_STILLS.length,
    height = CROWD_FAR_FRAMES * CROWD_FAR_SIT + stills,
    walks = geos.map(geo => ({ geo, vertices: new Float32Array(geo.attributes.position.count * height * 4), k: 0 })),
    bones = new Float32Array(CROWD_POSE_WIDTH * 4);
  const sample = new CrowdFigure({ ph: 0, look: 0, s: 1, stride: 1 }),
    motion = crowdMotion(),
    tall = variant.tall || 1;
  for (const speed of [...CROWD_FAR_SPEEDS, -1]) {
    const sit = speed < 0;
    sample.stride = crowdStride(Math.max(0, speed), tall);
    motion.speed = sit ? 0 : speed;
    for (let f = 0; f < (sit ? stills : CROWD_FAR_FRAMES); f++) {
      const phase = sit ? (f % CROWD_FAR_STILL) / CROWD_FAR_STILL : f / CROWD_FAR_FRAMES;
      motion.focus = sit ? CROWD_FAR_STILLS[Math.floor(f / CROWD_FAR_STILL)] : undefined;
      if (sit) motion.speed = motion.focus === 'cycle' ? CROWD_FAR_CYCLE : 0;
      motion.t = (phase * TAU * 2) / 0.87;
      motion.phase = phase;
      crowdPose(sample, variant, 0, motion, bones);
      for (const walk of walks) bakeCrowdFrame(walk, bones);
    }
  }
  return walks.map(({ geo, vertices }) => {
    const texture = new THREE.DataTexture(vertices, geo.attributes.position.count, height, THREE.RGBAFormat, THREE.FloatType);
    texture.needsUpdate = true;
    return texture;
  });
}
