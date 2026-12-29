/**
 * The frame of a bird: its bones, where each stands as the bird is modelled and every length its skin and its poses share, worked out from its row of
 * measurements (bird-kinds.js). It is modelled in flight, level, its neck and wings held straight out and its legs straight down: nose to +z, the
 * middle of its shoulders at the origin, in metres. Every flight feather and every feather of the tail has a bone of its own, so that a wing opens and
 * shuts as a fan does.
 *
 * ```js
 * const frame = birdFrame(birdKind('raven'));
 * const head = BIRD_BONE.head; // the number of a bone of it
 * ```
 *
 * @level part
 * @need to fold a bird's wing, open its bill or hang something from its feet
 * @module
 */

import { clamp, lerp } from '../../math/numbers/scalar.js';
import { distance, mixed } from '../../math/numbers/vectors.js';
import { bodyWidth } from './bird-kinds.js';

/**
 * How many feathers of each kind a bird is drawn with: `PRIMARIES` on each hand, `TERTIALS` next to the body, `TAIL_FEATHERS` in the
 * tail.
 */
const PRIMARIES = 10,
  TAIL_FEATHERS = 12,
  TERTIALS = 4;

/** The bones of the middle, then those of one side from `SIDE` on, `SIDE_BONES` to a side: +x first. */
export const BIRD_BONE = Object.freeze({
  trunk: 0,
  neck: 1, // and the two after it, up to the head
  head: 4,
  jaw: 5,
  rump: 6,
  tail: 7, // and the eleven after it, from the -x side across
  // of a side, counted from sideBone(side, 0)
  shank: 0,
  tarsus: 1,
  toes: 2,
  folded: 3, // the wing as it lies shut
  humerus: 4,
  forearm: 5,
  hand: 6,
  arm: 7, // the feathers of the arm: the tertials, and the secondaries in three fans
  primary: 10,
});
const SIDE = BIRD_BONE.tail + TAIL_FEATHERS,
  SIDE_BONES = BIRD_BONE.primary + PRIMARIES;
/** How many bones a bird has. */
export const BIRD_BONES = SIDE + 2 * SIDE_BONES;
/**
 * The number of a wing's or a leg's bone on one side of a bird.
 *
 * @param {0 | 1} side 0 the side +x, 1 the side -x.
 * @param {number} bone Which bone of a side (`BIRD_BONE`).
 * @returns {number} Its number in the skeleton.
 */
export const sideBone = (side, bone) => SIDE + side * SIDE_BONES + bone;

// The outline of the hand by the lengths of its primaries as shares of the longest, and how each points, radians back from straight out.
const HANDS = {
  pointed: {
    long: [0, 0.06, 0.14, 0.24, 0.37, 0.52, 0.68, 0.84, 0.96, 1],
    turn: [1.36, 1.2, 1.03, 0.86, 0.7, 0.56, 0.44, 0.35, 0.28, 0.24],
  },
  slotted: {
    long: [0, 0.08, 0.2, 0.4, 0.66, 0.88, 1, 0.98, 0.84, 0.54],
    turn: [1.42, 1.26, 1.1, 0.94, 0.78, 0.62, 0.46, 0.3, 0.14, -0.03],
  },
  round: {
    long: [0, 0.14, 0.32, 0.55, 0.78, 0.95, 1, 0.9, 0.62, 0.2],
    turn: [1.42, 1.28, 1.13, 0.98, 0.83, 0.68, 0.53, 0.38, 0.24, 0.1],
  },
};
const HAND_TURN = 0.09, // radians back from straight out
  HAND = 0.25, // the hand's bones, a share of the shut wing
  REACH = 0.955, // how far the longest feather's tip lies from the wrist in the open wing, a share of the same
  TRAILING = 0.76, // the share of the arm's chord that its feathers cover behind the bones
  frames = new WeakMap();

/**
 * A frame of a kind, made once (`birdKind`'s row).
 *
 * @returns {object} The frame: every measure of the bird, metres. It is shared: do not change it.
 */
export function birdFrame(kind) {
  let frame = frames.get(kind);
  if (!frame) frames.set(kind, (frame = frameOf(kind)));
  return frame;
}

function frameOf(kind) {
  const radius = (bodyWidth(kind.mass) * kind.stout) / 2,
    { trunk } = kind,
    neck = Math.max(kind.head[0] * 0.5, kind.length - kind.tail - kind.bill.length - kind.head[0] - trunk),
    shoulder = [radius * 0.6, radius * 0.5, 0],
    front = trunk * 0.2, // the root of the neck
    rear = front - trunk, // and of the tail
    hip = [radius * 0.5, -radius * 0.1, rear + trunk * 0.4],
    knee = [radius * 0.66, -radius * 0.5, rear + trunk * 0.55],
    shank = kind.shank + radius * 0.62,
    ankle = [knee[0], knee[1] - shank, knee[2]],
    foot = [knee[0], ankle[1] - kind.tarsus, knee[2]],
    neckRoot = [0, radius * (kind.bare ? 0.35 : 0.72), front], // high, so that the back runs into the neck unbroken while the breast draws out beneath
    nape = [0, radius * 0.3, front + neck],
    frame = {
      kind,
      r: radius,
      trunk,
      front,
      rear,
      neck,
      neckRoot,
      nape,
      hip,
      knee,
      ankle,
      foot,
      shank,
      shoulder,
      tailRoot: [0, radius * 0.16, rear],
    };
  frame.wing = wingOf(kind, shoulder);
  frame.tailFeathers = tailOf(kind, frame.tailRoot);
  frame.stands = standing(frame);
  return frame;
}

const BEND = [0, 0, 0.01, 0.03, 0.07, 0.13, 0.2, 0.28, 0.37, 0.46]; // how much of the air's load each primary bends by
const turnOf = (a, b) => Math.atan2(a[2] - b[2], b[0] - a[0]);
const along = (from, turn, length) => [from[0] + Math.cos(turn) * length, from[1], from[2] - Math.sin(turn) * length];
// The open wing of the side +x, flat at the height of the shoulder: joints, then each flight feather's root, the way it points and its length.
function wingOf(kind, shoulder) {
  const { wing, chord } = kind,
    arm = Math.max(wing * 0.2, kind.span / 2 - shoulder[0] - wing * REACH),
    elbow = [shoulder[0] + arm * 0.46, shoulder[1], shoulder[2] - arm * 0.2 - chord * 0.06],
    wrist = [shoulder[0] + arm, shoulder[1], shoulder[2] + chord * 0.1],
    turns = [turnOf(shoulder, elbow), turnOf(elbow, wrist), HAND_TURN],
    lengths = [distance(shoulder, elbow), distance(elbow, wrist)],
    hand = wing * HAND,
    tip = along(wrist, turns[2], hand),
    shape = HANDS[kind.hand],
    longest = Math.max(...shape.long.map((_, i) => i).filter(i => shape.long[i] > 0.99)),
    whole = (wing * REACH - hand * (longest / (PRIMARIES - 1))) / Math.cos(shape.turn[longest]),
    trailing = chord * TRAILING,
    least = trailing / whole,
    feathers = [];
  for (let i = 0; i < PRIMARIES; i++)
    feathers.push({
      root: mixed(wrist, tip, i / (PRIMARIES - 1)),
      turn: shape.turn[i],
      length: whole * (least + (1 - least) * shape.long[i]),
      bone: BIRD_BONE.primary + i,
      kind: 'primary',
      at: i / (PRIMARIES - 1), // 0 the innermost to 1 the outermost
    });
  const n = kind.secondaries;
  for (let i = 0; i < n; i++) {
    const at = i / (n - 1);
    feathers.push({
      root: mixed(wrist, elbow, at * 0.96 + 0.01),
      turn: lerp(1.44, 1.62, at),
      length: trailing * (1 + 0.05 * Math.sin(at * Math.PI)),
      bone: BIRD_BONE.arm + 2 - Math.min(1, Math.floor(at * 2)),
      kind: 'secondary',
      at,
    });
  }
  for (let i = 0; i < TERTIALS; i++) {
    const at = (i + 0.5) / TERTIALS;
    feathers.push({
      root: mixed(elbow, shoulder, at * 0.85),
      turn: lerp(1.6, 1.72, at),
      length: trailing * lerp(1, 0.78, at * at) + chord * 0.12 * at,
      bone: BIRD_BONE.arm,
      kind: 'tertial',
      at,
    });
  }
  const open = { arm, shoulder, elbow, wrist, tip, hand, turns, lengths, feathers, chord };
  open.fans = fansOf(open);
  return open;
}

// The bones that open the feathers, by the wing bone they are rooted on: how far along it, which way they point and how much the air bends them.
function fansOf({ shoulder, elbow, wrist, feathers }) {
  const fans = [[], [], []],
    joints = [shoulder, elbow, wrist];
  for (const bone of new Set(feathers.map(f => f.bone))) {
    const own = feathers.filter(f => f.bone === bone),
      mid = own[Math.floor(own.length / 2)],
      on = mid.kind === 'primary' ? 2 : mid.kind === 'secondary' ? 1 : 0,
      root = on === 2 ? mid.root : along(joints[on], turnOf(joints[on], joints[on + 1]), distance(joints[on], mid.root));
    fans[on].push({ bone, root, turn: mid.turn, reach: distance(joints[on], root), bend: on === 2 ? BEND[bone - BIRD_BONE.primary] : 0 });
  }
  return fans;
}

// The feathers of the tail, shut: from the side -x across to +x, the middle pair on top.
function tailOf(kind, root) {
  return Array.from({ length: TAIL_FEATHERS }, (_, i) => {
    const out = (i - (TAIL_FEATHERS - 1) / 2) / ((TAIL_FEATHERS - 1) / 2);
    return {
      root: [out * kind.tailWide * 0.42, root[1] + 0.003 * kind.tailWide * (1 - Math.abs(out)), root[2] + kind.tail * 0.1],
      out,
      length: kind.tail * 1.1 * (1 + kind.fork * out * out),
      bone: BIRD_BONE.tail + i,
    };
  });
}

// How it stands at ease: the height of its hip and shoulders, the lean of its trunk, and where it holds its head and its feet, its feet under its weight.
function standing(frame) {
  const { kind, r: radius, neck, shank } = frame,
    lean = kind.stand,
    c = Math.cos(lean),
    s = Math.sin(lean),
    turned = ([x, y, z]) => [x, y * c + z * s, z * c - y * s],
    knee = turned(frame.knee),
    leg = clamp(kind.tarsus * 0.98 + shank * 0.8, 0, (kind.tarsus + shank) * 0.985),
    y = leg - knee[1], // the shoulders' middle over the ground
    weight = turned([0, 0, frame.front - frame.trunk * 0.42])[2],
    root = turned([0, radius * (kind.bare ? 0.35 : 0.45), frame.front]),
    head = kind.carry * neck + kind.head[0] * 0.18;
  // a short-legged bird that stands upright holds its tail off the ground
  const tailRoot = y + turned(frame.tailRoot)[1],
    slope = Math.asin(clamp((tailRoot - radius * 0.12) / (kind.tail * 1.02), 0, 1));
  return {
    y,
    lean,
    tail: Math.max(-lean * 0.12, lean - slope),
    foot: [Math.max(radius * 0.34, kind.head[1]), 0, weight + kind.toe * 0.05],
    head: [0, y + root[1] + head * 0.96, root[2] + neck * (0.98 - 0.52 * kind.carry) + radius * 0.12],
    height: y + root[1] + head + kind.head[2],
  };
}

export { PRIMARIES, TAIL_FEATHERS };
