/**
 * Non-repeating random spot picker and clear-ground stand-off viewpoint solver for world search.
 *
 * ```js
 * const wall = (x, z, r) => Math.abs(z - 3) < r + 0.5,
 *   spot = findStandSpot({ target: { x: 0, z: 0 }, ground: () => 0, minDist: 4, maxDist: 8, blocked: wall });
 * console.log(spot.x, spot.z, spot.yaw); // dry, open, and turned to it
 * const picker = createSpotPicker();
 * console.log(picker.pick('boatman', 3).total); // 3: each once before one comes again
 * ```
 *
 * Worker-safe: imports nothing of Three.js, DOM, or WebGL.
 * @level page
 * @need a clear place to stand before what was looked for
 * @module
 */

const DEFAULT_ANGLES = 24;
const RINGS = [1, 0.5, 2, 3.5]; // times the distances asked for: a small room takes the closer one, a walled yard the wider
const STEEPER = 0.3; // radians beyond the camera's own pitch at which a target is still in the picture
const NARROW = 0.5; // of the clearance asked for, what a corridor may leave
const WITHIN = '\u0000'; // between a key and one of its places, in the name of the bag that holds the spots within that place

/**
 * Creates a non-repeating random spot picker using Fisher-Yates shuffle bags per key.
 * Never returns the same spot index twice in a row while `count > 1`, and visits every
 * spot once before reshuffling. State can be exported/imported across page reloads.
 *
 * Spots that lie together (forty people of one camp) are told apart by `pick`'s third argument, the place of each spot: then the
 * places are what is shuffled, visited and counted, and each visit to one takes another of its spots.
 *
 * @param {object} [options]
 * @param {() => number} [options.random=Math.random] Uniform random generator in `[0, 1)`.
 * @returns {{
 *   pick: (key: string, count: number, placeOf?: (index: number) => string) =>
 *     ({ index: number, visit: number, total: number } | null),
 *   exportState: (key?: string) => object,
 *   importState: (state: object | null | undefined) => void,
 *   reset: (key?: string) => void
 * }}
 */
export function createSpotPicker({ random = Math.random } = {}) {
  const bags = new Map();

  function makeOrder(count, avoidFirst) {
    const order = Array.from({ length: count }, (_, i) => i);
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      const tmp = order[i];
      order[i] = order[j];
      order[j] = tmp;
    }
    if (count > 1 && avoidFirst >= 0 && order[0] === avoidFirst) {
      const swap = 1 + Math.floor(random() * (count - 1));
      order[0] = order[swap];
      order[swap] = avoidFirst;
    }
    return order;
  }

  function pick(key, count, placeOf = null) {
    if (placeOf && count > 1) return pickPlace(key, count, placeOf);
    const total = Math.max(0, count | 0);
    if (!total) return null;
    if (total === 1) return { index: 0, visit: 1, total: 1 };
    let bag = bags.get(key);
    if (!bag || bag.order.length !== total || bag.cursor >= total) {
      const last = bag && bag.last < total ? bag.last : -1;
      bag = { order: makeOrder(total, last), cursor: 0, last };
      bags.set(key, bag);
    }
    const index = bag.order[bag.cursor];
    bag.cursor += 1;
    bag.last = index;
    return { index, visit: bag.cursor, total };
  }

  // A place first, then a spot of it; `visit` and `total` count the places.
  function pickPlace(key, count, placeOf) {
    const spotsOf = new Map();
    for (let index = 0; index < count; index++) {
      const place = placeOf(index);
      if (!spotsOf.has(place)) spotsOf.set(place, []);
      spotsOf.get(place).push(index);
    }
    const chosen = pick(key, spotsOf.size),
      [place, spots] = [...spotsOf][chosen.index];
    return { ...chosen, index: spots[pick(key + WITHIN + place, spots.length).index] };
  }

  const isOf = (name, key) => key === undefined || name === key || name.startsWith(key + WITHIN);

  function exportState(key) {
    const out = {};
    for (const [k, bag] of bags) if (isOf(k, key)) out[k] = { order: bag.order.slice(), cursor: bag.cursor, last: bag.last };
    return out;
  }

  function importState(state) {
    if (!state || typeof state !== 'object') return;
    for (const [k, bag] of Object.entries(state)) {
      if (!bag || !Array.isArray(bag.order)) continue;
      bags.set(k, {
        order: bag.order.map(n => n | 0),
        cursor: Math.max(0, bag.cursor | 0),
        last: typeof bag.last === 'number' ? bag.last | 0 : -1,
      });
    }
  }

  function reset(key) {
    for (const k of [...bags.keys()]) if (isOf(k, key)) bags.delete(k);
  }

  return { pick, exportState, importState, reset };
}

function groundClear(ground, ex, ey, ez, tx, ty, tz, clearance, step) {
  const dist = Math.hypot(tx - ex, tz - ez);
  if (dist <= 0.5) return true;
  const steps = Math.max(3, Math.ceil(dist / step));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (t < 0.08 || t > 0.92) continue;
    const g = ground(ex + (tx - ex) * t, ez + (tz - ez) * t);
    if (!Number.isFinite(g) || g + clearance >= ey + (ty - ey) * t) return false;
  }
  return true;
}

function solidClear(blocked, ex, ez, tx, tz, startRadius, rayRadius, rayMargin, step) {
  if (!blocked) return true;
  if (blocked(ex, ez, startRadius)) return false;
  const dist = Math.hypot(tx - ex, tz - ez);
  const stop = Math.max(0, dist - rayMargin);
  if (stop <= 0.2) return true;
  const steps = Math.max(2, Math.ceil(stop / Math.min(step, rayRadius * 1.5))); // the samples overlap: no thin wall slips between two
  for (let i = 1; i <= steps; i++) {
    const f = (i / steps) * (stop / dist);
    if (blocked(ex + (tx - ex) * f, ez + (tz - ez) * f, rayRadius)) return false;
  }
  return true;
}

/**
 * Finds a clear standing (or low-hovering) viewpoint facing a searched target at `[minDist, maxDist]`
 * metres away, avoiding walls, water, terrain bumps, and space bounds with an unobstructed sightline.
 *
 * @param {object} options
 * @param {{ x: number, y?: number, z: number }} options.target Subject world position (`y` defaults to ground).
 * @param {(x: number, z: number) => number} options.ground Walkable ground/floor height sampler.
 * @param {number} [options.minDist=4] Minimum standoff distance (metres).
 * @param {number} [options.maxDist=8] Maximum standoff distance (metres).
 * @param {number[]} [options.distances] Explicit distance candidates (defaults inside `[minDist, maxDist]`).
 * @param {number} [options.targetHeight=1.6] Subject height in metres for framing pitch.
 * @param {number} [options.eye=1.72] Visitor standing eye height above ground (metres).
 * @param {number} [options.waterLevel=-Infinity] Water surface height; standing candidates stay dry above it.
 * @param {number} [options.waterMargin=0.05] Minimum dry clearance above `waterLevel` when walking.
 * @param {(x: number, z: number, flying: boolean) => boolean} [options.inBounds] Optional space-bounds predicate.
 * @param {(x: number, z: number, radius: number) => boolean} [options.blocked] Optional solid-collider predicate.
 * @param {((x: number, y: number, z: number) => boolean) | null} [options.blockedEye=null] Whether an eye there would be inside a crown.
 * @param {((eye: object, target: object) => boolean) | null} [options.sightBlocked=null] Whether leaves hide one place from another.
 * @param {number | null} [options.preferredYaw=null] Preferred bearing from target toward the visitor (radians).
 * @param {boolean} [options.allowFly=false] Allow low-hover fallback when dry walking ground is unavailable.
 * @param {number} [options.flyLift=2.2] Extra eye height above floor when hovering.
 * @param {(x: number, z: number, floorEye: number) => number} [options.ceiling] Optional flight ceiling cap.
 * @param {number} [options.startRadius=0.7] Visitor body clearance radius (metres).
 * @param {number} [options.rayRadius=0.35] Sightline clearance radius (metres).
 * @param {number} [options.rayMargin=1.2] Metres short of target to stop solid ray checks.
 * @param {number} [options.sightStep=1.0] Sightline sample spacing (metres).
 * @param {number} [options.groundClearance=0.2] Minimum clearance above intermediate terrain (metres).
 * @param {number} [options.minPitch=-0.55] Steepest downward camera pitch (radians).
 * @param {number} [options.maxPitch=0.45] Steepest upward camera pitch (radians).
 * @returns {{ x: number, y: number, z: number, yaw: number, pitch: number, dist: number, flying: boolean, clear: boolean }}
 */
export function findStandSpot({
  target,
  ground,
  minDist = 4,
  maxDist = 8,
  distances = null,
  targetHeight = 1.6,
  eye = 1.72,
  waterLevel = -Infinity,
  waterMargin = 0.05,
  inBounds = null,
  blocked = null,
  blockedEye = null,
  sightBlocked = null,
  preferredYaw = null,
  allowFly = false,
  flyLift = 2.2,
  ceiling = null,
  startRadius = 0.7,
  rayRadius = 0.35,
  rayMargin = 1.2,
  sightStep = 1.0,
  groundClearance = 0.2,
  minPitch = -0.55,
  maxPitch = 0.45,
}) {
  const baseY = Number.isFinite(target.y) ? target.y : ground(target.x, target.z);
  const targetY = Number.isFinite(baseY) ? baseY : 0;
  const aimY = targetY + Math.max(0.5, targetHeight * 0.55);
  const aimPt = { x: target.x, y: aimY, z: target.z };

  const mid = (minDist + maxDist) * 0.5;
  const span = Math.max(0.5, (maxDist - minDist) * 0.5);
  const dists = distances ?? [mid, Math.min(maxDist, mid + span * 0.45), Math.max(minDist, mid - span * 0.45), maxDist, minDist];
  const baseAngle = Number.isFinite(preferredYaw) ? preferredYaw : 0;

  // Alternate left/right from `baseAngle` so the closest angle to `preferredYaw` wins ties.
  const angleOffsets = [0];
  for (let i = 1; i <= DEFAULT_ANGLES / 2; i++) {
    const a = (i * Math.PI * 2) / DEFAULT_ANGLES;
    angleOffsets.push(a);
    if (i < DEFAULT_ANGLES / 2) angleOffsets.push(-a);
  }

  const modes = allowFly ? [false, true] : [false];
  const rings = RINGS.flatMap(ring => modes.map(mode => [mode, ring]));
  // Where walls, water or leaves fill the whole ring, the air above it, a closer ring and wider ones are tried. Only when the
  // target is seen from none of them does a place without a clear view of it do.
  // A corridor too narrow for the room one would like to have about oneself is stood in before the sight of the target is given up.
  for (const [requireSight, room] of [
    [true, startRadius],
    [true, startRadius * NARROW],
    [false, startRadius],
  ]) {
    for (const [useFly, times] of rings) {
      const lifts = useFly ? [0, 4, 8] : [0];
      for (const extraLift of lifts) {
        let best = null;
        let bestScore = Infinity;
        for (let angleIndex = 0; angleIndex < angleOffsets.length; angleIndex++) {
          const ang = baseAngle + angleOffsets[angleIndex];
          const sx = Math.sin(ang);
          const sz = Math.cos(ang);
          for (let distanceIndex = 0; distanceIndex < dists.length; distanceIndex++) {
            const dist = dists[distanceIndex] * times;
            const cx = target.x + sx * dist;
            const cz = target.z + sz * dist;
            if (inBounds && !inBounds(cx, cz, useFly)) continue;
            const gy = ground(cx, cz);
            if (!Number.isFinite(gy)) continue;
            const overWater = waterLevel > -Infinity && gy < waterLevel + waterMargin;
            if (!useFly && overWater) continue;
            if (blocked && blocked(cx, cz, room)) continue;

            const floor = useFly && waterLevel > -Infinity ? Math.max(gy, waterLevel) : gy;
            let ey = useFly
              ? Math.max(floor + eye + flyLift + extraLift, targetY + Math.min(2.5, targetHeight * 0.6) + extraLift)
              : gy + eye;
            if (useFly && ceiling) ey = Math.min(ey, Math.max(floor + eye, ceiling(cx, cz, floor + eye)));
            if (blockedEye && blockedEye(cx, ey, cz)) continue;

            const rawPitch = Math.atan2(aimY - ey, Math.max(0.5, dist));
            if (requireSight) {
              if (rawPitch < minPitch - STEEPER || rawPitch > maxPitch + STEEPER) continue; // from a pit, or straight above
              if (!groundClear(ground, cx, ey, cz, target.x, aimY, target.z, groundClearance, sightStep)) continue;
              if (!solidClear(blocked, cx, cz, target.x, target.z, room, rayRadius, rayMargin, sightStep)) continue;
              if (sightBlocked && sightBlocked({ x: cx, y: ey, z: cz }, aimPt)) continue;
            }

            const yaw = Math.atan2(-(target.x - cx), -(target.z - cz));
            const pitch = Math.max(minPitch, Math.min(maxPitch, rawPitch));
            const heightDiff = Math.abs(gy - targetY);
            const score =
              angleIndex * 2.5 + distanceIndex * 1.4 + (overWater ? 12 : 0) + heightDiff * 0.8 + Math.abs(rawPitch) * 3 + extraLift * 2;
            if (score < bestScore) {
              bestScore = score;
              best = { x: cx, y: ey, z: cz, yaw, pitch, dist, flying: useFly, clear: requireSight };
            }
          }
        }
        if (best) return best;
      }
    }
  }

  // Last-resort fallback: step slightly back along `baseAngle` on ground.
  const fx = target.x + Math.sin(baseAngle) * minDist;
  const fz = target.z + Math.cos(baseAngle) * minDist;
  const floorY = ground(fx, fz);
  const fy = (Number.isFinite(floorY) ? floorY : targetY) + eye;
  const yaw = Math.atan2(-(target.x - fx), -(target.z - fz));
  const pitch = Math.max(minPitch, Math.min(maxPitch, Math.atan2(aimY - fy, Math.max(0.5, minDist))));
  return { x: fx, y: fy, z: fz, yaw, pitch, dist: minDist, flying: allowFly && fy > floorY + eye + 0.5, clear: false };
}
