/**
 * A place whose ways do not all hang together, as so many places: a wall, a brink or a gap in the map leaves parts nobody gets to from the others. `createPlacePeople` has all
 * its people where most of the doors are; the whole crowd of a wide campus then walks one lane of it. Here each part gets its share of them, by how much of the ways it has.
 *
 * ```js
 * const groups = placesApart({
 *   ways: [{ line: [[-90, 0], [-5, 0]], width: 4 }, { line: [[5, 0], [90, 0]], width: 4 }], // a wall stands between the two
 *   doors: [[-88, 4], [-12, 4], [12, 4], [88, 4]].map(([x, z]) => ({ x, z, yaw: Math.PI })),
 *   heightAt: () => 0,
 *   count: 160,
 * }).map(createPlacePeople);
 * for (const people of groups) people.update(1 / 60, 12.5); // each frame, at half past twelve
 * ```
 *
 * @level place
 * @need spread the people of a wide place over all its paths instead of crowding one of them
 * @module
 */
import { nearestOnLine } from '../../math/plane/along-line.js';
import { waysApart, waysOnFoot } from './foot-net.js';

const LEAST = 60, // metres of ways below which a part has nobody of its own
  SEEDS = 0x61c9; // between the seeds of two parts, so that they are not each other's likeness

const meanOf = spots => [spots.reduce((sum, { x }) => sum + x, 0) / spots.length, spots.reduce((sum, { z }) => sum + z, 0) / spots.length];

/**
 * Shares the people of a place out among the parts of it that no way joins.
 *
 * @template {Parameters<typeof import('./place-people.js').createPlacePeople>[0]} T
 * @param {T} place What `createPlacePeople` takes, with a `count`.
 * @param {number} [least=60] Metres of ways below which a part has nobody of its own.
 * @returns {T[]} The place as it is where it has one part people can cross; else one for each such part, the longest first and as many people in all as before. Each has the doors, the
 *   stays and the lines of its own ways. Whoever has a look or a dog told by name is in the first, and so is a part's `figures`.
 */
export function placesApart(place, least = LEAST) {
  const { ways, doors, stays = [], queues = [], heightAt, count, seed = 0 } = place;
  if (place.roundTrips || !doors || !count) return [place];
  const parts = waysApart(waysOnFoot(ways, heightAt)),
    lines = parts.flatMap((part, index) => part.ways.map(({ line }) => ({ line, index }))),
    partAt = ([x, z]) =>
      lines.reduce(
        (best, { line, index }) => {
          const { away } = nearestOnLine(line, x, z);
          return away < best.away ? { away, index } : best;
        },
        { away: Infinity, index: 0 },
      ).index,
    at = parts.map(() => ({ doors: [], stays: [], queues: [] }));
  for (const door of doors) at[partAt([door.x, door.z])].doors.push(door);
  for (const stay of stays) if (stay.spots.length) at[partAt(stay.by?.[0] ?? meanOf(stay.spots))].stays.push(stay);
  for (const queue of queues) at[partAt(queue.line.at(-1))].queues.push(queue);
  // (a door that opens with a bus or a lift lets nobody in at other times)
  const lived = parts
    .map((part, index) => ({ ...part, ...at[index] }))
    .filter(part => part.long >= least && part.doors.filter(({ isOpen }) => !isOpen).length > 1);
  if (lived.length < 2) return [place];
  const shares = sharedBy(
    count,
    lived.map(({ long }) => long),
  );
  return lived
    .map((part, index) => ({
      ...place,
      ...{ ways: part.ways, doors: part.doors, stays: part.stays, queues: part.queues },
      ...(index && { wears: [], dogs: [], figures: undefined }),
      ...{ count: shares[index], seed: seed + index * SEEDS },
    }))
    .filter(part => part.count);
}

// Whole people, as many in all as there were: what is left over goes to those who lost most of one.
function sharedBy(count, weights) {
  const whole = weights.reduce((sum, weight) => sum + weight, 0),
    exact = weights.map(weight => (count * weight) / whole),
    shares = exact.map(Math.floor),
    order = exact.map((share, index) => [share % 1, index]).sort((a, b) => b[0] - a[0]);
  let left = count - shares.reduce((sum, share) => sum + share, 0);
  for (const [, index] of order) if (left-- > 0) shares[index]++;
  return shares;
}
