/**
 * The ships of a world's harbour from rows of data: those at anchor, those that lie beside one another with their bows to a shore, and those under way on
 * courses of their own, with people aboard where they are told. It moors them, raises them on the world's workers and moves them.
 *
 * ```js
 * const sail = await raiseShips({
 *   world, // what `createWorld` gives `build`
 *   shoreAt: (x, z) => 100 - z, // metres from the water's edge, less than 0 out on it
 *   out: () => 400,
 *   moored: [['threeMaster', 20, 180, 1.2]],
 *   rows: [{ ship: 'waterSkiff', span: [-80, 80], every: 9, off: 4, isNorth: true }],
 *   courses: [{ ship: 'lateenCoaster', speed: 1.6, line: [[-300, 260], [300, 260], [0, 340]], count: 2 }],
 * });
 * sail(seconds); // each frame
 * ```
 *
 * @level place
 * @need a harbour full of ships, boats along a shore, ferries that cross and coasters that pass
 * @module
 */
import * as THREE from 'three';
import { shoreLine } from '../../geometry/ground/shore-line.js';
import { lieOnGround } from '../../geometry/land/ground-lie.js';
import { createShipKit } from '../../geometry/ships/ship-kit.js';
import { SHIP_PRESETS } from '../../geometry/ships/ship-presets.js';
import { createHash, mulberry32 } from '../../math/numbers/random.js';
import { course } from '../../math/plane/ways.js';
import { createMoorings } from '../../motion/ships/moorings.js';
import { lampsAt } from '../light/lamp-light.js';
import { createLightPoints } from '../light/light-points.js';
import { createTimberMaterial } from '../materials/timber-material.js';
import { crewOfKind } from '../people/boat-crew.js';
import { createMooredFleet } from '../ships/moored-fleet.js';

const LOOSE = 0.4, // the share of its room by which a boat lies out of its row
  AWRY = 0.5, // radians, both ways together
  LEANS = [0.12, 0.2], // radians a boat on the beach leans over: the least, and how much more
  BEDDED = 0.06, // metres its keel is in the sand
  LONG = [0.92, 0.16]; // of a kind's own length: the least, and how much more

/** The lanterns of the boats after dark: at how many of them one burns, how high over the water, how far aft of her middle (a share of her length), and how
 *  bright and broad its glow is, metres. */
export const BOAT_LANTERNS = Object.freeze({ share: 0.4, up: 1.5, aft: 0.34, color: 0xffa84f, halo: 2.6, bright: 1 });

/**
 * A light aboard some of the boats, that goes with them.
 *
 * @param {object} world What `createWorld` gives `build`.
 * @param {object[]} berths What `createMoorings` gave for each.
 * @param {object} told Over {@link BOAT_LANTERNS}.
 * @param {() => number} chance
 * @returns {(seconds: number) => void} Moves them, once a frame after the boats.
 */
function lightBoats({ worldGroup, camera, renderer, sky }, berths, told, chance) {
  const { share, up, aft, color, halo, bright } = { ...BOAT_LANTERNS, ...told },
    lit = berths.filter(() => chance() < share),
    at = new Float32Array(lit.length * 3),
    [night, pointScale, time] = [{ value: 0 }, { value: 600 }, { value: 0 }],
    points = createLightPoints({
      ...{
        positions: at,
        seeds: Float32Array.from(lit, () => chance()),
        color: new THREE.Color(color),
        intensity: night,
        time,
        pointScale,
      },
      ...{ emitterDiameter: 0.12, haloDiameter: halo, variation: 0.14, distantGain: 3 },
    });
  points.frustumCulled = false; // they are about the whole harbour
  points.renderOrder = 8;
  worldGroup.add(points);
  return seconds => {
    night.value = bright * lampsAt(1 - (sky?.env.day ?? 1));
    points.visible = night.value > 0;
    if (!points.visible) return;
    time.value = seconds;
    pointScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    lit.forEach((boat, i) => {
      const { x, z, ry = boat.ry } = boat.now ?? boat,
        back = boat.len * aft; // (her bow is to -z in her own frame)
      at.set([x + Math.sin(ry) * back, boat.y + up, z + Math.cos(ry) * back], i * 3);
    });
    points.geometry.attributes.position.needsUpdate = true;
  };
}

/**
 * @typedef {object} ShipRow Vessels beside one another along a shore, their bows to the land.
 * @property {string} ship A name of `SHIP_PRESETS`.
 * @property {[number, number]} span From where to where, metres to the east.
 * @property {number} every Metres from one to the next.
 * @property {number} off Metres from the water's edge; less than 0 on the land.
 * @property {boolean} [ashore=false] They are drawn up on the beach there and lie on the ground, leaning on one side or the other.
 * @property {boolean} [isNorth=false] The land lies to the north of the water.
 * @property {number} [away=0.24] The share of them that is out.
 */

/**
 * @param {object} options
 * @param {object} options.world What `createWorld` gives `build`.
 * @param {(x: number, z: number) => number} options.shoreAt Metres from the water's edge, less than 0 out on it.
 * @param {(x: number) => number} options.out A place on the open water at an `x`, metres to the south, from where a shore is looked for (`shoreLine`).
 * @param {[string, number, number, number, 'ashore'?][]} [options.moored=[]] `[ship, x, z, turn]` of each that lies by itself; with `'ashore'` after it, drawn up on
 *   the land there.
 * @param {ShipRow[]} [options.rows=[]]
 * @param {{ ship: string, line: number[][], speed: number, count?: number }[]} [options.courses=[]] Those under way: a closed line of `[x, z]`, metres a
 *   second, and how many follow it, spread along it.
 * @param {(x: number, z: number, row: ShipRow) => boolean} [options.clearAt] Whether a boat of a row may lie at a place: not where a jetty is.
 * @param {Record<string, import('../people/boat-crew.js').Aboard[]>} [options.aboard={}] Who sits in the vessels under way, by the kind. Workers seat them
 *   where the world's have the job `boat crew` (`jobs` of rendering/people/boat-crew.js).
 * @param {object | null} [options.lanterns=null] Lanterns aboard after dark: `{}` for {@link BOAT_LANTERNS}, or what differs from it.
 * @param {number} [options.seed=0] The same as of the kit that a worker's job `fleet ship` uses.
 * @returns {Promise<(seconds: number) => void>} What moves them, once a frame, told how long the world has stood.
 */
export async function raiseShips({
  world,
  shoreAt,
  out,
  moored = [],
  rows = [],
  courses = [],
  clearAt = () => true,
  aboard = {},
  lanterns = null,
  seed = 0,
}) {
  const { materials } = world.stuffs,
    chance = mulberry32(seed + 9),
    moorings = createMoorings(),
    underWay = Object.fromEntries(Object.entries(SHIP_PRESETS).map(([kind, row]) => [kind, { ...row, underway: true }])),
    crewed = new Map(Object.entries(aboard).map(([kind, people]) => [underWay[kind], { kind, people, seed }])),
    seat = asked => world.workers?.runOrHere('boat crew', () => asked, () => crewOfKind(asked)) ?? crewOfKind(asked), // prettier-ignore
    fleet = createMooredFleet({
      kit: createShipKit({ hash: createHash(seed) }),
      moorings,
      runOrHere: world.workers?.runOrHere,
      aboard: ship => (crewed.has(ship) ? seat(crewed.get(ship)) : null),
      materials: { wood: createTimberMaterial(), cloth: materials.cloth, glass: materials.glass },
    }),
    berths = [];
  function moor(kind, x, z, turn, ship = kind) {
    const berth = moorings.moor(ship, x, 0, z, turn, SHIP_PRESETS[kind].len * (LONG[0] + chance() * LONG[1]), chance);
    berths.push(berth);
    return berth;
  }
  // Onto the beach: her keel along the slope, and she leans on her bilge.
  function drawUp(boat) {
    const { y, tip, roll } = lieOnGround(world.ground, boat.x, boat.z, boat.ry, { wide: boat.beam, deep: boat.len * 0.6 }),
      leans = (chance() < 0.5 ? -1 : 1) * (LEANS[0] + chance() * LEANS[1]);
    Object.assign(boat, { ashore: true, y: y + boat.draught * Math.cos(leans) - BEDDED, tip, roll: roll + leans });
  }
  for (const [kind, x, z, turn, isAshore] of moored) {
    const boat = moor(kind, x, z, turn);
    if (isAshore) drawUp(boat);
  }
  for (const row of rows) {
    const { ship, span, every, off, isNorth = false, away = 0.24, ashore = false } = row,
      line = shoreLine({ shoreAt, span, away: -off, out, isNorth, every });
    line.forEach(([x, z], i) => {
      if (chance() < away || !clearAt(x, z, row)) return;
      const [ax, az] = line[Math.max(0, i - 1)],
        [bx, bz] = line[Math.min(line.length - 1, i + 1)],
        landward = Math.atan2(bz - az, -(bx - ax)) + (isNorth ? 0 : Math.PI);
      const boat = moor(ship, x + (chance() - 0.5) * every * LOOSE, z + (isNorth ? 1 : -1) * chance() * off * LOOSE, landward + (chance() - 0.5) * AWRY); // prettier-ignore
      if (ashore) drawUp(boat);
    });
  }
  for (const { ship, line, speed, count = 1 } of courses) {
    const way = course(line);
    for (let k = 0; k < count; k++)
      moor(ship, ...line[0], 0, underWay[ship]).course = { way, speed, from: ((k + chance() * 0.5) / count) * way.length };
  }
  await fleet.raise(world.worldGroup, chance);
  const light = lanterns ? lightBoats(world, berths, lanterns, mulberry32(seed + 31)) : () => {};
  return seconds => {
    fleet.update(seconds, world.camera.position.x, world.camera.position.z, false);
    light(seconds);
  };
}
