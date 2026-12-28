/**
 * What people do who stay in a place for a while: how the body rests (cross-legged on a lawn, on the back, on the front over a book, leaning at a wall, beside
 * the seat and the ground of body-poses.js) and what the hands are at meanwhile (reading, writing, typing, eating, talking, listening). The two are told apart, so whoever
 * sits, lies or leans can read; what they read is drawn where the pose has it (`thingOf`). And how one sits down and gets up again. The arms are
 * brought to their places once for a body (arm-to-place.js); a frame only sets them.
 *
 * ```js
 * import { bindBody } from 'roamwright/geometry/bodies/skeleton.js';
 * import { poseHands, restPose } from 'roamwright/motion/people/pastimes.js';
 *
 * const body = bindBody(),
 *   now = { t: 12, own: 0.4, rest: 0, shift: 0 };
 * restPose(body, 'prone', now); // on the front, up on the elbows
 * poseHands(body, 'prone', 'read', now);
 * ```
 *
 * @level part
 * @need people who read, write, eat, lie on the grass, sit cross-legged, lean at a wall, sit down and get up
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { limbTo } from '../bodies/limb-to-place.js';
import { drawOf } from '../bodies/wander.js';
import { bindBody } from '../../geometry/bodies/skeleton.js';
import { groundPose, sitPose } from '../walking/body-poses.js';
import { solveBipedLeg } from '../walking/biped-leg.js';
import { reachTo } from './arm-to-place.js';
import { HANDS, HELD } from './pastime-places.js';

const CHEST = 1.12, // metres up a person at which the chest turns on the hips,
  NECK = [1.53, -0.025], // and the head on the chest: height and depth
  EYES = [0.1, 0.09], // the eyes from there, up and ahead
  EYES_LEAD = 0.72, // the share of a look down that the head goes; the eyes do the rest
  AHEAD = 0.27, // metres before the spot at which the hips of one who sits on the ground are (`groundPose`), and of all who rest there
  FLAT = Math.PI / 2;

/**
 * How a body rests besides `sit` and `ground`: where the hips are over the spot, `[metres up, metres before it]`, how far the trunk leans (radians, back is less than 0), the
 * chest and the head over that, and for each way of having the legs the ankles `[out, up, before the hips]`, the knees' way and the turn of the feet. `out` is from the middle
 * to the leg's own side.
 */
const LYING = 0.115,
  RESTS = {
    cross: {
      ...{ hips: [0.12, AHEAD], lean: 0.1, chest: 0.12, head: 0.04, arms: 'knees' },
      legs: [
        [{ ankle: [-0.13, 0.07, 0.24], knee: [1, 0.25, 0.55], foot: 0.5 }, { ankle: [-0.1, 0.08, 0.36], knee: [1, 0.3, 0.6], foot: 0.5 }],
        // one leg drawn up, the other folded before it
        [{ ankle: [-0.12, 0.07, 0.3], knee: [1, 0.2, 0.5], foot: 0.5 }, { ankle: [0.06, 0.09, 0.4], knee: [0.25, 1, 0.3], foot: null }],
      ], // prettier-ignore
    },
    lie: {
      ...{ hips: [LYING, AHEAD], lean: -FLAT, chest: 0.05, head: 0.3, arms: 'behind' },
      legs: [
        [{ ankle: [0.04, 0.09, 0.4], knee: [0.1, 1, 0], foot: null }, { ankle: [0.03, 0.075, 0.82], knee: [0.3, 1, 0], foot: 0.5 }],
        [{ ankle: [0.05, 0.09, 0.42], knee: [0.05, 1, 0], foot: null }, { ankle: [0.03, 0.09, 0.36], knee: [0.05, 1, 0], foot: null }],
        [{ ankle: [-0.03, 0.07, 0.82], knee: [0.4, 1, 0], foot: 0.6 }, { ankle: [-0.05, 0.16, 0.82], knee: [0.4, 1, 0], foot: 0.6 }],
      ], // prettier-ignore
    },
    prone: {
      ...{ hips: [LYING, AHEAD], lean: FLAT, chest: -0.82, head: -0.12, arms: 'propped' },
      legs: [
        [{ ankle: [0.04, 0.1, -0.83], knee: [0, -1, 0], foot: 1.2 }, { ankle: [0.02, 0.1, -0.83], knee: [0, -1, 0], foot: 1.2 }],
        [{ ankle: [0.02, 0.1, -0.83], knee: [0, -1, 0], foot: 1.2 }, { ankle: [-0.02, 0.46, -0.52], knee: [0, -1, 0], foot: 0.6 }],
        [{ ankle: [-0.05, 0.44, -0.5], knee: [0, -1, 0], foot: 0.6 }, { ankle: [-0.05, 0.47, -0.58], knee: [0, -1, 0], foot: 0.6 }],
      ], // prettier-ignore
    },
    // on hands and knees, on the way down to the front: nobody stays so
    fours: {
      ...{ hips: [0.5, -0.12], lean: 1.2, chest: 0.05, head: -0.5, arms: null },
      legs: [[{ ankle: [0.02, 0.09, -0.4], knee: [0.1, 0, 1], foot: 1.1 }, { ankle: [0.02, 0.09, -0.4], knee: [0.1, 0, 1], foot: 1.1 }]], // prettier-ignore
    },
    lean: {
      ...{ hips: [0.895, 0], lean: -0.1, chest: 0.02, head: 0.12, arms: 'folded' },
      legs: [
        [{ ankle: [0.02, 0.085, 0.2], knee: [0.1, 0, 1], foot: null }, { ankle: [-0.12, 0.085, 0.27], knee: [0.1, 0, 1], foot: null }],
        [{ ankle: [0.0, 0.085, 0.2], knee: [0.1, 0, 1], foot: null }, { ankle: [0.02, 0.42, -0.1], knee: [0.1, 0, 1], foot: 0.5 }],
      ], // prettier-ignore
    },
  };

/** The names of the ways a body rests that are posed here. */
export const RESTING = Object.freeze(Object.keys(RESTS).filter(name => name !== 'fours'));

/** All the ways a crowd's people rest: these, on a seat, and on the ground or a step. */
export const AT_REST = new Set(['sit', 'ground', ...RESTING]);

/** What the hands of one who rests may be at, by name; `chat` besides, with whoever shares their talk. */
export const PASTIMES = Object.freeze(['read', 'write', 'type', 'phone', 'eat', 'dine', 'listen', 'chat']);

const isSeat = name => name === 'sit' || name === 'ground' || name === 'cross',
  wayFor = (at, rest, atTable) => {
    const ways = HANDS[at];
    if (!ways) return null;
    return (
      (atTable && ways.table) || (rest === 'ground' && ways.knees) || (isSeat(rest) ? ways.lap : ways[RESTS[rest] ? rest : 'lean']) || null
    );
  };

const STILL = { t: 0, own: 0, rest: 0, shift: 0 },
  made = new WeakMap(); // by body: the legs and arms of each way, once worked out
let spare = null; // a person's body, posed only to read where a seat has it

// Where the hips' bone of one who rests so is, how far it leans and how far the chest does over it. Whoever stands is as the skeleton is.
function rootOf({ rig, size }, rest) {
  const told = RESTS[rest];
  if (told)
    return {
      ...{ y: told.hips[0] * size - rig.hipHeight * Math.cos(told.lean), z: told.hips[1] * size - rig.hipHeight * Math.sin(told.lean) },
      ...{ lean: told.lean, chest: told.chest },
    };
  if (rest !== 'sit' && rest !== 'ground') return { y: 0, z: 0, lean: 0, chest: 0 };
  spare ??= bindBody();
  restPose(spare, rest, STILL);
  const { root, chest } = spare;
  return { y: root.position.y, z: root.position.z, lean: root.rotation.x, chest: chest.rotation.x };
}

// What brings a point over the spot into the frame of an upright trunk.
function trunkOf(body, rest, lean) {
  const { y: ry, z: rz, lean: tips, chest } = rootOf(body, rest),
    bows = tips + chest + lean,
    back = ([x, y, z], by) => {
      const [c, s] = [Math.cos(by), Math.sin(by)];
      return [x, y * c + z * s, z * c - y * s];
    };
  return {
    way: way => back(way, bows),
    point([x, y, z]) {
      const [, up, ahead] = back([x, y - ry, z - rz], tips),
        [, over, before] = back([0, up - CHEST, ahead], bows - tips);
      return [x, CHEST + over, before];
    },
  };
}

// How far the head goes down for the eyes to be on a place of the trunk's own frame.
function lookingAt([, y, z]) {
  const up = NECK[0] + EYES[0] - y,
    ahead = z - NECK[1] - EYES[1] * 0.5;
  return clamp(Math.atan2(up, Math.max(0.05, ahead)) * EYES_LEAD, -0.3, 0.95);
}

const BEGIN = { trunk: [-0.5, 0, 0.12, -1.3, 0, 0, 0], behind: [-2.2, 0.2, 0.9, -2.2, 0, 0, 0], prone: [-0.9, -0.1, 0.12, -1.4, 0, 0, 0] };

function rowsOf(body, rest, at, atTable) {
  let own = made.get(body);
  if (!own) made.set(body, (own = {}));
  const known = ((own[at] ??= {})[rest] ??= {}),
    word = atTable ? 'table' : 'free';
  if (known[word] !== undefined) return known[word];
  const way = wayFor(at, rest, atTable);
  if (!way) return (known[word] = null);
  const trunk = trunkOf(body, rest, way.lean ?? 0),
    breadth = Math.abs(body.right.upper.position.x) || 0.2,
    right = body.right.side,
    arm = ({ trunk: within, place, held }, isRight, from) => {
      const side = isRight ? right : -right,
        mirrored = ([x, y, z]) => [x * side, y, z],
        spot = within ? mirrored(within) : trunk.point(mirrored(place)),
        [along, out] = HELD[held].map(each => (within ? mirrored(each) : trunk.way(mirrored(each))));
      return reachTo({ side, breadth, at: spot, along, out }, from);
    },
    from = at === 'behind' ? BEGIN.behind : rest === 'prone' ? BEGIN.prone : BEGIN.trunk,
    target = way.looks ?? (way.looksAt ? trunk.point(way.looksAt) : null);
  return (known[word] = {
    rows: [arm(way.left, false, from), arm(way.right, true, from)],
    // the hand that turns a page, and both with what is eaten at the mouth
    turns: at === 'read' ? arm({ ...way.right, ...raised(way.right) }, true, from) : null,
    // (bread is held in both hands, a fork in one)
    mouth: way.bites
      ? [
          way.bites === 'fork' ? null : arm({ trunk: [0.045, 1.49, 0.16], held: 'facing' }, false, BEGIN.trunk),
          arm({ trunk: [0.05, 1.5, 0.16], held: 'facing' }, true, BEGIN.trunk),
        ]
      : null,
    lean: way.lean ?? 0,
    head: target ? lookingAt(target) : null,
    thing: way.thing ?? null,
  });
}
// a hand on its way over the book with a page
const raised = ({ trunk: within, place }) => {
  const [, y, z] = within ?? place,
    over = [0.0, y + 0.07, z + 0.01];
  return within ? { trunk: over } : { place: over };
};

function setArm({ side, upper, fore, hand }, row, share, sway = 0) {
  const { rotation: a } = upper,
    { rotation: b } = fore,
    { rotation: c } = hand;
  a.set(lerp(a.x, row[0] + sway, share), lerp(a.y, side * row[1], share), lerp(a.z, side * row[2], share));
  b.set(lerp(b.x, row[3], share), lerp(b.y, side * row[5], share), lerp(b.z, 0, share));
  c.set(lerp(c.x, row[4], share), lerp(c.y, side * row[6], share), lerp(c.z, 0, share));
}

// The legs of a way of resting, by the body's own lengths.
function legsOf(body, rest) {
  let own = made.get(body);
  if (!own) made.set(body, (own = {}));
  if (own[`legs ${rest}`]) return own[`legs ${rest}`];
  const { hips, lean, legs } = RESTS[rest],
    { hipHeight, thigh, shin } = body.rig,
    { size } = body,
    [cos, sin] = [Math.cos(lean), Math.sin(lean)],
    inRoot = ([x, y, z]) => [x, y * cos + z * sin, z * cos - y * sin];
  return (own[`legs ${rest}`] = legs.map(two =>
    body.legs.map(({ side, at }, i) => {
      const { ankle, knee, foot } = two[i],
        [out, up, before] = ankle.map(v => v * size),
        from = [at[0], hipHeight, 0],
        to = inRoot([at[0] + side * out, up - hips[0] * size, before]),
        { turns, bend } = limbTo({ long: [thigh, shin], from, to: [to[0], to[1] + hipHeight, to[2]], joint: inRoot([side * knee[0], knee[1], knee[2]]) }); // prettier-ignore
      // a sole that is flat undoes all that turns it on the way
      return { turns, bend, foot: foot ?? -lean - turns[0] - bend };
    }),
  ));
}

/**
 * Rests a body: `sit`, `ground`, `cross`, `lie`, `prone` or `lean`, arms and head as they are when nothing is done.
 *
 * @param {import('../../geometry/bodies/skeleton.js').Body} body All of it is set but the fingers.
 * @param {string} name Which.
 * @param {{ t: number, own: number, rest: number, shift: number, perch?: number, table?: boolean }} now The clock, the figure's own draw 0 to 1, the breath's slow sway and where they
 *   look (-1 to 1), how many metres lower the feet of one on the `ground` stand, and, for `settlePose`, whether they sit at a `table`.
 * @returns {void}
 */
export function restPose(body, name, now) {
  const { t, own, rest, shift, perch = 0 } = now;
  body.chest.rotation.set(0, 0, 0);
  if (name === 'sit') return sitPose(body, rest, shift);
  if (name === 'ground') return groundPose(body, rest, shift, perch);
  const { root, chest, head, legs, rig, size } = body,
    { hips, lean, chest: bows, head: nods, arms, legs: ways } = RESTS[name],
    [cos, sin] = [Math.cos(lean), Math.sin(lean)],
    kind = Math.floor(own * 97) % ways.length;
  root.position.set(0, hips[0] * size - rig.hipHeight * cos, hips[1] * size - rig.hipHeight * sin);
  root.rotation.set(lean, 0, 0);
  chest.rotation.set(bows + 0.02 * rest, 0, 0);
  head.rotation.set(nods + 0.04 * rest, 0.3 * shift, 0.03 * rest);
  const set = legsOf(body, name)[kind];
  for (let i = 0; i < legs.length; i++) {
    const { thigh, shin, foot } = legs[i],
      { turns, bend, foot: sole } = set[i],
      // who lies on the front lets a raised foot swing
      swings = name === 'prone' && bend > 0.8 ? 0.16 * Math.sin(t * 0.9 + own * 20 + i * 1.7) : 0;
    thigh.rotation.set(turns[0], turns[1], turns[2]);
    shin.rotation.x = bend + swings;
    foot.rotation.x = sole;
  }
  if (!arms) {
    // straight down to the ground
    for (const { upper, fore, hand } of [body.left, body.right]) {
      upper.rotation.set(-lean - bows - 0.1, 0, 0);
      fore.rotation.set(-0.1, 0, 0);
      hand.rotation.set(-1.2, 0, 0);
    }
    return;
  }
  const still = rowsOf(body, name, arms, false);
  if (still) {
    setArm(body.left, still.rows[0], 1, 0.01 * rest);
    setArm(body.right, still.rows[1], 1, 0.01 * rest);
  }
}

// ── What goes on while they do it: seconds, each by the figure's own clock ──
const PAGE = { every: 34, takes: 1.6 },
  BITE = { every: 7.5, up: 0.7, stay: 0.9 },
  GLANCES = { every: 13, stays: 3.2 }, // up from the page, to whoever speaks, out over the lawn
  JOTS = { every: 17, writes: 0.72 }; // the share of it one writes; then one thinks

const within = (t, own, every) => {
  const long = every * (0.75 + 0.5 * own);
  return (t + own * 97) % long;
};

const turnHead = ({ rotation }, down, aside, share) =>
  rotation.set(lerp(rotation.x, down, share), lerp(rotation.y, aside, share), lerp(rotation.z, 0, share));

// `up`: how far they look up from it just now
const DOING = {
  read({ head, right }, { turns }, { t, own }, up) {
    const turned = within(t, own + 0.31, PAGE.every),
      over = Math.sin(Math.PI * clamp(turned / PAGE.takes, 0, 1));
    if (over > 0) setArm(right, turns, over);
    // the eyes go down the page
    head.rotation.x += 0.05 * (turned / PAGE.every) * (1 - up);
  },
  write({ right }, _way, { t, own }, up) {
    const at = within(t, own + 0.17, JOTS.every),
      stops = JOTS.writes * JOTS.every * 0.8,
      writes = sstep(0, 0.4, at) * sstep(stops, stops - 0.4, at) * (1 - up);
    right.hand.rotation.x += writes * 0.09 * Math.sin(t * 14 + own * 30);
    right.fore.rotation.y += writes * 0.06 * Math.sin(t * 1.4 + own * 9);
  },
  type({ left, right }, _way, { t, own }, up) {
    const goes = (1 - up) * sstep(-0.5, 0.1, Math.sin(t * 0.8 + own * 40));
    left.hand.rotation.x += goes * 0.07 * Math.sin(t * 17 + own * 13);
    right.hand.rotation.x += goes * 0.07 * Math.sin(t * 19 + own * 29);
  },
  eat({ head, left, right }, { mouth }, { t, own }) {
    const since = within(t, own, BITE.every),
      bite = sstep(0, BITE.up, since) * sstep(2 * BITE.up + BITE.stay, BITE.up + BITE.stay, since);
    if (bite <= 0) return;
    if (mouth[0]) setArm(left, mouth[0], bite);
    setArm(right, mouth[1], bite);
    turnHead(head, 0.12, 0, bite);
  },
  listen({ head }, _way, { t, own, rest, shift }) {
    const nods = Math.max(0, Math.sin(t * 2.2)) * sstep(0.86, 0.95, Math.sin(t * 0.23 + own * 31));
    head.rotation.set(-0.02 + 0.03 * rest + 0.09 * nods, 0.12 * shift, 0.02 * shift);
  },
};

DOING.dine = DOING.eat;

/**
 * Sets the hands and the head to what is done, over a body that rests (`restPose`) or stands.
 *
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Its arms, head and chest are turned; a body of a person's own lengths.
 * @param {string} rest How it rests.
 * @param {string} at One of `PASTIMES` but `chat`; what is not done so (nobody types leaning at a wall) leaves the body as it is.
 * @param {{ t: number, own: number, rest: number, shift: number, table?: boolean, share?: number }} now As for `restPose`; `table`: whether they sit at one,
 *   0.75 m high; `share`: how far they are into it, 0 (the hands as they rest) to 1.
 * @returns {boolean} Whether it was done.
 */
export function poseHands(body, rest, at, now) {
  const way = rowsOf(body, rest, at, !!now.table);
  if (!way) return false;
  const { t, own, rest: breath, shift, share = 1 } = now,
    { chest, head, left, right } = body,
    sway = 0.012 * breath,
    looksUp = within(t, own, GLANCES.every),
    up = sstep(0, 0.5, looksUp) * sstep(GLANCES.stays, GLANCES.stays - 0.6, looksUp);
  chest.rotation.x += way.lean * share;
  setArm(left, way.rows[0], share, sway);
  setArm(right, way.rows[1], share, sway);
  if (way.head !== null) {
    const down = way.head + 0.03 * breath,
      aside = 0.7 * (drawOf(Math.floor((t + own * 97) / GLANCES.every), own) - 0.5);
    turnHead(head, lerp(down, 0.02, up), lerp(0.05 * shift, aside, up), share);
  }
  if (share >= 1) DOING[at]?.(body, way, now, up);
  return true;
}

/**
 * What lies in the hands or before one who does this, and where.
 *
 * @param {import('../../geometry/bodies/skeleton.js').Body} body The same one.
 * @param {string} rest How it rests. @param {string} at What is done. @param {boolean} table Whether at a table.
 * @returns {?{ kind: string, trunk?: number[], place?: number[], hand?: string, tilt?: number }} Its middle in the frame of the upright trunk, over the spot, or in a hand; null for empty hands.
 */
export const thingOf = (body, rest, at, table) => rowsOf(body, rest, at, table)?.thing ?? null;

// ── Sitting down and getting up ──
const STANDS = { sit: 0.6, ground: 0.62, fours: -0.5 }, // metres before the spot at which one stands who is about to sit there, or behind it who kneels down
  BOWS = { sit: 0.62, ground: 0.95, fours: 0.1 }, // radians the trunk goes forward on the way, for the weight to stay over the feet
  _leg = [0, 0];

/**
 * How far before the spot of a seat, a step or a lawn one stands to sit down there.
 * @param {string} rest How they come to rest.
 * @returns {number} Metres; less than 0 behind it, where one goes down on hands and knees first.
 */
export const standsBefore = rest => STANDS[firstOf(rest)] ?? 0;

// By which way of resting one comes to another: onto the back from sitting, onto the front from hands and knees.
const firstOf = name => (name === 'sit' || name === 'lean' ? name : name === 'prone' ? 'fours' : 'ground');

/**
 * How long it takes to come to rest so, or to get up.
 * @param {string} rest
 * @returns {number} Seconds.
 */
export const settlesIn = rest => (rest === 'sit' ? 1.5 : rest === 'lean' ? 0.9 : rest === 'ground' ? 2.1 : 4.2);

const boneList = ({ root, chest, head, arms, legs }) => [root, chest, head, ...arms.flatMap(({ upper, fore, hand }) => [upper, fore, hand]), ...legs.flatMap(({ thigh, shin, foot }) => [thigh, shin, foot])]; // prettier-ignore

function keep(body) {
  let store = made.get(body);
  if (!store) made.set(body, (store = {}));
  store.bones ??= boneList(body);
  store.was ??= new Float64Array(store.bones.length * 3 + 3);
  const { bones, was } = store,
    { position } = body.root;
  for (let i = 0; i < bones.length; i++) {
    const { x, y, z } = bones[i].rotation;
    was[i * 3] = x;
    was[i * 3 + 1] = y;
    was[i * 3 + 2] = z;
  }
  was.set([position.x, position.y, position.z], bones.length * 3);
  return store;
}
function mixFrom({ bones, was }, body, share) {
  const { position } = body.root,
    end = bones.length * 3;
  for (let i = 0; i < bones.length; i++) {
    const { rotation } = bones[i];
    rotation.set(lerp(was[i * 3], rotation.x, share), lerp(was[i * 3 + 1], rotation.y, share), lerp(was[i * 3 + 2], rotation.z, share));
  }
  position.set(lerp(was[end], position.x, share), lerp(was[end + 1], position.y, share), lerp(was[end + 2], position.z, share));
}

/**
 * Rests a body that is on its way down to the spot, or up from it: the feet stay where they stand, the trunk goes forward over them and the hips down, and from the
 * ground on into how they lie. The body is posed as it stands when this is asked.
 *
 * @param {import('../../geometry/bodies/skeleton.js').Body} body
 * @param {string} name How they come to rest.
 * @param {number} settled How far they are, 0 (standing before the spot) to 1.
 * @param {Parameters<typeof restPose>[2]} now As for `restPose`; to a `table` one comes from beside the chair, and not from before it.
 * @returns {void}
 */
export function settlePose(body, name, settled, now) {
  if (settled >= 1) return restPose(body, name, now);
  const first = firstOf(name),
    isMore = first !== name,
    down = isMore ? Math.min(1, settled / 0.62) : settled;
  const stood = keep(body),
    { perch = 0, table = false } = now,
    at = table ? 0 : (STANDS[first] ?? 0), // (to a chair at a table one comes from beside it)
    end = stood.bones.length * 3;
  stood.was[end + 1] -= perch;
  stood.was[end + 2] += at;
  restPose(body, first, now);
  if (first === 'lean') return mixFrom(stood, body, sstep(0, 1, down));
  const { root, legs, rig, size, chest } = body,
    ankle = legs.length ? ankleOf(body, 0) : 0;
  const share = sstep(0, 1, down);
  mixFrom(stood, body, share);
  const bow = BOWS[first] * Math.sin(Math.PI * down) ** 1.3;
  // the trunk bows from the hips, which stay where they are: the root turns about the ground
  const tips = root.rotation.x,
    high = rig.hipHeight;
  root.rotation.x += bow;
  root.position.y += high * (Math.cos(tips) - Math.cos(tips + bow));
  root.position.z += high * (Math.sin(tips) - Math.sin(tips + bow));
  chest.rotation.x += bow * 0.15;
  body.head.rotation.x -= bow * 0.5;
  // the arms go forward for balance, and keep clear of the ground
  for (const { upper, fore } of body.arms) {
    upper.rotation.x -= bow * 0.75;
    fore.rotation.x -= bow * 0.45;
  }
  for (const { side, thigh, shin, foot } of legs) {
    const lean = root.rotation.x,
      hipY = root.position.y + high * Math.cos(lean),
      hipZ = root.position.z + high * Math.sin(lean),
      footZ = lerp(at + 0.02, ankle, share);
    solveBipedLeg(_leg, rig, footZ - hipZ - side * 0.02 * size, rig.ankleHeight - perch - hipY);
    thigh.rotation.x = _leg[0] - lean;
    shin.rotation.x = _leg[1];
    foot.rotation.x = -_leg[0] - _leg[1];
  }
  if (!isMore || settled <= 0.62) return;
  const sat = keep(body);
  restPose(body, name, now);
  mixFrom(sat, body, sstep(0.62, 1, settled));
}
// how far before the spot the ankle of a leg stands in the pose the body has
function ankleOf({ root, legs, rig }, i) {
  const { thigh, shin } = legs[i],
    lean = root.rotation.x,
    a = lean + thigh.rotation.x;
  return root.position.z + rig.hipHeight * Math.sin(lean) - rig.thigh * Math.sin(a) - rig.shin * Math.sin(a + shin.rotation.x);
}
