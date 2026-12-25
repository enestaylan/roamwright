/**
 * The land of a small world in one call: its ground, the roads that lie on it, and a sea if it has one. Without a word about it, a green
 * valley: hills round a level middle as wide as what stands there.
 *
 * ```js
 * const land = createWorldLand({ parent: worldGroup, roads: [{ line: [[-50, 0], [50, 0]], width: 6 }], seed: 7 });
 * const y = land.groundAt(12, -4); // the height people, houses and the visitor stand at
 * ```
 *
 * A country with rivers, cliffs or a coast of its own gives `heightAt`; one from a map is made by `openMapPlace` and `drawPlaceGround`.
 * @level place
 * @need a valley, an island or a land of your own height function, with its roads
 * @module
 */
import * as THREE from 'three';
import { createHeightfieldMesh, heightfieldSampler } from '../../geometry/land/heightfield.js';
import { nearestOnRoads } from '../../geometry/towns/home-rows.js';
import { createNoise } from '../../math/numbers/noise.js';
import { sstep } from '../../math/numbers/scalar.js';
import { checkWholeRows } from '../../runtime/kinds/check-rows.js';
import { createOpenGroundMaterial } from '../land/open-ground.js';
import { layRoads } from '../land/road-ribbons.js';
import { createStreetSurfaces } from '../land/street-surfaces.js';
import { createSimpleWater } from '../water/water-simple.js';

/** What a road's row may hold. */
export const ROAD_FIELDS = Object.freeze({
  line: 'line', // its points in order, `[[x, z], ...]`, metres
  'name?': 'text', // for the map and the search
  'width?': 'number', // metres: 5 unless given
  'surface?': ['earth', 'cobbles'], // `earth` unless given
});

/** How wide a road is that does not say, metres. */
export const ROAD_WIDTH = 5;

const WORN_END = 7, // metres over which a road that leads nowhere runs out into the grass
  CELL = 3, // metres between two points of the ground
  MOST_CELLS = 600, // along a side
  LEVEL_ROUND = 18, // metres of level ground round what stands there
  HILLS_WITHIN = 180, // metres farther out the hills have their full height
  BOUND = 0.445; // of the side: how far from the middle one gets

// How far a place lies outside the box round the points, in metres.
function outsideOf(points) {
  if (!points.length) return (x, z) => Math.hypot(x, z);
  const [xs, zs] = [0, 1].map(axis => points.map(point => point[axis])),
    [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  return (x, z) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
}

/**
 * @param {object} options
 * @param {THREE.Object3D} options.parent What the meshes join.
 * @param {number} [options.size=900] Side of the land in metres, round the origin.
 * @param {(x: number, z: number) => number} [options.heightAt] The ground's height, metres; hills round a level middle if not given.
 * @param {number} [options.hills=70] How high those hills are, metres; 0 for a plain.
 * @param {number[][]} [options.keepLevel=[]] Places `[x, z]`, besides the roads, round which they leave the ground level.
 * @param {(x: number, y: number, z: number, up: number, out: THREE.Color) => void} [options.colorAt] Paints a point of the ground; `up` is
 *   1 on the level and 0 on a cliff. Grass and rock if not given.
 * @param {number} [options.grass=0x6b7f4b] The meadows, sRGB hex.
 * @param {number} [options.rock=0x7c7970] Where it is steep.
 * @param {number} [options.sand=0xb5a47e] The ground by the sea.
 * @param {number} [options.shallows=0x6b9c98] The sea over its shallows.
 * @param {number} [options.deep=0x235465] The sea where it is deep.
 * @param {object} [options.roadColours] The colours of the roads and the grass beside them, as `createStreetSurfaces` takes them.
 * @param {number | null} [options.sea=null] The height of a sea, metres; null for none.
 * @param {number} [options.bound] How far from the middle the visitor gets, metres; not quite to the land's edge if not given.
 * @param {{ name?: string, line: number[][], width?: number, surface?: 'earth' | 'cobbles' }[]} [options.roads=[]] Roads, `width` 5 m and of
 *   earth if they do not say.
 * @param {number} [options.seed=0] Decides what is left to chance; the world's own unless given.
 * @param {THREE.Material} [options.material] What the ground is drawn with, in the colours of its points.
 * @returns {{ mesh: THREE.Mesh, groundAt: (x: number, z: number) => number, seaLevel: number | null, size: number, bound: number,
 *   roads: object[], update: (elapsed: number) => void }} `groundAt` reads the ground as it is drawn; `update`, once a frame, moves the sea.
 * @throws {TypeError} In one line, for a road that is wrong.
 */
export function createWorldLand({
  parent,
  size = 900,
  heightAt,
  hills = 70,
  keepLevel = [],
  colorAt,
  grass = 0x6b7f4b,
  rock = 0x7c7970,
  sand = 0xb5a47e,
  shallows = 0x6b9c98,
  deep = 0x235465,
  roadColours,
  sea = null,
  bound = Math.round(size * BOUND),
  roads = [],
  seed = 0,
  material = createOpenGroundMaterial(),
}) {
  checkWholeRows('createWorldLand', 'roads', roads, ROAD_FIELDS);
  const noise = createNoise(seed),
    away = outsideOf([...roads.flatMap(({ line }) => line), ...keepLevel]),
    valley = (x, z) => hills * noise.fbm(x * 0.006, z * 0.006, 4, 1) * sstep(LEVEL_ROUND, LEVEL_ROUND + HILLS_WITHIN, away(x, z)),
    height = heightAt ?? valley,
    [GRASS, ROCK, SAND] = [grass, rock, sand].map(hex => new THREE.Color(hex));
  function paint(x, y, z, up, out) {
    out.copy(GRASS).lerp(ROCK, 1 - sstep(0.7, 0.92, up));
    if (sea !== null) out.lerp(SAND, 1 - sstep(sea + 0.6, sea + 2.2, y + noise.vnoise(x * 0.05, z * 0.05, 5)));
    out.multiplyScalar(0.8 + 0.22 * noise.vnoise(x * 0.12, z * 0.12, 3) + 0.18 * noise.vnoise(x * 0.015, z * 0.015, 4));
  }
  const mesh = createHeightfieldMesh({
      size,
      segs: Math.min(MOST_CELLS, Math.round(size / CELL)),
      heightAt: height,
      colorAt: colorAt ?? paint,
      material,
    }),
    groundAt = heightfieldSampler(mesh.geometry, height);
  mesh.matrixAutoUpdate = false;
  parent.add(mesh);

  if (roads.length) {
    const { verge, ...surfaces } = createStreetSurfaces(roadColours);
    for (const road of roads) {
      const { line, width = ROAD_WIDTH, surface = 'earth' } = road,
        { material: laid, tone } = surfaces[surface],
        [first, last] = [line[0], line.at(-1)],
        isRing = Math.hypot(last[0] - first[0], last[1] - first[1]) < width,
        others = roads.filter(other => other !== road),
        // an end that meets another road, or the road's own beginning, goes on into it
        wornAt = ([x, z]) => (isRing || nearestOnRoads(others, x, z).away <= width ? 0 : WORN_END),
        way = { pts: line, w: width, surface: laid, fadeStart: wornAt(first), fadeEnd: wornAt(last) };
      layRoads({ roads: [way], parent, ground: groundAt, soil: () => tone, verge: () => verge });
    }
  }
  let water = null;
  if (sea !== null) {
    const side = size * 4; // past the land, to where the haze closes
    water = createSimpleWater({
      width: side,
      depth: side,
      segs: 300,
      middle: size,
      level: sea,
      depthAt: (x, z) => (Math.max(Math.abs(x), Math.abs(z)) > size / 2 ? 20 : Math.max(0, sea - groundAt(x, z))),
      shallowColor: shallows,
      deepColor: deep,
    });
    parent.add(water.mesh);
  }
  return {
    mesh,
    groundAt,
    seaLevel: sea,
    size,
    bound,
    roads,
    update(elapsed) {
      if (water) water.timeUniform.value = elapsed;
    },
  };
}
