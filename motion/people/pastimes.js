/**
 * What people do who stay in a place for a while: how the body rests (cross-legged on a lawn, on the back, on the front over a book, leaning at a wall, beside
 * the seat and the ground of body-poses.js) and what the hands are at meanwhile (reading, writing, typing, eating, talking, listening). The two are told apart, so whoever
 * sits, lies or leans can read; what they read is drawn where the pose has it (`thingOf`). How one sits down there and gets up again is in settling-down.js. The arms are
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
 * @need people who read, write, eat, lie on the grass, sit cross-legged, lean at a wall
 * @module
 */
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { limbTo } from '../bodies/limb-to-place.js';
import { keepPose, mixFrom } from '../bodies/kept-pose.js';
import { unit } from '../../math/numbers/vectors.js';
import { drawOf } from '../bodies/wander.js';
import { reachTo, turn } from './arm-to-place.js';
import { GRASPS, handAt, handAtPen, hungOn } from './pastime-grasps.js';
import { HANDS, HELD } from './pastime-places.js';
import { REST_WAYS, wayOf } from './rest-ways.js';

const CHEST = 1.12, // metres up a person at which the chest turns on the hips,
  NECK = [1.53, -0.025], // and the head on the chest: height and depth
  EYES = [0.1, 0.09], // the eyes from there, up and ahead
  EYES_LEAD = 0.5, // the share of a look down that the head goes; the eyes do the rest
  THIGH = [0.082, 0.062]; // metres from the middle of a thigh to its top, at the hip and at the knee

/** All the ways a crowd's people rest. */
export const AT_REST = new Set(Object.keys(REST_WAYS).filter(name => name !== 'fours'));

/** What the hands of one who rests may be at, by name; `chat` besides, with whoever shares their talk. */
export const PASTIMES = Object.freeze([
  'read',
  'write',
  'type',
  'phone',
  'eat',
  'drink',
  'dine',
  'play',
  'sweep',
  'rake',
  'serve',
  'choose',
  'fill',
  'browse',
  'scan',
  'push',
  'basket',
  'carry',
  'listen',
  'doze',
  'chat',
]);

const isSeat = name => name === 'sit' || name === 'ground' || name === 'cross' || name === 'stretch',
  wayFor = (at, rest, atTable) => {
    const ways = HANDS[at];
    if (!ways) return null;
    return (atTable && ways.table) || (isSeat(rest) ? ways.lap : ways[REST_WAYS[rest] ? rest : 'lean']) || null;
  };

const made = new WeakMap(); // by body: the legs and arms of each way, once worked out
function madeOf(body, name) {
  let own = made.get(body);
  if (!own) made.set(body, (own = {}));
  return (own[name] ??= new Map());
}
// Each way, and each height of a step under it, has rows of its own.
const PERCHES = 40, // to a metre
  keyOf = (at, { table = false, perch = 0 }) => at * 200 + Math.min(99, Math.round(perch * PERCHES)) * 2 + (table ? 1 : 0);

// Where the hips' bone of one who rests so is, how far it leans and how far the chest does over it. Whoever stands is as the skeleton is.
function rootOf({ rig, size }, way) {
  if (!way) return { y: 0, z: 0, lean: 0, chest: 0 };
  const { hips, lean, chest } = way;
  return { y: hips[0] * size - rig.hipHeight * Math.cos(lean), z: hips[1] * size - rig.hipHeight * Math.sin(lean), lean, chest };
}

// What brings a point over the spot into the frame of an upright trunk.
function trunkOf(body, resting, lean) {
  const { y: ry, z: rz, lean: tips, chest } = rootOf(body, resting),
    bows = tips + chest + lean,
    back = ([x, y, z], by) => {
      const [c, s] = [Math.cos(by), Math.sin(by)];
      return [x, y * c + z * s, z * c - y * s];
    };
  return {
    bows,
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
  return clamp(Math.atan2(up, Math.max(0.05, ahead)) * EYES_LEAD, -0.3, 0.5);
}

const BEGIN = {
  trunk: [-0.5, 0, 0.12, -1.3, 0, 0, 0],
  behind: [-2.2, 0.2, 0.9, -2.2, 0, 0, 0],
  back: [0.75, 0, 0.25, -0.1, -1.1, 0, 0],
  supine: [-0.3, 0, 0.1, -1.6, 0.6, 1.3, -0.4], // the palm up, the elbow at the side
  prone: [-0.9, -0.1, 0.12, -1.4, 0, 0, 0],
};

// The tops of the thighs of one who sits so: how high they are at a distance before the hips, and how steep. What lies in a lap lies there.
function lapOf(body, resting, legs, wanted, isHeldUp) {
  const { hips, lean } = resting,
    { thigh } = body.rig,
    { size } = body,
    knees = body.legs.map(({ at }, i) => {
      const way = jointAt([0, 0, 0], legs[i].turns, thigh);
      return {
        x: at[0] + way[0],
        up: way[1] * Math.cos(lean) - way[2] * Math.sin(lean),
        ahead: way[2] * Math.cos(lean) + way[1] * Math.sin(lean),
      };
    }),
    top = ahead =>
      Math.max(
        ...knees.map(knee => {
          const along = clamp(ahead / Math.max(0.12, knee.ahead), 0, 1.12);
          return hips[0] * size + knee.up * along + lerp(THIGH[0], THIGH[1], along) * size;
        }),
      );
  // (on knees that are drawn up it lies nearer, before it would slide over them)
  const drawnUp = knees.every(({ up }) => up > 0.2 * size),
    least = Math.min(...knees.map(({ ahead }) => ahead)),
    at = !drawnUp ? wanted : isHeldUp ? least : Math.min(wanted, 0.72 * least);
  if (drawnUp && isHeldUp) return { high: top(at) - 0.05, steep: 0.2, ahead: hips[1] * size + at }; // (what is held up leans on the knees)
  return { high: top(at), steep: Math.atan2(top(at + 0.08) - top(at - 0.08), 0.16), ahead: hips[1] * size + at };
}
function jointAt([x, y, z], [turnX, turnY, turnZ], long) {
  const bone = turn([turnX, turnY, turnZ])[1];
  return [x - bone[0] * long, y - bone[1] * long, z - bone[2] * long];
}

// The rows of the arms, the head and the thing of one who rests in the way `n` and is at something.
function rowsOf(body, rest, n, at, now) {
  const known = madeOf(body, `${at} ${rest}`),
    key = keyOf(n, now);
  if (known.has(key)) return known.get(key);
  const way = wayFor(at, rest, now.table),
    resting = REST_WAYS[rest]?.[n] ?? null;
  let rows = null;
  if (way) {
    const trunk = trunkOf(body, resting, way.lean ?? 0),
      breadth = Math.abs(body.right.upper.position.x) || 0.2,
      right = body.right.side,
      isHeldUp = !!GRASPS[way.right.grasp]?.lies,
      lap = way.onLap && lapOf(body, resting, legsOf(body, rest, n, now), way.onLap, isHeldUp),
      steep = lap ? clamp(lap.steep, -0.12, 0.9) : 0,
      [cos, sin] = [Math.cos(steep), Math.sin(steep)],
      // `[out, above, along]` from the middle of what lies on the thighs, as they slope
      laid = ([x, y, z]) => [x, lap.high + y * cos + z * sin, lap.ahead + z * cos - y * sin],
      thing = way.thing
        ? thingIn(trunk, way.thing, lap && way.thing.lap ? { place: laid(way.thing.lap), steep, held: isHeldUp } : null)
        : null,
      arm = ({ trunk: within, place, lap: onLap, held, grasp }, isRight, from, by = null) => {
        const side = isRight ? right : -right,
          mirrored = ([x, y, z]) => [x * side, y, z],
          how = GRASPS[grasp],
          wrist = at === 'back' ? 1.35 : undefined;
        if (how?.lies || how?.pen) {
          // about the thing itself, wherever that is
          const goal = how.lies ? handAt(how, by ? { ...thing.in, at: by } : thing.in) : handAtPen(how, penOn(by ? { ...thing.in, at: by } : thing.in, way.pen)); // prettier-ignore
          return reachTo({ side, breadth, at: mirrored(goal.at), along: mirrored(goal.along), out: mirrored(goal.out), wrist }, from);
        }
        const spot = within ? mirrored(within) : trunk.point(mirrored(onLap ? laid(onLap) : place)),
          slopes = ([x, y, z]) => (onLap ? [x, y * cos + z * sin, z * cos - y * sin] : [x, y, z]),
          [along, out] = HELD[held].map(each => (within ? mirrored(each) : trunk.way(slopes(mirrored(each)))));
        return reachTo({ side, breadth, at: spot, along, out, thick: how?.round, wrist }, from);
      },
      from =
        at === 'behind'
          ? BEGIN.behind
          : at === 'back'
            ? BEGIN.back
            : rest === 'prone'
              ? BEGIN.prone
              : GRASPS[way.left?.grasp]?.lies
                ? BEGIN.supine
                : BEGIN.trunk,
      looks = way.looks ?? (way.looksAt ? trunk.point(way.looksAt) : thing ? thing.in.at : null);
    rows = {
      rows: [way.left && arm(way.left, false, from), arm(way.right, true, from)],
      turns:
        at === 'read'
          ? arm(...raised(way.right, thing, from))
          : way.next
            ? arm({ ...way[way.next.hand], trunk: way.next.trunk }, way.next.hand === 'right', from)
            : null, // the hand that turns a page, goes to another chord, or to a shelf
      mouth: way.bites ? [way.left?.grasp === 'bread' ? arm(way.left, false, from, MOUTH.bread) : null, arm(toMouth(way), true, from, MOUTH[way.right.grasp])] : null, // prettier-ignore
      lean: way.lean ?? 0,
      head: looks ? lookingAt(looks) : null,
      thing: thing?.drawn ?? null,
      also: way.also ? { kind: way.also, hung: hungOn(GRASPS.pen) } : null,
    };
  }
  known.set(key, rows);
  return rows;
}
// a hand on its way over the book with a page, or over what it lies on
const TURNS = [-0.05, 0.05, 0.02];
function raised(way, thing, from) {
  if (way.grasp && GRASPS[way.grasp].lies) return [way, true, from, thing.in.at.map((v, k) => v + TURNS[k])];
  const frame = ['trunk', 'place', 'lap'].find(name => way[name]),
    [, y, z] = way[frame];
  return [{ ...way, [frame]: [0, y + 0.07, z + 0.01] }, true, from];
}

// Where what is bitten or drunk from comes to: its middle, in the upright trunk; bread is held in both hands, a fork or a cup in one.
const MOUTH = { bread: [0, 1.5, 0.19], pen: [-0.05, 1.535, 0.13] },
  toMouth = way => (way.right.grasp === 'cup' ? { trunk: [0.03, 1.51, 0.15], held: 'facing', grasp: 'cup' } : way.right);

// Where a pen stands on a thing: on the side of the hand that has it, leaning over that shoulder; `pen`: its end, in the thing's own frame.
const PEN = { lean: [0.42, 0.78, -0.47], fingers: [-0.45, -0.3, 0.84] };
function penOn({ at, x, y, z }, end) {
  const out = way => x.map((v, k) => v * way[0] + y[k] * way[1] + z[k] * way[2]),
    from = out(end);
  return { at: at.map((v, k) => v + from[k]), way: unit(out(PEN.lean)), fingers: unit(out(PEN.fingers)) };
}

// A thing of a row of pastime-places.js: `in`, how it lies in the frame of the upright trunk, and `drawn`, where whoever draws it has it from: the spot, the chest or the hand.
function thingIn(trunk, { kind, trunk: within, place, tilt = 0, hand }, onLap) {
  const over = onLap?.place ?? place,
    raised = tilt + (onLap?.steep ?? 0) + (within ? 0 : trunk.bows),
    [c, s] = [Math.cos(raised), Math.sin(raised)],
    lies = { at: within ?? (over ? trunk.point(over) : null), x: [1, 0, 0], y: [0, c, -s], z: [0, s, c] };
  if (hand) return { in: lies, drawn: { kind, hung: hungOn(GRASPS[hand]) } };
  // (what is held up off the lap goes with the chest, as the hands do)
  if (within || onLap?.held) return { in: lies, drawn: { kind, trunk: lies.at, tilt: raised } };
  return { in: lies, drawn: { kind, place: over, tilt: tilt + (onLap?.steep ?? 0) } };
}

function setArm({ side, upper, fore, hand }, row, share, sway = 0) {
  const { rotation: a } = upper,
    { rotation: b } = fore,
    { rotation: c } = hand;
  a.set(lerp(a.x, row[0] + sway, share), lerp(a.y, side * row[1], share), lerp(a.z, side * row[2], share));
  b.set(lerp(b.x, row[3], share), lerp(b.y, side * row[5], share), lerp(b.z, 0, share));
  c.set(lerp(c.x, row[4], share), lerp(c.y, side * row[6], share), lerp(c.z, 0, share));
}

// The legs of a way of resting, by the body's own lengths, their feet `perch` metres lower than where one sits.
function legsOf(body, rest, n, { perch = 0 }) {
  const known = madeOf(body, rest),
    key = keyOf(n, { perch });
  if (known.has(key)) return known.get(key);
  const { hips, lean, legs } = REST_WAYS[rest][n],
    { hipHeight, thigh, shin } = body.rig,
    { size } = body,
    [cos, sin] = [Math.cos(lean), Math.sin(lean)],
    inRoot = ([x, y, z]) => [x, y * cos + z * sin, z * cos - y * sin],
    posed = body.legs.map(({ side, at }, i) => {
      const { ankle, knee, foot } = legs[i],
        [out, up, before] = ankle.map(v => v * size),
        to = inRoot([at[0] + side * out, up - perch - hips[0] * size, before]),
        { turns, bend } = limbTo({ long: [thigh, shin], from: [at[0], hipHeight, 0], to: [to[0], to[1] + hipHeight, to[2]], joint: inRoot([side * knee[0], knee[1], knee[2]]) }); // prettier-ignore
      // a sole that is flat undoes all that turns it on the way
      return { turns, bend, foot: foot ?? -lean - turns[0] - bend };
    });
  known.set(key, posed);
  return posed;
}

/**
 * Rests a body: `sit`, `ground`, `cross`, `stretch`, `lie`, `prone` or `lean`, arms and head as they are when nothing is done.
 *
 * @param {import('../../geometry/bodies/skeleton.js').Body} body All of it is set but the fingers.
 * @param {string} name Which.
 * @param {{ t: number, own: number, rest: number, shift: number, perch?: number, table?: boolean, skirt?: boolean, at?: string | null, share?: number }} now The clock, the figure's own draw 0 to 1, the breath's slow sway and where they
 *   look (-1 to 1), how many metres lower the feet of one on the `ground` stand, and, whether they sit at a `table`, and whether they wear a `skirt`. What they are `at` with something in the lap, and how far into it, 0 to 1: the legs lie for that.
 * @returns {void}
 */
export function restPose(body, name, now) {
  const { own, at, share = 1 } = now,
    idle = wayOf(name, own, now),
    works = at ? wayOf(name, own, now, true) : idle;
  if (idle === works || share >= 1) return restIn(body, name, works, now);
  restIn(body, name, idle, now);
  if (share <= 0) return;
  const idly = keepPose(body, 'idle');
  restIn(body, name, works, now);
  mixFrom(idly, body, share);
}

function restIn(body, name, n, now) {
  const { t, own, rest, shift } = now,
    way = REST_WAYS[name][n],
    { root, chest, head, legs } = body,
    { y, z } = rootOf(body, way),
    seated = isSeat(name);
  root.position.set(0, y, z);
  root.rotation.set(way.lean, 0, 0);
  // (whoever sits turns a little at the waist, to where they look)
  chest.rotation.set(
    way.chest + 0.02 * rest,
    seated ? 0.1 * shift + 0.16 * (((own * 57) % 1) - 0.5) : 0,
    seated ? 0.05 * (((own * 31) % 1) - 0.5) : 0,
  );
  head.rotation.set(way.head + 0.04 * rest, 0.3 * shift, 0.03 * rest);
  const set = legsOf(body, name, n, now);
  for (let i = 0; i < legs.length; i++) {
    const { thigh, shin, foot } = legs[i],
      { turns, bend, foot: sole } = set[i],
      // who lies on the front lets a raised foot swing
      swings = name === 'prone' && bend > 0.8 ? 0.16 * Math.sin(t * 0.9 + own * 20 + i * 1.7) : 0;
    thigh.rotation.set(turns[0], turns[1], turns[2]);
    shin.rotation.x = bend + swings;
    foot.rotation.x = sole;
  }
  if (!way.arms) {
    // straight down to the ground
    for (const { upper, fore, hand } of [body.left, body.right]) {
      upper.rotation.set(-way.lean - way.chest - 0.1, 0, 0);
      fore.rotation.set(-0.1, 0, 0);
      hand.rotation.set(-1.2, 0, 0);
    }
    return;
  }
  const still = rowsOf(body, name, n, way.arms, now.perch ? { perch: now.perch } : LEVEL);
  if (still) {
    setArm(body.left, still.rows[0], 1, 0.01 * rest);
    setArm(body.right, still.rows[1], 1, 0.01 * rest);
  }
}
const LEVEL = Object.freeze({ perch: 0 });

// ── What goes on while they do it: seconds, each by the figure's own clock ──
const PAGE = { every: 34, takes: 1.6 },
  BITE = { every: 7.5, up: 0.7, stay: 0.9 },
  SIP = { every: 16, up: 0.9, stay: 1.1, back: -0.16 }, // and how far the head goes back, radians
  GLANCES = { every: 13, stays: 3.2 }, // up from the page, to whoever speaks, out over the lawn
  TUNE = { strums: 1.7, rests: 23, chord: 2.6 }, // strums a second, and how often one stops, and goes to another chord, seconds
  SWEEP = { turns: 0.42, wide: 0.34 }, // strokes there and back a second, and how far to a side, radians
  JOTS = { every: 17, writes: 0.72 }, // the share of it one writes; then one thinks
  SHELF = { every: 11, takes: 1.1, stays: 0.7, up: -0.12 }, // to the shelf for the next, and how far the head goes back to look there, radians
  ALONG = { every: 4.2, stays: 0.55 }, // from one coat of a rail to another, and the share of it one looks at that one
  FILLS = { every: 3.4, up: -0.08 }, // from the carton up to the shelf and back
  TILL = { every: 2.6, turned: 0.5 }; // from one of what is sold to the next, and how far one turns from the belt to the well, radians

const within = (t, own, every) => {
  const long = every * (0.75 + 0.5 * own);
  return (t + own * 97) % long;
};

// How far a hand is on its way to the mouth, 0 to 1.
function atMouth({ every, up, stay }, t, own) {
  const since = within(t, own, every);
  return sstep(0, up, since) * sstep(2 * up + stay, up + stay, since);
}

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
  sweep({ chest, hips }, _way, { t, own }) {
    // from one side to the other, quicker on the way there than back
    const turned = t * SWEEP.turns * TAU + own * 40,
      swings = Math.sin(turned + 0.5 * Math.sin(turned));
    chest.rotation.y += SWEEP.wide * swings;
    if (hips) hips.rotation.y += 0.25 * SWEEP.wide * swings;
  },
  serve({ chest, right }, _way, { t, own }) {
    const turned = t * 1.9 + own * 60,
      stirs = sstep(-0.3, 0.2, Math.sin(turned * 0.21));
    right.upper.rotation.x += 0.09 * stirs * Math.sin(turned);
    right.upper.rotation.z += 0.07 * stirs * Math.cos(turned);
    chest.rotation.y += 0.16 * (1 - stirs);
  },
  // one is looked at, set back, and the next taken down
  choose({ chest, head, right }, { turns }, { t, own }) {
    const { every, takes, stays, up } = SHELF,
      since = within(t, own + 0.23, every),
      out = sstep(0, takes, since) * sstep(2 * takes + stays, takes + stays, since);
    if (out > 0) {
      setArm(right, turns, out);
      turnHead(head, up, 0.12 * (drawOf(Math.floor((t + own * 97) / every), own) - 0.5), out);
      chest.rotation.x += 0.08 * out;
    } else right.fore.rotation.y += 0.1 * Math.sin(t * 0.9 + own * 50); // what is written on its back
  },
  browse({ chest, head, right }, { turns }, { t, own }) {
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
    turnHead(head, FILLS.up, 0.1 * (drawOf(Math.floor((t + own * 97) / FILLS.every), own) - 0.5), over);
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
    const sip = atMouth(SIP, t, own);
    if (sip <= 0) return;
    setArm(right, mouth[1], sip);
    turnHead(head, SIP.back, 0, sip);
  },
  eat({ head, left, right }, { mouth }, { t, own }) {
    const bite = atMouth(BITE, t, own);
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
DOING.rake = DOING.sweep;

const handsOf = (body, rest, at, now) => rowsOf(body, rest, REST_WAYS[rest] ? wayOf(rest, now.own, now, true) : 0, at, now);

/**
 * Sets the hands and the head to what is done, over a body that rests (`restPose`) or stands.
 *
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Its arms (`left`, `right`), `head` and `chest` are turned; a body of a person's own lengths.
 * @param {string} rest How it rests.
 * @param {string} at One of `PASTIMES` but `chat`; what is not done so (nobody types leaning at a wall) leaves the body as it is.
 * @param {{ t: number, own: number, rest: number, shift: number, table?: boolean, perch?: number, skirt?: boolean, share?: number }} now As for `restPose`; `table`: whether they sit at one,
 *   0.75 m high; `share`: how far they are into it, 0 (the hands as they rest) to 1.
 * @returns {boolean} Whether it was done.
 */
export function poseHands(body, rest, at, now) {
  const way = handsOf(body, rest, at, now);
  if (!way) return false;
  const { t, own, rest: breath, shift, share = 1 } = now,
    { chest, head, left, right } = body,
    sway = 0.012 * breath,
    looksUp = within(t, own, GLANCES.every),
    up = at === 'doze' ? 0 : sstep(0, 0.5, looksUp) * sstep(GLANCES.stays, GLANCES.stays - 0.6, looksUp);
  chest.rotation.x += way.lean * share;
  if (way.rows[0]) setArm(left, way.rows[0], share, sway);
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
 * @param {string} rest How it rests. @param {string} at What is done. @param {Parameters<typeof poseHands>[3]} now As for `poseHands`.
 * @returns {?{ thing: ?{ kind: string, trunk?: number[], place?: number[], hung?: number[], tilt?: number }, also: ?{ kind: string, hung: number[] } }} `thing`: its middle in the frame of
 *   the upright trunk, over the spot, or how it hangs on the right hand (`hungOn`); `also`: a pen or a fork in that hand; null where nothing is done.
 */
export const thingOf = (body, rest, at, now) => handsOf(body, rest, at, now);

/**
 * How the fingers of one who does this lie.
 *
 * @param {string} at What is done. @param {string} rest How they rest. @param {boolean} table Whether at a table. @param {boolean} isRight Which hand.
 * @returns {?string} One of `GRASPS` (pastime-grasps.js); null for a hand at its ease.
 */
export function graspOf(at, rest, table, isRight) {
  const way = wayFor(at, rest, table)?.[isRight ? 'right' : 'left'];
  return way ? (way.grasp ?? LIES_SO[way.held] ?? null) : null;
}
const LIES_SO = { flat: 'laid', rests: 'laid', across: 'laid', props: 'flat' };
