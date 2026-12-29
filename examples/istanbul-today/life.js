/** Who is about in Galata today, on foot, on wings and on the water. @module */
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { tradesOf } from 'roamwright/geometry/people/street-trades.js';
import { createOpenWalkers } from 'roamwright/motion/towns/open-walkers.js';
import { FERRY_FORMS } from 'roamwright/geometry/vehicles/ferry.js';
import { createSteam } from 'roamwright/rendering/effects/steam.js';
import { createCityFerry } from 'roamwright/rendering/towns/city-ferry.js';
import { createLineRoad } from 'roamwright/rendering/vehicles/line-road.js';
import { createMooredBoats } from 'roamwright/rendering/vehicles/moored-boats.js';
import { createStreetLife } from 'roamwright/rendering/towns/street-life.js';
import { flyerIn } from 'roamwright/rendering/world/world-flyer.js';
import { TOWER } from '../galata-ground/tower.js';
import { letBirdsFly } from './birds.js';
import { isOpen } from './garden.js';
import { STREETS_BELOW } from './karakoy.js';
import { BOATS, FERRY_LINES, LANES, RAILS, quayGrills, quayStaying, quayWays } from './quay.js';
import { players, staying } from './square.js';
import { queue } from './tower.js';

const FLAT = new Set(['bracket', 'lid', 'gully', 'litter']); // what nobody walks round
const BROAD = { tables: 1, scooters: 1.1, container: 0.9, cart: 1 }; // metres kept from the middle of what is broader than most
const SMOKE = { wide: 0.3, high: 4.5, seconds: 6, much: 1.1 }; // over a grill, metres and seconds
const BUSY = 130; // metres from the tower within which people walk

// The cats of Galata and its dogs, who sleep where they like: where, how many, and how far they stray.
const BEASTS = [
  { kind: 'cat', spots: [[20, -14, 4, 5], [33, -5, 3, 6], [-28, -32, 1, 3], [-16, -20, 1, 3], [24, 27, 2, 4], [8, -32.6, 2, 2], [-44, 6, 2, 4], [40, -20, 1, 3], [-58, 411, 5, 6], [-24, 408, 3, 5], [-100, 416, 3, 7], [12, 404, 2, 5], [84, 400, 3, 8]] }, // prettier-ignore
  { kind: 'dog', spots: [[-6, -24, 1, 4], [12, -22, 1, 3], [-6, 409, 1, 5], [92, 420, 1, 6]] }, // prettier-ignore
];

/** Whose city it is, and who has a trade in it. */
export const WHO = { city: 'turkish', season: 'warm', quarter: 'shops', characters: tradesOf() };

/**
 * @param {object} o What `createWorld` made (`world`), the town's `uniforms` and its windows' (`glassUniforms`), its `water`, the workers' `pool` and the numbers of the ground's `streets`,
 *   the `fittings` of the town as it is planned, its `houses`, `houseAt`, which house stands at a place, `dressed`, kept once a worker has painted what the people wear (`dressStreetLife`), and the `seed` of who goes where.
 * @returns {{ update: (seconds: number, dt: number) => boolean, raised: () => { all: number, inSight: number }, ferries: object[], traffic: object }} `update` once a frame gives whether all of them are there, `raised` how much of them all and of whoever is in sight, 0 to 1; the others for their sounds.
 */
export function bringLife({ world, uniforms, glassUniforms, water, pool, streets, fittings, houses, houseAt, dressed, seed }) {
  const { worldGroup: group, scene, renderer, camera, sky, ground } = world,
    random = mulberry32(seed),
    drawn = { group, uniforms, scene, renderer, camera },
    // these stand before the world is warmed, so that no program of theirs is made under the visitor's eyes
    ferries = FERRY_LINES.map(({ form, late, ...way }) =>
      createCityFerry({ group, uniforms, water, form: FERRY_FORMS[form], late, route: { ...way, level: 0 } }),
    ),
    boats = createMooredBoats({ group, uniforms, boats: BOATS }),
    smoke = createSteam(
      [...boats.smoke, ...quayGrills()].map(([x, y, z]) => ({ x, y, z, ...SMOKE })),
      { uniforms, wind: [0.5, -0.25] },
    ),
    fly = letBirdsFly({ group, camera, random, heightAt: ground, ferries, houses, feared: () => flyerIn(world) }),
    road = createLineRoad({ ...drawn, lines: LANES, rails: RAILS, heightAt: ground, seed, glassUniforms, pool });
  group.add(smoke.mesh);
  let life = null;
  const near = ({ line }) => line.some(([x, z]) => Math.hypot(x, z) < BUSY),
    walkersOf = () =>
      createOpenWalkers({
        ways: [
          ...streets.filter(near).map(({ line, width = 5, name }) => ({ line, width, crowded: name === 'Büyük Hendek Caddesi' ? 3 : 1 })),
          ...STREETS_BELOW,
          ...quayWays,
        ],
        ...{ heightAt: ground, free: world.free },
        sights: [
          { x: TOWER.x, z: TOWER.z, up: 45, from: [TOWER.radius + 4, 30], crowd: 46 },
          { x: players[0].x, z: players[0].z, up: 1.3, from: [2.6, 5.5], crowd: 9 },
        ],
        blocks: [
          { x: TOWER.x, z: TOWER.z, r: TOWER.radius + 2.7 },
          ...fittings.items.filter(({ kind }) => !FLAT.has(kind)).map(({ x, z, kind }) => ({ x, z, r: BROAD[kind] ?? 0.6 })),
          ...players.map(({ x, z }) => ({ x, z, r: 1.2 })),
          ...fittings.trees.map(({ x, z }) => ({ x, z, r: 0.8 })),
        ],
        isFree: (x, z) => houseAt(x, z) < 0 && isOpen(x, z),
        seats: [...staying(ground), ...queue(), ...quayStaying(ground)],
        count: 380,
        seed,
      });
  dressed.then(() => {
    life = createStreetLife({
      ...{
        walkers: walkersOf(),
        heightAt: ground,
        ...WHO,
        seed,
        range: 480, // from the middle between the tower and the water
        beasts: BEASTS,
        away: 0.3, // they are out late here
      },
      ...{ ...drawn, pool, sun: sky.sun },
    });
    world.followLevel(
      { people: true, crowd: true },
      level => life.follow(level),
      () => life.crowd.crowds,
    );
  });
  function update(seconds, dt) {
    const night = sky.env.day < 0.3,
      isAbout = life?.update(dt, seconds, night) ?? false;
    for (const ferry of ferries) ferry.update(dt, seconds);
    boats.update(seconds, camera.position);
    smoke.update(seconds, sky.env.day);
    road.update(dt, seconds, night);
    fly(seconds, sky.env.day);
    return isAbout;
  }
  return { update, ferries, traffic: road.traffic, raised: () => life?.raised() ?? { all: 0, inSight: 0 } };
}
