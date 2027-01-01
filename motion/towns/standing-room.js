/**
 * Room for standing groups beside a through walk. Keep seats and posts fixed, move friends together and keep the way open between districts.
 *
 * ```js
 * import { ringOf } from 'roamwright/motion/towns/place-spots.js';
 * import { counterBlocks, spaceStays } from 'roamwright/motion/towns/standing-room.js';
 * const ways = [{ line: [[0, 0], [10, 0]], width: 3 }];
 * const stays = [ringOf({ x: 4, z: 0, rest: 'talk', count: 2, wide: 0.55, informal: 'after' })];
 * const posts = [{ spots: [[4, 0.4, 0]] }];
 * const [court] = spaceStays([{ ways, stays, blocks: counterBlocks(posts), heightAt: () => 0 }], { reserved: [{ x: 4, z: 1 }] });
 * ```
 *
 * @level part
 * @need standing groups clear of other parties and passing walkers
 * @module
 */
import { PointBuckets } from '../../geometry/ground/point-buckets.js';
import { TAU, clamp } from '../../math/numbers/scalar.js';
import { isOpenBetween, walkedTo } from './open-between.js';
import { ringOf } from './place-spots.js';
import { spotOnGround } from './spots-on-ground.js';

const STEP = 0.2,
  DIRECTIONS = 16;

/** Test a point against the middle strip of a set of walks, including the ends and bends.
 * @param {{ line: number[][] }[]} ways
 * @param {number} [clear=0.85] Metres to either side of the centre.
 * @returns {(x: number, z: number) => boolean} True off the strip.
 */
export function besideWays(ways, clear = 0.85) {
  const pieces = [];
  // Bound the length of each entry so a long straight street does not widen every lookup.
  for (const { line } of ways)
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1],
        [u, v] = line[i],
        count = Math.max(1, Math.ceil(Math.hypot(u - x, v - z) / 8)),
        dx = (u - x) / count,
        dz = (v - z) / count;
      for (let j = 0; j < count; j++) pieces.push({ x: x + j * dx, z: z + j * dz, dx, dz });
    }
  const index = new PointBuckets(pieces, 8);
  return (x, z) =>
    !index.some(x, z, clear + 8, ({ x: a, z: b, dx, dz }) => {
      const t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      return (x - a - t * dx) ** 2 + (z - b - t * dz) ** 2 < clear ** 2;
    });
}

// At a counter both friends may look towards the server. Turn just enough to keep each other in view too.
function faceCompany(stay) {
  if (stay.rest !== 'talk' || stay.spots.length < 2) return stay;
  const { spots } = stay;
  let changed = false;
  const facing = spots.map(spot => {
    const dx = spots.reduce((sum, other) => sum + other.x - spot.x, 0),
      dz = spots.reduce((sum, other) => sum + other.z - spot.z, 0),
      turn = Math.atan2(dx, dz) - spot.yaw;
    if (Math.cos(turn) >= 0) return spot;
    changed = true;
    return { ...spot, yaw: spot.yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) / 2 };
  });
  return changed ? { ...stay, spots: facing } : stay;
}

// Try behind the party first. A customer stepping aside still looks towards the counter.
function move(stay, fits, reach) {
  const { spots } = stay;
  if (spots.every(spot => fits(spot, false))) return stay;
  for (let n = 1; n * STEP <= reach; n++)
    for (let i = 0; i < DIRECTIONS; i++) {
      const yaw = spots[0].yaw + (i * TAU) / DIRECTIONS,
        dx = -Math.sin(yaw) * n * STEP,
        dz = -Math.cos(yaw) * n * STEP;
      const shifted = spots.map(spot => ({ ...spot, x: spot.x + dx, z: spot.z + dz }));
      if (shifted.every((spot, j) => fits(spot, spots[j]))) return { ...stay, spots: shifted };
    }
  return stay; // No safe move. Keep the authored group intact for the caller to inspect.
}

// The middle may have moved. On a narrow landing try other angles before keeping the reservation.
function arrangeFriends(spots, { wide, turn, seed }, fits) {
  const count = spots.length,
    x = spots.reduce((n, p) => n + p.x, 0) / count,
    z = spots.reduce((n, p) => n + p.z, 0) / count;
  for (let i = 0; i < 4; i++) {
    const friends = ringOf({ x, z, count, wide, turn, rest: 'talk', seed: seed + i });
    if (friends.spots.every((spot, j) => fits(spot, spots[j], spots))) return friends.spots;
  }
}

/**
 * Fit loose standing parties in one pass before people arrive. A chair, a fixed elevation or a rite anchors a group.
 * @param {object[]} parts Neighbouring districts as for createPlacePeople, in order of priority.
 * @param {object} [o]
 * @param {{x:number,z:number}[]} [o.reserved] Places of people outside these groups.
 * @param {(x:number,z:number)=>boolean} [o.clear] Clearance from through walks (besideWays).
 * @param {number} [o.apart=1.2] Metres between members of different parties.
 * @param {number} [o.reach=3] Farthest a group may move, metres, and farthest its people would walk there round what stands about.
 * @param {(x:number,z:number)=>boolean} [o.canStay] Additional check on new positions.
 * @returns {object[]} Districts in the same order. No input is changed.
 */
export function spaceStays(parts, { reserved = [], apart = 1.2, reach = 3, clear, canStay = () => true } = {}) {
  const loose = stay =>
    ['talk', 'wait', 'phone', 'look'].includes(stay.rest) && !stay.rite && stay.spots.every(spot => spot.y === undefined);
  if (!parts.some(part => part.stays?.some(loose))) return parts;
  clear ??= besideWays(parts.flatMap(part => (part.roundTrips ? [] : part.ways)));
  const taken = [...reserved],
    near = new PointBuckets(taken, 3);
  for (const { stays = [] } of parts) for (const stay of stays) if (!loose(stay)) taken.push(...stay.spots);
  const conversations = [];
  const placedParts = parts.map(part => {
    if (!part.stays?.some(loose)) return part;
    const { heightAt, isFree, blocks = [] } = part,
      fixed = new PointBuckets(blocks, 4, block => block.r);
    const stays = part.stays.map(stay => {
      if (!loose(stay)) return stay;
      // (what stands there bars the way to a new place; a kerb or a view that is kept open only the place itself)
      const isOpen = (x, z) => (!isFree || isFree(x, z)) && !fixed.some(x, z, 0, p => (p.x - x) ** 2 + (p.z - z) ** 2 < p.r ** 2, true);
      const walks = new Map(),
        isReached = (from, spot) => {
          if (!walks.has(from)) walks.set(from, walkedTo(from, reach, isOpen));
          return walks.get(from)(spot);
        };
      // (one goes the last metres straight: a new place round the end of a wall, or on the far side of one they lean on, would lead through it. It is asked
      // from the new place, which is free: whoever stands in something may come out of it on any side)
      const comes = stay.by?.length ? { x: stay.by.at(-1)[0], z: stay.by.at(-1)[1] } : null,
        isStraight = spot => !comes || isOpenBetween(spot, comes, isOpen);
      const fits = (spot, from, own) => {
        const { x, z } = spot;
        if (!clear(x, z) || near.some(x, z, apart, p => !own?.includes(p) && (p.x - x) ** 2 + (p.z - z) ** 2 < apart ** 2)) return false;
        if (!from) return true;
        return (
          canStay(x, z) &&
          isOpen(x, z) &&
          Math.abs(heightAt(x, z) - heightAt(from.x, from.z)) < 0.18 + 0.18 * Math.hypot(x - from.x, z - from.z) &&
          spotOnGround(spot, stay.rest, { heightAt, isFree }) &&
          isStraight(spot) &&
          isReached(from, spot)
        );
      };
      const placed = move(stay, fits, reach);
      taken.push(...placed.spots);
      if (!placed.conversation) return faceCompany(placed);
      const { conversation, ...group } = placed;
      // Fit every full circle before drawing friends closer. A smaller party must not displace the next one.
      conversations.push(() => {
        const { spots } = group;
        if (!spots.every(spot => spotOnGround(spot, group.rest, { heightAt, isFree }))) return;
        const friends = arrangeFriends(spots, conversation, fits);
        if (friends) {
          group.spots = friends;
          taken.push(...friends);
        }
      });
      return group;
    });
    return { ...part, stays };
  });
  for (const arrange of conversations) arrange();
  return placedParts;
}

/**
 * Add standing room at fixed counters to the obstacles of a walk. A detour around a protected view
 * can leave the usual aisle. Chairs already have a footprint and a travelling worker has no fixed station.
 * @param {object[]} posts As for createPosts.
 * @param {number} [radius=0.68] Metres from the worker's centre, including room for a passing shoulder.
 * @returns {{ x: number, z: number, r: number }[]} For the district's blocks.
 */
export function counterBlocks(posts, radius = 0.68) {
  return posts.flatMap(({ spots, rest }) => {
    if (spots.length !== 1 || rest === 'sit') return [];
    const [[x, z]] = spots;
    return [{ x, z, r: radius }];
  });
}

/**
 * Leave the aisles clear at a worker's stops, keeping the job and direction at each. Fixed counters stay where they are.
 * @param {object[]} posts As for createPosts.
 * @param {object} part The district where the jobs are, with ways and heightAt.
 * @param {number} [apart=1.2] Metres between different workers or groups.
 * @returns {object[]} In the same order.
 */
export function spacePosts(posts, part, apart = 1.2) {
  const clear = besideWays(part.ways),
    taken = part.stays.flatMap(stay => stay.spots);
  for (const post of posts)
    if (post.spots.length === 1) {
      const [[x, z]] = post.spots;
      taken.push({ x, z });
    }
  return posts.map(post => {
    if (post.spots.length < 2) return post;
    const spots = post.spots.map(([x, z, yaw, ...job]) => {
      const [point] = move(
        { spots: [{ x, z, yaw }] },
        (p, from) =>
          clear(p.x, p.z) &&
          taken.every(other => Math.hypot(p.x - other.x, p.z - other.z) >= apart) &&
          (!from || Math.abs(part.heightAt(p.x, p.z) - (post.y ?? part.heightAt(x, z))) < 0.1),
        1.6,
      ).spots;
      return [point.x, point.z, yaw, ...job];
    });
    taken.push(...spots.map(([x, z]) => ({ x, z })));
    return { ...post, spots };
  });
}
