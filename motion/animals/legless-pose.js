/**
 * How a beast without legs goes (limbed-pose.js hands it here): it winds, and every part of it passes where its neck has passed; it lies along the ground it is on,
 * coils up to rest, raises its neck to threaten and throws it out to strike, and rolls over dead. In the air its waves run down it and its wings, if it has any,
 * bear it. No Three.js: only the bones' own turns and the place of the hips' bone are written.
 *
 * ```js
 * const joints = { hips: [0.1, 0], spine: [0.1, 0.3], chest: [0.1, 0.6], neck: [0.1, 0.8], neck2: [0.1, 0.9], poll: [0.1, 1] };
 * const build = { legless: true, hip: 1, joints, trunk: [[0.1, -1], [0.1, 0.9]], head: { long: 0.1 } };
 * const chain = bindLegless({}, build); // with the figure's bones by name
 * ```
 *
 * @level part
 * @need a serpent or a worm that winds along the ground and coils up
 * @module
 */
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { ridden, setWings } from './limbed-flight.js';
import { bendNeck, neckOf } from './limbed-neck.js';
import { blowAt } from './saurian-pose.js';

const WAVES = 1.9, // bends to its length
  MARKS = 32, // places of its path it remembers to a length of its body
  TIGHTEST = 0.14, // of its length: turning on less than this it swings round whole instead of following its own path
  COILS = 1.3, // how often it is wound round when it rests
  WINDS_IN = 0.9, // and how much tighter its fore end lies than its hind one
  OVER = 2.75; // radians a dead one is rolled over

/**
 * @typedef {object} CrawlManner How a beast without legs winds.
 * @property {number} [waves] Bends to its length (1.9). @property {number} [bend] How far it winds to either side of its way, radians (0.95).
 */

/**
 * The bones of a beast without legs as one chain, with the path it has gone.
 *
 * @param {Object<string, object>} bones The figure's bones by name.
 * @param {import('../../geometry/animals/limbed-landmarks.js').LimbedBuild} build The beast as numbers: read are its height `hip`, the places
 *   of its `joints` and its `trunk`.
 * @returns {object | null} What `leglessPose` moves on; null for a build that has legs.
 */
export function bindLegless(bones, build) {
  if (!build.legless) return null;
  const { hip, joints, trunk } = build,
    middle = joints.hips[1],
    placeOf = name => joints[name === 'head' ? 'poll' : name],
    chain = (names, end) =>
      names.map((name, i) => {
        const [up, along] = placeOf(name),
          [upNext, next] = names[i + 1] ? placeOf(names[i + 1]) : end;
        return {
          bone: bones[name],
          from: (along - middle) * hip,
          to: (next - middle) * hip,
          falls: Math.atan2(up - upNext, Math.abs(next - along)), // how its middle line sinks, as the body thins towards its end
        };
      }),
    tip = row => [row[0], row[1]],
    tail = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'].filter(name => joints[name]),
    long = (trunk.at(-1)[1] - trunk[0][1]) * hip;
  return {
    fore: chain(['hips', 'spine', 'chest', ...neckOf(build), 'head'], [joints.poll[0], joints.poll[1] + build.head.long]),
    hind: chain(tail, tip(trunk[0])),
    necks: neckOf(build).length,
    long,
    behind: (middle - trunk[0][1]) * hip,
    marks: new Float64Array(MARKS), // which way it went at every 1 / MARKS of a length gone
    marked: 0,
    gone: 0, // metres of its own length
    yaw: 0,
    turns: 0, // radians to a metre
    winds: 0,
  };
}

/** Lays its path straight behind it, as if it had come from there. */
function straighten(path, yaw) {
  path.marks.fill(yaw);
  path.yaw = yaw;
  path.turns = 0;
}

// On by so many metres of its body, turning by so many radians.
function follow(path, metres, turning) {
  const { marks, long } = path,
    step = long / MARKS,
    // turned on the spot, it is all of it turned; on its way, what is behind keeps to where the neck went
    whole = turning ? 1 - Math.min(1, Math.abs(metres / turning) / (TIGHTEST * long)) : 0;
  if (whole) for (let i = 0; i < MARKS; i++) marks[i] += turning * whole;
  path.yaw += turning;
  path.gone += metres;
  if (Math.abs(metres) > 1e-6)
    path.turns = lerp(path.turns, clamp(turning / metres, -2 / long, 2 / long), Math.min(1, (6 * Math.abs(metres)) / long));
  const now = Math.floor(path.gone / step);
  for (let i = Math.max(path.marked + 1, now - MARKS + 1); i <= now; i++) marks[((i % MARKS) + MARKS) % MARKS] = path.yaw;
  path.marked = now;
}

// Which way it went, or is about to go, so far along itself from its hips.
function wayAt(path, along) {
  if (along >= 0) return path.yaw + path.turns * along * 0.6;
  const { marks, long, marked, gone } = path,
    s = Math.max((gone + along) / (long / MARKS), marked - MARKS + 1.001),
    i = Math.floor(s),
    share = s - i,
    next = i + 1 > marked ? path.yaw : marks[(((i + 1) % MARKS) + MARKS) % MARKS];
  return lerp(
    marks[((i % MARKS) + MARKS) % MARKS],
    next,
    i + 1 > marked ? share / Math.max(share, gone / (long / MARKS) - marked, 1e-6) : share,
  );
}

const NOD = 0,
  TURN = 1,
  ROLL = 2,
  quat = new Float64Array(4);
// `quat` turned further by an angle about one of its own axes.
function further(axis, angle) {
  const sine = Math.sin(angle / 2),
    cosine = Math.cos(angle / 2),
    b = (axis + 1) % 3,
    d = (axis + 2) % 3,
    own = quat[axis],
    one = quat[b],
    two = quat[d],
    w = quat[3];
  quat[axis] = own * cosine + w * sine;
  quat[b] = one * cosine + two * sine;
  quat[d] = two * cosine - one * sine;
  quat[3] = w * cosine - own * sine;
}
const straight = () => {
  quat[0] = quat[1] = quat[2] = 0;
  quat[3] = 1;
};

// What the one being set does in this frame, and how far along it the bones are laid out: one record for all, so that no frame makes any.
const lay = {
    path: null,
    t: 0,
    seed: 0,
    yaw: 0,
    scale: 1,
    ground: null,
    lifted: 0,
    k: 0,
    phase: 0,
    amp: 0,
    roll: 0,
    curl: 0,
    kick: 0,
    swell: 0,
    pitch: 0,
  },
  // of the bone before: where it ends in the world, which way it lies over the ground, how far it is nodded, and how much of that is the neck's own
  before = { x: 0, z: 0, height: 0, turned: 0, nodded: 0, raised: 0 },
  hips = { ...before }, // the same of the hips' bone, from which the tail hangs
  now = { t: 0, seed: 0, up: 0, down: 0, fight: 0, fly: 0, held: 0, kick: 0, breath: 0 },
  root = [0, 0, 0],
  top = [0, 0, 0];

// The way a place so far along it lies, against the group's own.
function lies(along) {
  const { path, amp, k, phase, curl, kick, t } = lay,
    { long, behind } = path;
  return (
    wayAt(path, along) -
    path.yaw +
    amp * (along > 0 ? lerp(1, 0.45, along / (long - behind)) : 1) * Math.sin(phase + k * along) +
    curl * (along + (0.5 * WINDS_IN * along * along) / long) +
    0.25 * kick * Math.sin(t * 6 + k * along * 2)
  );
}

// Lays one bone on from the one before it, `sign` 1 forward and -1 back, held `held` radians off the ground by its neck.
function put(link, held, sign) {
  const { yaw, scale, ground, lifted, roll, pitch, swell, k, t, seed } = lay,
    middle = 0.5 * (link.from + link.to),
    way = lies(middle),
    reach = Math.abs(link.to - link.from) * scale;
  let nod = pitch + swell * Math.sin(k * middle - t * 2.1 + seed * 9) + sign * link.falls * (1 - Math.cos(roll));
  if (lifted) {
    before.x += Math.sin(yaw + way) * reach * sign;
    before.z += Math.cos(yaw + way) * reach * sign;
    const next = ground(before.x, before.z);
    nod -= sign * Math.atan2(next - before.height, reach) * lifted;
    before.height = next;
  }
  before.raised += held;
  nod += before.raised;
  // out of its parent's roll and nod, turned about the upright, and into its own: so it keeps to the ground however it winds
  straight();
  if (link !== lay.path.fore[0]) further(ROLL, -roll);
  further(NOD, -before.nodded);
  further(TURN, way - before.turned);
  further(NOD, nod);
  further(ROLL, roll);
  link.bone.quaternion.set(quat[0], quat[1], quat[2], quat[3]);
  before.turned = way;
  before.nodded = nod;
}

/**
 * How far one is through a bend of the way it winds: after a whole one it lies as it did, one bend further on.
 *
 * @param {object} state The beast's state, as `leglessPose` takes it: its `path`, and how it winds, the `crawl` of its `manner`.
 * @returns {number} 0 to 1.
 */
export function crawlPhase(state) {
  const { path, manner } = state;
  const bends = (path.gone * (manner.crawl?.waves ?? WAVES)) / path.long;
  return bends - Math.floor(bends);
}

/**
 * Sets one for a frame, after `limbedPose` has eased what it is to do.
 *
 * @param {object} state The beast's state; `state.path` is what `bindLegless` gave, `state.manner.crawl` a `CrawlManner`, `state.gait.walk` how far it goes at a walk,
 *   `state.hip` its height in metres and `state.fly` how far it is in the air, 0 to 1.
 * @param {{ x: number, y?: number, z: number, yaw?: number, seed?: number }} at Where it is in the world and which way it faces.
 * @param {object} frame
 * @param {number} frame.dt Seconds since the last frame. @param {number} frame.t Seconds on the world's clock.
 * @param {number} frame.scale The group's scale. @param {number} frame.gone Metres it went ahead since the last frame, less than 0 for back.
 * @param {number} frame.turning Radians it turned in it. @param {boolean} frame.anew Whether it is new here.
 * @param {((x: number, z: number) => number) | null} frame.ground The ground's height at a place.
 */
export function leglessPose(state, at, { dt, t, scale, gone, turning, anew, ground }) {
  const { path, bones, manner, gait, hip, fly } = state,
    { waves = WAVES, bend = 0.95 } = manner.crawl ?? {},
    seed = at.seed ?? 0.5,
    yaw = at.yaw ?? 0,
    { long } = path,
    down = state.down * state.down * (2.2 - 1.2 * state.down),
    up = 1 - down,
    walk = gait.walk * up,
    fight = state.fight * up,
    rests = sstep(0, 1, state.rests) * up * (1 - fly),
    kick = state.thrash * down,
    left = blowAt(state.swing) * state.attack * up,
    right = blowAt(state.swing - 1) * state.attack * up,
    cut = Math.max(0, -left, -right),
    breath = Math.sin(t * hip ** -0.25 * lerp(1.2, 2.6, fight) + seed * 8) * (up + kick);
  path.winds = lerp(path.winds, bend * lerp(0.8, 1, walk) * (1 - 0.55 * fly) * (1 - 0.25 * down), anew ? 1 : Math.min(1, dt * 1.5));
  if (anew) straighten(path, yaw);
  // it lies longer along its winding way than it gets on by it
  else follow(path, gone / scale / (1 - path.winds ** 2 / 4), turning);
  const k = (TAU * waves) / long,
    // in the air the waves run down it of themselves
    phase = k * path.gone + seed * TAU + fly * t * 1.6,
    amp = path.winds * (1 - rests),
    roll = state.fell * OVER * down + fly * state.bank * up + 0.5 * kick * Math.sin(t * 5),
    curl = (TAU * COILS * rests) / long;
  const across = -(amp / k) * Math.cos(phase) - rests * 0.8 * (long / (TAU * COILS)),
    cos = Math.cos(yaw),
    sin = Math.sin(yaw),
    lifted = ground && fly < 0.5 ? 1 - 2 * fly : 0;
  Object.assign(lay, { path, t, seed, yaw, scale, ground, lifted, k, phase, amp, roll, curl, kick });
  lay.swell = fly * 0.14 * (1 - 0.5 * down);
  lay.pitch = state.pitch * fly;
  // where the hips' bone is in the world: the chain is laid out from there, forward and back
  hips.x = at.x + (cos * across + sin * state.rest[2]) * scale;
  hips.z = at.z + (cos * state.rest[2] - sin * across) * scale;
  hips.height = lifted ? ground(hips.x, hips.z) : 0;
  hips.turned = hips.nodded = hips.raised = 0;
  bones.hips.position.set(
    across,
    state.rest[1] + (lifted ? ((hips.height - (at.y ?? 0)) * lifted) / scale : 0) + hip * ridden(state) + 0.004 * hip * breath,
    state.rest[2],
  );
  // the neck is held as its manner says, laid out along the ground as it goes, and thrown out to strike
  Object.assign(now, { t, seed, down, fight, kick, breath });
  now.up = up * (1 - 0.5 * rests);
  now.fly = Math.max(fly, 0.85 * walk * (1 - fight));
  root[0] = 0.3 * state.lookPitch * up - 0.25 * state.roar;
  top[0] = 0.3 * state.lookPitch * up - 0.2 * state.roar;
  const poise = bendNeck(state, now, root, top, cut),
    { fore, hind, necks } = path,
    last = fore.length - 1;
  Object.assign(before, hips);
  for (let i = 0; i < last; i++) {
    put(fore[i], i >= last - necks ? fore[i].bone.rotation.x : 0, 1);
    if (i) continue;
    hips.turned = before.turned;
    hips.nodded = before.nodded;
  }
  // the head goes where the eyes are, whatever the neck does under it
  const head = fore[last],
    ahead = clamp(-before.turned, -0.9, 0.9) * up * (1 - 0.6 * rests);
  straight();
  further(ROLL, -roll);
  further(TURN, 0.75 * ahead + state.lookYaw * up + 0.05 * Math.sin(t * 0.4 + seed * 4) * up);
  further(NOD, poise + 0.4 * state.lookPitch * up - 0.24 * state.roar - 0.2 * cut - 0.7 * (before.nodded - before.raised));
  further(ROLL, roll);
  head.bone.quaternion.set(quat[0], quat[1], quat[2], quat[3]);
  bones.jaw.rotation.x =
    Math.min(0.75, 0.01 + 0.1 * fight + 0.75 * cut + 0.6 * state.roar + 0.4 * state.talons + 0.2 * down * (1 - state.thrash)) - state.gape;
  // the tail hangs from the hips' bone, which has taken the first link's turn
  Object.assign(before, hips);
  for (const link of hind) put(link, 0, -1);
  bones.ribs.scale.set(1 + 0.02 * breath, 1 + 0.012 * breath, 1);
  now.up = up;
  now.held = state.held * up;
  setWings(state, now);
}
