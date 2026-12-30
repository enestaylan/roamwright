/**
 * Where the people of a place can go on foot. Fits doors, seats and queues to the longest connected set of ways linking two permanent entrances, or reaching the one door for round trips.
 *
 * ```js
 * const path = {
 *   ways: [{ line: [[0, 0], [10, 0]] }],
 *   doors: [{ x: 0, z: 0 }, { x: 10, z: 0 }],
 *   heightAt: () => 0,
 * };
 * const layout = layPlaces({ ...path, doors: [] }); // a guide can take a group along a path without any buildings
 * const visits = layTrips(path); // people coming and going through the two doors
 * ```
 *
 * For people arriving and leaving by these doors, use `layTrips` with the same options.
 *
 * @level place
 * @need the doors, seats and queues reachable on a network of footpaths
 * @module
 */
import { createFootLayer, createFootRoutes, footNet, islandsOf, waysOnFoot } from './foot-net.js';
import { roomToStand } from './foot-steps.js';
import { queueSpots } from './place-settling.js';
import { spotsOnGround } from './spots-on-ground.js';

/** Metres straight out from a doorway before a group can turn aside. */
export const BEFORE_DOOR = 1.3;
const DOORSTEP = 0.75; // metres behind a door at which one is gone

// Cutting a way at a drop can leave the longest stretch with nowhere to go. A passing vehicle may leave before the walk ends.
function islandForDoors({ of, lengths, most }, entries) {
  if (lengths.length === 1) return most;
  const counts = lengths.map(() => 0),
    needed = entries.length === 1 ? 1 : 2;
  for (const { told, on } of entries) if (!told.isOpen) counts[of[on.link]]++;
  if (counts[most] >= needed) return most;
  let chosen = -1;
  for (let i = 0; i < lengths.length; i++) if (counts[i] >= needed && (chosen < 0 || lengths[i] > lengths[chosen])) chosen = i;
  return chosen < 0 ? most : chosen;
}

/**
 * @param {object} o As for `createPlacePeople`.
 * @param {Parameters<typeof footNet>[0]} o.ways Footpaths in metres, joined where they share a point.
 * @param {object[]} o.doors Entrances and open ends of paths, in metres. For a group moving between stops without entering a building give an empty list.
 * @param {import('./place-spots.js').Stay[]} [o.stays=[]] Places to fit to the ground.
 * @param {object[]} [o.queues=[]] Lines from the counter back, in metres.
 * @param {(x: number, z: number) => number} o.heightAt Ground or step height in metres.
 * @param {(x: number, z: number) => boolean} [o.isFree] Where a walker can stand.
 * @param {Parameters<typeof roomToStand>[0]['obstacles']} [o.obstacles] The large things a line of people must stay clear of.
 * @param {{ x: number, z: number, r: number }[]} [o.blocks=[]] Obstacles by centre and radius in metres.
 * @param {?ReturnType<typeof import('./kept-free.js').keepFree>} [o.free=null] Ground temporarily kept clear.
 * @param {{ queue: { apart: number, most: number } }} [o.manners] Required with queues, giving the spacing in metres and maximum number of people in line (`PLACE_PEOPLE`).
 * @returns {object} The routes and their destinations, the middle of the place and how far it reaches.
 */
export function layPlaces({ ways, doors, stays = [], queues = [], heightAt, isFree, obstacles, blocks = [], free = null, manners }) {
  const net = footNet(waysOnFoot(ways, heightAt)),
    { nearest, route } = createFootRoutes(net),
    layer = createFootLayer({ heightAt, isFree, blocks, free }),
    canStand = roomToStand({ heightAt, obstacles }),
    fitted = spotsOnGround(stays, { heightAt, isFree });
  if (!net.links.length) throw new RangeError('createPlacePeople: give `ways` with two points or more');
  // Each place where one may go: where it is on the net, and the points from there to it.
  const middleOf = spots => [spots.reduce((s, { x }) => s + x, 0) / spots.length, spots.reduce((s, { z }) => s + z, 0) / spots.length],
    ahead = ({ x, z, yaw }, by) => [x + Math.sin(yaw) * by, z + Math.cos(yaw) * by],
    placeOf = (told, from, by) => ({ told, on: nearest(...(by[0] ?? from)), by, busy: told.busy ?? 1, taken: 0 }),
    entries = doors.map(door =>
      placeOf(door, [door.x, door.z], door.yaw === undefined ? [] : [ahead(door, BEFORE_DOOR), ahead(door, -(door.behind ?? DOORSTEP))]),
    ),
    islands = islandsOf(net),
    island = islandForDoors(islands, entries),
    reached = places => places.filter(({ on }) => islands.of[on.link] === island),
    doorPlaces = reached(entries),
    stayPlaces = reached(fitted.map(stay => placeOf(stay, middleOf(stay.spots), stay.by ?? []))),
    queuePlaces = reached(
      queues.flatMap(queue => {
        const line = queueSpots({ line: queue.line, ...manners.queue, ...(queue.apart && { apart: queue.apart }), layer }),
          // The nominal tail can lie in the next display. Join from the last usable spot.
          blocked = line.findIndex(({ x, z }) => !canStand(x, z));
        if (blocked >= 0) line.length = blocked;
        const tail = line.at(-1);
        if (!tail) return [];
        // from where one goes on once served
        const past = queue.through && { told: queue, on: nearest(...queue.through.at(-1)), by: queue.through.toReversed() };
        return [{ ...placeOf(queue, [tail.x, tail.z], []), line, waits: [], past }];
      }),
    );
  const doorways = doorPlaces.filter(({ told }) => !told.isOpen),
    houses = doorways.filter(({ told }) => told.yaw !== undefined),
    passing = doorPlaces.filter(({ told }) => told.isOpen),
    alights = passing.filter(({ told }) => !told.leadsTo);
  const spread = [...net.nodes, ...doors, ...stays.flatMap(({ spots }) => spots)],
    [least, most] = [Math.min, Math.max].map(end => [end(...spread.map(({ x }) => x)), end(...spread.map(({ z }) => z))]),
    middle = { x: (least[0] + most[0]) / 2, z: (least[1] + most[1]) / 2 };
  return {
    net,
    nearest,
    route,
    layer,
    doorPlaces,
    doorways,
    stayPlaces,
    queuePlaces,
    houses,
    passing,
    alights,
    middle,
    reach: Math.hypot(most[0] - middle.x, most[1] - middle.z),
  };
}

/**
 * Lay out trips between entrances and check that the walkers have a way back before assigning parties.
 *
 * @param {Parameters<typeof layPlaces>[0] & {roundTrips?: boolean}} o As for `layPlaces`. Set `roundTrips` for trips from one door to stays of one to three people each.
 * @returns {ReturnType<typeof layPlaces>} A layout with two connected permanent doors, or a door and a reachable stay for round trips.
 */
export function layTrips(o) {
  const { doors, stays = [], roundTrips = false } = o;
  if (roundTrips && (doors?.length !== 1 || !stays.length || stays.some(stay => !stay.spots.length || stay.spots.length > 3)))
    throw new RangeError('createPlacePeople: round trips need one door and stays for one to three people each');
  if (!roundTrips && !(doors?.length >= 2))
    throw new RangeError('createPlacePeople: people come out of one of its `doors` and go in at another; give two or more');
  const layout = layPlaces(o),
    { stayPlaces, doorways } = layout;
  if (roundTrips) {
    if (!stayPlaces.length || !doorways.length) throw new RangeError('createPlacePeople: a round trip crosses a gap');
  } else if (doorways.length < 2)
    throw new RangeError(
      'createPlacePeople: no way leads from any of its `doors` to another; let their `ways` share a point (`joinWays`, foot-net.js)',
    );
  return layout;
}
