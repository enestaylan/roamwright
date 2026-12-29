/** The Golden Horn's ships: galleys under oars, traders at anchor off the wall, coasters under sail and the skiffs that cross all day. */
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
import { course } from 'roamwright/math/plane/ways.js';
import { shoreLine } from 'roamwright/geometry/ground/shore-line.js';
import { createShipKit } from 'roamwright/geometry/ships/ship-kit.js';
import { SHIP_PRESETS } from 'roamwright/geometry/ships/ship-presets.js';
import { createMoorings } from 'roamwright/motion/ships/moorings.js';
import { createTimberMaterial } from 'roamwright/rendering/materials/timber-material.js';
import { createMooredFleet } from 'roamwright/rendering/ships/moored-fleet.js';
import { OUT_ON_THE_HORN, shoreAt } from './ground.js';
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
      runOrHere: world.workers?.runOrHere,
      materials: { wood: createTimberMaterial(), cloth: materials.cloth, glass: materials.glass },
    }),
    moor = (kind, x, z, turn, ship = kind) => moorings.moor(ship, x, 0, z, turn, SHIP_PRESETS[kind].len * (0.92 + chance() * 0.16), chance),
    sailing = Object.fromEntries(Object.entries(SHIP_PRESETS).map(([kind, row]) => [kind, { ...row, underway: true }]));
  for (const [kind, x, z, turn] of HARBOUR.moored) moor(kind, x, z, turn);
  for (const { ship, span, every, off, isNorth } of HARBOUR.rows) {
    const line = shoreLine({ shoreAt, span, away: -off, out: OUT_ON_THE_HORN, isNorth, every });
    line.forEach(([x, z], i) => {
      if (chance() < 0.24) return; // out on the water
      const [ax, az] = line[Math.max(0, i - 1)],
        [bx, bz] = line[Math.min(line.length - 1, i + 1)],
        landward = Math.atan2(bz - az, -(bx - ax)) + (isNorth ? 0 : Math.PI);
      moor(ship, x + (chance() - 0.5) * every * 0.4, z + (isNorth ? 1 : -1) * chance() * off * 0.4, landward + (chance() - 0.5) * 0.5);
    });
  }
  for (const { ship, line, speed, count = 1 } of HARBOUR.courses) {
    const way = course(line);
    for (let k = 0; k < count; k++)
      moor(ship, ...line[0], 0, sailing[ship]).course = { way, speed, from: ((k + chance() * 0.5) / count) * way.length };
  }
  await fleet.raise(world.worldGroup, chance);
  return seconds => fleet.update(seconds, world.camera.position.x, world.camera.position.z, false);
}
