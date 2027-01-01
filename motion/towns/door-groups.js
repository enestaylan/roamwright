/**
 * Small groups beside entrances. They come through their own door, leave the approach clear while they wait, talk or sit and go back in. Each door has its own hours and its own
 * crowd, so distant ones need no steps. Give the doors of neighbouring houses together to keep groups clear of one another.
 *
 * ```js
 * import { doorGroups } from 'roamwright/motion/towns/door-groups.js';
 * import { createPlacePeople } from 'roamwright/motion/towns/place-people.js';
 *
 * const groups = doorGroups({
 *   doors: [{ x: 0, z: 0, nx: 0, nz: 1, groups: 4 }],
 *   heightAt: () => 0,
 *   hours: [[7, 0], [9, 1], [17, 1], [20, 0]],
 * });
 * const visitors = groups.map(group => createPlacePeople({ ...group, hour: 10 }));
 * ```
 *
 * @level place
 * @need people meeting outside the doors of a school, theatre or office
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';
import { BEFORE_DOOR } from './place-layout.js';
import { ringOf } from './place-spots.js';
import { STANDING } from './seat-measures.js';
import { planeUnder, spotOnGround } from './spots-on-ground.js';

const SHOULDER = 0.34, // metres from the centre of the body to keep free
  ROOM = 1.35, // metres between people in different groups
  SILL = 0.4, // how far outside the door the ground must still meet it
  STEP = 0.25, // highest step on a way to a group
  TRIES = 160,
  LANDING = [1.5, 4]; // metres from the door on a small landing, where there is no room farther off

// Check the short walk from the landing too. A patch of level paving across a retaining wall is no use.
function canReach([ax, az], spot, heightAt, clear) {
  const steps = Math.ceil(Math.hypot(spot.x - ax, spot.z - az) / STEP);
  let last = heightAt(ax, az);
  for (let n = 1; n <= steps; n++) {
    const u = lerp(ax, spot.x, n / steps),
      v = lerp(az, spot.z, n / steps),
      y = heightAt(u, v);
    if (Math.abs(y - last) > STEP || !clear(u, v)) return false;
    last = y;
  }
  return true;
}

// Hours told for all the groups asked for, where only a part of them has room: of the fewer a larger share is out, so that the door is not deserted by night.
const forFewer = (hours, part) =>
  Array.isArray(hours) ? hours.map(([hour, share]) => [hour, Math.min(1, share / part)]) : Math.min(1, hours / part);

function inWay({ x, z, nx, nz, width = 2.4 }, spot, far) {
  const dx = spot.x - x,
    dz = spot.z - z,
    out = dx * nx + dz * nz;
  return out >= 0 && out <= far && Math.abs(dx * nz - dz * nx) < Math.max(0.9, width / 2 - 0.4) + SHOULDER;
}

/**
 * @param {object} o
 * @param {{x:number,z:number,nx:number,nz:number,y?:number,width?:number,groups?:number,hours?:number | number[][],wears?:(string | string[])[]}[]} o.doors Outer doors (`doorsOut`), with the number of groups at the busiest hour (three) and their own hours and group outfits (`wears` of `createPlacePeople`) if given.
 * @param {(x:number,z:number)=>number} o.heightAt Ground and steps, metres.
 * @param {(x:number,z:number)=>boolean} [o.isFree] Where one may walk and stand.
 * @param {(x:number,z:number)=>boolean} [o.canStay] Where one may stop, for instance to keep off a road.
 * @param {(x:number,z:number)=>boolean} [o.rather] Where whoever meets there would rather stop, for instance on paving and not on the lawn: anywhere else only before a door that has no room for a group there.
 * @param {{x:number,z:number,r:number}[]} [o.blocks=[]] Trees, piers, other people and rails (`blocksOf`).
 * @param {{x:number,z:number,r:number}[]} [o.reserved=[]] Spots that other people use. A group may walk by them but never stop there.
 * @param {import('./place-spots.js').Stay[]} [o.seats=[]] Unclaimed places on steps or walls (`onFlight`, `rowAlong`).
 * @param {number | number[][]} [o.hours=1] Share of the groups asked for that is outside by the hour (`shareAt`), as far as they have room.
 * @param {number} [o.keeps=0] How many groups are always out at each door while the hour has that many, for a door that is never deserted: the others take turns to go in and come back. In rain the standing groups remain but exposed seats empty.
 * @param {number[]} [o.range] Least and greatest distance from a door, metres (3 to 9); two groups at the most stand nearer where only a small landing has room.
 * @param {number} [o.seed=0] Seed for placement and behaviour.
 * @returns {object[]} Options for `createPlacePeople`, one per door with room for a group. Doors with no ground at the sill are left out.
 */
export function doorGroups({
  doors,
  heightAt,
  isFree = () => true,
  canStay = () => true,
  rather,
  blocks = [],
  reserved = [],
  seats = [],
  hours = 1,
  keeps = 0,
  range = [3, 9],
  seed = 0,
}) {
  const taken = [],
    conversations = [],
    before = (door, i, isLiked) => groupsBy(door, i, range, { isLiked }) ?? groupsBy(door, i, LANDING, { isLiked, most: 2 }),
    parts = doors.flatMap((door, i) => (rather && before(door, i, rather)) ?? before(door, i, () => true) ?? []);
  // Reserve every landing first. A different stance must never change how many fit at the next door.
  for (const arrange of conversations) arrange();
  return parts;

  // The groups of one door so near and so far from it; null where none has room.
  function groupsBy(door, i, [near, far], { isLiked, most = Infinity }) {
    const { x, z, nx, nz, y } = door,
      groups = Math.min(most, door.groups ?? 3),
      at = d => [x + nx * d, z + nz * d],
      sill = heightAt(...at(SILL)),
      yaw = Math.atan2(nx, nz),
      close = spot => Math.hypot(spot.x - x, spot.z - z),
      nearby = blocks.filter(block => close(block) < far + block.r + 1),
      occupied = reserved.filter(spot => close(spot) < far + spot.r),
      others = doors.filter(other => close(other) < 2 * far + 2),
      clear = (u, v) => !nearby.some(block => (block.x - u) ** 2 + (block.z - v) ** 2 < block.r ** 2) && isFree(u, v),
      random = mulberry32(seed + i * 173),
      stays = [];
    if (Math.abs(sill - (y ?? sill)) > STEP || Math.abs(heightAt(...at(BEFORE_DOOR)) - sill) > 2 * STEP) return null;
    // Try the direct walk first, then the foot of the steps or the clear side of a landing.
    const front = at(BEFORE_DOOR);
    let bends,
      least = near;
    function visit(stay) {
      const { spots, rest } = stay;
      if (!spots.every(spot => fits(spot, rest))) return null;
      const reaches = from => spots.every(spot => canReach(from, spot, heightAt, clear));
      if (reaches(front)) return stay;
      if (!bends) {
        bends = [];
        for (const d of [2.5, 4, 5.5, 7, 8.5, 1.2])
          for (const side of [0, 1.4, -1.4, 2.8, -2.8]) {
            const u = x + nx * d + nz * side,
              v = z + nz * d - nx * side;
            if (canReach(front, { x: u, z: v }, heightAt, clear)) bends.push([u, v]);
          }
      }
      const bend = bends.find(reaches);
      return bend ? { ...stay, by: [bend] } : null;
    }
    function fits(spot, rest) {
      if (
        close(spot) < least ||
        close(spot) > far ||
        (spot.x - x) * nx + (spot.z - z) * nz < 1.1 ||
        others.some(other => inWay(other, spot, far)) ||
        taken.some(other => (spot.x - other.x) ** 2 + (spot.z - other.z) ** 2 < ROOM ** 2)
      )
        return false;
      if (
        occupied.some(o => (o.x - spot.x) ** 2 + (o.z - spot.z) ** 2 < o.r ** 2) ||
        !canStay(spot.x, spot.z) ||
        !isLiked(spot.x, spot.z) ||
        !spotOnGround(spot, rest, { heightAt, isFree: clear })
      )
        return false;
      if (spot.y !== undefined) return clear(spot.x, spot.z);
      const plane = planeUnder(heightAt, spot, [-0.18, 0.22], 0.18);
      return plane.off < 0.025 && Math.hypot(plane.ahead, plane.aside) < 0.16;
    }
    function waitBeside(d, across, preferred = false) {
      const u = x + nx * d + nz * across,
        v = z + nz * d - nx * across;
      if (preferred && !rather(u, v)) return null;
      return visit(ringOf({ x: u, z: v, turn: yaw + random() - 0.5, count: 1, wide: 0, rest: 'wait' }));
    }
    const side = random() < 0.5 ? 1 : -1;
    for (let n = 0; n < groups; n++) {
      let group, ring;
      if (n === 1)
        for (const seat of seats) {
          if (seat.spots.length <= 3 && (group = visit(seat))) break;
        }
      for (let k = 0; !group && k < TRIES; k++) {
        const count = n % 2 || k > TRIES * 0.7 ? 1 : random() < 0.75 ? 2 : 3,
          angle = (k < 24 ? (n % 2 ? -side : side) : random() < 0.5 ? -1 : 1) * lerp(0.35, 1.46, random()),
          distance = lerp(near, far, random()),
          options = {
            x: x + Math.sin(yaw + angle) * distance,
            z: z + Math.cos(yaw + angle) * distance,
            turn: yaw + (random() - 0.5) * (count === 1 ? 3 : 6),
            count,
            wide: count === 1 ? 0 : 0.48 + random() * 0.17,
            rest: count > 1 ? 'talk' : random() < 0.5 ? 'phone' : 'wait',
          };
        group = visit(ringOf({ ...options, informal: false }));
        if (group && count > 1) ring = options;
      }
      // A narrow strip between a road and the way in can be missed even after many draws.
      if (!group && stays.length < 2) {
        least = Math.min(near, LANDING[0]); // one alone may stand nearer than the others
        for (let d = least; !group && d < far; d += 0.5)
          for (const across of [1.45, -1.45, 1.9, -1.9, 2.4, -2.4, 3, -3]) {
            group = waitBeside(d, across);
            if (group) break;
          }
      }
      // Before giving up the paving, look farther to either side of a broad entrance. Keep the same clear walk from the sill.
      if (!group && !stays.length && isLiked === rather) {
        for (let d = least; !group && d < far; d += 0.5)
          for (let offset = 3.5; !group && Math.hypot(d, offset) <= far; offset += 0.5)
            for (const across of [offset, -offset]) {
              group = waitBeside(d, across, true);
              if (group) break;
            }
      }
      if (!group) break;
      const outside = keeps && STANDING.has(group.rest);
      stays.push(outside ? { ...group, inRain: true } : group);
      const start = taken.length;
      taken.push(...group.spots);
      if (ring)
        conversations.push(() => {
          // Release only this reservation while testing the new footing and approach.
          taken.splice(start, ring.count);
          const friends = visit(ringOf(ring));
          if (friends) stays[n] = outside ? { ...friends, inRain: true } : friends;
          taken.splice(start, 0, ...stays[n].spots);
        });
    }
    if (!stays.length) return null;
    return [
      {
        ways: [{ line: [at(SILL), at(BEFORE_DOOR)], width: door.width }],
        doors: [{ x, z, yaw }],
        roundTrips: true,
        keeps,
        stays,
        heightAt,
        isFree,
        blocks: nearby,
        day: { out: forFewer(door.hours ?? hours, Math.min(1, stays.length / (door.groups ?? 3))) },
        ...(door.wears && { wears: door.wears }),
        seed: seed + i,
      },
    ];
  }
}
