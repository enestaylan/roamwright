// How much of a room's floor a visitor comes to on foot from where they are set down, by the walker's own steps, and what is left out. No browser.
//
//   import { walkRoom } from 'roamwright/tools/room-walks.mjs';
//   const { share, patches } = walkRoom(room, { tread });
import { floodFloor } from '../motion/solids/floor-flood.js';
import { spaceFlightExtent } from '../motion/solids/spaces.js';

const EYE = 1.7;

/**
 * The walk of a built room: how much of its floor a visitor comes to, and what is left out.
 * @param {object} room The space (`motion/solids/spaces.js`), which the walker below already moves in.
 * @param {object} options
 * @param {(at: object, x: number, z: number, reach?: number) => number | null} options.tread One step of the world's own walker (`createPlayer`): the height of the eyes there,
 *   or null where there is no room with `reach` metres free to each side.
 * @param {number} [options.eye=1.7] Metres from the floor to a visitor's eyes.
 * @param {number} [options.cell=0.15] Metres between two steps that are tried.
 * @param {number} [options.wide=0.6] The room to each side, in metres, that an easy walk has.
 * @returns {{ area: number, share: number, wide: number, patches: object[], walk: object }} The `area` walked in square metres and its `share` of all that is seen, the share of it that is an easy
 * walk (`wide`), the `patches` left out, and the `walk` itself.
 */
export function walkRoom(room, { tread, eye = EYE, cell = 0.15, wide = 0.6 }) {
  const { x, z } = room.spawn ?? room.origin,
    start = { x, y: room.ground(x, z) + (room.crawl?.eye ?? eye), z },
    extent = spaceFlightExtent(room, 0);
  // floor that is out of doors, behind the walls, is no floor of the room's
  const roofed = (px, pz) => !room.air || !room.air.filled(px, room.ground(px, pz) + eye, pz);
  const step = reach => (at, px, pz) => (roofed(px, pz) ? tread(at, px, pz, reach) : null);
  const walk = floodFloor(step(), start, extent, { cell }),
    easy = floodFloor(step(wide), start, extent, { cell });
  // of the floor not come to, what is seen from where one walks is the room's; the rest lies behind its walls
  const seen = p => {
    if (!room.air) return true;
    const every = Math.max(1, Math.floor(walk.reached.length / 400));
    for (let i = 0; i < walk.reached.length; i += every) {
      const to = { x: p.x, y: p.y, z: p.z };
      if (!room.air.fly(walk.reached[i], to)) return true; // straight there, with a body's width of air
    }
    return false;
  };
  const patches = walk.patches.filter(p => p.area > 0.5 && seen(p));
  const left = patches.reduce((sum, p) => sum + p.area, 0),
    area = walk.reached.length * cell * cell;
  return { area, share: area / (area + left), wide: easy.reached.length / Math.max(1, walk.reached.length), patches, walk };
}

/**
 * Walks every room a world gives it and prints a line for each: the share of its floor that is come to, the share that is an easy walk, and the
 * three largest patches left out, from the room's middle.
 *
 * @param {object} world
 * @param {string[]} world.argv `[share of-shares | room ...]`: every n-th of the rooms from the k-th, or some by name.
 * @param {string[]} world.rooms The ids of all.
 * @param {(id: string) => Promise<{ sp: object, release: () => void }>} world.open Raises one, and lets the walker into it.
 * @param {Function} world.tread As {@link walkRoom} takes it.
 */
export async function runRoomWalks({ argv, rooms, open, tread }) {
  const share = /^\d+$/.test(argv[0] ?? '') ? argv.map(Number) : null,
    ids = share || !argv.length ? rooms.filter((_, i) => !share || i % share[1] === share[0]) : argv;
  for (const id of ids) {
    const { sp, release, error } = await open(id).catch(failed => ({ error: failed }));
    if (!sp) console.log(`${id} NOT BUILT ${error?.message}`);
    else if (!sp.flyable && !sp.crawl) {
      const { area, share: come, wide, patches } = walkRoom(sp, { tread }),
        { x: ox, z: oz } = sp.origin,
        left = patches
          .slice(0, 3)
          .map(patch => `${patch.area.toFixed(1)}@${(patch.x - ox).toFixed(1)},${(patch.z - oz).toFixed(1)},${(patch.y - EYE).toFixed(1)}`);
      console.log(
        `${come.toFixed(2)} ${wide.toFixed(2)} ${id} area ${area.toFixed(1)} of ${(sp.bx * 2).toFixed(0)}x${(sp.bz * 2).toFixed(0)} left ${left.join(' ')}`,
      );
    }
    release?.();
  }
}
