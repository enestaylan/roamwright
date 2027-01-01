/**
 * Instanced crowd poser: computes full 17-bone pose-texture rows for walking, running, idling,
 * trading, sitting, riding, combat, kneeling, hanging, bearer holds, and directional crowd
 * attention/agitation with zero per-frame allocations.
 *
 * ```js
 * const pose = createCrowdPoser({ hash: createHash(3), busy: focus => focus === 'fight' }); // who pays no heed to what goes on near them
 * const motion = crowdMotion(); // written afresh for each of them; `pose(member, look, row, motion, texels)`
 * ```
 *
 * @level place
 * @need a thousand people who walk, sit, trade and fight, posed without a skeleton each
 * @module
 */

import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { nearestWord } from '../../runtime/kinds/nearest-word.js';
import { createHash } from '../../math/numbers/random.js';
import { kindsOf, toldKind } from '../../runtime/kinds/kinds.js';
import { ARM_OUT, createBodyWalk, walkManner, walkNow } from '../walking/body-walk.js';
import { sampleCrowdAttention } from './crowd-attention.js';
import { turnToRegard } from './crowd-company.js';
import { blinkOf } from './crowd-face.js';
import { PEOPLES } from './crowd-kinds.js';
import { BELT, CLOAK, FORE_L, FORE_R, HAND_L, HAND_R } from '../../geometry/bodies/figure-bones.js';
import { fightPose, fightStance, readyPose, readyStance } from './crowd-guard.js';
import { gripPosed, holdPose } from './crowd-hold.js';
import { holdThings, placeThing } from './held-things.js';
import { START_CROUCH, startPose } from './crowd-start.js';
import { GAIT_STYLES } from '../walking/gait-styles.js';
import { idleLife, idleSway, standsIdle } from '../people/crowd-idle.js';
import { CROWD_POSE_WIDTH } from '../../geometry/people/crowd-own.js';
import { bindBody } from '../../geometry/bodies/skeleton.js';
import { CROWD_BONES, CROWD_HAIR } from '../../geometry/people/crowd-weld.js';
import {
  WELL_ARM,
  WELL_CRANK,
  WELL_STAND,
  crankPose,
  bucklePose,
  fallenPose,
  hangPose,
  kneelPose,
  tendFire,
  ridePose,
  windlass,
  writhePose,
} from '../walking/body-poses.js';
import { turnForearm, walkBones } from './crowd-bones.js';
import { poseMoreArms } from './crowd-more-arms.js';
import { AT_REST } from '../people/pastimes.js';
import { ritePose } from '../people/rites.js';
import { settlePose } from '../people/settling-down.js';
import { layThing, passTime } from './crowd-pastimes.js';
import { playPose } from './crowd-play-pose.js';
import { foldSkirt } from '../people/seated-skirt.js';
import { beckonPose, cyclePose, phonePose, snapPose } from './crowd-today-poses.js';

// Whoever is off their feet, or in the thick of a fight, does not start at a blast.
const STOREY = 0.7, // metres of height from which on it is not their floor
  LEVEL = 0.004, // how much of it is no unevenness,
  REACHES = 0.45, // as far before and behind them
  HALF_WAY = 0.2; // and to their sides as they step
const NO_START = new Set([...AT_REST, 'kneel', 'ride', 'cycle', 'hang', 'writhe', 'crank', 'fight']);
// How far one member's walk strays from its style, as shares either way (and radians for `lean`): no two of a crowd walk alike.
const VARIETY = { arms: 0.2, sway: 0.3, hips: 0.25, lift: 0.15, narrow: 0.3, elbow: 0.3, lean: 0.015 };

// What a crowd's people do that is posed here; any other focus is looked for among the movements a world told (movement.js).
const OWN = new Set([...AT_REST, 'walk', 'talk', 'wait', 'sell', 'buy', 'well', 'crank', 'kneel', 'ride', 'cycle', 'phone', 'snap', 'beckon', 'hang', 'writhe', 'fight', 'ready', 'guidePlough', 'pullPlough', 'driveWagon', 'play', 'serve']); // prettier-ignore
const _rest = { t: 0, own: 0, rest: 0, shift: 0, perch: 0, table: false, skirt: false, at: null, share: 1 };
const _told = { t: 0, own: 0, rest: 0, shift: 0, pace: 1, reach: 1, weight: 0 };
const CLOAK_BACK = {
  sit: 0.5,
  kneels: 0.75,
  ground: 0.9,
  cross: 0.6,
  heels: 0.3,
  lie: 0.05,
  prone: 0.05,
  lean: 0.05,
  bend: 0.3,
  stretch: 0.6,
}; // radians a cloak lies back over what its wearer is on

// how far hanging hair is blown back and to a side for each metre a second of wind, and in a gust, radians, as a figure's is (figure-sway.js); a cloak,
// which is heavier, times so much; and the most of either
const BLOWN = { back: 0.038, aside: 0.042, wave: 0.025, cloak: 0.7, most: 0.7 };
const defaultHash = createHash(42);
const DEFAULT_BUSY = ['hang', 'writhe', 'fight'];
const defaultBusy = focus => DEFAULT_BUSY.includes(focus);

const walk = createBodyWalk(bindBody().rig); // (a crowd's people all have a person's own lengths, and are drawn larger or smaller)
// one member's own share of a trait, from its personal phase: the same for it every frame, scattered across a crowd
const own = (ph, salt) => {
  const x = Math.sin(ph * 12.9898 + salt * 78.233) * 43758.5453;
  return 2 * (x - Math.floor(x)) - 1;
};
const _go = walkNow();
// A people's own style as one of them has it: drawn when they are first posed, and theirs from then on.
function ownManner(member, style) {
  const { ph } = member;
  if (member.manner?.style === style && member.manner.ph === ph) return member.manner;
  const manner = Object.assign(walkManner(), { style, ph });
  for (const [k, trait] of ['arms', 'sway', 'hips', 'lift', 'narrow', 'elbow'].entries())
    manner[trait] = (style[trait] ?? 1) * (1 + VARIETY[trait] * own(ph, k + 1));
  manner.lean = (style.lean ?? 0) + VARIETY.lean * own(ph, 7);
  manner.chin = style.chin ?? 0;
  return (member.manner = manner);
}

/**
 * Allocates a reusable motion input record filled in place per posed crowd member each frame.
 *
 * @returns {object} A new record.
 */
export function crowdMotion() {
  return {
    t: 0,
    phase: 0,
    speed: 0,
    step: 1, // the share of their stride each step covers, as they slow round a corner; below 0 they step back
    aside: 0, // and the share it goes to the side: + is that of +X, for one who faces +Z
    stepping: 0, // how far they step on the spot, to turn (0 to 1)
    ground: 0,
    footing: null, // on uneven ground its height, metres, at a place of the world, and `y` how high they are put
    y: 0,
    focus: undefined,
    x: 0,
    z: 0,
    yaw: 0,
    kind: '',
    stage: null,
    alarm: 0,
    start: 0, // how far they are into a start at a blast (crowd-start.js)
    regard: null, // where they look, if at someone near (crowd-company.js, `meet`)
  };
}

/**
 * Creates a crowd poser bound to a world's seeded hash, its peoples, busy-focus predicate, and well crank dimensions. How a people
 * walks and how it minds what happens near it are words of its row (`gait` and `bearing`, crowd-kinds.js). Callers pass the target pose-texture buffer directly on each call.
 *
 * @param {object} [options]
 * @param {(x: number, y: number, salt?: number) => number} [options.hash] Seeded 2D hash for combat rhythm variation.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own list of kinds, where a page has more than one world.
 * @param {(focus: string|undefined) => boolean} [options.busy] Returns true for focuses that ignore stage/alarm attention.
 * @param {number} [options.wellStand=WELL_STAND] Distance from well crank axle (metres).
 * @param {number} [options.wellArm=WELL_ARM] Well crank arm radius (metres).
 * @param {number} [options.wellCrank=WELL_CRANK] Well crank axle height (metres).
 * @returns {(g: object, variant: object, row: number, motion: ReturnType<typeof crowdMotion>, data: Float32Array) => void}
 */
export function createCrowdPoser({
  hash = defaultHash,
  kinds,
  busy = defaultBusy,
  wellStand = WELL_STAND,
  wellArm = WELL_ARM,
  wellCrank = WELL_CRANK,
} = {}) {
  // How each people carries itself, read from its row when the first of them is posed. Whether there is such a people is asked where a
  // crowd is added; what is posed by itself, in a picture or a test, may be of none.
  const manners = new Map();
  let peoples = null;
  function mannerOf(kind) {
    let manner = manners.get(kind);
    if (!manner) {
      peoples ??= kindsOf('people', { builtIn: PEOPLES, list: kinds });
      const { gait = 'plain', bearing, wind = 1 } = Object.hasOwn(peoples, kind) ? peoples[kind] : {};
      manner = { style: typeof gait === 'string' ? GAIT_STYLES[gait] : gait, bearing, wind };
      if (!manner.style)
        throw new Error(`The ${kind} walk in no gait "${gait}". Did you mean "${nearestWord(gait, Object.keys(GAIT_STYLES))}"?`);
      manners.set(kind, manner);
    }
    return manner;
  }
  const _world = new Float64Array(CROWD_BONES * 12),
    _now = { t: 0, own: 0, phase: 0, walking: 0, stride: 0, calling: 0 },
    _ease = { t: 0, idle: 0, talking: false, handsFree: true, holds: false, look: undefined },
    well = { stand: wellStand, arm: wellArm, crank: wellCrank };
  const _attnIn = {
    x: 0,
    z: 0,
    yaw: 0,
    speed: 0,
    bearing: 'calm',
    busy: false,
    phase: 0,
    timeSeconds: 0,
    stage: null,
    alarmLevel: 0,
  };
  const _attnOut = {
    headYaw: 0,
    headPitch: 0,
    shoulderYaw: 0,
    trunkLean: 0,
    jeer: 0,
    brace: 0,
  };

  function applyCrowdAttention(body, member, motion, carrying) {
    const { head } = body,
      { focus, stage, alarm } = motion;
    if ((!stage?.on && !(alarm > 0.02)) || busy(focus) || focus === 'crank') return;
    _attnIn.x = motion.x;
    _attnIn.z = motion.z;
    _attnIn.yaw = motion.yaw;
    _attnIn.speed = motion.speed;
    _attnIn.bearing = mannerOf(motion.kind).bearing ?? (focus === 'ready' ? 'armed' : 'calm');
    _attnIn.busy = busy(focus);
    _attnIn.phase = member.ph;
    _attnIn.timeSeconds = motion.t;
    _attnIn.stage = stage;
    _attnIn.alarmLevel = alarm;
    sampleCrowdAttention(_attnIn, _attnOut);

    // (a turn is told as the world has it, and the bones hang in a mirrored frame: body-side.js)
    body.chest.rotation.y -= _attnOut.shoulderYaw;
    body.chest.rotation.x += _attnOut.trunkLean;
    head.rotation.y = clamp(head.rotation.y - _attnOut.headYaw, -0.88, 0.88);
    head.rotation.x = clamp(head.rotation.x + _attnOut.headPitch, -0.35, 0.45);

    if (member.held || AT_REST.has(focus) || focus === 'kneel' || focus === 'ride' || focus === 'cycle') return;

    const { jeer, brace } = _attnOut;
    if (jeer > 0.05) {
      const style = (member.ph * 4.73) % 1,
        shake = Math.sin(motion.t * (5.2 + 1.8 * member.vary) + member.ph * 4.1);
      if (style < 0.42) {
        body.right.upper.rotation.x = lerp(body.right.upper.rotation.x, -1.55 - 0.28 * shake, jeer);
        body.right.upper.rotation.z = lerp(body.right.upper.rotation.z, 0.24, jeer);
        body.right.fore.rotation.x = lerp(body.right.fore.rotation.x, -1.08 + 0.22 * shake, jeer);
      } else if (style < 0.78) {
        body.right.upper.rotation.x = lerp(body.right.upper.rotation.x, -1.16 - 0.14 * shake, jeer);
        body.right.upper.rotation.y = lerp(body.right.upper.rotation.y, -0.14, jeer);
        body.right.fore.rotation.x = lerp(body.right.fore.rotation.x, -0.34 - 0.18 * shake, jeer);
      } else if (!carrying) {
        body.left.upper.rotation.x = lerp(body.left.upper.rotation.x, -0.84, jeer);
        body.left.fore.rotation.x = lerp(body.left.fore.rotation.x, -1.32, jeer);
        body.right.upper.rotation.x = lerp(body.right.upper.rotation.x, -0.88 - 0.12 * shake, jeer);
        body.right.fore.rotation.x = lerp(body.right.fore.rotation.x, -1.28, jeer);
      }
    } else if (brace > 0.05 && focus !== 'ready') {
      body.root.position.y -= 0.028 * brace;
      body.left.upper.rotation.x = lerp(body.left.upper.rotation.x, -0.5, brace);
      body.left.upper.rotation.y = lerp(body.left.upper.rotation.y, 0.58, brace);
      body.left.fore.rotation.x = lerp(body.left.fore.rotation.x, -1.1, brace);
      body.right.upper.rotation.x = lerp(body.right.upper.rotation.x, -0.56, brace);
      body.right.fore.rotation.x = lerp(body.right.fore.rotation.x, -0.82, brace);
    }
  }

  // What hangs from their shoulders in the wind: a cloak, or without one their hair. It streams the way the wind goes, and shakes in a gust.
  function blow(rotation, member, { t, wind, yaw, kind }, isCloak) {
    const much = mannerOf(kind).wind * (isCloak ? BLOWN.cloak : 1);
    if (!much || member.fall) return;
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw),
      wave = wind.gust * Math.sin(t * 3.8 + member.ph * 23) * Math.min(1, wind.speed),
      back = Math.max(0, -(wind.x * sin + wind.z * cos) * wind.speed * BLOWN.back + wave * BLOWN.wave),
      aside = -((wind.x * cos - wind.z * sin) * wind.speed * BLOWN.aside + wave * BLOWN.wave); // (drawn mirrored)
    rotation.x += Math.min(BLOWN.most, much * back);
    rotation.z += clamp(much * aside, -BLOWN.most, BLOWN.most);
  }

  // The ground under a place of the body, for its feet: nothing of it once they are seated, nor of a floor of another storey.
  const _under = { heightAt: null, x: 0, y: 0, z: 0, sin: 0, cos: 1, scale: 1, share: 1 };
  function tread(ahead, aside) {
    const { heightAt, x, y, z, sin, cos, scale, share } = _under,
      on = ahead * scale,
      by = -aside * scale, // (drawn mirrored)
      up = heightAt(x + sin * on + cos * by, z + cos * on - sin * by) - y;
    return Math.abs(up) > STOREY ? 0 : (up * share) / scale;
  }
  const isUneven = () =>
    Math.abs(tread(REACHES, 0)) > LEVEL ||
    Math.abs(tread(-REACHES, 0)) > LEVEL ||
    Math.abs(tread(0, HALF_WAY)) > LEVEL ||
    Math.abs(tread(0, -HALF_WAY)) > LEVEL;

  return function crowdPose(member, variant, row, motion, data) {
    const { t, phase, speed, focus } = motion,
      { lidA, cloak, rig, holds, tall = 1 } = variant,
      { bones, body } = rig,
      { chest, head } = body,
      scale = member.s * tall,
      manner = ownManner(member, mannerOf(motion.kind).style);
    const dancing = member.r ? 1 : 0,
      start = motion.start && !NO_START.has(focus) && !dancing && !member.fall ? motion.start : 0;
    _go.phase = phase;
    _go.speed = speed;
    _go.scale = scale;
    _go.stride = member.stride;
    _go.step = motion.step;
    _go.aside = -motion.aside; // (drawn mirrored)
    _go.stepping = motion.stepping;
    _go.ground = motion.ground;
    _go.tread = null;
    const stands = AT_REST.has(focus) ? 1 - (member.settled ?? 1) : 1;
    if (motion.footing && stands > 0 && !dancing && !member.fall) {
      Object.assign(_under, { heightAt: motion.footing, x: motion.x, y: motion.y, z: motion.z, scale, share: stands });
      _under.sin = Math.sin(motion.yaw);
      _under.cos = Math.cos(motion.yaw);
      _go.tread = isUneven() ? tread : null;
    }
    _go.crouch = START_CROUCH * start;
    _go.runs = !dancing;
    const { walking } = walk.begin(_go, manner, body),
      rest = Math.sin(t * 0.87 + member.ph) * (1 - walking),
      shift = Math.sin(t * 0.42 + member.ph);
    // one waiting or talking, or a walker halted on their way, stands at ease (crowd-idle.js); a dancer, one holding a pole or
    // one fallen does not
    const idle =
        standsIdle(focus, !!(member.legs || member.halt)) && !dancing && !member.held && !member.fall
          ? (1 - walking) * (1 - motion.stepping)
          : 0,
      focused = focus === 'sell' || focus === 'buy' || focus === 'well' || focus === 'crank',
      carryBend = variant.carryBend ?? 0,
      carrying = carryBend !== 0;
    _go.rest = rest;
    _go.stance = 0;
    if (focus === 'fight') _go.stance = fightStance(walk.stride, member, t, speed, hash);
    else if (focus === 'ready') _go.stance = readyStance(walk.stride, member, walking);
    _go.sway = idleSway(t, member.ph, idle);
    _go.look = (focused ? 0.12 : 0.21) * shift;
    _go.down = focused ? 0.13 * (1 - walking) : 0;
    _go.dances = dancing;
    _go.turns = dancing ? Math.sign(member.w) * -0.22 : 0;
    _go.busy = focused ? (focus === 'well' ? 0.29 : 0.2) * (1 - walking) : 0;
    _go.clear = Math.max(ARM_OUT, variant.clear);
    _go.beside = variant.own?.out ?? null;
    walk.go(body, _go, manner);
    bones[11].rotation.x = -lidA * (1 - blinkOf(member, t));
    if (carrying) {
      const { upper, fore, hand } = body.left,
        swings = upper.rotation.x + dancing * 0.22;
      upper.rotation.set(-0.14 + swings * 0.23, 0.01, -(_go.beside ? Math.max(_go.clear, _go.beside[0]) : _go.clear));
      fore.rotation.x = carryBend;
      hand.rotation.x = -upper.rotation.x - fore.rotation.x - 0.08;
    }
    if (idle > 0) {
      _ease.t = t;
      _ease.idle = idle;
      // A tool worked against the ground needs weight on both feet through the stroke.
      _ease.rests = member.at === 'sweep' || member.at === 'rake' ? 1 - member.doing : 1;
      _ease.talking = focus === 'talk';
      _ease.handsFree = !carrying;
      _ease.holds = !!holds;
      _ease.look = variant.own;
      idleLife(body, member, _ease);
    }
    if (cloak) cloak.rotation.set(-0.07 * walking - 0.05 * walk.shares.eased, 0.035 * rest, 0.04 * walk.shares.over);
    if (variant.hairSwings) bones[CROWD_HAIR].rotation.set(0.05 * walking * (1 + Math.abs(walk.shares.eased)), 0, 0.05 * walk.shares.over);
    if (focus === 'crank' && crankPose(body, windlass(t, member.ph), well, scale) && cloak) cloak.rotation.set(0.15, 0, 0);
    const isResting = AT_REST.has(focus);
    if (isResting || member.at) {
      _rest.t = t;
      _rest.own = (Math.abs(member.ph) * 0.618034) % 1;
      _rest.rest = rest;
      _rest.shift = shift;
    }
    if (isResting) {
      _rest.perch = (member.perch ?? 0) / scale;
      _rest.footAhead = (member.footAhead ?? 0) / scale;
      _rest.table = member.table > 0;
      _rest.scale = scale;
      _rest.skirt = variant.look?.skirt > 0;
      _rest.at = member.at;
      _rest.share = member.doing ?? 1;
      if (member.rite) ritePose(body, member.rite, member.riteAt, _rest);
      else settlePose(body, focus, member.settled ?? 1, _rest);
      if (cloak) cloak.rotation.set(CLOAK_BACK[focus], 0, 0);
    }
    const doing = member.at ? passTime(body, member, focus, _rest, !carrying && !variant.look?.phone) : null;
    if (holds?.ear) {
      // (held to the ear, below)
    } else if (focus === 'phone') phonePose(body, t, member.ph, !carrying);
    else if (focus !== 'talk' && idle > 0 && variant.look?.phone) phonePose(body, t, member.ph, !carrying, idle);
    if (focus === 'snap') snapPose(body, t, member.ph, -(member.gaze?.pitch ?? 0), member.manner);
    else if (focus === 'beckon') beckonPose(body, t, member.ph);
    if (member.play) playPose(body, member.play, 0.02 * rest);
    if (holds) {
      _now.t = t;
      _now.own = member.ph;
      _now.rain = member.sheltered ? 0 : motion.rain;
      _now.phase = phase;
      _now.walking = walking;
      _now.stride = walk.stride.stride;
      _now.calling = holds.ear ? (focus === 'phone' ? 1 : idle) : 0;
      holdThings(body, holds, _now);
    }
    if (focus === 'cycle') cyclePose(body, phase, shift, speed);
    if (focus === 'guidePlough' || focus === 'pullPlough') {
      const guide = focus === 'guidePlough';
      chest.rotation.y = -walk.stride.turn;
      body.root.rotation.x = guide ? 0.09 : 0.21;
      for (const { side, upper, fore, hand } of body.arms) {
        upper.rotation.set(guide ? -0.44 : 0.12, 0, side * 0.04);
        fore.rotation.x = guide ? -0.86 : -1.14;
        hand.rotation.set(-0.09, 0, 0);
      }
    }
    if (focus === 'kneel') {
      kneelPose(body, rest, shift);
      if (cloak) cloak.rotation.set(CLOAK_BACK.kneels, 0, 0);
      if (variant.firewood) tendFire(body, rest);
    }
    if (focus === 'hang') hangPose(body);
    else if (focus === 'writhe') writhePose(body, t, member.ph);
    else if (focus === 'ride') ridePose(body, rest, shift, member.rock);
    else if (focus === 'fight') fightPose(body, member, t, hash);
    else if (focus === 'ready') readyPose(body, member, t, walking);
    else if (focus && !OWN.has(focus)) {
      const told = toldKind('movement', focus, kinds);
      if (told?.pose) {
        _told.t = t;
        _told.own = (Math.abs(member.ph) / TAU) % 1;
        _told.rest = rest;
        _told.shift = shift;
        told.pose(body, _told);
      }
    }
    if (Math.abs(member.fall || 0) <= 0.08) {
      if (motion.regard && !busy(focus) && focus !== 'crank') turnToRegard(chest, head, motion.regard);
      applyCrowdAttention(body, member, motion, carrying);
      if (start) startPose(body, start, carrying || !!member.held);
    }
    if (t >= member.cheerAt && t < member.cheerEnd && !member.fall && !member.mounted) {
      const elapsed = t - member.cheerAt,
        sway = Math.sin(elapsed * (6 + member.vary * 3) + member.ph),
        lift = sstep(0, 0.28, elapsed) * sstep(0, 0.38, member.cheerEnd - t) * (1 - walking);
      body.left.upper.rotation.x = lerp(body.left.upper.rotation.x, -2.18 - 0.23 * sway, lift);
      body.left.upper.rotation.z = lerp(body.left.upper.rotation.z, -0.28, lift);
      body.left.fore.rotation.x = lerp(body.left.fore.rotation.x, -0.54 + 0.19 * sway, lift);
      head.rotation.x -= 0.13 * lift;
    }
    if (Math.abs(member.fall || 0) > 0.08) fallenPose(body, member, sstep(0.08, 0.9, Math.abs(member.fall)));
    if (member.fall && !member.mounted) bucklePose(body, Math.abs(member.fall));
    if (member.held && !member.play?.grip) holdPose(body, 1 - Math.abs(member.fall || 0));
    if (motion.wind && cloak) blow(bones[CLOAK].rotation, member, motion, true);
    if (motion.wind && variant.hairSwings) blow(bones[CROWD_HAIR].rotation, member, motion, false);
    foldSkirt(bones[BELT], body, variant.look?.skirt);
    walkBones(rig, _world);
    layThing(member, doing, _world, scale);
    if (member.held) gripPosed(member.held, member.play?.grip ?? variant.grip, _world);
    if (holds?.name) placeThing(_world, rig, holds, _now, member.leash?.at);
    if (rig.more.length) poseMoreArms(rig, _world, row, data);
    let dst = row * CROWD_POSE_WIDTH * 4;
    const wood = variant.firewood ? (focus === 'kneel' ? 1 : 0) : -1;
    // Every crowd bone has a translation-only bind transform: multiply its bind offset directly into the posed basis. The rig
    // is posed as it was made and drawn mirrored, as its geometry is (crowd-weld.js), so that its sword hand is its right.
    for (let i = 0; i < CROWD_BONES; i++) {
      const from = i === CLOAK && wood >= 0 ? HAND_R : i,
        fold = i === CLOAK && wood === 0 ? 0 : 1,
        matrixAt = from * 12,
        bind = rig.boneInverses[from].elements;
      if (i === FORE_L || i === FORE_R) turnForearm(_world, matrixAt, bones[i === FORE_L ? HAND_L : HAND_R].rotation.y);
      for (let axis = 0; axis < 3; axis++) {
        const across = axis ? 1 : -1,
          x = _world[matrixAt + axis] * fold * across,
          y = _world[matrixAt + 3 + axis] * fold * across,
          z = _world[matrixAt + 6 + axis] * fold * across;
        data[dst++] = -x;
        data[dst++] = y;
        data[dst++] = z;
        data[dst++] = _world[matrixAt + 9 + axis] * across + bind[12] * x + bind[13] * y + bind[14] * z;
      }
    }
  };
}

/** Default crowd poser using generic bearing and hash defaults. */
export const crowdPose = createCrowdPoser();
