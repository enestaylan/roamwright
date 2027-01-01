/**
 * A string section and its conductor, moving to the same pulse. The bow is laid in the chest frame, like the fiddle, so both go with the breath.
 * Solve the arm at intervals along the hair just once for a pair of shoulders. Between them it follows the stroke continuously.
 *
 * ```js
 * import { ensembleStrength } from 'roamwright/motion/people/ensemble-playing.js';
 * const playing = ensembleStrength(12); // 0 in the pause between movements, 1 at full stroke
 * ```
 *
 * @level part
 * @need seated violinists and a conductor giving the beat with a baton
 * @module
 */
import { Vector3 } from 'three';
import { CHEST_AT, SHOULDERS } from '../../geometry/bodies/figure-bones.js';
import { TAU, lerp, sstep } from '../../math/numbers/scalar.js';
import { reachTo } from './arm-to-place.js';
import { createFiddlePlaying } from './fiddle-playing.js';
import { GRASPS } from './pastime-grasps.js';

const BEAT = 0.62, // seconds
  PHRASE = 4 * BEAT,
  PLAY = 32 * PHRASE,
  REST = 6 * PHRASE,
  INTERVALS = 6,
  BEGIN = [-0.75, 0, 0.32, -1.7, 0, 0, 0];

/**
 * How far the bows and baton move, from still to full stroke. Use the same clock for listeners.
 * @param {number} t Elapsed seconds.
 * @returns {number} Strength from 0 to 1.
 */
export function ensembleStrength(t) {
  const time = t % (PLAY + REST);
  return sstep(0, PHRASE, time) * sstep(PLAY, PLAY - PHRASE, time);
}

// Column-major like the bones, with the shoulder's height measured from the chest joint.
function onChest(matrix) {
  const result = matrix.elements.filter((_, i) => i % 4 !== 3);
  result[10] -= CHEST_AT;
  return result;
}

/** Arm rows and held parts for one rig, in the frame used by poseHands.
 * @param {import('../../geometry/bodies/skeleton.js').Body} body The player's body.
 * @returns {object} The instrument, bow and their arm positions.
 */
export function violinRows(body) {
  const side = body.right.side,
    breadth = Math.abs(body.right.upper.position.x || body.right.at[0]),
    player = createFiddlePlaying({ drawn: [0.17, 0.49], reach: 0.4265, sway: 0 }),
    shoulders = { left: -side, high: SHOULDERS, share: 0 },
    axis = new Vector3(),
    rows = [];
  for (let i = 0; i <= INTERVALS; i++) {
    shoulders.share = i / INTERVALS;
    player.set(0, shoulders);
    rows.push(
      reachTo(
        {
          side,
          breadth,
          thick: GRASPS.bow.round,
          at: player.bowHand.toArray(),
          along: axis.setFromMatrixColumn(player.bow, 2).toArray(),
          out: [0, 1, 0],
          ease: 0.008,
        },
        rows[i - 1] ?? BEGIN,
      ),
    );
  }
  const left = reachTo(
      {
        side: -side,
        breadth,
        thick: GRASPS.fingerboard.round,
        at: player.neckHand.toArray(),
        along: axis.setFromMatrixColumn(player.fiddle, 2).toArray(),
        out: [0, -1, 0],
        ease: 0.008,
      },
      BEGIN,
    ),
    end = onChest(player.bow);
  shoulders.share = 0;
  player.set(0, shoulders);
  const start = onChest(player.bow);
  return {
    thing: { kind: 'fiddle', chest: onChest(player.fiddle) },
    also: { kind: 'fiddleBow', chest: start.slice() },
    rows: [left, null],
    strokes: rows,
    start,
    end,
    lean: 0,
    head: null,
  };
}

/** Where the right hand is along the stroke. Carries the bow to the same point.
 * @param {object} way The rows of `violinRows`.
 * @param {number} t Elapsed seconds.
 * @param {number} own The player's own timing, 0 to 1.
 * @returns {number} Fractional index into the arm rows.
 */
export function violinStroke(way, t, own) {
  const strength = ensembleStrength(t),
    phase = (t * TAU) / (2 * BEAT) + 0.23 * Math.sin(t * 1.7) + (own - 0.5) * 0.29,
    share = 0.5 + 0.5 * strength * Math.sin(phase);
  for (let k = 9; k < 12; k++) way.also.chest[k] = lerp(way.start[k], way.end[k], share);
  return share * INTERVALS;
}

/** Give the beat with the wrist and cue the players with the open hand.
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Standing with arms raised. The right hand holds the baton, the left gives cues and the head follows the chest.
 * @param {number} t Elapsed seconds.
 * @returns {void}
 */
export function conduct(body, t) {
  const strength = ensembleStrength(t),
    bar = (t * TAU) / PHRASE,
    beat = 4 * bar,
    cue = Math.cos(0.5 * bar + 0.6 * Math.sin(bar / 4)),
    { left, right, chest, head } = body;
  right.upper.rotation.x += 0.36 * (1 - strength) + strength * (0.16 * Math.cos(beat) + 0.08 * Math.sin(bar));
  right.upper.rotation.y += right.side * 0.22 * strength * Math.sin(bar);
  right.hand.rotation.x += strength * (0.32 * Math.cos(beat - 0.65) + 0.08 * Math.cos(beat * 2));
  left.upper.rotation.x += 0.52 * (1 - strength) + strength * (0.32 * cue + 0.08 * Math.cos(beat - 1));
  left.upper.rotation.z += left.side * strength * 0.16 * Math.sin(bar / 2);
  chest.rotation.y += 0.18 * strength * Math.sin(bar / 4);
  head.rotation.y += 0.32 * Math.sin(bar / 4 + 0.6);
}
