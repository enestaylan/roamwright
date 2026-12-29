/**
 * People who stand together and talk: two to five, each a person of their own (`createPerson`). One speaks and the others look at them, nod and now and then laugh with
 * them; whoever speaks looks from one to the other and away while they think, and tells it with their hands; the word goes on to another. Meanwhile each stands on one
 * leg and then on the other, takes a small step, drinks of their coffee, looks at their telephone or shows it. Whoever comes near is looked up at and greeted, by one
 * sooner than by another, and the talk goes on.
 *
 * ```js
 * import { createTalk } from 'roamwright/motion/people/people-talking.js';
 * import { createPerson } from 'roamwright/rendering/people/person.js';
 *
 * const friends = [0, 2.1, 4.2].map((turn, i) => {
 *     const friend = createPerson({ seed: i + 1, grip: true, leftGrip: true });
 *     friend.group.position.set(Math.sin(turn) * 0.75, 0, Math.cos(turn) * 0.75);
 *     friend.group.rotation.y = turn + Math.PI; // to the middle
 *     return friend;
 *   }),
 *   talk = createTalk(friends.map(person => ({ person })), { seed: 0.3 });
 * // each frame: talk.update(seconds, { visitor: camera.position });
 * ```
 *
 * @level whole
 * @need a few people who stand together and talk, seen from close by
 * @module
 */
import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';
import { drawOf, wander } from '../bodies/wander.js';
import { weightAt } from './crowd-idle.js';
import { nodAt } from './listener-nod.js';
import { createAttention } from './person-attention.js';
import { createSmallSteps } from './small-steps.js';
import { sampleSpeechCadence } from './speech-cadence.js';
import { createStandingHands } from './standing-hands.js';
import { createTurns } from './talk-turns.js';

const EYES = 1.67, // metres the eyes of a person of common size are up
  SEEN = 22, // metres from which nobody sees lips move
  HEEDS = [0.16, 0.45], // seconds until a listener looks at whoever begins to speak: the least, and how much more
  LISTENS = { hold: [2.6, 3.8], speaker: 0.8, other: 0.93 }, // how long they look at one thing; the shares of looks at who speaks and, up to this, at another; the rest go by them
  SPEAKS = { hold: [1.3, 2.4], to: 0.62, other: 0.86, thinks: 0.5 }, // the same of who speaks, and how often they begin by looking away
  PAST = { hold: [0.5, 0.9], aside: [0.25, 0.4], under: [0.05, 0.24] }, // a look past somebody: seconds, radians
  AT_IT = 0.7, // how many look at a telephone that is shown
  LEANS = { talks: 0.02, speaks: 0.025 }, // radians the back bends toward them
  NODS = { listens: 1.15, speaks: 0.035 },
  TILTS = 0.06,
  LAUGHS = { back: -0.055, head: -0.12, shakes: 0.012, pace: 25, jaw: 0.055 }, // radians; the shoulders shake so many radians of a wave a second
  DRINKS = { head: -0.07 },
  COMES = 1.6, // times a second the face goes over to a cup
  JAW = 0.115, // radians at a full vowel
  LIPS = { wide: 0.0034, round: 0.0026, purse: 0.003 }, // metres
  BROWS = 0.0035;

/**
 * Somebody who talks.
 * @typedef {object} Talker
 * @property {object} person Of `createPerson`, standing in their place and facing the middle.
 * @property {number} [seed] Their own draw, 0 to 1; by their place among them without it.
 * @property {number} [says=1] How much they say, against the others.
 * @property {{ right?: object, left?: object }} [holds] What their hands hold, as `createStandingHands` takes it.
 * @property {string[]} [rests] How they rest free hands, and `watch`, `tells` and `hang` likewise (standing-hands.js).
 * @property {{ rests?: number, feet?: { ahead?: number, apart?: number, over?: number, out?: number }, steps?: number }} [stands] How they stand: `rests` and `feet` of the movement `stand`, and how far their small steps go, times a common
 *   person's; 0 for none.
 * @property {number} [smiles=0.3] How much they smile while nothing is funny, 0 to 1.
 * @property {object} [heeds] How they mind a visitor: options of `createAttention`.
 */

/**
 * @param {Talker[]} members Who talks: two to five, or one, who then says nothing.
 * @param {object} [options] `seed`, `long` and `funny` as `createTurns` (talk-turns.js) takes them.
 * @param {number} [options.seed=0.5] Which talk it is, 0 to 1.
 * @returns {{ members: Talker[], turns: ?object, begin: () => void, update: (seconds: number, about?: { visitor?: { x: number, y: number, z: number }, eye?: object, others?: object[] }) => void }} `update` poses them all: `visitor` is where the
 *   visitor's eyes are, `others` whoever moves about, `eye` where they are seen from, if that is another place. `turns` says who speaks. `begin` has them stand as they do in this talk again,
 *   where one of them has been elsewhere meanwhile.
 */
export function createTalk(members, { seed = 0.5, ...how } = {}) {
  const turns = members.length > 1 ? createTurns(members.length, { seed, shares: members.map(({ says = 1 }) => says), ...how }) : null,
    talkers = members.map((member, place) => talkerOf(member, place, seed)),
    told = { voice: 0, mine: false, left: 9, laughs: 0, turn: 0 };
  let now = QUIET;

  // What somebody looks at next.
  function look(who, place, t) {
    const { own, mind } = who,
      draw = drawOf(++who.looks, own),
      hold = ([least, more]) => (who.until = t + least + more * drawOf(who.looks, own + 1.1));
    mind.aside = mind.under = 0;
    const past = at => {
      who.at = at;
      mind.aside = (drawOf(who.looks, own + 2.3) < 0.5 ? -1 : 1) * (PAST.aside[0] + PAST.aside[1] * drawOf(who.looks, own + 3.1));
      mind.under = PAST.under[0] + PAST.under[1] * drawOf(who.looks, own + 4.7);
      hold(PAST.hold);
    };
    const another = not => {
      let one = Math.floor(drawOf(who.looks, own + 5.9) * (talkers.length - 1));
      if (one >= place) one++;
      if (one === not && talkers.length > 2)
        do one = (one + 1) % talkers.length;
        while (one === place);
      return one;
    };
    if (now.speaker === place) {
      const to = now.to < 0 ? another(-1) : now.to;
      if (now.since < 0.5 && draw < SPEAKS.thinks && !now.answers) return past(to);
      if (draw < SPEAKS.to || now.left < 1.4) who.at = to;
      else if (draw < SPEAKS.other) who.at = another(to);
      else return past(to);
      return hold(SPEAKS.hold);
    }
    if (draw < LISTENS.speaker) who.at = now.speaker;
    else if (draw < LISTENS.other) who.at = another(now.speaker);
    else return past(now.speaker);
    return hold(LISTENS.hold);
  }

  // What they mind in this frame: the eyes of one of the others, or what is in a hand.
  function minds(who, place, t) {
    if (now.turn !== who.turn) {
      who.turn = now.turn;
      who.until = Math.min(who.until, t + (now.speaker === place ? 0 : HEEDS[0] + HEEDS[1] * drawOf(now.turn, who.own + 6.3)));
    }
    if (t >= who.until) look(who, place, t);
    const { mind, hands } = who;
    // (whoever shows something looks now at it and now at those they show it to)
    let bone = hands.now.shows && Math.sin(t * 1.7) < 0 ? null : hands.now.reads;
    if (!hands.now.reads && drawOf(now.turn, who.own + 7.7) < AT_IT)
      for (const each of talkers) if (each !== who && each.hands.now.shows) bone = each.hands.now.reads;
    if (bone) {
      const m = bone.matrixWorld.elements;
      mind.at = who.thing;
      // (what lies in a hand is a little further on than the wrist)
      mind.at.x = m[12] - 0.09 * m[4];
      mind.at.y = m[13] - 0.09 * m[5];
      mind.at.z = m[14] - 0.09 * m[6];
    } else mind.at = talkers[who.at].eyes;
  }

  function pose(who, place, t, about) {
    const { person, hands, attention, steps, mind, own, member } = who,
      { chest } = person.figure,
      isMine = now.speaker === place,
      voice = isMine ? now.voice : 0,
      since = t - who.last,
      laughs = turns ? turns.laughs(place, t) : 0;
    who.dt = since > 0 && since < 1 ? since : 0;
    who.last = t;
    steps?.update(t, weightAt(t, who.seed * TAU) * who.rests);
    person.update(t, about.eye);
    told.voice = voice;
    told.mine = isMine;
    told.left = isMine ? now.left : 9;
    told.laughs = laughs;
    told.turn = now.turn;
    // the back is bent toward them, and shakes with a laugh; the head goes with the word
    chest.rotation.x += LEANS.talks + LEANS.speaks * voice + laughs * (LAUGHS.back + LAUGHS.shakes * Math.sin(LAUGHS.pace * t + own));
    hands.update(t, told);
    const { sips } = hands.now;
    if (turns) minds(who, place, t);
    sampleSpeechCadence(t, who.seed, null, _said);
    mind.nod =
      NODS.listens * nodAt(t, who.seed) * (1 - voice) * (isMine ? 0.3 : 1) + NODS.speaks * voice * _said.headNod + LAUGHS.head * laughs;
    mind.tilt = TILTS * wander(t, who.seed + 0.31, 3.9) * (1 + laughs);
    mind.smile = Math.max((member.smiles ?? 0.3) * (1 - 0.5 * voice), laughs);
    about.talk = turns ? mind : undefined;
    attention.update(t, about);
    // the face comes round to the cup before it is there
    who.sips += (sips > 0 || hands.now.lifts ? 1 : -1) * who.dt * COMES;
    who.sips = clamp(who.sips, 0, 1);
    if (who.sips > 0) toTheCup(person.figure, who.sips * who.sips * (3 - 2 * who.sips));
    if (about.eye && farOf(who.eyes, about.eye) < SEEN) speak(person.figure, voice * (1 - sips), laughs);
  }

  const asked = { visitor: null, eye: null, others: [], talk: undefined };
  return {
    members,
    turns,
    begin: () => talkers.forEach(({ stand }) => stand()),
    update(t, { visitor, eye = visitor, others = [] } = {}) {
      if (turns) now = turns.at(t);
      for (const { person, eyes } of talkers) {
        const m = person.group.matrixWorld.elements;
        eyes.x = m[12];
        eyes.y = m[13] + EYES * Math.hypot(m[4], m[5], m[6]);
        eyes.z = m[14];
      }
      asked.visitor = visitor;
      asked.eye = eye;
      asked.others = others;
      for (let place = 0; place < talkers.length; place++) pose(talkers[place], place, t, asked);
    },
  };
}

const QUIET = Object.freeze({ turn: 0, speaker: -1, to: -1, asks: false, since: 9, left: 9, voice: 0, answers: false }),
  _said = { jawOpen: 0, lipWidth: 0, lipRound: 0, browStress: 0, headNod: 0, speaking: 0 };

// What is kept of one of them between two frames, set standing in their way.
function talkerOf(member, place, talk) {
  const { person, holds, hang, rests, watch, tells, stands = {}, heeds, seed = (talk * 0.37 + place * 0.291 + 0.13) % 1 } = member,
    steps = stands.steps === 0 ? null : createSmallSteps({ seed, reach: stands.steps }),
    feet = { ahead: 0.05, apart: 0.006, out: 0.2, ...stands.feet, moved: steps?.moved };
  const stand = () => person.move('stand', { habits: [[null, null]], rests: stands.rests ?? 1.15, feet, seed });
  stand();
  person.update(0);
  person.group.updateMatrixWorld(true);
  return {
    ...{ member, person, stand, steps, seed, own: seed * 41.3 + place, rests: stands.rests ?? 1.15 },
    hands: createStandingHands(person.figure, { seed, holds, hang, rests, watch, tells }),
    attention: createAttention(person.figure, {
      seed,
      near: 3.2,
      slow: 0.25 + 1.4 * drawOf(place, talk * 7 + 0.6),
      smile: 0.6,
      nods: 0.6,
      ...heeds,
    }),
    mind: { at: null, aside: 0, under: 0, nod: 0, tilt: 0, smile: 0 },
    eyes: { x: 0, y: 0, z: 0 }, // where the others see theirs
    thing: { x: 0, y: 0, z: 0 },
    ...{ at: 0, until: 0, looks: 0, turn: NaN, sips: 0, dt: 0, last: NaN },
  };
}

const farOf = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// Whoever drinks has their face to the cup, whatever their eyes are on.
function toTheCup({ head, face }, sips) {
  const { rotation } = head,
    turned = rotation.y * sips;
  rotation.y -= turned;
  rotation.x = lerp(rotation.x, DRINKS.head, sips);
  rotation.z *= 1 - sips;
  if (!face) return;
  for (const eye of face.eye) eye.rotation.y = clamp(eye.rotation.y + turned, -0.5, 0.5);
  for (const corner of face.corner) corner.position.multiplyScalar(1 - sips);
}

// The jaw, the lips and the brows of a voice, over the smile that the attention has set.
function speak({ jaw, face }, voice, laughs) {
  if (jaw) jaw.rotation.x = JAW * voice * _said.jawOpen + LAUGHS.jaw * laughs * (1 - voice);
  if (!face) return;
  const wide = voice * (LIPS.wide * _said.lipWidth - LIPS.round * _said.lipRound) * face.felt,
    purse = voice * LIPS.purse * _said.lipRound * face.felt;
  for (let side = 0; side < face.corner.length; side++) {
    face.corner[side].position.x += (side ? 1 : -1) * wide;
    face.corner[side].position.z += purse;
  }
  for (const brow of face.brow) if (brow) brow.position.y = face.browY + BROWS * face.felt * voice * _said.browStress;
}
