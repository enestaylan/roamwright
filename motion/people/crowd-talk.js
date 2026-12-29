/**
 * Whose turn it is to speak among people who talk together: one speaks, the others listen and look at them, and the word goes
 * round. A talk is a plain record on each who shares it (`talk`), and whose turn it is follows from the clock and the talk's own
 * number, so no one keeps track of anybody else.
 *
 * ```js
 * const folk = [{ x: 0, z: 0 }, { x: 1.2, z: 0 }].map(at => ({ ...at, talk: null }));
 * shareTalk(folk, [{ x: 0, z: 0, yaw: Math.PI / 2 }, { x: 1.2, z: 0, yaw: -Math.PI / 2 }]);
 * const isSpeaking = speakerAt(folk[0].talk, seconds);
 * ```
 *
 * @level part
 * @need groups in a crowd who talk in turns and look at who speaks
 * @module
 */
import { fraction, lerp, sstep } from '../../math/numbers/scalar.js';
import { wrapRadians } from '../../math/numbers/periodic.js';
import { drawOf } from '../bodies/wander.js';

/** How a talk goes (seconds, shares, radians). */
export const TALK = Object.freeze({
  turn: [3.1, 2.9], // a turn's length: from the first, up to the first and second together
  silent: 0.1, // the share of turns in which nobody speaks
  heed: [0.12, 0.4], // how soon after a turn begins a listener looks round, at least, and how much later they may
  look: 0.5, // seconds the head takes to turn to who speaks
  reach: 0.95, // as far as a head turns to one beside
});

/**
 * Lets people talk together: each is given the talk's number, their own seat in it, and which way each of the others stands from
 * where they face.
 * @param {object[]} members Who talks, each with a `talk` to be set.
 * @param {Array<{ x: number, z: number, yaw: number }>} places Where each stands and faces, in the same order.
 */
export function shareTalk(members, places) {
  const id = Math.round((places[0].x * 0.37 + places[0].z * 0.71) * 100) / 100;
  members.forEach((g, seat) => {
    const { x, z, yaw } = places[seat];
    g.talk = { id, seat, to: places.map((p, i) => (i === seat ? 0 : wrapRadians(Math.atan2(p.x - x, p.z - z) - yaw))) };
  });
}

/**
 * Lets those of a crowd talk together who were put down talking side by side, each with whoever stands within `reach` of them.
 * Those who share a talk already keep it. Every crowd's people pass through here as they are registered (`crowd-register.js`).
 * @param {object[]} folk Plain crowd records, changed in place.
 * @param {number} [reach=1.9] Metres.
 * @returns {number} How many talks were begun.
 */
export function joinTalks(folk, reach = 1.9) {
  const idle = folk.filter(g => g.role === 'talk' && !g.talk && !g.legs && !(g.sp > 0)).sort((a, b) => a.ax - b.ax || a.az - b.az),
    near = (a, b) => (a.ax - b.ax) ** 2 + (a.az - b.az) ** 2 < reach * reach && (a.ground ?? 0) === (b.ground ?? 0);
  let n = 0;
  for (let i = 0; i < idle.length; i++) {
    const first = idle[i];
    if (first.talk) continue;
    const members = [first];
    // in the order of x, so that only those near are looked at
    for (let k = i + 1; k < idle.length && idle[k].ax - first.ax < reach; k++)
      if (!idle[k].talk && near(first, idle[k])) members.push(idle[k]);
    if (members.length < 2) continue;
    shareTalk(
      members,
      members.map(g => ({ x: g.ax, z: g.az, yaw: g.yaw || 0 })),
    );
    n++;
  }
  return n;
}

const turnLength = talk => TALK.turn[0] + TALK.turn[1] * fraction(talk.id * 0.173);

function speakerOf(talk, slot) {
  if (drawOf(slot, talk.id + 3.7) < TALK.silent) return -1;
  return Math.floor(drawOf(slot, talk.id) * talk.to.length);
}

/**
 * Whether it is a talker's turn to speak at clock t.
 * @param {{ id: number, seat: number, to: number[] }} talk
 * @param {number} t Clock seconds.
 */
export function speakerAt(talk, t) {
  return speakerOf(talk, Math.floor(t / turnLength(talk) + talk.id));
}

// Whom one looks at in a turn: whoever speaks; the speaker, at one of those who listen.
function towards(talk, slot) {
  const n = talk.to.length,
    speaker = speakerOf(talk, slot);
  let who = speaker;
  if (speaker < 0 || speaker === talk.seat) who = (talk.seat + 1 + Math.floor(drawOf(slot, talk.id + talk.seat + 9.1) * (n - 1))) % n;
  const turn = talk.to[who];
  return turn > TALK.reach ? TALK.reach : turn < -TALK.reach ? -TALK.reach : turn;
}

/**
 * How far a talker's head is turned at clock t (radians from where they face), each in their own time after a turn begins.
 * @param {{ id: number, seat: number, to: number[] }} talk
 * @param {number} t Clock seconds.
 * @param {number} ph The talker's own phase.
 * @returns {number} Radians, never more than `TALK.reach` to either side.
 */
export function talkGlance(talk, t, ph) {
  const length = turnLength(talk),
    own = t - TALK.heed[0] - TALK.heed[1] * fraction(ph * 0.77),
    u = own / length + talk.id,
    slot = Math.floor(u);
  return lerp(towards(talk, slot - 1), towards(talk, slot), sstep(0, TALK.look, (u - slot) * length));
}
