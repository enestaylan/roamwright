/**
 * What the hands of somebody who stands do: one holds a coffee and now and then lifts it to drink, a telephone that is looked at or shown, or the strap of a pack; the
 * other hangs, is put on the hip or in a pocket, tells what is being said, or comes up so that the watch on it is read; two that hold nothing are folded or clasped as
 * well. One thing goes over into the next without a stop (arm-travels.js), a cup is kept level all the way to the lips, and the strokes of a hand that speaks fall on
 * the words that are stressed (speech-cadence.js).
 *
 * ```js
 * import { createStandingHands } from 'roamwright/motion/people/standing-hands.js';
 * import { createPerson } from 'roamwright/rendering/people/person.js';
 *
 * const friend = createPerson({ seed: 4, grip: true, leftGrip: true }),
 *   hands = createStandingHands(friend.figure, { seed: 0.4, holds: { right: { name: 'cup' } } });
 * // each frame, after `friend.update(seconds)`: whether they speak, and how loud
 * hands.update(12.5, { voice: 1, mine: true });
 * hands.now.sips; // how far the cup is at the lips, 0 to 1
 * ```
 *
 * @level part
 * @need the hands of a person who stands about, drinks, reads a message or talks
 * @module
 */
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { CHEST_AT, LEG_L, LEG_R, PELVIS, ROOT } from '../../geometry/bodies/figure-bones.js';
import { drawOf, wander } from '../bodies/wander.js';
import { createArmTravel } from './arm-travels.js';
import { HABIT } from './crowd-idle.js';
import { easeGrip, gripFlat, gripOn, gripShape } from './figure-grip.js';
import { CUPS, FINGERS, ON_STRAP, TELLING, rowsOf } from './hand-places.js';
import { levelHand } from './hand-level.js';
import { CRADLED } from './hand-grasp.js';
import { nextSpeechStress } from './speech-cadence.js';

const ANGLES = 7,
  LONGEST = 0.05, // seconds: a longer frame counts as this long
  SIPS = { after: [8, 19], first: [2, 12], up: 1.05, stay: [0.9, 1.1], down: 0.95 }, // seconds from one sip to the next, and how long each part of it takes: the least and how much more
  HOLDS = { for: [11, 21], over: 1.1 }, // how long a cup is held as it is, high or low
  READS = { after: [13, 26], for: [2.6, 3.8], up: 0.9, down: 1 }, // a telephone
  SHOWS = { share: 0.4, for: [2.8, 2.6] }, // how many of the turns of one who has a telephone are about what is on it
  WATCH = { after: [48, 64], first: [16, 30], for: [1.1, 0.8], up: 0.75, down: 0.85 },
  RESTS = { for: [13, 22], over: 1.25 }, // how long hands rest in one way
  TELL = { ready: 0.45, stroke: 0.27, again: 0.3, hold: [0.25, 0.6], back: 0.85, soon: [0.3, 1.8], more: 0.62, both: 0.3, within: 1.5 },
  VARIES = 0.09, // radians by which no gesture is like the last
  STIRS = 0.013, // and by which an arm that rests is never quite still
  LEVEL = 0.75; // radians a wrist bends to keep a cup level

/** The ways hands rest that a person may be given (`rests`). */
export const RESTING = Object.freeze(['hang', 'belt', 'pocket', 'folded', 'before', 'behind']);
const OF_HIPS = new Set([LEG_L, LEG_R, PELVIS, ROOT]),
  POCKET = { up: 0.85, on: 0.03, about: 0.035 }; // metres: how high it is, how far before the middle, and about it
const CUP_HELD = ['cup', 'cup near', 'cup low', 'cup near']; // how a cup is held between two sips
const PAIRED = { folded: HABIT.folded, before: HABIT.before, behind: HABIT.behind };

/**
 * @param {object} figure Their bones and measures (`Person.figure`), posed as they stand with their arms hanging, which is how they then hang. Fingers bend where the look has `grip` and `leftGrip`.
 * @param {object} [options]
 * @param {number} [options.seed=0.5] Their own draw, 0 to 1.
 * @param {{ right?: { name: 'cup' | 'telephone' | 'strap', thick?: number, rim?: number[], lips?: number[] }, left?: object }} [options.holds] What each of their hands holds: `thick` is half a cup's thickness in the
 *   figure's own metres, as `holdInHand` (rendering/people/held-in-hand.js) gives it.
 * @param {number[][]} [options.hang] The rows of the arms as they hang, the one at x < 0 first, where the ones they have are not to be kept.
 * @param {string[]} [options.rests=['hang', 'belt', 'folded', 'before']] How they rest free hands: names of `RESTING`, one told twice being taken twice as often. Those of two hands are left
 *   out where one holds something.
 * @param {'left' | 'right'} [options.watch] On which wrist they have a watch that they read.
 * @param {number} [options.tells=1] How much they speak with their hands, times what people do.
 * @returns {{ now: { sips: number, lifts: boolean, reads: ?object, shows: boolean, speaks: number }, update: (seconds: number, talk?: { voice?: number, mine?: boolean, left?: number, laughs?: number }) => void }}
 *   `now`: how far the cup is at the lips and whether it goes there, the bone of the hand they look at if they do, whether they show what is in it, and how far a hand is up that speaks. `update` is
 *   told whether it is their turn (`mine`), how far their voice is there, how many seconds are `left` of the turn, and how far they laugh.
 */
export function createStandingHands(figure, options = {}) {
  const { seed = 0.5, holds = {}, hang, rests = ['hang', 'belt', 'folded', 'before'], watch, tells = 1 } = options,
    own = seed * 53.7,
    now = { sips: 0, lifts: false, reads: null, shows: false, speaks: 0 },
    placeOf = hand => ((hand === 'right') === figure.rightHanded ? 1 : 0),
    dial = watch ? placeOf(watch) : -1,
    held = [null, null];
  for (const hand of ['left', 'right']) if (holds[hand]) held[placeOf(hand)] = holds[hand];
  const isFree = held.map(thing => !thing),
    areBothFree = isFree[0] && isFree[1],
    ways = rests.filter(name => areBothFree || !(name in PAIRED)),
    eyes = middleOfEyes(figure),
    { thick = CUPS.thick, rim, lips } = held.find(thing => thing?.name === 'cup') ?? {},
    hip = rests.includes('pocket') ? hipOf(figure) : undefined,
    rows = rowsOf({ breadth: figure.sx, eyes, thick, rim, lips, hip, of: figure }, [
      'cup',
      'cup near',
      'cup low',
      'sip',
      'strap',
      'telephone',
      'shown',
      'watch',
      'pocket',
      ...TELLING,
    ]),
    { habits } = ways.some(name => name in PAIRED || name === 'belt') ? figure : { habits: null };
  const bones = [
      [figure.armL, figure.foreL, figure.handL],
      [figure.armR, figure.foreR, figure.handR],
    ],
    grips = [figure.gripL, figure.gripR],
    hangs = hang ?? bones.map(([upper, fore, wrist], i) => hangingRow(upper.rotation, fore.rotation, wrist.rotation, i ? 1 : -1)),
    arms = hangs.map((row, i) => ({
      side: i ? 1 : -1,
      travel: createArmTravel(row),
      does: 'hang',
      until: 0,
      next: 0, // when it drinks, reads or is read again
      varied: [new Float64Array(ANGLES), new Float64Array(ANGLES)], // the row of a gesture with something of its own in it
      swaps: 0,
    }));
  let last = null,
    draws = 0,
    rest = 'hang',
    restsUntil = 0,
    shown = -1;
  const beat = { stage: null, at: 0, hits: 0, name: null, hands: 0 },
    draw = () => drawOf(++draws, own),
    span = ([least, more]) => least + more * draw();

  function restRow(i, name) {
    if (name in PAIRED) return habits[PAIRED[name]][i] ?? hangs[i];
    if (name === 'belt') return habits[HABIT.atBelt][1];
    return name === 'pocket' ? rows.pocket[i] : hangs[i];
  }
  function send(i, does, row, seconds, fingers) {
    arms[i].does = does;
    arms[i].travel.goTo(row, seconds);
    if (grips[i] && fingers) gripShape(grips[i], fingers, own + i);
  }
  const settle = (i, seconds) => {
    const goes = i === 0 || !areBothFree || rest in PAIRED ? rest : rest === 'hang' ? 'hang' : draw() < 0.25 ? rest : 'hang';
    send(i, 'rests', restRow(i, goes), seconds, goes === 'folded' ? 'open' : 'slack');
  };

  // (`other`: not near the breast, where it is)
  const cupHeld = (other = 0) => CUP_HELD[other ? 2 * Math.floor(draw() * 2) : Math.floor(draw() * CUP_HELD.length)];
  // A hand with a coffee: before the breast or lower, and at times at the lips, but not while they speak or laugh.
  function drinks(i, t, { voice, mine, left, laughs }) {
    const arm = arms[i],
      isBusy = voice > 0.05 || laughs > 0.1 || (mine && left > 0.9);
    if (arm.does === 'sips') {
      if (t < arm.until && !(mine && voice > 0.4)) return;
      send(i, 'holds', rows[cupHeld()][i], SIPS.down);
      arm.next = t + span(SIPS.after);
      arm.until = t + span(HOLDS.for);
    } else if (t >= arm.next && !isBusy) {
      send(i, 'sips', rows.sip[i], SIPS.up);
      arm.until = t + SIPS.up + span(SIPS.stay);
    } else if (t >= arm.until) {
      send(i, 'holds', rows[cupHeld(arm.travel.target === rows['cup near'][i] ? 1 : 0)][i], HOLDS.over + draw() * 0.4);
      arm.until = t + span(HOLDS.for);
    }
  }
  // One with a telephone: it hangs, is looked at, or is held out to whoever stands beside them while they tell of what is on it.
  function reads(i, t, { voice, mine, turn }) {
    const arm = arms[i];
    if (mine && voice > 0.5 && shown !== turn) {
      shown = turn;
      if (draw() < SHOWS.share) {
        send(i, 'shows', rows.shown[i], READS.up);
        arm.until = t + READS.up + span(SHOWS.for);
        return;
      }
    }
    if (arm.does === 'rests' ? t < arm.next || voice > 0.3 : t < arm.until) return;
    if (arm.does === 'rests') {
      send(i, 'reads', rows.telephone[i], READS.up);
      arm.until = t + READS.up + span(READS.for);
    } else {
      send(i, 'rests', hangs[i], READS.down);
      arm.next = t + span(READS.after);
    }
  }
  function onStrap(i, t) {
    const arm = arms[i];
    if (t < arm.until) return;
    const isOn = arm.does === 'holds';
    send(i, isOn ? 'rests' : 'holds', isOn ? hangs[i] : rows.strap[i], RESTS.over);
    if (grips[i] && !isOn) gripOn(grips[i], ON_STRAP.thick);
    else if (grips[i]) gripShape(grips[i], 'slack', own + i);
    arm.until = t + span(RESTS.for) * (isOn ? 0.6 : 1.4);
  }

  // The row of a gesture for one hand, a little of its own each time.
  function varied(i, row) {
    const arm = arms[i],
      out = arm.varied[(arm.swaps ^= 1)];
    for (let k = 0; k < ANGLES; k++) out[k] = row[k] + VARIES * (2 * draw() - 1) * (k > 3 ? 1.4 : 1);
    return out;
  }
  const canTell = i => isFree[i] || (held[i].name === 'strap' && arms[i].does !== 'holds');
  const gesture = (part, seconds, spread) => {
    for (let i = 0; i < 2; i++)
      if (beat.hands & (1 << i)) send(i, 'tells', varied(i, rows[beat.name][part][i]), seconds, spread && FINGERS[beat.name]);
  };
  function endTelling(t) {
    for (let i = 0; i < 2; i++) if (beat.hands & (1 << i)) settle(i, TELL.back + 0.3 * draw());
    beat.stage = null;
    beat.at = t + span(TELL.soon) / tells;
  }
  // Hands that speak: made ready, brought down on the next word that is stressed, held there, and then on to the next or back.
  function speaks(t, { voice, mine, left }) {
    if (!beat.stage) {
      if (!mine || voice < 0.5 || left < 1.6 || t < beat.at) return;
      const both = canTell(0) && canTell(1) && draw() < TELL.both,
        strong = canTell(1) && (!canTell(0) || draw() < 0.75) ? 1 : 0;
      if (!canTell(strong) || arms[strong].does === 'watch') return;
      if (rest in PAIRED) {
        rest = 'hang'; // whoever begins to speak lets go of their arms
        restsUntil = t + span(RESTS.for);
        settle(1 - strong, RESTS.over);
      }
      beat.hands = both ? 3 : 1 << strong;
      beat.name = TELLING[Math.floor(draw() * TELLING.length)];
      beat.hits = 0;
      begin(t, TELL.ready);
      return;
    }
    if (beat.stage === 'ready' && t >= beat.at) {
      gesture('stroke', TELL.stroke, true);
      beat.stage = 'stroke';
      beat.hits++;
      beat.at = t + TELL.stroke + span(TELL.hold);
    } else if (beat.stage === 'stroke' && t >= beat.at) {
      if (!mine || voice < 0.5 || left < 1.2 || draw() > TELL.more * Math.min(1.4, tells) - 0.12 * beat.hits) return endTelling(t);
      if (draw() < 0.45) beat.name = TELLING[Math.floor(draw() * TELLING.length)];
      begin(t, TELL.again + 0.15);
    } else if (!mine && voice < 0.05 && beat.stage === 'ready') endTelling(t);
  }
  function begin(t, takes) {
    gesture('ready', takes, false);
    beat.stage = 'ready';
    const hits = nextSpeechStress(t + takes + TELL.stroke * 0.6, seed, null, TELL.within);
    beat.at = Number.isNaN(hits) ? t + takes : hits - TELL.stroke * 0.8;
  }

  function idles(t, { mine }) {
    if (t < restsUntil || mine || beat.stage || !ways.length) return;
    restsUntil = t + span(RESTS.for);
    const next = ways[Math.floor(draw() * ways.length)];
    if (next === rest) return;
    rest = next;
    for (let i = 0; i < 2; i++) if (isFree[i] && arms[i].does !== 'watch') settle(i, RESTS.over + 0.5 * draw());
  }
  function readsWatch(t, { voice, mine }) {
    const arm = arms[dial];
    if (arm.does === 'watch') {
      if (t < arm.until && !mine) return;
      settle(dial, WATCH.down);
      arm.next = t + span(WATCH.after);
    } else if (t >= arm.next && !mine && voice < 0.05 && !beat.stage && !(rest in PAIRED)) {
      send(dial, 'watch', rows.watch[dial], WATCH.up, 'slack');
      arm.until = t + WATCH.up + span(WATCH.for);
    }
  }

  // The angles of an arm onto its bones, never quite still.
  function pose(i, t, dt) {
    const { side, travel } = arms[i],
      [upper, fore, wrist] = bones[i],
      row = travel.step(dt),
      stirs = STIRS * wander(t, own + i * 3.1, 3.3),
      bends = STIRS * 1.6 * wander(t, own + i * 3.1 + 1.7, 2.6);
    upper.rotation.set(row[0] + stirs, side * row[1], side * (row[2] + 0.4 * bends));
    fore.rotation.set(row[3] + bends, side * row[5], 0);
    wrist.rotation.set(row[4] - 0.7 * bends, side * row[6], 0);
    if (held[i]?.name !== 'cup') return;
    // (as far as the cup is from the lips it stands level)
    now.sips = 1 - sstep(0, 0.4, farFrom(row, rows.sip[i]) / farFrom(rows.cup[i], rows.sip[i]));
    levelHand(fore, wrist, 'thumb', 1 - now.sips, LEVEL);
  }

  function start(t) {
    for (let i = 0; i < 2; i++) {
      const name = held[i]?.name,
        arm = arms[i];
      if (name === 'cup') {
        arm.does = 'holds';
        arm.travel.put(rows[cupHeld()][i]);
        arm.next = t + span(SIPS.first);
        arm.until = t + span(HOLDS.for);
        if (grips[i]) gripOn(grips[i], thick, true);
      } else if (name === 'telephone') {
        arm.does = 'rests';
        arm.next = t + span(SIPS.first);
        if (grips[i]) gripFlat(grips[i], CRADLED);
      } else {
        arm.does = 'rests';
        if (grips[i]) gripShape(grips[i], 'slack', own + i);
      }
    }
    if (dial >= 0) arms[dial].next = t + span(WATCH.first);
    // they have stood there for a while: hands rest as they do, and do not go there as somebody looks
    if (ways.length) rest = ways[Math.floor(draw() * ways.length)];
    restsUntil = t + span(RESTS.for) * draw();
    for (let i = 0; i < 2; i++) {
      if (!isFree[i]) continue;
      settle(i, 0);
      arms[i].travel.put(arms[i].travel.target);
    }
    for (const grip of grips) if (grip) easeGrip(grip, grip.takes);
  }

  return {
    now,
    update(t, talk = SILENT) {
      const { voice = 0, mine = false, left = 9, laughs = 0, turn = 0 } = talk;
      _talk.voice = voice;
      _talk.mine = mine;
      _talk.left = left;
      _talk.laughs = laughs;
      _talk.turn = turn;
      if (last === null) start(t);
      const dt = last === null ? 0 : clamp(t - last, 0, LONGEST);
      last = t;
      speaks(t, _talk);
      idles(t, _talk);
      now.reads = null;
      now.shows = false;
      now.sips = 0;
      now.lifts = false;
      now.speaks = beat.stage ? 1 : 0;
      if (dial >= 0 && isFree[dial]) readsWatch(t, _talk);
      for (let i = 0; i < 2; i++) {
        const name = held[i]?.name;
        if (name === 'cup') drinks(i, t, _talk);
        else if (name === 'telephone') reads(i, t, _talk);
        else if (name === 'strap' && !(beat.stage && beat.hands & (1 << i))) onStrap(i, t);
        const { does } = arms[i];
        if (does === 'reads' || does === 'shows' || does === 'watch') now.reads = bones[i][2];
        now.shows ||= does === 'shows';
        now.lifts ||= does === 'sips';
        pose(i, t, dt);
        if (grips[i]) easeGrip(grips[i], dt);
      }
    },
  };
}

const SILENT = Object.freeze({}),
  _talk = { voice: 0, mine: false, left: 9, laughs: 0, turn: 0 };

const hangingRow = (upper, fore, wrist, side) => [upper.x, side * upper.y, side * upper.z, fore.x, wrist.x, side * fore.y, side * wrist.y];
function farFrom(row, other) {
  let sum = 0;
  for (let k = 0; k < 4; k++) sum += (row[k] - other[k]) ** 2;
  return Math.sqrt(sum);
}
const HIPS = new WeakMap(); // by the figure

/**
 * How far out the trousers are where their pockets open, on the figure as it is modelled: found once, from the points of its skin, which the page may
 * let go of afterwards.
 * @param {object} figure As `createStandingHands` takes it.
 * @returns {number | undefined} Metres from the middle; undefined for whoever wears nothing there.
 */
export function hipOf(figure) {
  if (!HIPS.has(figure)) HIPS.set(figure, hipIn(figure));
  return HIPS.get(figure);
}
function hipIn({ hi, lo }) {
  const { position, skinIndex } = (hi.geometry.attributes.skinIndex ? hi : lo).geometry.attributes;
  let out = 0;
  for (let i = 0; i < position.count; i++)
    if (
      OF_HIPS.has(skinIndex.getX(i)) &&
      Math.abs(position.getY(i) - POCKET.up) < POCKET.about &&
      Math.abs(position.getZ(i) - POCKET.on) < POCKET.about
    )
      out = Math.max(out, Math.abs(position.getX(i)));
  return out || undefined;
}
// The point between the eyes, on the figure as it is modelled.
function middleOfEyes({ head, headSize = 1, face }) {
  const eye = face?.eye[1]?.position ?? { y: 0.12, z: 0.1 };
  return [0, CHEST_AT + head.position.y + eye.y * headSize, head.position.z + eye.z * headSize];
}
