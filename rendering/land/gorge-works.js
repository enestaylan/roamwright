/**
 * What a land's cells are too broad to draw of a river's gorge: a rock face on each of its walls from under the water to the rim, ice floes that ride its
 * water, and one great stone arch for each road that crosses it.
 *
 * ```js
 * import { Group, MeshStandardMaterial } from 'three';
 * import { raiseGorge } from 'roamwright/rendering/land/gorge-works.js';
 *
 * const river = { line: [[0, -200], [0, -100], [0, 0], [0, 100]], width: 14, mouthT: 1, level: () => 2, gorge: { walls: 9 }, bridges: ['ford'] },
 *   { walls, arches, decks } = raiseGorge(river, {
 *     group: new Group(),
 *     ground: (x, z) => (Math.abs(x) < 8 ? 0 : 24 + 0.01 * z),
 *     riverLevel: () => 2,
 *     seaLevel: 0,
 *     places: { ford: { x: 60, z: -50 } },
 *     roads: [{ pts: [[-60, -50], [0, -50], [60, -50]] }],
 *     materials: { rock: new MeshStandardMaterial(), ice: new MeshStandardMaterial(), stone: new MeshStandardMaterial() },
 *   });
 * ```
 *
 * @level place
 * @need a river's gorge with walls of rock, drifting ice and a bridge from rim to rim
 * @module
 */
import { GeometryBuilder as GB } from '../../geometry/builder/builder.js';
import { C, plainUnitShapes, TRS } from '../../geometry/builder/primitives.js';
import { buildIceFloes, planIceFloes } from '../../geometry/land/ice-floes.js';
import { buildShoreCliff } from '../../geometry/land/shore-cliff.js';
import { buildArchBridge } from '../../geometry/towns/bridge-masonry.js';
import { riverWalls } from '../../geometry/towns/river-walls.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { spacedCurve } from '../../math/plane/curve.js';
import { intoSea } from '../water/still-water.js';

/** The walls' rock, if no other is told: dark, bedded and wet. */
export const GORGE_ROCK = Object.freeze({ tide: 0.8, tones: [0x34352f, 0x3c3c37, 0x2f302c, 0x41403a, 0x373833], weed: 0x222823 });
const FLOE_EVERY = 5, // metres of the river's length to each floe
  ARCH = { halfWidth: 3.4, past: 3 }; // the roadway's half-width; how far each abutment reaches back past the rim

// Where a road crosses a river's line: the point of the road nearest it, and the road's way there.
function crossing(road, line) {
  let best = Infinity,
    at = 0;
  for (let i = 0; i < road.length; i++)
    for (const [lx, lz] of line) {
      const d = Math.hypot(road[i][0] - lx, road[i][1] - lz);
      if (d < best) [best, at] = [d, i];
    }
  const [ax, az] = road[Math.max(0, at - 1)],
    [bx, bz] = road[Math.min(road.length - 1, at + 1)],
    l = Math.hypot(bx - ax, bz - az) || 1;
  return { x: road[at][0], z: road[at][1], dx: (bx - ax) / l, dz: (bz - az) / l, miss: best };
}

/**
 * Raises what stands in one gorge.
 *
 * @param {object} channel The river: its `line`, `width`, `level(share)`, `mouthT`, the share of its line at which the sea begins, `gorge.walls`, metres from
 *   its water to the rim, and `bridges`, the ids of the places at which a road crosses it.
 * @param {object} land
 * @param {import('three').Object3D} land.group Takes the meshes.
 * @param {(x: number, z: number) => number} land.ground The ground's height.
 * @param {(channel: object, x: number, z: number) => number} land.riverLevel The river's level at the place of its line nearest there.
 * @param {number} land.seaLevel
 * @param {Object<string, { x: number, z: number }>} land.places
 * @param {{ pts: number[][] }[]} land.roads
 * @param {{ rock: object, ice: object, stone: object }} land.materials
 * @param {object} [land.look] As `buildShoreCliff` takes it; {@link GORGE_ROCK}, if not said.
 * @param {number} [land.seed=1]
 * @param {(x: number, z: number, halfWide: number, halfDeep: number, turn: number) => void} [land.addCollider] Told what stops a walker on a bridge.
 * @returns {{ walls: import('three').Mesh, arches: object[], decks: object[] }} Each arch as `{ x, z, dx, dz, len, hw }`, and the floors one walks on.
 */
export function raiseGorge(
  channel,
  { group, ground, riverLevel, seaLevel, places, roads, materials, look = GORGE_ROCK, seed = 1, addCollider = () => {} },
) {
  const random = mulberry32(seed),
    halfWidth = channel.width / 2,
    level = (x, z) => riverLevel(channel, x, z),
    mouth = Math.round(channel.mouthT * (channel.line.length - 1)),
    line = channel.line.slice(0, mouth + 1);

  const rock = new GB();
  riverWalls(channel, halfWidth + 1).forEach((wall, side) =>
    buildShoreCliff(rock, wall, {
      top: ground,
      water: level,
      look: { ...look, read: channel.gorge.walls + 1, lip: channel.gorge.walls, seed: 11 + side },
      color: C,
    }),
  );
  const walls = rock.mesh(materials.rock, group);

  // the floes: many small and a few broad, none wider than the water, on the river from its source to the shore, where its
  // own water ends (its line runs on a little way over the cove to its mouth): those planned past it are left out after
  // planning, so every other floe and the arches' random draws stay as they were
  const own = intoSea(channel.level(1), line, {}, { ground: ground, level: seaLevel, width: channel.width });
  let length = 0;
  for (let i = 1; i < line.length; i++) length += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
  const floes = planIceFloes({
      count: Math.round(length / FLOE_EVERY),
      size: [0.8, 4.2],
      random,
      place: r => {
        const i = Math.floor(r() * (line.length - 1)),
          [ax, az] = line[i],
          [bx, bz] = line[i + 1],
          along = r(),
          l = Math.hypot(bx - ax, bz - az) || 1,
          across = (r() - 0.5) * (channel.width - 3);
        return [
          ax + (bx - ax) * along - ((bz - az) / l) * across,
          az + (bz - az) * along + ((bx - ax) / l) * across,
          halfWidth - 1.2 - Math.abs(across),
        ];
      },
    }),
    ice = new GB();
  buildIceFloes(
    ice,
    floes.filter(floe => own.fadeAt(floe.x, floe.z) === 1),
    { level: (x, z) => level(x, z) + 0.06 },
  );
  ice.mesh(materials.ice, group);

  // an arch where each of its bridges' roads crosses: its span rim to rim, its deck level with the higher rim
  const stone = new GB(),
    arches = [],
    decks = [],
    len = 2 * (halfWidth + channel.gorge.walls + ARCH.past);
  for (const id of channel.bridges ?? []) {
    const p = places[id],
      road = roads.find(r => r.pts.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 1));
    if (!road) throw new Error(`raiseGorge: no road runs through ${id}`);
    const { x, z, dx, dz } = crossing(spacedCurve(road.pts, 2), line),
      y = Math.max(ground(x - (dx * len) / 2, z - (dz * len) / 2), ground(x + (dx * len) / 2, z + (dz * len) / 2)) + 0.12,
      frame = { x, z, y, len, rot: Math.atan2(-dz, dx), dx, dz, px: -dz, pz: dx };
    buildArchBridge(stone, frame, {
      ground: ground,
      random,
      archRadius: halfWidth + channel.gorge.walls,
      halfWidth: ARCH.halfWidth,
      boxShape: plainUnitShapes().box,
      color: C,
      transform: TRS,
      addCollider,
    });
    decks.push({ surface: 'stone', x, z, hx: len / 2, hz: ARCH.halfWidth + 0.6, c: dx, s: -dz, y });
    arches.push({ x, z, dx, dz, len, hw: ARCH.halfWidth });
  }
  if (channel.bridges?.length) stone.mesh(materials.stone, group);
  return { walls, arches, decks };
}

/**
 * Raises what stands in every gorge of a land, and tells the land of it.
 *
 * @param {object[]} channels Its rivers; those with no `gorge` are passed by.
 * @param {object} land As {@link raiseGorge}'s, but for `seed`, and:
 * @param {(channel: object) => number} [land.seedOf] A river's own seed; by its line's length, if not said.
 * @param {object[]} [land.decks] Takes the floors one walks on.
 * @param {(walls: import('three').Mesh) => void} [land.addWalls] Told of each gorge's walls, to keep a visitor out of them.
 * @returns {object[]} The arches, as {@link raiseGorge} gives them: a map may draw them.
 */
export function raiseGorges(channels, { seedOf = channel => channel.line.length, decks = [], addWalls = () => {}, ...land }) {
  return channels
    .filter(channel => channel.gorge)
    .flatMap(channel => {
      const raised = raiseGorge(channel, { ...land, seed: seedOf(channel) });
      addWalls(raised.walls);
      decks.push(...raised.decks);
      return raised.arches;
    });
}
