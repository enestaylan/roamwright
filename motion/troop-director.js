/**
 * Worker-safe troop formation director state and timing: mustering organic staggered ranks,
 * smooth march easing, line-on-line melee pockets, casualties and recovery, opponent engagement
 * and volley targeting, and scene cue dispatch (`go`, `fight`, `fall`, `rise`, `role`, `show`,
 * `hide`). Zero Three.js dependencies and zero per-frame allocations.
 * @module
 */

import { clamp, sstep } from '../math/scalar.js';
import { formationSlot, marchTiming, meleeOffset } from './formation.js';
import { TROOP_VOLLEY_DEFAULTS } from './troop-volleys.js';

/** Default height in metres from ground to a mounted rider's seat over the horse's stride rise. */
export const TROOP_SADDLE = 1.2;

/** Default offsets (metres) of a wagon's paired draft oxen ahead of its bed and either side of the pole. */
export const TROOP_TEAM = { ahead: 3.5, apart: 0.62 };

/** Default camera distance in metres within which a raised host updates and renders. */
export const TROOP_SEEN_FROM = 900;

/** Crowd figure `home` sentinel value that hides a figure immediately. */
export const TROOP_UNSEEN = -1;

/** Share of a march spent accelerating from rest and decelerating to a halt. */
export const TROOP_EASE = 0.14;

/** Duration in seconds for a struck figure to collapse to the ground. */
export const TROOP_FALL_TIME = 0.55;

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

/** Default set of armed crowd kinds whose resting stance is `'ready'` rather than `'wait'`. */
export const TROOP_ARMED_KINDS = new Set(['trooper', 'raider', 'guard']);

/** How unevenly a heaped troop's members lie: each is raised between the first and the first plus the second share of its place in the mound. */
const HEAP_UNEVEN = [0.7, 0.6];

/** Default name pattern marking troops that loose ranged volleys across open ground. */
export const TROOP_RANGED_NAME = /archer|bow|raft|wood|skirmish/i;

const _slot = { x: 0, z: 0 };
const _pace = { at: 0, rate: 0 };
const _formSlot = { slotX: 0, slotZ: 0, rank: 0, file: 0, rankNorm: 0, edgeNorm: 0 };
const _march = { delay: 0, duration: 0 };
const _melee = { along: 0, across: 0, sway: 0, speed: 0 };

/**
 * Musters a troop's members into organic, staggered ranks (`formationSlot`).
 * Rank and file metadata are returned in parallel typed arrays so crowd figure objects keep
 * a monomorphic hidden class.
 *
 * @param {object} spec Troop specification (`{ n, wide?, gap?, loose?, size?, beast?, body? }`).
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
      walkSpeed: 1.5,
      steady: true, // troops hold formation and do not scatter at stray blows
      travel: 0,
      speed: 0,
      coat: (rng() * 97) | 0,
      hgx: NaN,
      hgz: NaN,
      hy: 0,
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
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  out.x = cx + (member.slotX * c + member.slotZ * s) * spread;
  out.z = cz + (-member.slotX * s + member.slotZ * c) * spread;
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
 * @param {number} x Destination X coordinate in metres.
 * @param {number} z Destination Z coordinate in metres.
 * @param {number} t0 Start time in seconds.
 * @param {number} dur Transit duration in seconds.
 * @param {number} yawEnd Final heading angle in radians.
 * @param {boolean} [backward=false] Keep facing the mark while stepping backwards.
 */
export function sendTroopMember(member, x, z, t0, dur, yawEnd, backward = false) {
  const dx = x - member.hx,
    dz = z - member.hz,
    len = Math.hypot(dx, dz);
  if (dur <= 0) {
    member.hx = member.ax = x;
    member.hz = member.az = z;
    member.yaw = yawEnd;
    member.speed = 0;
    member.move = null;
    return;
  }
  member.move = { x0: member.hx, z0: member.hz, dx, dz, len, dir: backward ? yawEnd : Math.atan2(dx, dz), t0, dur, yawEnd, backward };
}

/**
 * Resolves a troop's resting stance from its specification: riders hold `'ride'`, explicit roles
 * win, armed infantry hold `'ready'`, and civilians or beasts hold `'wait'`.
 *
 * @param {object} spec Troop specification.
 * @param {Set<string>} [armedKinds] Set of crowd kinds defaulting to `'ready'`.
 * @returns {string}
 */
export function defaultTroopRole(spec, armedKinds = TROOP_ARMED_KINDS) {
  if (spec.mounted) return 'ride';
  if (spec.role) return spec.role;
  return armedKinds.has(spec.kind) ? 'ready' : 'wait';
}

/**
 * How far above the ground a troop's member stands, in metres. A troop's `lift` raises it whole (archers on a roof, a
 * garrison on a wall's walk); its `heap` piles it into a mound, highest at the troop's middle and falling to nothing at its
 * edges and front and rear ranks (the dead heaped on one another before a gate), each member a little higher or lower than
 * its neighbours so that the pile is not a smooth dome.
 *
 * @param {{ lift?: number, heap?: number }} spec Troop specification.
 * @param {number} rankNorm The member's rank, 0 at the front to 1 at the rear (`musterTroop`'s `rankNorms`).
 * @param {number} edgeNorm The member's file, 0 at the middle to 1 at either edge (`musterTroop`'s `edgeNorms`).
 * @param {number} vary The member's own random share in `[0, 1)` (`vary`).
 * @returns {number} Metres above the ground under the member.
 */
export function troopMemberLift(spec, rankNorm, edgeNorm, vary) {
  const raised = spec.lift ?? 0;
  if (!spec.heap) return raised;
  const depth = 2 * rankNorm - 1,
    dome = Math.max(0, 1 - depth * depth - edgeNorm * edgeNorm);
  return raised + spec.heap * dome * (HEAP_UNEVEN[0] + HEAP_UNEVEN[1] * vary);
}

/**
 * Resets a troop to its initial formation, position, facing, visibility, stance, and casualty state. A mounted member sits
 * at the saddle; the others stand as high as `troopMemberLift` raises them.
 *
 * @param {object} troop Troop record (`{ spec, at, yaw, list, rankNorms, edgeNorms, ... }`).
 * @param {object} [options]
 * @param {number} [options.saddle=1.2] Mounted rider seat lift in metres.
 * @param {Set<string>} [options.armedKinds] Armed kinds defaulting to `'ready'`.
 * @param {number} [options.unseen=-1] Hidden `home` sentinel.
 */
export function standTroop(troop, { saddle = TROOP_SADDLE, armedKinds = TROOP_ARMED_KINDS, unseen = TROOP_UNSEEN } = {}) {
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
  const role = defaultTroopRole(spec, armedKinds);
  for (let i = 0; i < troop.list.length; i++) {
    const g = troop.list[i];
    troopSlot(g, at.x, at.z, yaw, 1, _slot);
    g.hx = _slot.x;
    g.hz = _slot.z;
    sendTroopMember(g, _slot.x, _slot.z, 0, 0, yaw + (spec.turn ? (g.vary - 0.5) * spec.turn : 0));
    g.bx = g.ax;
    g.bz = g.az;
    g.mounted = !!spec.mounted;
    g.role = role;
    g.lift = spec.mounted ? saddle : troopMemberLift(spec, troop.rankNorms?.[i] ?? 0, troop.edgeNorms?.[i] ?? 0, g.vary);
    g.fallTo = g.vary < 0.5 ? -1 : 1;
    g.fall = spec.down ? g.fallTo : 0;
    g.fallAt = g.riseAt = undefined;
    g.reach = 0;
    g.cheerAt = g.cheerEnd = 0;
    g.home = spec.hide ? unseen : undefined;
    // Unsettled, so the crowd shows or hides it at once: a member shown before a reset would otherwise stay out while on screen.
    g.out = -1;
  }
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
 * @param {number} [options.fallTime=0.55] Collapse duration in seconds.
 * @returns {boolean} Whether the member remains busy.
 */
export function stepTroopMember(member, t, dt, engageDepth, onFallLand = null, { ease = TROOP_EASE, fallTime = TROOP_FALL_TIME } = {}) {
  let busy = false,
    speed = 0;
  const m = member.move;
  if (m) {
    const u = clamp((t - m.t0) / m.dur, 0, 1);
    marchPace(u, _pace, ease);
    member.hx = m.x0 + m.dx * _pace.at;
    member.hz = m.z0 + m.dz * _pace.at;
    if (u < 1) {
      speed = t < m.t0 ? 0 : (m.len / m.dur) * _pace.rate;
      // Fighting soldiers giving ground keep facing their opponent rather than turning their backs.
      if (m.len > 0.4 && t >= m.t0 && !member.reach) member.yaw = m.dir;
      busy = true;
    } else {
      member.yaw = m.yawEnd;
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
      member.fall = member.fallTo * sstep(0, fallTime, since);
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
  member.travel += (m?.backward ? -speed : speed) * dt;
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
      const b = troops[j];
      if (!b.visible || b.spec.beast || b.spec.body === a.spec.body) continue;
      const dx = b.cx - a.cx,
        dz = b.cz - a.cz,
        along = dx * fax + dz * faz;
      if (along < -2) continue;
      const lateral = Math.abs(dx * faz - dz * fax);
      const maxSpan = a.halfWidth + b.halfWidth + 8;
      if (lateral > maxSpan) continue;
      const fbx = Math.sin(b.facing),
        fbz = Math.cos(b.facing),
        opposing = fax * fbx + faz * fbz < -0.3;
      if (a.fighting && opposing && along < bestClashGap) bestClashGap = along;
      const dist = Math.hypot(dx, dz);
      // Deep opposing infantry blocks (n >= 24) also loose rear-rank volleys over their own front ranks.
      const deepRearVolley = opposing && (a.fighting || a.busy) && a.list.length >= 24 && dist >= 1.5;
      const canShoot = (a.ranged && dist >= volleyMinDist) || deepRearVolley;
      if (canShoot && dist < bestVolleyDist) {
        bestVolleyDist = dist;
        volleyEnemy = b;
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

/**
 * Applies one timeline cue step (`[seconds, 'cue', setId, verb, targetOrTargets, ...]`) to a host's
 * troops relative to scene `anchor` at simulation clock `t`.
 * Supported verbs include `'back'` (same marks as `'go'`, moving backwards) and
 * `'cheer'` (a staggered reaction over a duration in seconds).
 *
 * @param {{ troops: Record<string, object>, opponentsDirty: boolean }} host Host record.
 * @param {any[]} step Scene cue tuple.
 * @param {{ x: number, z: number }} anchor Scene anchor offset in world space (metres).
 * @param {number} t Current simulation time in seconds.
 * @param {object} [options]
 * @param {Set<string>} [options.armedKinds] Armed kinds mapped from `'wait'` to `'ready'`.
 * @param {number} [options.unseen=-1] Hidden `home` sentinel.
 */
export function applyTroopCue(host, step, anchor, t, { armedKinds = TROOP_ARMED_KINDS, unseen = TROOP_UNSEEN } = {}) {
  const verb = step[3],
    names = Array.isArray(step[4]) ? step[4] : [step[4]];
  for (let ni = 0; ni < names.length; ni++) {
    const troop = host.troops[names[ni]];
    if (!troop) continue;
    const { list, ranks, files, rankNorms, edgeNorms } = troop;
    if (verb === 'go' || verb === 'back') {
      const x = anchor.x + step[5],
        z = anchor.z + step[6],
        dur = step[7] || 0,
        yaw = step[8] === undefined ? Math.atan2(x - troop.cx, z - troop.cz) : Math.atan2(anchor.x + step[8] - x, anchor.z + step[9] - z),
        spread = step[10] || 1;
      troop.cx = x;
      troop.cz = z;
      troop.facing = yaw;
      for (let i = 0; i < list.length; i++) {
        const g = list[i];
        if (g.fall) continue;
        troopSlot(g, x, z, yaw, spread, _slot);
        marchTiming(ranks[i], files[i], troop.wide, g.vary, dur, troop.loose, _march);
        sendTroopMember(g, _slot.x, _slot.z, t + _march.delay, _march.duration, yaw, verb === 'back');
      }
      troop.busy = true;
    } else if (verb === 'fight') {
      troop.fighting = true;
      for (let i = 0; i < list.length; i++) {
        const g = list[i];
        if (g.fall) continue;
        if (!g.reach) g.fightFrom = t;
        g.reach = (step[5] ?? 1.2) * (0.55 + 0.85 * g.vary);
        g.troopPhase = troop.phase;
        if (!troop.spec.mounted) g.role = 'fight';
      }
      troop.busy = true;
    } else if (verb === 'fall') {
      const share = step[5] ?? 1,
        over = step[6] || 0;
      for (let i = 0; i < list.length; i++) {
        const g = list[i];
        if (g.fall || g.fallAt !== undefined) continue;
        // Weight casualties toward leading ranks, exposed flanks, and local scrimmage pockets while honouring full wipes.
        const pocket = 0.5 + 0.5 * Math.sin(g.slotX * 0.42 + troop.phase * 1.3);
        const exposure = 0.55 * (1 - rankNorms[i]) + 0.25 * edgeNorms[i] + 0.2 * pocket;
        const roll = (g.ph * 0.37) % 1;
        const threshold = share >= 0.99 ? 1 : clamp(share * (0.62 + 0.76 * exposure), 0, 1);
        if (roll > threshold) continue;
        const waveBias = clamp(0.15 + 0.55 * rankNorms[i] + 0.3 * ((g.ph * 0.61) % 1) - 0.12 * pocket, 0, 1);
        g.fallAt = t + over * waveBias;
      }
      troop.busy = true;
    } else if (verb === 'rise') {
      for (let i = 0; i < list.length; i++) {
        const g = list[i];
        if (g.fall) g.riseAt = t + (step[5] || 0) * ((g.ph * 0.61) % 1);
      }
      troop.busy = true;
    } else if (verb === 'cheer') {
      for (let i = 0; i < list.length; i++) {
        const g = list[i];
        if (g.fall || g.mounted) continue;
        g.cheerAt = t + g.vary * 0.42;
        g.cheerEnd = g.cheerAt + (step[5] ?? 2);
      }
    } else if (verb === 'role') {
      troop.fighting = step[5] === 'fight';
      for (let i = 0; i < list.length; i++) {
        const g = list[i];
        if (!g.fall) {
          g.role = g.mounted ? 'ride' : step[5] === 'wait' && armedKinds.has(troop.spec.kind) ? 'ready' : step[5];
          g.reach = 0;
        }
      }
    } else if (verb === 'show' || verb === 'hide') {
      troop.visible = verb === 'show';
      // Mark `out = -1` so crowd visibility applies the cue immediately even while the troop is on screen.
      for (let i = 0; i < list.length; i++) {
        list[i].home = verb === 'hide' ? unseen : undefined;
        list[i].out = -1;
      }
    }
  }
  host.opponentsDirty = true;
}
