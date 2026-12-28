/**
 * People who sit in a round and talk: each looks from one to another, nods, and raises a hand when it is their turn. For figures that sit there already
 * and do nothing else, as those far off round a camp's hearth; one that a crowd or a film moves has its own ways.
 *
 * ```js
 * import { Object3D } from 'three';
 * import { settleToTalk, talkInTurn } from 'roamwright/motion/people/fireside-talk.js';
 *
 * const part = () => new Object3D();
 * const sitter = { group: part(), head: part(), chest: part(), armL: part(), armR: part(), foreL: part(), foreR: part() };
 * settleToTalk(sitter, { phase: 1.2 });
 * talkInTurn(sitter, 12.5, { phase: 1.2 }); // each frame, with the seconds of the scene
 * ```
 *
 * @level part
 * @need people round a fire who talk with one another, without a crowd or a film
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';

/**
 * How they do it: how far they look aside and how fast from one to the next, how far they nod, and how often each has the word.
 */
const TALK = Object.freeze({
  looks: 0.41,
  looking: 0.6,
  bent: 0.13,
  nods: 0.08,
  nodding: 1.9,
  turns: 0.43,
  raises: 0.76,
  waves: 0.19,
  waving: 4,
});

/**
 * @typedef {object} Sitter
 * @property {import('three').Object3D} group
 * @property {import('three').Object3D} head
 * @property {import('three').Object3D} chest
 * @property {import('three').Object3D} armL
 * @property {import('three').Object3D} armR
 * @property {import('three').Object3D} foreL
 * @property {import('three').Object3D} foreR
 */

/**
 * Lays the arms of one at ease and turns them a little off the middle of the round, each by their phase, so that no two sit alike.
 *
 * @param {Sitter} figure
 * @param {{ phase?: number, yaw?: number }} [as] `phase`: radians, where in the round's talk they are; `yaw`: which way they face.
 */
export function settleToTalk({ group, armL, armR, foreL }, { phase = 0, yaw = 0 } = {}) {
  group.rotation.y = yaw + 0.19 * Math.sin(phase);
  armL.rotation.z = -0.13;
  armR.rotation.z = 0.13;
  foreL.rotation.x = -0.24 - 0.16 * Math.cos(phase);
}

/**
 * Poses one at a moment.
 *
 * @param {Sitter} figure
 * @param {number} seconds
 * @param {{ phase?: number } & Partial<typeof TALK>} [as] Radians: `looks` aside, `bent` over the fire, `nods`, `raises` a forearm and `waves` it;
 *   radians of a sine a second: `looking`, `nodding`, `waving`, and `turns`, by which the word goes round.
 */
export function talkInTurn({ head, chest, armR, foreR }, seconds, { phase = 0, ...told } = {}) {
  const { looks, looking, bent, nods, nodding, turns, raises, waves, waving } = { ...TALK, ...told },
    speaking = sstep(0.78, 1, Math.cos(seconds * turns + phase));
  head.rotation.y = looks * Math.sin(seconds * looking + phase);
  head.rotation.x = bent + nods * Math.cos(seconds * nodding + phase);
  chest.rotation.y = head.rotation.y * 0.22;
  armR.rotation.x = -0.27 * speaking;
  foreR.rotation.x = -0.16 - speaking * (raises + waves * Math.sin(seconds * waving + phase));
}
