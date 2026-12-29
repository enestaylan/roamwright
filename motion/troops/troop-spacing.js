/**
 * Worker-safe crowd/troop body spacing: keeps upright visible members of a troop host at least a
 * body's width apart at stand, on the march, and in melee without per-frame allocations. Uses a
 * pre-allocated flat spatial hash grid and persistent per-member separation offsets `(sepX, sepZ)`
 * so overtaking ranks slip cleanly past one another instead of snapping across centres.
 *
 * ```js
 * const { space } = createTroopSpacing();
 * ```
 *
 * @level place
 * @need soldiers who do not stand in one another on the march or in a melee
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';

/** Default minimum centre-to-centre spacing (metres at scale 1), vertical clearance, relaxation
 *  passes, spring-back rate (1/s), and maximum separation offset (metres). */
export const TROOP_SPACING = Object.freeze({
  footGap: 0.58, // clear of a body's width (0.48 m) even at scale 0.95 and under dense rank compression
  mountGap: 0.92, // mounted riders keep clear of neighbouring horses' barrels
  verticalClear: 1.5, // members on different levels (parapet vs ground) do not push one another
  passes: 10, // maximum relaxation passes per frame (early-exits once clear)
  springRate: 4.5, // 1/s decay back toward formation slots once neighbours clear
  maxOffset: 4.0, // metres cap keeping pushed members within their formation neighbourhood
  settleThreshold: 1e-4, // metres below which a still host stops running passes
});

const TABLE_SIZE = 1024;
const TABLE_MASK = TABLE_SIZE - 1;
const HASH_X = 73856093;
const HASH_Z = 19349663;
const DEFAULT_UNSEEN = -1;

/**
 * Creates a reusable, zero-allocation troop body-spacing solver for one host (or director).
 *
 * @param {object} [options]
 * @param {number} [options.footGap=0.58] Minimum centre-to-centre spacing for foot soldiers at scale 1 (metres).
 * @param {number} [options.mountGap=0.92] Minimum centre-to-centre spacing for mounted riders at scale 1 (metres).
 * @param {number} [options.verticalClear=1.5] Height difference (metres) above which two members ignore each other.
 * @param {number} [options.passes=10] Maximum relaxation iterations per step (early-exits once clear).
 * @param {number} [options.springRate=4.5] Exponential spring-back rate (1/s) toward un-spaced formation positions.
 * @param {number} [options.maxOffset=4.0] Maximum horizontal separation offset from a member's formation position (metres).
 * @param {number} [options.unseen=-1] Hidden `home` sentinel.
 * @returns {{ space: (troops: object[], dt: number, options?: { stepped?: Uint8Array | null, snap?: boolean }) => number,
 *   snapWork: (troops: object[]) => Generator<void, number> }}
 *   `space(troops, dt, { stepped, snap })` separates overlapping upright visible non-beast members in place and returns the
 *   maximum displacement (metres) applied in this step (0 when already clear and settled). `snapWork(troops)` is
 *   `space(troops, 0, { snap: true })` in steps (runtime/frames/in-steps.js), a pass to each, for a large host raised while the page draws:
 *   nothing else may use the solver until it is done.
 */
export function createTroopSpacing({
  footGap = TROOP_SPACING.footGap,
  mountGap = TROOP_SPACING.mountGap,
  verticalClear = TROOP_SPACING.verticalClear,
  passes = TROOP_SPACING.passes,
  springRate = TROOP_SPACING.springRate,
  maxOffset = TROOP_SPACING.maxOffset,
  unseen = DEFAULT_UNSEEN,
} = {}) {
  const footRadius = footGap * 0.5;
  const mountRadius = mountGap * 0.5;
  const cellSize = Math.max(footGap, mountGap, 0.5);
  const invCell = 1 / cellSize;
  const maxOffsetSq = maxOffset * maxOffset;

  const head = new Int32Array(TABLE_SIZE);
  let held = 0; // how many members the arrays below hold for the step under way
  let capacity = 0;
  let members = [];
  let baseX = new Float64Array(0);
  let baseZ = new Float64Array(0);
  let posX = new Float64Array(0);
  let posZ = new Float64Array(0);
  let posY = new Float64Array(0);
  let radius = new Float64Array(0);
  let cellX = new Int32Array(0);
  let cellZ = new Int32Array(0);
  let next = new Int32Array(0);

  function ensureCapacity(needed) {
    if (needed <= capacity) return;
    let nextCap = capacity || 64;
    while (nextCap < needed) nextCap <<= 1;
    capacity = nextCap;
    members = new Array(capacity);
    baseX = new Float64Array(capacity);
    baseZ = new Float64Array(capacity);
    posX = new Float64Array(capacity);
    posZ = new Float64Array(capacity);
    posY = new Float64Array(capacity);
    radius = new Float64Array(capacity);
    cellX = new Int32Array(capacity);
    cellZ = new Int32Array(capacity);
    next = new Int32Array(capacity);
  }

  function clampOffset(i) {
    const ox = posX[i] - baseX[i];
    const oz = posZ[i] - baseZ[i];
    const d2 = ox * ox + oz * oz;
    if (d2 > maxOffsetSq) {
      const k = maxOffset / Math.sqrt(d2);
      posX[i] = baseX[i] + ox * k;
      posZ[i] = baseZ[i] + oz * k;
    }
  }

  // Reads the members to be kept apart into the arrays; false when there are not two of them.
  function gather(troops, dt, stepped, snap) {
    held = 0;
    let count = 0;
    for (let ti = 0; ti < troops.length; ti++) {
      const troop = troops[ti];
      if (!troop.visible || troop.spec.beast) continue;
      count += troop.list.length;
    }
    if (count < 2) return false;
    ensureCapacity(count);

    const decay = snap ? 0 : dt > 0 ? Math.exp(-springRate * clamp(dt, 0, 0.25)) : 1;
    let n = 0;

    for (let troopIndex = 0; troopIndex < troops.length; troopIndex++) {
      const troop = troops[troopIndex];
      if (!troop.visible || troop.spec.beast) continue;
      const list = troop.list;
      const wasStepped = !!(stepped && stepped[troopIndex]);
      const baseR = troop.spec.mounted ? mountRadius : footRadius;
      for (let i = 0; i < list.length; i++) {
        const member = list[i];
        if (member.home === unseen || member.fall) continue;
        const prevSepX = member.sepX || 0;
        const prevSepZ = member.sepZ || 0;
        // A moving stepped member decays its separation back toward its fresh un-spaced target;
        // a still member keeps its spaced footing so standing figures neither creep nor slide their feet.
        const bx = wasStepped ? member.ax : member.ax - prevSepX;
        const bz = wasStepped ? member.az : member.az - prevSepZ;
        const k = snap ? 0 : wasStepped && member.speed > 0.05 ? decay : 1;
        const sx = prevSepX * k;
        const sz = prevSepZ * k;
        members[n] = member;
        baseX[n] = bx;
        baseZ[n] = bz;
        posX[n] = bx + sx;
        posZ[n] = bz + sz;
        posY[n] = member.lift || 0;
        radius[n] = baseR * (member.s || 1);
        n++;
      }
    }
    if (n < 2) {
      if (n === 1) members[0] = null;
      return false;
    }
    held = n;
    return true;
  }

  // One pass over the pairs that stand too near, each pushed half the way out; whether any was.
  function relax() {
    const n = held;
    head.fill(-1);
    for (let i = 0; i < n; i++) {
      const cx = Math.floor(posX[i] * invCell);
      const cz = Math.floor(posZ[i] * invCell);
      cellX[i] = cx;
      cellZ[i] = cz;
      const bucket = (Math.imul(cx, HASH_X) ^ Math.imul(cz, HASH_Z)) & TABLE_MASK;
      next[i] = head[bucket];
      head[bucket] = i;
    }

    let anyPush = false;
    for (let i = 0; i < n; i++) {
      const cx = cellX[i];
      const cz = cellZ[i];
      const radiusHere = radius[i];
      const ownHeight = posY[i];
      for (let oz = -1; oz <= 1; oz++) {
        const nzCell = cz + oz;
        for (let ox = -1; ox <= 1; ox++) {
          const nxCell = cx + ox;
          const bucket = (Math.imul(nxCell, HASH_X) ^ Math.imul(nzCell, HASH_Z)) & TABLE_MASK;
          for (let j = head[bucket]; j !== -1; j = next[j]) {
            if (j <= i) continue;
            if (cellX[j] !== nxCell || cellZ[j] !== nzCell) continue;
            if (Math.abs(ownHeight - posY[j]) > verticalClear) continue;
            const minDist = radiusHere + radius[j];
            const dx = posX[j] - posX[i];
            const dz = posZ[j] - posZ[i];
            const squared = dx * dx + dz * dz;
            if (squared >= minDist * minDist) continue;
            let nx, nz, dist;
            if (squared > 1e-8) {
              dist = Math.sqrt(squared);
              nx = dx / dist;
              nz = dz / dist;
            } else {
              // Deterministic lateral tie-breaker perpendicular to facing so exact overlaps never flip sides.
              const yaw = members[i].yaw || 0;
              const side = (i + j) & 1 ? 1 : -1;
              nx = Math.cos(yaw) * side;
              nz = -Math.sin(yaw) * side;
              dist = 0;
            }
            const push = (minDist - dist) * 0.5;
            posX[i] -= nx * push;
            posZ[i] -= nz * push;
            posX[j] += nx * push;
            posZ[j] += nz * push;
            clampOffset(i);
            clampOffset(j);
            anyPush = true;
          }
        }
      }
    }
    return anyPush;
  }

  // Writes the members' new places and lets go of them; the farthest any was moved, metres.
  function settle() {
    const n = held;
    let maxMoved = 0;
    for (let i = 0; i < n; i++) {
      const member = members[i];
      const nextSepX = posX[i] - baseX[i];
      const nextSepZ = posZ[i] - baseZ[i];
      const moved = Math.hypot(nextSepX - (member.sepX || 0), nextSepZ - (member.sepZ || 0));
      if (moved > maxMoved) maxMoved = moved;
      member.sepX = nextSepX;
      member.sepZ = nextSepZ;
      member.ax = posX[i];
      member.az = posZ[i];
      members[i] = null;
    }
    return maxMoved > TROOP_SPACING.settleThreshold ? maxMoved : 0;
  }

  function space(troops, dt, { stepped = null, snap = false } = {}) {
    if (!gather(troops, dt, stepped, snap)) return 0;
    for (let pass = 0; pass < passes; pass++) if (!relax()) break;
    return settle();
  }

  function* snapWork(troops) {
    if (!gather(troops, 0, null, true)) return 0;
    for (let pass = 0; pass < passes; pass++) {
      if (!relax()) break;
      yield;
    }
    return settle();
  }

  return { space, snapWork };
}
