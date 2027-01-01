/**
 * What goes on while people pass the time: a page turns, a hand goes to the mouth, to the back of a book on its shelf or along a broom, a head nods. Each by the figure's own clock, over
 * the arms and the head as `poseHands` (pastimes.js) has set them. A world adds a row for what it adds to `HANDS` (pastime-places.js).
 *
 * ```js
 * import { DOING, setArm } from 'roamwright/motion/people/pastime-moves.js';
 *
 * DOING.wave = ({ right }, { turns }, { t }) => setArm(right, turns, 0.5 + 0.5 * Math.sin(t * 6));
 * ```
 *
 * @level part
 * @need a page that turns, a cup that goes to the mouth, a book looked for on its shelf
 * @module
 */
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { conduct, violinStroke } from './ensemble-playing.js';
import { drawOf } from '../bodies/wander.js';

/**
 * Brings an arm to a row of angles, some of the way.
 *
 * @param {object} arm One of a body's `left` and `right`: its `side` (1 or -1), and the bones `upper`, `fore` and `hand`. @param {number[]} row Of `reachTo` (arm-to-place.js).
 * @param {number} share How far, 0 to 1. @param {number} [sway=0] What the breath adds at the shoulder, radians.
 * @returns {void}
 */
export function setArm(arm, row, share, sway = 0) {
  const { side, upper, fore, hand } = arm,
    { rotation: a } = upper,
    { rotation: b } = fore,
    { rotation: c } = hand;
  a.set(lerp(a.x, row[0] + sway, share), lerp(a.y, side * row[1], share), lerp(a.z, side * row[2], share));
  b.set(lerp(b.x, row[3], share), lerp(b.y, side * row[5], share), lerp(b.z, 0, share));
  c.set(lerp(c.x, row[4], share), lerp(c.y, side * row[6], share), lerp(c.z, 0, share));
}

// ── What goes on while they do it: seconds, each by the figure's own clock ──
const PAGE = { every: 34, takes: 1.6 },
  LEAF = { every: 5.5, takes: 0.9 }, // of one who only looks what there is in it
  SHELF = { every: 9, up: 1.1, stay: 3.4, tilt: 0.3 }, // a hand goes to a back on the shelf and draws at it; and how far the head lies over to read them, radians
  SHOWS = { every: 6, up: 0.7, stay: 1.6 },
  BITE = { every: 7.5, up: 0.7, stay: 0.9 },
  SIP = { every: 16, up: 0.9, stay: 1.1, back: -0.16 }, // and how far the head goes back, radians
  TUNE = { strums: 1.7, rests: 23, chord: 2.6 }, // strums a second, and how often one stops, and goes to another chord, seconds
  TALK = { beats: 2.3, turns: 0.31 }, // how quickly a hand goes with what is said, and one looks over a room, radians a second
  SWEEP = { turns: 0.42, wide: 0.34 }, // strokes there and back a second, and how far to a side, radians
  JOTS = { every: 17, writes: 0.72 }, // the share of it one writes; then one thinks
  TAKES = { every: 11, up: 1.1, stay: 0.7, back: -0.12 }, // the next pack from the shelf, and how far the head goes back to look there, radians
  ALONG = { every: 4.2, stays: 0.55 }, // from one coat of a rail to another, and the share of it one looks at that one
  FILLS = { every: 3.4, back: -0.08 }, // from the carton up to the shelf and back
  TILL = { every: 2.6, turned: 0.5 }; // from one of what is sold to the next, and how far one turns from the belt to the well, radians

/**
 * How long ago something that comes again and again began, by the figure's own clock.
 * @param {number} t Seconds. @param {number} own The figure's own draw, 0 to 1. @param {number} every How often, seconds, more or less.
 * @returns {number} Seconds.
 */
export const within = (t, own, every) => {
  const long = every * (0.75 + 0.5 * own);
  return (t + own * 97) % long;
};

// How far a hand is on its way to the mouth, a shelf or a page, 0 to 1.
function goesTo({ every, up, stay }, t, own) {
  const since = within(t, own, every);
  return sstep(0, up, since) * sstep(2 * up + stay, up + stay, since);
}

/**
 * Turns a head some of the way, and holds it upright.
 * @param {{ rotation: import('three').Euler }} head @param {number} down Radians. @param {number} aside Radians. @param {number} share How far, 0 to 1.
 * @returns {void}
 */
export function turnHead(head, down, aside, share) {
  const { rotation } = head;
  rotation.set(lerp(rotation.x, down, share), lerp(rotation.y, aside, share), lerp(rotation.z, 0, share));
}

// Released wrists hover over the keys. A straight interpolation to the thighs would cross the key bed.
function onKeys(arm, outer, time, pace, playing) {
  const along = 0.5 + playing * (0.31 * Math.sin(time * pace) + 0.19 * Math.sin(time * pace * 2.61)),
    lift = 0.5 + 0.5 * Math.cos(time * pace * 13);
  setArm(arm, outer, along);
  arm.hand.rotation.x -= lerp(0.29, 0.16 * lift, playing);
}

/**
 * By what is done: `(body, way, now, up)`, `way` the rows of the arms (`turns`: the hand gone over the page, to the shelf, to the next chord; `mouth`), `now` as for `poseHands`, `up` how far they look up from it just now.
 *
 * @type {Record<string, (body: object, way: object, now: object, up: number) => void>}
 */
export const DOING = {
  read({ head, right }, { turns }, { t, own }, up) {
    const turned = within(t, own + 0.31, PAGE.every),
      over = Math.sin(Math.PI * clamp(turned / PAGE.takes, 0, 1));
    if (over > 0) setArm(right, turns, over);
    // the eyes go down the page
    head.rotation.x += 0.05 * (turned / PAGE.every) * (1 - up);
  },
  leaf({ head, right }, { turns }, { t, own }, up) {
    const turned = within(t, own + 0.31, LEAF.every),
      over = Math.sin(Math.PI * clamp(turned / LEAF.takes, 0, 1));
    if (over > 0) setArm(right, turns, over);
    head.rotation.y += 0.07 * Math.sin(((turned / LEAF.every) * 2 - 0.5) * Math.PI) * (1 - up); // over both pages
  },
  browse({ head, right }, { turns }, { t, own }) {
    // along the backs, the head on one side to read them, and to one of them with a hand
    const reaches = goesTo(SHELF, t, own),
      which = drawOf(Math.floor((t + own * 97) / (SHELF.every * (0.75 + 0.5 * own))), own) - 0.5;
    setArm(right, turns, reaches);
    right.upper.rotation.y += 0.3 * which * reaches;
    right.fore.rotation.x -= 0.1 * reaches * Math.max(0, Math.sin(t * 1.9 + own * 11)); // it comes out a little, and goes back
    head.rotation.x += 0.14 * Math.sin(t * 0.23 + own * 50);
    head.rotation.y += lerp(0.3 * Math.sin(t * 0.37 + own * 30), 0.25 * which, reaches);
    head.rotation.z += SHELF.tilt * (own > 0.35 ? 1 : -1) * sstep(-0.6, 0, Math.sin(t * 0.31 + own * 20));
  },
  point({ head, right }, { turns }, { t, own }) {
    const shows = goesTo(SHOWS, t, own);
    setArm(right, turns, shows);
    right.fore.rotation.y += 0.07 * shows * Math.sin(t * 1.7 + own * 9); // along a line
    head.rotation.y += 0.05 * Math.sin(t * 0.9 + own * 9);
  },
  write({ right }, _way, { t, own }, up) {
    const at = within(t, own + 0.17, JOTS.every),
      stops = JOTS.writes * JOTS.every * 0.8,
      writes = sstep(0, 0.4, at) * sstep(stops, stops - 0.4, at) * (1 - up);
    right.hand.rotation.x += writes * 0.09 * Math.sin(t * 14 + own * 30);
    right.fore.rotation.y += writes * 0.06 * Math.sin(t * 1.4 + own * 9);
  },
  unlock({ right, head }, _way, { t, own }) {
    const now = t + own * 71,
      rolling = sstep(-0.55, 0.15, Math.sin(now * 2.1) + 0.4 * Math.sin(now * 3.4)),
      turn = rolling * Math.sin(now * 9 + 0.5 * Math.sin(now * 4.2));
    right.hand.rotation.x += 0.25 * turn;
    right.fore.rotation.x += 0.031 * turn;
    right.upper.rotation.z += right.side * 0.024 * Math.sin(now * 1.6);
    head.rotation.z += 0.065 * (1 - rolling);
  },
  piano({ head, chest, left, right }, { across }, { t, own, rest, share = 1 }, up) {
    const time = t + 97 * own,
      since = within(t, own, 16),
      playing = share * sstep(1.1, 1.8, since) * sstep(0, 0.5, (0.75 + 0.5 * own) * 16 - since);
    chest.rotation.set(chest.rotation.x - 0.02 * rest, 0, 0);
    onKeys(left, across[0], time, 1.21, playing);
    onKeys(right, across[1], time + 0.4, 1.73, playing);
    head.rotation.x += 0.19 * up * share;
    head.rotation.y *= 1 - 0.85 * share;
  },
  violin({ left, right, head, chest }, way, { t, own, shift }) {
    const row = violinStroke(way, t, own),
      before = Math.min(way.strokes.length - 2, Math.floor(row));
    setArm(right, way.strokes[before], 1);
    setArm(right, way.strokes[before + 1], row - before);
    chest.rotation.z += 0.037 * Math.sin(t * 2.5 + own);
    head.rotation.set(0.12 + 0.05 * shift, left.side * (0.26 + 0.06 * shift), left.side * 0.16);
  },
  conduct(body, _way, { t }) {
    conduct(body, t);
  },
  type({ left, right }, _way, { t, own }, up) {
    const goes = (1 - up) * sstep(-0.5, 0.1, Math.sin(t * 0.8 + own * 40));
    left.hand.rotation.x += goes * 0.07 * Math.sin(t * 17 + own * 13);
    right.hand.rotation.x += goes * 0.07 * Math.sin(t * 19 + own * 29);
  },
  play({ head, left, right }, { turns }, { t, own }, up) {
    const now = t + own * 97,
      goes = sstep(0, 0.6, within(t, own, TUNE.rests) - 2.4),
      chord = drawOf(Math.floor(now / TUNE.chord), own),
      since = now % TUNE.chord,
      was = drawOf(Math.floor(now / TUNE.chord) - 1, own),
      along = lerp(was > 0.5 ? 1 : 0, chord > 0.5 ? 1 : 0, sstep(0, 0.3, since));
    setArm(left, turns, along);
    right.fore.rotation.x += goes * 0.1 * Math.sin(now * TUNE.strums * TAU);
    right.hand.rotation.x += goes * 0.12 * Math.sin(now * TUNE.strums * TAU - 0.7);
    head.rotation.x += 0.03 * goes * (1 - up) * Math.sin((now * TUNE.strums * TAU) / 2);
  },
  sweep({ chest, hips }, { lean }, { t, own }) {
    // from one side to the other, quicker on the way there than back
    const turned = t * SWEEP.turns * TAU + own * 40,
      swings = Math.sin(turned + 0.5 * Math.sin(turned));
    // Turn about the vertical before bending over the shaft. The opposite order drives one end of the brush through the floor.
    const turn = SWEEP.wide * swings,
      s = Math.sin(turn),
      c = Math.cos(turn),
      down = Math.sin(lean),
      ahead = Math.cos(lean);
    chest.rotation.set(Math.atan2(down, c * ahead), Math.asin(s * ahead), Math.atan2(-s * down, c));
    if (hips) hips.rotation.y += 0.25 * SWEEP.wide * swings;
  },
  serve({ chest, right }, _way, { t, own }) {
    const turned = t * 1.9 + own * 60,
      stirs = sstep(-0.3, 0.2, Math.sin(turned * 0.21));
    right.upper.rotation.x += 0.09 * stirs * Math.sin(turned);
    right.upper.rotation.z += 0.07 * stirs * Math.cos(turned);
    chest.rotation.y += 0.16 * (1 - stirs);
  },
  teach({ chest, head, left, right }, _way, { t, own }) {
    // one hand after the other goes with the words, and stops as one looks for the next
    const now = t + own * 97,
      says = sstep(-0.35, 0.15, Math.sin(now * 0.63) + 0.4 * Math.sin(now * 0.29)),
      isRight = 0.5 + 0.5 * Math.sin(now * 0.37),
      beat = Math.sin(now * TALK.beats) + 0.5 * Math.sin(now * TALK.beats * 1.7 + 1);
    right.upper.rotation.x -= 0.16 * says * isRight * (0.6 + beat);
    right.fore.rotation.x -= 0.14 * says * isRight * beat;
    left.fore.rotation.x -= 0.13 * says * (1 - isRight) * (0.5 + beat);
    const over = Math.sin(now * TALK.turns) + 0.35 * Math.sin(now * TALK.turns * 2.7);
    chest.rotation.y += 0.16 * over;
    head.rotation.y += 0.32 * over;
    head.rotation.x += 0.03 * says * beat;
  },
  board({ right }, _way, { t, own }) {
    // a line of signs from one side to the other, and back for the next
    const line = within(t, own, 5.2) / 5.2;
    right.upper.rotation.y += 0.28 * (0.5 - line);
    right.fore.rotation.x += 0.05 * Math.sin(t * 9 + own * 20) - 0.06 * Math.sin(line * 3.1);
    right.hand.rotation.x += 0.1 * Math.sin(t * 12 + own * 30);
  },
  picture({ head, right }, _way, { t, own }) {
    // held still for a while, then down to see how it came out
    const now = t + own * 97,
      sees = sstep(0.6, 0.85, Math.sin(now * 0.4));
    right.upper.rotation.x += 0.35 * sees + 0.012 * Math.sin(now * 1.7);
    head.rotation.x += 0.3 * sees;
  },
  paint({ right }, _way, { t, own }) {
    // strokes over the canvas, and a pause now and then with the hand down to look at it
    const now = t + own * 97,
      looks = sstep(0.55, 0.75, Math.sin(now * 0.31)),
      strokes = (1 - looks) * Math.sin(now * 2.1);
    right.upper.rotation.x += 0.09 * strokes + 0.55 * looks;
    right.upper.rotation.y += 0.13 * (1 - looks) * Math.sin(now * 0.53);
    right.hand.rotation.x += 0.12 * (1 - looks) * Math.sin(now * 2.1 - 0.7);
  },
  // one is looked at, set back, and the next taken down
  choose({ chest, head, right }, { turns }, { t, own }) {
    const out = goesTo(TAKES, t, own + 0.23);
    if (out > 0) {
      setArm(right, turns, out);
      turnHead(head, TAKES.back, 0.12 * (drawOf(Math.floor((t + own * 97) / TAKES.every), own) - 0.5), out);
      chest.rotation.x += 0.08 * out;
    } else right.fore.rotation.y += 0.1 * Math.sin(t * 0.9 + own * 50); // what is written on its back
  },
  pick({ chest, head, right }, { turns }, { t, own }) {
    const now = (t + own * 97) / ALONG.every,
      [was, is] = [drawOf(Math.floor(now) - 1, own), drawOf(Math.floor(now), own)],
      at = lerp(was, is, sstep(0, 1 - ALONG.stays, now % 1));
    setArm(right, turns, at);
    chest.rotation.y += 0.12 * (at - 0.5);
    head.rotation.y += 0.2 * (0.5 - at);
  },
  fill({ chest, head, right }, { turns }, { t, own }) {
    const at = ((t + own * 97) % FILLS.every) / FILLS.every,
      over = sstep(0.1, 0.45, at) * sstep(1, 0.6, at);
    setArm(right, turns, over);
    turnHead(head, FILLS.back, 0.1 * (drawOf(Math.floor((t + own * 97) / FILLS.every), own) - 0.5), over);
    chest.rotation.x += 0.12 * (0.5 - over);
  },
  // from the belt over the glass into the well, and back for the next
  scan({ chest, head, right }, { turns }, { t, own }) {
    const { every, turned } = TILL,
      at = ((t + own * 97) % every) / every,
      over = sstep(0.05, 0.5, at) * sstep(1, 0.62, at);
    setArm(right, turns, over);
    chest.rotation.y += turned * (over - 0.5);
    head.rotation.y += 0.3 * turned * (over - 0.5);
  },
  drink({ head, right }, { mouth }, { t, own }) {
    const sip = goesTo(SIP, t, own);
    if (sip <= 0) return;
    setArm(right, mouth[1], sip);
    turnHead(head, SIP.back, 0, sip);
  },
  eat({ head, left, right }, { mouth }, { t, own }) {
    const bite = goesTo(BITE, t, own);
    if (bite <= 0) return;
    if (mouth[0]) setArm(left, mouth[0], bite);
    setArm(right, mouth[1], bite);
    turnHead(head, 0.12, 0, bite);
  },
  ask({ right, head }, _way, { t, own }) {
    const beat = Math.sin(2.4 * t + own * 19);
    right.fore.rotation.x += 0.05 * beat;
    head.rotation.x -= 0.05 + 0.03 * beat;
  },
  listen({ head }, _way, { t, own, rest, shift }) {
    const nods = Math.max(0, Math.sin(t * 2.2)) * sstep(0.86, 0.95, Math.sin(t * 0.23 + own * 31));
    head.rotation.set(-0.02 + 0.03 * rest + 0.09 * nods, 0.12 * shift, 0.02 * shift);
  },
};

DOING.dine = DOING.eat;
DOING.rake = DOING.sweep;
