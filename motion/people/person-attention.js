/**
 * What one person who stands somewhere heeds, laid over a movement had alone (movement.js): they breathe and blink, look at one thing and then another, follow
 * whoever passes, and give their attention to a visitor who comes near: the eyes go first, the head after them and the shoulders last, with a nod for whoever
 * has just come and a smile while they stay. The eyes keep to what is looked at while the head nods or the movement bows it, and to somebody lower they go
 * down more than the head does, so that a brow or the frame of a pair of glasses does not hide them. One who is in a talk minds whom they talk with: a visitor
 * is looked up at and greeted, and the talk goes on, with a look at them now and then (people-talking.js tells whom they mind). Only the bones of a figure are turned, so it goes with
 * `createPerson` and with any figure of the same skeleton.
 *
 * ```js
 * import { createAttention } from 'roamwright/motion/people/person-attention.js';
 * import { createPerson } from 'roamwright/rendering/people/person.js';
 *
 * const guide = createPerson({ seed: 4 }),
 *   heeds = createAttention(guide.figure, { seed: 0.4, near: 4, sights: [{ x: 3, y: 5, z: 9 }] });
 * // each frame, after the movement: guide.update(seconds); heeds.update(seconds, { visitor: camera.position, others: people.bodies });
 * ```
 *
 * A crowd's people have theirs from motion/crowds/crowd-company.js, and a film's actors from figure-gaze.js.
 *
 * @level part
 * @need one person who looks at whoever comes near, greets them, and looks about while nobody does
 * @module
 */
import { TAU, clamp, sstep } from '../../math/numbers/scalar.js';
import { CHEST_AT } from '../../geometry/bodies/figure-bones.js';
import { drawOf } from '../bodies/wander.js';

const EYES = 1.67, // metres the eyes of a person of common size are up
  SIGHT = [2.6, 4.4], // seconds one thing is looked at: at the least, and how much longer,
  STAYS = [5, 5], //   and a visitor before the eyes leave them,
  AWAY = [0.7, 0.8], //   and for how long they do
  MEETS = [2.4, 1.6], // and in a talk: how long a visitor who has just come is looked at,
  TALKS = [6, 9], //   how long the talk then has them,
  GLANCES = [1.1, 1.4], //   and how long they look at the visitor again
  FEW = 0.3, // how often somebody in a talk looks after one who passes, and for how long
  PASSING = [0.9, 0.9],
  PASSES = 0.6, // how often somebody who passes is what is looked at next
  WITHIN = 10, // metres from which a passer is seen,
  STRIDES = 0.25, //   and how fast at least they go (metres a second)
  ASIDE = 1.25, // the furthest round that anything is looked at, radians
  LEAVES = 1.6, // metres further off than `near` at which a visitor has gone
  PULL = 42, // how hard the head is drawn to what is looked at; it comes to rest there without swinging past
  WAITS = 0.16, // seconds it waits after the eyes
  NEWLY = 0.18, // radians what is looked at must move for that
  SNAP = 28, // how fast the eyes go there, a second
  EYE_SIDE = 0.5,
  EYE_UP = 0.3,
  HEAD_SIDE = 0.85,
  HEAD_UP = 0.4,
  HEAD_TAKES = 0.8, // how much of the way the head goes, the eyes the rest,
  HEAD_BOWS = 0.35, //   and how much of it downwards
  CHEST_TAKES = 0.3, // how much of a visitor's bearing the shoulders come round, and how fast (a second)
  CHEST_COMES = 0.9,
  GREETS = { after: 0.9, lasts: 0.85, deep: 0.16 }, // the nod: seconds after they came, seconds, radians
  CHEST_TALKS = 0.34, // and to whom they talk with
  SMILES = 1.6, // a second: how fast a smile comes and goes
  BLINK = { every: [2.2, 4.2], shuts: 0.06, shut: 0.11, opens: 0.24, again: 0.14 }, // seconds; and how often a second one follows at once
  BREATH = { rate: 1.35, rise: 0.004, wide: 0.006, deep: 0.02 },
  LONGEST = 0.05; // seconds: a longer frame counts as this long

/** How far the lids are down at a time, 0 to 1: each blink in a span of its own, so that it can be wound back. */
function blinkAt(t, seed) {
  const long = BLINK.every[0] + BLINK.every[1] * seed,
    n = Math.floor(t / long);
  let since = t - n * long - drawOf(n, seed + 5.7) * (long - 2 * BLINK.opens);
  if (since > BLINK.opens && drawOf(n, seed + 8.1) < BLINK.again) since -= BLINK.opens;
  if (since <= 0 || since >= BLINK.opens) return 0;
  return since < BLINK.shuts ? since / BLINK.shuts : 1 - sstep(BLINK.shut, BLINK.opens, since);
}

/**
 * What a talk has somebody mind (people-talking.js).
 * @typedef {object} TalkMind
 * @property {{ x: number, y: number, z: number }} at What they look at, in the world: the eyes of whom they listen to.
 * @property {number} aside How far past that they look, radians: one who thinks looks away from it.
 * @property {number} under And how far under it.
 * @property {number} nod How far they nod now, radians.
 * @property {number} tilt How far the head leans to a side, radians.
 * @property {number} smile How much they smile at it, 0 to 1.
 */

/**
 * Makes somebody heed what is about them.
 *
 * @param {object} figure Their bones and what is known of them (`Person.figure`): `root`, `chest`, `head`, `lid`, `face`, how far the lid is drawn up (`lidA`, radians) and how large the head is (`headSize`, times a common one).
 * @param {object} [options]
 * @param {number} [options.seed=0.5] Their own draw, 0 to 1.
 * @param {number} [options.near=4] How near a visitor comes before they are given all attention, metres.
 * @param {{ x: number, y: number, z: number }[]} [options.sights=[]] What they look at while nobody is near, in the world, metres.
 * @param {number} [options.smile=1] How much more they smile at a visitor, times a common smile.
 * @param {number} [options.nods=1] How deep they nod to one who has just come; 0 does not.
 * @param {number} [options.slow=0] Seconds until they see that somebody has come: of several who stand together not all look up at once.
 * @returns {{ update: (seconds: number, about?: { visitor?: { x: number, y: number, z: number }, others?: { x: number, y: number, z: number, vx: number, vz: number }[], talk?: TalkMind }) => void, minds: () => boolean }}
 *   `update` is called after the movement has posed them: `visitor` is where the visitor's eyes are, `others` whoever moves about, their places at their feet and how fast they go. `minds`: whether a visitor has their attention.
 */
export function createAttention(figure, { seed = 0.5, near = 4, sights = [], smile = 1, nods = 1, slow = 0 } = {}) {
  const { root, chest, head, lid, lidA = 0, headSize = 1, face } = figure,
    eyes = face?.eye ?? [],
    felt = face?.felt ?? 1,
    shoulders = CHEST_AT,
    looks = { yaw: 0, pitch: 0 },
    now = { yaw: 0, pitch: 0, yawV: 0, pitchV: 0, eyeYaw: 0, eyePitch: 0, chest: 0, waits: 0, smile: 0, lifts: 0 };
  let last = null, // the time of the frame before
    until = 0, // when something else is looked at
    turns = 0, // how many things were
    sight = null, // which it is: a place, somebody who passes, or straight ahead
    since = null, // when the visitor came
    seen = null, // and when they stood within `near`
    away = false;

  // Where a place is from their eyes, as they stand: written to `looks`. False if it is further round than `most`.
  function bearing(place, up, most = ASIDE) {
    const m = root.parent.matrixWorld.elements,
      [dx, dy, dz] = [place.x - m[12], place.y + up - m[13], place.z - m[14]],
      along = k => (dx * m[k] + dy * m[k + 1] + dz * m[k + 2]) / (m[k] ** 2 + m[k + 1] ** 2 + m[k + 2] ** 2),
      [x, y, z] = [along(0), along(4) - EYES, along(8)],
      yaw = Math.atan2(x, z);
    if (Math.abs(yaw) > most) return false;
    looks.yaw = yaw;
    looks.pitch = Math.atan2(y, Math.hypot(x, z));
    return true;
  }
  const off = ({ x, z }) => {
    const m = root.parent.matrixWorld.elements;
    return Math.hypot(x - m[12], z - m[14]);
  };

  // What is looked at next while nobody is near: often who passes, else one of the sights, and at times nothing.
  function choose(t, others) {
    turns++;
    until = t + SIGHT[0] + SIGHT[1] * drawOf(turns, seed);
    sight = null;
    if (drawOf(turns, seed + 1.9) < PASSES) {
      let nearest = WITHIN;
      for (const one of others) {
        const far = off(one);
        if (far < nearest && Math.hypot(one.vx ?? 0, one.vz ?? 0) > STRIDES && bearing(one, EYES)) {
          nearest = far;
          sight = one;
        }
      }
    }
    if (!sight && sights.length) sight = sights[Math.floor(drawOf(turns, seed + 3.3) * (sights.length + 1))] ?? null;
  }

  const span = ([least, more]) => least + more * drawOf(turns, seed);
  // The talk goes on: whom they mind there, and at times somebody who passes.
  function mindTalk(t, talk, others) {
    if (t >= until) {
      turns++;
      sight = null;
      if (drawOf(turns, seed + 1.9) < FEW)
        for (const one of others) {
          const isNearer = off(one) < (sight ? off(sight) : WITHIN);
          if (isNearer && Math.hypot(one.vx ?? 0, one.vz ?? 0) > STRIDES && bearing(one, EYES)) sight = one;
        }
      until = t + (sight ? span(PASSING) : span(SIGHT));
    }
    if (sight && bearing(sight, EYES)) return;
    bearing(talk.at, 0, Math.PI);
    looks.yaw = clamp(looks.yaw + talk.aside, -ASIDE, ASIDE);
    looks.pitch -= talk.under;
  }

  function mind(t, visitor, others, talk) {
    const far = visitor ? off(visitor) : Infinity;
    if (far < near) seen ??= t;
    else if (far > near + LEAVES) seen = null;
    if (since === null && seen !== null && t - seen >= slow) {
      since = t;
      away = false;
      until = t + span(talk ? MEETS : STAYS);
    } else if (since !== null && far > near + LEAVES) {
      since = null;
      choose(t, others);
    }
    if (talk && since !== null && t >= until) {
      // (what they said to whoever came was a look and a nod: the talk has them again)
      away = !away;
      turns++;
      until = t + span(away ? TALKS : GLANCES);
    }
    if (talk && (since === null || away)) return mindTalk(since === null ? t : -1, talk, others);
    if (since === null) {
      if (t >= until || (sight?.vx !== undefined && off(sight) > WITHIN)) choose(t, others);
      if (sight && bearing(sight, sight.vx === undefined ? 0 : EYES)) return;
      looks.yaw = looks.pitch = 0;
      return;
    }
    if (!talk && t >= until) {
      // nobody stares: the eyes leave them for a moment
      away = !away;
      turns++;
      until = t + span(away ? AWAY : STAYS);
    }
    if (!bearing(visitor, 0)) looks.yaw = looks.pitch = 0;
    else if (away && !talk) {
      looks.yaw += (drawOf(turns, seed + 2.2) < 0.5 ? -1 : 1) * 0.3;
      looks.pitch -= 0.12;
    }
  }

  // `bowed` is how far the movement bows the head, `nod` how far the nod does, radians. For a visitor the head is held up against the first.
  function turn(dt, bowed, nod, talk) {
    const isTheirs = since !== null && !(talk && away); // a visitor's, whom they look at now
    now.lifts += ((since === null && !talk ? 0 : 1) - now.lifts) * Math.min(1, dt * SMILES);
    const yaw = clamp(looks.yaw * HEAD_TAKES, -HEAD_SIDE, HEAD_SIDE),
      pitch = clamp(looks.pitch * (looks.pitch < 0 ? HEAD_BOWS : HEAD_TAKES) + bowed * now.lifts, -HEAD_UP, HEAD_UP),
      drag = 2 * Math.sqrt(PULL),
      snap = Math.min(1, dt * SNAP);
    if (Math.abs(yaw - now.yaw) + Math.abs(pitch - now.pitch) < NEWLY) now.waits = WAITS;
    else now.waits = Math.max(0, now.waits - dt);
    if (now.waits === 0 || now.waits === WAITS) {
      now.yawV += (PULL * (yaw - now.yaw) - drag * now.yawV) * dt;
      now.pitchV += (PULL * (pitch - now.pitch) - drag * now.pitchV) * dt;
      now.yaw += now.yawV * dt;
      now.pitch += now.pitchV * dt;
    }
    now.eyeYaw += (clamp(looks.yaw - now.yaw, -EYE_SIDE, EYE_SIDE) - now.eyeYaw) * snap;
    now.eyePitch += (clamp(looks.pitch - now.pitch + bowed + nod, -EYE_UP, EYE_UP) - now.eyePitch) * snap;
    now.chest += (now.yaw * (talk ? CHEST_TALKS : isTheirs ? CHEST_TAKES : 0) - now.chest) * Math.min(1, dt * CHEST_COMES);
    now.smile += ((isTheirs ? smile : talk ? talk.smile : 0) - now.smile) * Math.min(1, dt * SMILES);
  }

  return {
    minds: () => since !== null,
    update(t, { visitor, others = [], talk } = {}) {
      const dt = last === null ? 0 : clamp(t - last, 0, LONGEST),
        breath = Math.sin(BREATH.rate * (0.8 + 0.4 * seed) * t + seed * TAU),
        [wide, deep] = [1 + BREATH.wide * breath, 1 + BREATH.deep * breath],
        greets = since === null ? 0 : clamp((t - since - GREETS.after) / GREETS.lasts, 0, 1),
        nod = nods * GREETS.deep * Math.sin(Math.PI * greets) ** 2 + (talk?.nod ?? 0);
      last = t;
      mind(t, visitor, others, talk);
      turn(dt, chest.rotation.x + head.rotation.x, nod, talk);
      chest.rotation.y += now.chest;
      chest.position.y = shoulders + BREATH.rise * breath;
      chest.scale.set(wide, 1, deep);
      head.scale.set(headSize / wide, headSize, headSize / deep);
      head.rotation.y = now.yaw - now.chest;
      head.rotation.x += nod - now.pitch;
      if (talk) head.rotation.z = talk.tilt;
      for (const eye of eyes) eye.rotation.set(-now.eyePitch, now.eyeYaw, 0);
      if (face)
        for (const [side, corner] of face.corner.entries())
          corner.position.set((side ? 1 : -1) * 0.004 * now.smile * felt, 0.007 * now.smile * felt, 0.0014 * now.smile * felt);
      // the upper lid goes down with the eye in the head, and a little in a smile
      if (lid) lid.rotation.x = -lidA * (1 - Math.max(blinkAt(t, seed), clamp(0.7 * -now.eyePitch + 0.08 * now.smile, 0, 0.5)));
    },
  };
}
