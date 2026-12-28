/** Who is about in Galata today, on foot, on wings and on the water. @module */
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { tradesOf } from 'roamwright/geometry/people/street-trades.js';
import { createOpenWalkers } from 'roamwright/motion/towns/open-walkers.js';
import { FERRY_FORMS } from 'roamwright/geometry/vehicles/ferry.js';
import { createBirdFlock } from 'roamwright/rendering/animals/bird-flock.js';
import { createCityFerry } from 'roamwright/rendering/towns/city-ferry.js';
import { createStreetLife } from 'roamwright/rendering/towns/street-life.js';
import { TOWER } from '../galata-ground/tower.js';
import { players, staying, things, trees } from './square.js';
import { queue } from './tower.js';

const BUSY = 130; // metres from the tower within which people walk

// From where to where the ferries go, and how the water runs at their piers.
const LINES = [
  { from: { x: 60, z: 452 }, to: { x: 1500, z: 1300 }, form: 'harbour', late: 40 },
  { from: { x: -60, z: 905 }, to: { x: 1700, z: 700 }, form: 'harbour', late: 160 },
  { from: { x: -330, z: 640 }, to: { x: -900, z: 280 }, form: 'launch', late: 20 },
];

// The cats of Galata and its dogs, who sleep where they like: where, how many, and how far they stray.
const BEASTS = [
  { kind: 'cat', spots: [[20, -14, 4, 5], [33, -5, 3, 6], [-28, -32, 1, 3], [-16, -20, 1, 3], [24, 27, 2, 4], [8, -32.6, 2, 2], [-44, 6, 2, 4], [40, -20, 1, 3]] }, // prettier-ignore
  { kind: 'dog', spots: [[-6, -24, 1, 4], [12, -22, 1, 3]] }, // prettier-ignore
];

/**
 * @param {object} o What `createWorld` made (`world`), the town's `uniforms`, the workers' `pool` and the numbers of the ground's `streets`,
 *   `houseAt`, which house stands at a place, and the `seed` of who goes where.
 * @returns {(seconds: number, dt: number) => void} Once a frame.
 */
export function bringLife({ world, uniforms, pool, streets, houseAt, seed }) {
  const { worldGroup: group, scene, renderer, camera, sky, ground } = world,
    random = mulberry32(seed),
    near = ({ line }) => line.some(([x, z]) => Math.hypot(x, z) < BUSY),
    walkers = createOpenWalkers({
      ways: streets.filter(near).map(({ line, width = 5, name }) => ({ line, width, crowded: name === 'Büyük Hendek Caddesi' ? 3 : 1 })),
      heightAt: ground,
      sights: [
        { x: TOWER.x, z: TOWER.z, up: 45, from: [TOWER.radius + 4, 30], crowd: 46 },
        { x: players[0].x, z: players[0].z, up: 1.3, from: [2.6, 5.5], crowd: 9 },
      ],
      blocks: [
        { x: TOWER.x, z: TOWER.z, r: TOWER.radius + 2.7 },
        ...things.map(({ x, z, kind }) => ({ x, z, r: kind === 'tables' ? 1 : 0.6 })),
        ...players.map(({ x, z }) => ({ x, z, r: 1.2 })),
        ...trees.map(({ x, z }) => ({ x, z, r: 0.8 })),
      ],
      isFree: (x, z) => houseAt(x, z) < 0,
      seats: [...staying(ground), ...queue()],
      count: 170,
      seed,
    }),
    life = createStreetLife({
      ...{
        walkers,
        heightAt: ground,
        city: 'turkish',
        season: 'warm',
        quarter: 'shops',
        seed,
        range: 260,
        beasts: BEASTS,
        characters: tradesOf(),
      },
      ...{ pool, uniforms, group, scene, renderer, camera, sun: sky.sun },
    }),
    gulls = createBirdFlock({ count: 26, kind: 'gull', lens: camera, random }),
    ferries = LINES.map(({ from, to, form, late }) =>
      createCityFerry({ group, uniforms, form: FERRY_FORMS[form], late, route: { from, to, stream: [0.86, 0.5], level: 0 } }),
    );
  group.add(gulls.mesh);
  return (seconds, dt) => {
    life.update(dt, seconds, sky.env.day < 0.3);
    for (const ferry of ferries) ferry.update(dt, seconds, camera);
    gulls.update(TOWER.x, 88, TOWER.z, 42, 14, seconds, 8);
  };
}
