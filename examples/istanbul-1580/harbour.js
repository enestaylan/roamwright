/** The Golden Horn's ships: galleys under oars, traders at anchor off the wall, coasters under sail and the skiffs that cross all day. */
import { createHash } from 'roamwright/math/numbers/noise.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { course } from 'roamwright/math/plane/ways.js';
import { createShipKit } from 'roamwright/geometry/ships/ship-kit.js';
import { SHIP_PRESETS } from 'roamwright/geometry/ships/ship-presets.js';
import { createMoorings } from 'roamwright/motion/ships/moorings.js';
import { createTimberMaterial } from 'roamwright/rendering/materials/timber-material.js';
import { createMooredFleet } from 'roamwright/rendering/ships/moored-fleet.js';
import { HARBOUR, seed } from './place.js';

/**
 * Moors them and sets them on their courses.
 *
 * @param {object} world What `createWorld` gives `build`.
 * @returns {Promise<(seconds: number) => void>} What moves them, once a frame.
 */
export async function raiseHarbour(world) {
  const { materials } = world.stuffs,
    chance = mulberry32(seed + 9),
    moorings = createMoorings(),
    fleet = createMooredFleet({
      kit: createShipKit({ hash: createHash(seed) }),
      moorings,
      materials: { wood: createTimberMaterial(), cloth: materials.cloth, glass: materials.glass },
    }),
    moor = (kind, x, z, turn, ship = kind) => moorings.moor(ship, x, 0, z, turn, SHIP_PRESETS[kind].len * (0.92 + chance() * 0.16), chance),
    sailing = Object.fromEntries(Object.entries(SHIP_PRESETS).map(([kind, row]) => [kind, { ...row, underway: true }]));
  for (const [kind, x, z, turn] of HARBOUR.moored) moor(kind, x, z, turn);
  for (const { ship, line, speed, count = 1 } of HARBOUR.courses) {
    const way = course(line);
    for (let k = 0; k < count; k++)
      moor(ship, ...line[0], 0, sailing[ship]).course = { way, speed, from: ((k + chance() * 0.5) / count) * way.length };
  }
  await fleet.raise(world.worldGroup, chance);
  return seconds => fleet.update(seconds, world.camera.position.x, world.camera.position.z, false);
}
