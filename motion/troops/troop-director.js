/**
 * Worker-safe troop formation director state and timing: mustering organic staggered ranks,
 * smooth march easing, line-on-line melee pockets, casualties and recovery, opponent engagement
 * and volley targeting, and scene cue dispatch (`go`, `fight`, `fall`, `rise`, `role`, `show`,
 * `hide`). Zero Three.js dependencies and zero per-frame allocations.
 *
 * ```js
 * const member = { hx: 0, hz: 0, ax: 0, az: 0, yaw: 0 };
 * sendTroopMember(member, { x: 5, z: 5, start: 0, duration: 4, yawEnd: 0.5 });
 * const canFight = standsReady({ kind: 'trooper' });
 * ```
 *
 * @level place
 * @need ranks of soldiers who march, meet the enemy and fall
 * @module
 */

import { clamp, sstep } from '../../math/numbers/scalar.js';
import { peopleOf } from '../crowds/crowd-kinds.js';
import { MARCH_PACE } from '../walking/crowd-stride.js';
import { formationSlot, meleeOffset } from './formation.js';
import { troopMemberLift } from './troop-lift.js';
import { TROOP_VOLLEY_DEFAULTS } from './troop-volleys.js';

/** Default height in metres from ground to a mounted rider's seat over the horse's stride rise. */
export const TROOP_SADDLE = 1.2;

/** Default camera distance in metres within which a raised host updates and renders. */
export const TROOP_SEEN_FROM = 900;

/** Crowd figure `home` sentinel value that hides a figure immediately. */
export const TROOP_UNSEEN = -1;

/** Share of a march spent accelerating from rest and decelerating to a halt. */
export const TROOP_EASE = 0.14;

/** Duration in seconds for a struck figure to collapse to the ground. */
export const TROOP_FALL_TIME = 0.95;

/** Maximum front-to-front gap in metres within which opposing fighting formations interlock. */
export const TROOP_ENGAGE_MAX_GAP = 14;

/** Target front-to-front overlap gap in metres so front ranks fight at blade reach. */
export const TROOP_ENGAGE_TARGET_GAP = 0.5;

/** Default dust view cutoffs and clash foley cadence for an active host. */
export const TROOP_DUST_DEFAULTS = {
  viewDist: 210,
  fallDist: 95,
  clashFoleyInterval: 0.36,
};

/** Default name pattern marking troops that loose ranged volleys across open ground. */
export const TROOP_RANGED_NAME = /archer|bow|raft|wood|skirmish/i;

/** How many numbers a member's coat is drawn from. */
const COATS = 97;

// A coat other than that of whoever stands beside and before: ranks are filled file by file.
const coatApart = (coat, beside, before) => {
  while (coat === beside?.coat || coat === before?.coat) coat = (coat + 1) % COATS;
  return coat;
};

const _slot = { x: 0, z: 0 };
const _pace = { at: 0, rate: 0 };
const _formSlot = { slotX: 0, slotZ: 0, rank: 0, file: 0, rankNorm: 0, edgeNorm: 0 };
const _melee = { along: 0, across: 0, sway: 0, speed: 0 };

/**
 * Musters a troop's members into organic, staggered ranks (`formationSlot`).
 * Rank and file metadata are returned in parallel typed arrays so crowd figure objects keep
 * a monomorphic hidden class.
 *
 * @param {object} spec Troop specification (`{ n, wide?, gap?, loose?, size?, beast?, body?, inStep? }`).
 * @param {() => number} rng Deterministic PRNG returning values in `[0, 1)`.
 * @param {object} [options]
 * @param {boolean} [options.hasStandard=false] True when the troop carries a front-centre standard.
 * @returns {{ list: object[], wide: number, loose: number, halfWidth: number, ranks: Uint16Array, files: Uint16Array, rankNorms: Float32Array, edgeNorms: Float32Array }}
 */
export function musterTroop(spec, rng, { hasStandard = false } = {}) {
  const wide = spec.wide || Math.ceil(Math.sqrt(spec.n * 2)),
    [across, deep] = spec.gap || [1.1, 1.3],
    loose = spec.loose ?? 0.22,
    sizes = spec.size || [0.95, 1.05],
    bearerIndex = hasStandard && !spec.beast ? Math.min(spec.n - 1, (wide - 1) >> 1) : -1,
    bow = spec.beast ? 0.35 : 1,
    list = [],
    ranks = new Uint16Array(spec.n),
    files = new Uint16Array(spec.n),
    rankNorms = new Float32Array(spec.n),
    edgeNorms = new Float32Array(spec.n);
  let halfWidth = 0;
  for (let i = 0; i < spec.n; i++) {
    formationSlot(i, spec.n, wide, across, deep, loose, rng, _formSlot, { bearerIndex, bow });
    ranks[i] = _formSlot.rank;
    files[i] = _formSlot.file;
    rankNorms[i] = _formSlot.rankNorm;
    edgeNorms[i] = _formSlot.edgeNorm;
    halfWidth = Math.max(halfWidth, Math.abs(_formSlot.slotX));
    list.push({
      slotX: _formSlot.slotX,
      slotZ: _formSlot.slotZ,
      ax: 0,
      az: 0,
      bx: 0,
      bz: 0,
      sp: 1e-6, // dynamic movers look up ground as they move rather than caching once as standers
      yaw: 0,
      ph: rng() * 100,
      vary: rng(),
      s: sizes[0] + rng() * (sizes[1] - sizes[0]),
      walkSpeed: MARCH_PACE,
      treads: !spec.mounted && !spec.beast,
      steady: true, // troops hold formation and do not scatter at stray blows
      travel: 0,
      speed: 0,
      coat: coatApart((rng() * COATS) | 0, list[i - 1], list[i - wide]),
      hgx: NaN,
      hgz: NaN,
      hy: 0,
      sepX: 0,
      sepZ: 0,
      showAt: undefined, // when an issuing member leaves its gate and is shown ('issue')
    });
  }
  return { list, wide, loose, halfWidth: Math.max(halfWidth, across), ranks, files, rankNorms, edgeNorms };
}

/**
 * Projects a troop member's local formation slot `(slotX, slotZ)` into world `(x, z)` around a
 * troop centre `(cx, cz)` facing `yaw` with spacing scale `spread`.
 *
 * @param {{ slotX: number, slotZ: number }} member Troop member record.
 * @param {number} cx Troop centre X coordinate in metres.
 * @param {number} cz Troop centre Z coordinate in metres.
 * @param {number} yaw Troop facing angle in radians.
 * @param {number} spread Lateral and depth spread multiplier (1 = nominal spacing).
 * @param {{ x: number, z: number }} out Reusable output coordinates record.
 * @returns {{ x: number, z: number }} The populated `out` record.
 */
export function troopSlot(member, cx, cz, yaw, spread, out) {
  const cosYaw = Math.cos(yaw),
    s = Math.sin(yaw);
  out.x = cx + (member.slotX * cosYaw + member.slotZ * s) * spread;
  out.z = cz + (-member.slotX * s + member.slotZ * cosYaw) * spread;
  return out;
}

/**
 * Computes trapezoidal march progress (`at` in `[0, 1]`) and speed ratio (`rate`) at normalized
 * transit time `u`: smooth acceleration over `ease`, steady cruise in the middle, smooth halt.
 *
 * @param {number} u Normalized progress in `[0, 1]`.
 * @param {{ at: number, rate: number }} out Reusable output record.
 * @param {number} [ease=0.14] Fraction of duration spent accelerating and decelerating.
 * @returns {{ at: number, rate: number }} The populated `out` record.
 */
export function marchPace(u, out, ease = TROOP_EASE) {
  const k = ease,
    top = 1 / (1 - k);
  if (u < k) {
    out.at = (u * u * top) / (2 * k);
    out.rate = (u / k) * top;
  } else if (u > 1 - k) {
    const v = 1 - u;
    out.at = 1 - (v * v * top) / (2 * k);
    out.rate = (v / k) * top;
  } else {
    out.at = (u - k / 2) * top;
    out.rate = top;
  }
  return out;
}

/**
 * Schedules a single troop member to move from its current home `(hx, hz)` to `(x, z)` starting at
 * `t0` over `dur` seconds, finishing at heading `yawEnd` (`dur <= 0` teleports immediately).
 *
 * @param {object} member Troop member record mutated in place.
 * @param {object} options
 * @param {number} options.x Destination X coordinate in metres.
 * @param {number} options.z Destination Z coordinate in metres.
 * @param {number} options.start Start time in seconds.
 * @param {number} options.duration Transit duration in seconds.
 * @param {number} options.yawEnd Final heading angle in radians.
 * @param {boolean} [options.backward=false] Keep facing the mark while stepping backwards.
 * @param {number} [options.easing] Share of the time spent gathering pace, and coming out of it, for this march alone.
 */
export function sendTroopMember(member, { x, z, start, duration, yawEnd, backward = false, easing = undefined }) {
  const dx = x - member.hx,
    dz = z - member.hz,
    len = Math.hypot(dx, dz);
  if (duration <= 0) {
    member.hx = member.ax = x;
    member.hz = member.az = z;
    member.yaw = yawEnd;
    member.speed = 0;
    member.move = null;
    return;
  }
  member.move = {
    x0: member.hx,
    z0: member.hz,
    dx,
    dz,
    len,
    dir: backward ? yawEnd : Math.atan2(dx, dz),
    t0: start,
    dur: duration,
    yawEnd,
    backward,
    ease: easing,
  };
}

/**
 * Whether a troop at rest stands `'ready'`, its people being `armed` (motion/crowds/crowd-kinds.js); a troop of beasts has no people.
 * @param {{ kind?: string, beast?: string }} spec Troop specification.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [kinds] The world's own list of kinds, where a page has more than one world.
 * @returns {boolean}
 */
export const standsReady = ({ kind, beast }, kinds) => !beast && !!kind && !!peopleOf(kind, kinds).armed;

/**
 * Resolves a troop's resting stance from its specification: riders hold `'ride'`, explicit roles
 * win, armed infantry hold `'ready'`, and civilians or beasts hold `'wait'`.
 *
 * @param {object} spec Troop specification.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [kinds] The world's own list of kinds, where a page has more than one world; an `armed` people's
 *   troops stand `'ready'`.
 * @returns {string}
 */
export function defaultTroopRole(spec, kinds) {
  if (spec.mounted) return 'ride';
  if (spec.role) return spec.role;
  return standsReady(spec, kinds) ? 'ready' : 'wait';
}

/**
 * Resets a troop to its initial formation, position, facing, visibility, stance, and casualty state. A mounted member sits
 * at the saddle; the others stand as high as `troopMemberLift` raises them.
 *
 * @param {object} troop Troop record (`{ spec, at, yaw, list, rankNorms, edgeNorms, ... }`).
 * @param {object} [options]
 * @param {number} [options.saddle=1.2] Mounted rider seat lift in metres.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own list of kinds, as `defaultTroopRole` reads it.
 * @param {number} [options.unseen=-1] Hidden `home` sentinel.
 */
export function standTroop(troop, { saddle = TROOP_SADDLE, kinds, unseen = TROOP_UNSEEN } = {}) {
  const { spec, at, yaw } = troop;
  troop.busy = false;
  troop.fighting = false;
  troop.visible = !spec.hide;
  troop.cx = at.x;
  troop.cz = at.z;
  troop.facing = yaw;
  troop.engageDepth = 0;
  troop.volleyTarget = null;
  troop.nextVolleyAt = 0;
  troop.nextDustAt = 0;
  troop.dustCursor = 0;
  const role = defaultTroopRole(spec, kinds);
  for (let i = 0; i < troop.list.length; i++) {
    const member = troop.list[i];
    troopSlot(member, at.x, at.z, yaw, 1, _slot);
    member.hx = _slot.x;
    member.hz = _slot.z;
    sendTroopMember(member, {
      x: _slot.x,
      z: _slot.z,
      start: 0,
      duration: 0,
      yawEnd: yaw + (spec.turn ? (member.vary - 0.5) * spec.turn : 0),
    });
    member.bx = member.ax;
    member.bz = member.az;
    member.sepX = 0;
    member.sepZ = 0;
    member.mounted = !!spec.mounted;
    member.role = role;
    member.lift = spec.mounted ? saddle : troopMemberLift(spec, troop.rankNorms?.[i] ?? 0, troop.edgeNorms?.[i] ?? 0, member.vary);
    member.fallTo = member.vary < 0.5 ? -1 : 1;
    member.fall = spec.down ? member.fallTo : 0;
    member.fallAt = member.riseAt = undefined;
    member.reach = 0;
    member.cheerAt = member.cheerEnd = 0;
    member.home = spec.hide ? unseen : undefined;
    member.showAt = undefined;
    // Unsettled, so the crowd shows or hides it at once: a member shown before a reset would otherwise stay out while on screen.
    member.out = -1;
  }
}

const TILTS_AS = 2.3, // how a falling body's lean gathers speed: by this power of the time, as its knees give and it goes over them
  STRIKES_AT = 0.86, // share of the fall's time at which it strikes the ground,
  GIVES_BACK = 0.045; // and how much of the way it comes up again before it lies

/**
 * How far over a falling member is: faster and faster until the ground stops it, then a short give and it lies.
 * @param {number} share Share of the fall's time that has passed, 0 to 1.
 * @returns {number} 0 upright, 1 on the ground.
 */
export function collapse(share) {
  if (share <= 0) return 0;
  if (share >= 1) return 1;
  if (share < STRIKES_AT) return (share / STRIKES_AT) ** TILTS_AS;
  const after = (share - STRIKES_AT) / (1 - STRIKES_AT);
  return 1 - 4 * GIVES_BACK * after * (1 - after);
}

/**
 * Advances one troop member for the current frame: march interpolation, localized melee pocket
 * motion, rising from prone, and collapsing when struck. Returns true while the member still has
 * active motion or state transitions.
 *
 * @param {object} member Troop member record updated in place.
 * @param {number} t Elapsed simulation time in seconds.
 * @param {number} dt Frame step in seconds.
 * @param {number} engageDepth Forward scrimmage press depth in metres.
 * @param {((x: number, z: number) => void)|null} [onFallLand=null] Optional callback fired once when a falling member hits the ground.
 * @param {object} [options]
 * @param {number} [options.ease=0.14] March acceleration/deceleration share.
 * @param {number} [options.fallTime=0.95] Collapse duration in seconds.
 * @returns {boolean} Whether the member remains busy.
 */
export function stepTroopMember(member, t, dt, engageDepth, onFallLand = null, { ease = TROOP_EASE, fallTime = TROOP_FALL_TIME } = {}) {
  let busy = false,
    speed = 0;
  if (member.showAt !== undefined) {
    // an issuing member is shown the moment it leaves its gate (applyTroopCue's 'issue')
    if (t >= member.showAt) {
      member.home = undefined;
      member.out = -1;
      member.showAt = undefined;
    } else busy = true;
  }
  const move = member.move;
  if (move) {
    const u = clamp((t - move.t0) / move.dur, 0, 1);
    marchPace(u, _pace, move.ease ?? ease);
    member.hx = move.x0 + move.dx * _pace.at;
    member.hz = move.z0 + move.dz * _pace.at;
    if (u < 1) {
      speed = t < move.t0 ? 0 : (move.len / move.dur) * _pace.rate;
      // Fighting soldiers giving ground keep facing their opponent rather than turning their backs.
      if (move.len > 0.4 && t >= move.t0 && !member.reach) member.yaw = move.dir;
      busy = true;
    } else {
      member.yaw = move.yawEnd;
      member.move = null;
    }
  }
  let x = member.hx,
    z = member.hz;
  member.sway = 0;
  if (member.reach) {
    meleeOffset(
      t,
      member.ph,
      member.vary,
      member.troopPhase,
      member.slotX,
      member.slotZ,
      member.reach,
      Math.max(0, t - member.fightFrom),
      engageDepth,
      _melee,
    );
    const fx = Math.sin(member.yaw),
      fz = Math.cos(member.yaw);
    x += fx * _melee.along + fz * _melee.across;
    z += fz * _melee.along - fx * _melee.across;
    member.sway = _melee.sway;
    speed = Math.max(speed, _melee.speed);
    busy = true;
  }
  if (member.riseAt !== undefined) {
    const since = t - member.riseAt;
    if (since >= 0) member.fall = member.fallTo * (1 - sstep(0, fallTime * 3, since));
    if (since > fallTime * 3) {
      member.riseAt = undefined;
      if (member.mounted) member.role = 'ride';
    }
    busy = true;
  }
  if (member.fallAt !== undefined) {
    const since = t - member.fallAt;
    if (since >= 0) {
      const wasFalling = Math.abs(member.fall) < 0.85;
      member.fall = member.fallTo * collapse(since / fallTime);
      member.move = null;
      member.reach = 0;
      member.role = 'wait';
      speed = 0;
      if (wasFalling && Math.abs(member.fall) >= 0.85 && onFallLand) onFallLand(x, z);
      if (since > fallTime) member.fallAt = undefined;
    }
    busy = true;
  }
  member.ax = x;
  member.az = z;
  member.speed = speed;
  if (!member.treads) member.travel += (move?.backward ? -speed : speed) * dt; // (the feet of those on foot: troop-steps.js)
  return busy;
}

/**
 * Matches each visible non-beast troop against opposing bodies for front-line scrimmage interlocking
 * (`engageDepth`) and ranged or rear-rank volley targeting (`volleyTarget`). Zero allocations.
 *
 * @param {object[]} troops Array of troop records belonging to one host.
 * @param {object} [options]
 * @param {number} [options.engageMaxGap=14] Maximum front gap (metres) for melee interlocking.
 * @param {number} [options.engageTargetGap=0.5] Target centre-to-centre scrimmage overlap gap (metres).
 * @param {number} [options.volleyMinDist=12] Minimum range (metres) for skirmisher volleys.
 * @param {number} [options.volleyMaxDist=125] Maximum volley distance (metres).
 */
export function refreshTroopOpponents(
  troops,
  {
    engageMaxGap = TROOP_ENGAGE_MAX_GAP,
    engageTargetGap = TROOP_ENGAGE_TARGET_GAP,
    volleyMinDist = TROOP_VOLLEY_DEFAULTS.minDist,
    volleyMaxDist = TROOP_VOLLEY_DEFAULTS.maxDist,
  } = {},
) {
  for (let i = 0; i < troops.length; i++) {
    const a = troops[i];
    a.engageDepth = 0;
    a.volleyTarget = null;
    if (!a.visible || a.spec.beast) continue;
    const fax = Math.sin(a.facing),
      faz = Math.cos(a.facing);
    let bestClashGap = engageMaxGap,
      bestVolleyDist = volleyMaxDist,
      volleyEnemy = null;
    for (let j = 0; j < troops.length; j++) {
      if (i === j) continue;
      const other = troops[j];
      if (!other.visible || other.spec.beast || other.spec.body === a.spec.body) continue;
      const dx = other.cx - a.cx,
        dz = other.cz - a.cz,
        along = dx * fax + dz * faz;
      if (along < -2) continue;
      const lateral = Math.abs(dx * faz - dz * fax);
      const maxSpan = a.halfWidth + other.halfWidth + 8;
      if (lateral > maxSpan) continue;
      const fbx = Math.sin(other.facing),
        fbz = Math.cos(other.facing),
        opposing = fax * fbx + faz * fbz < -0.3;
      if (a.fighting && opposing && along < bestClashGap) bestClashGap = along;
      const dist = Math.hypot(dx, dz);
      // Deep opposing infantry blocks (n >= 24) also loose rear-rank volleys over their own front ranks.
      const deepRearVolley = opposing && (a.fighting || a.busy) && a.list.length >= 24 && dist >= 1.5;
      const canShoot = (a.ranged && dist >= volleyMinDist) || deepRearVolley;
      if (canShoot && dist < bestVolleyDist) {
        bestVolleyDist = dist;
        volleyEnemy = other;
      }
    }
    if (a.fighting) {
      if (bestClashGap < engageMaxGap) {
        a.engageDepth = clamp((bestClashGap - engageTargetGap) * 0.56, 0.3, 1.85);
      } else {
        a.engageDepth = 0.45;
      }
    }
    a.volleyTarget = volleyEnemy;
  }
}
