/**
 * A bird of prey that hunts across a picture once: it leaves its perch on a few beats, glides down without a sound, strikes with its feet before it, and
 * climbs away with what it caught.
 *
 * ```js
 * import { MeshLambertMaterial } from 'three';
 * import { createHuntingBird } from 'roamwright/rendering/animals/hunting-bird.js';
 *
 * const material = new MeshLambertMaterial({ vertexColors: true }); // or the world's own for figures (createFigureMaterial)
 * const { group, update } = createHuntingBird({ kind: 'owl', material, far: 24 });
 * scene.add(group);
 * update(3.4); // seconds since it left; it goes along +z
 * ```
 *
 * @level whole
 * @need an owl or a hawk that stoops on a mouse and carries it off
 * @module
 */
import { Group } from 'three';
import { GeometryBuilder } from '../../geometry/builder/builder.js';
import { ragBeast } from '../../geometry/props/toy-parts.js';
import { flapPose, glidePose, landPose, mixPoses } from '../../motion/animals/bird-gaits.js';
import { LEG, POSE, poseBird } from '../../motion/animals/bird-pose.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { createBirdFigure } from './bird-figure.js';

const SETS_OFF = 0.1, // shares of the way: until then it beats its wings,
  BRAKES = 0.09, // so long before the strike it throws them up and its feet forward,
  STRETCH = 0.62, // which is as far into a landing (`landPose`) as it goes,
  GONE = 0.96; // and here it is as high as it climbs

/**
 * Makes one, over the place its way begins.
 *
 * @param {object} options
 * @param {string | object} [options.kind='owl'] What bird: a name of bird-kinds.js or bird-breeds.js, a world's own, or a row like one.
 * @param {object} [options.look] Its own colours over its kind's.
 * @param {number} [options.height] How tall it stands, metres; its kind's own height if not given.
 * @param {import('three').Material} options.material A material for figures, that reads the corners' colours.
 * @param {number} [options.far=19] How far it flies, metres along +z.
 * @param {number} [options.seconds=7.2] And how long that takes it.
 * @param {number} [options.strike=0.52] Where on its way it strikes, a share.
 * @param {{ start?: number, glide?: number, low?: number, end?: number }} [options.heights] Of its shoulders over the ground, metres: as it leaves (2.25), as it glides
 *   (1.9), as it strikes (a little over its own legs' length), as it goes (5.7).
 * @param {number} [options.weaves=0.35] How far it swings to either side of its way, metres.
 * @param {number} [options.beats=2.4] Wingbeats a second.
 * @param {object | false} [options.prey] What it catches, as the part `ragBeast` takes it; a mouse if not said, false for nothing.
 * @returns {{ group: Group, update: (seconds: number) => void, gone: (seconds: number) => boolean }} The bird, what puts it where it is so long after it left, and
 *   whether it is out of the picture by then.
 */
export function createHuntingBird({
  kind = 'owl',
  look,
  height,
  material,
  far = 19,
  seconds: lasts = 7.2,
  strike = 0.52,
  heights = {},
  weaves = 0.35,
  beats = 2.4,
  prey = { long: 0.09, tail: 1.1, ears: 0.14, cord: false, rag: 0x8a7a66, fur: 0x564636 },
}) {
  const figure = createBirdFigure({ kind, look, height, material }),
    { frame, skeleton, size } = figure.bird,
    group = new Group(),
    pose = new Float32Array(POSE.count),
    other = new Float32Array(POSE.count),
    { start = 2.25, glide = 1.9, low = frame.stands.y * size * 1.35, end = 5.7 } = heights,
    caught = new Group();
  figure.group.position.y = 0;
  group.add(figure.group);
  if (prey) {
    const builder = new GeometryBuilder();
    ragBeast(builder, prey);
    builder.mesh(material, caught, true);
    group.add(caught);
  }
  function update(seconds) {
    const u = clamp(seconds / lasts, 0, 1),
      drop = sstep(strike - 0.2, strike, u),
      climb = sstep(strike, GONE, u),
      phase = (((seconds * beats) % 1) + 1) % 1,
      brakes = sstep(strike - BRAKES, strike, u),
      laden = sstep(strike, strike + 0.05, u);
    // beating, then on held wings, then braking feet first, then beating again with its catch under it
    flapPose(frame, pose, phase);
    if (u < strike) {
      glidePose(frame, other, 0.55 - 0.4 * drop * (1 - brakes));
      mixPoses(pose, other, sstep(SETS_OFF * 0.4, SETS_OFF, u), pose);
      if (brakes) mixPoses(pose, landPose(frame, other, brakes * STRETCH), brakes, pose);
    } else {
      landPose(frame, other, STRETCH);
      mixPoses(other, pose, laden, pose);
      for (let side = 0; side < 2; side++) {
        const at = POSE.leg + side * LEG.count;
        pose[at + LEG.y] = lerp(pose[at + LEG.y], -frame.stands.y * 0.72, laden);
        pose[at + LEG.z] = lerp(pose[at + LEG.z], frame.stands.foot[2] - frame.kind.tarsus * 0.5, laden);
        pose[at + LEG.pitch] = lerp(pose[at + LEG.pitch], -0.5, laden);
        pose[at + LEG.curl] = laden;
      }
    }
    poseBird(frame, pose, skeleton.matrices);
    skeleton.sent();
    const x = weaves * Math.sin(u * 5),
      y = lerp(start, glide, sstep(0, 0.25, u)) + (low - glide) * drop + (end - low) * climb;
    group.visible = u < 1;
    group.position.set(x, y, far * u);
    group.rotation.set(
      0.34 * (drop - climb) * (1 - climb) * (1 - brakes),
      Math.atan2(weaves * 5 * Math.cos(u * 5), far),
      0.12 * Math.sin(u * 7),
    );
    if (prey) {
      caught.visible = u > strike;
      caught.position.set(0, (pose[POSE.leg + LEG.y] - 0.02) * size, (pose[POSE.leg + LEG.z] - 0.03) * size);
      caught.rotation.x = 0.5;
    }
  }
  update(0);
  return { group, update, gone: seconds => seconds >= lasts };
}
