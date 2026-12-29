/**
 * The land of a small world in one call: its ground, the roads that lie on it, and a sea if it has one. Without a word about it, a green
 * valley: hills round a level middle as wide as what stands there. Its ground is natural (`createNaturalGround`): a `country`, `areas` that are wet, dry,
 * stony or worn, and `ways` that feet have trodden; it lies bare round what is built and along the roads, and `growGrass` plants it.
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
import { floorsOver } from '../../geometry/ground/floors-over.js';
import { nearestOnRoads } from '../../geometry/towns/home-rows.js';
import { createNoise } from '../../math/numbers/noise.js';
import { sstep } from '../../math/numbers/scalar.js';
import { checkWholeRows } from '../../runtime/kinds/check-rows.js';
import { createNaturalGround } from '../land/natural-ground.js';
import { createOpenGroundMaterial } from '../land/open-ground.js';
import { layRoads } from '../land/road-ribbons.js';
import { laySteppedStreets } from '../land/stepped-streets.js';
import { createStreetSurfaces } from '../land/street-surfaces.js';
import { createSimpleWater } from '../water/water-simple.js';

/** What a road's row may hold. */
export const ROAD_FIELDS = Object.freeze({
  line: 'line', // its points in order, `[[x, z], ...]`, metres
  'name?': 'text', // for the map and the search
  'width?': 'number', // metres: 5 unless given
  'surface?': ['earth', 'cobbles', 'fieldstones', 'ruts'], // `earth` unless given; `ruts`, earth that carts have cut up
  'riser?': 'number', // metres: it climbs in long low steps, each about so high; as smooth as the land unless given
});

/** How wide a road is that does not say, metres. */
export const ROAD_WIDTH = 5;

const WORN_END = 7, // metres over which a road that leads nowhere runs out into the grass
  CELL = 3, // metres between two points of the ground
  MOST_CELLS = 600, // along a side
  LEVEL_ROUND = 18, // metres of level ground round what stands there
  HILLS_WITHIN = 180, // metres farther out the hills have their full height
  VERGE = Object.freeze({ wide: 1.6, worn: 0.62, soft: 2.2 }), // the ground trodden beside a road, metres and share
  WALLS = Object.freeze({ worn: 1, soft: 1.7 }), // and round what is built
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
 * @param {string} [options.country='meadow'] What lies there where nothing else is said: `meadow`, `steppe`, `lawn`, `heath` or `waste` (`COUNTRIES`).
 * @param {object[]} [options.areas=[]] Rows of `AREA_FIELDS`: what of it is `dry`, `damp`, `stony` or `worn`.
 * @param {object[]} [options.ways=[]] Rows of `WAY_FIELDS`: paths that feet have trodden over it, unlike `roads`, which were laid.
 * @param {object} [options.tones] Colours of its soil over the country's, sRGB hex: `grass`, `straw`, `earth`, `stones`, `rock`, `sand`.
 * @param {(x: number, y: number, z: number, up: number, out: THREE.Color) => void} [options.colorAt] Paints the ground by hand instead, point by point,
 *   and no grass grows; `up` is 1 on the level and 0 on a cliff.
 * @param {number} [options.shallows=0x6b9c98] The sea over its shallows.
 * @param {number} [options.deep=0x235465] The sea where it is deep.
 * @param {object} [options.roadColours] The colours of the roads and the grass beside them, as `createStreetSurfaces` takes them.
 * @param {number | null} [options.sea=null] The height of a sea, metres; null for none.
 * @param {number} [options.bound] How far from the middle the visitor gets, metres; not quite to the land's edge if not given.
 * @param {number} [options.rim=size/2] How far from the middle the haze closes over the land's end, metres; 0 where the world lays lands of its own beyond it.
 * @param {{ name?: string, line: number[][], width?: number, surface?: 'earth' | 'cobbles' | 'fieldstones' | 'ruts', riser?: number }[]} [options.roads=[]]
 *   Roads, `width` 5 m and of earth if they do not say; one with a `riser` climbs in steps about so high (`steppedStreet`).
 * @param {import('../../geometry/ground/floors-over.js').FloorOver[]} [options.floors=[]] Level floors over the ground or the water that `groundAt` tells of: stages, decks, bridges.
 * @param {number} [options.seed=0] Decides what is left to chance; the world's own unless given.
 * @param {THREE.Material} [options.material] What the ground is drawn with instead.
 * @param {{ pooled: () => boolean, run: Function } | null} [options.workers=null] A pool (`createWorldWorkers`) that paints the ground's map.
 * @param {object} [options.surfaces] The uniforms of the world's surfaces (`createBuildingStuffs`): how wet it is.
 * @returns {{ mesh: THREE.Mesh, groundAt: (x: number, z: number) => number, seaLevel: number | null, size: number, bound: number, rim: number,
 *   roads: object[], cover: (() => object) | null, settle: (outlines?: { points: number[][] }[]) => Promise<void>, update: (elapsed: number) => void }}
 *   `groundAt` reads the ground as it is drawn; `cover()` is what lies on it (`createNaturalCover`), null where it is painted by hand; `settle`, once what
 *   is built there is known, lays that ground bare and paints it all; `update`, once a frame, moves the sea.
 * @throws {TypeError} In one line, for a road that is wrong.
 */
export function createWorldLand({
  parent,
  size = 900,
  heightAt,
  hills = 70,
  keepLevel = [],
  country,
  areas,
  ways = [],
  tones,
  colorAt,
  shallows = 0x6b9c98,
  deep = 0x235465,
  roadColours,
  sea = null,
  bound = Math.round(size * BOUND),
  rim = size / 2,
  roads = [],
  floors = [],
  seed = 0,
  material,
  workers = null,
  surfaces,
}) {
  checkWholeRows('createWorldLand', 'roads', roads, ROAD_FIELDS);
  const noise = createNoise(seed),
    away = outsideOf([...roads.flatMap(({ line }) => line), ...keepLevel]),
    valley = (x, z) => hills * noise.fbm(x * 0.006, z * 0.006, 4, 1) * sstep(LEVEL_ROUND, LEVEL_ROUND + HILLS_WITHIN, away(x, z)),
    height = heightAt ?? valley,
    verges = roads.map(({ line, width = ROAD_WIDTH }) => ({ line, width: width + VERGE.wide, worn: VERGE.worn, soft: VERGE.soft })),
    natural =
      !(colorAt || material) &&
      createNaturalGround({ country, areas, ways: [...verges, ...ways], tones, seed, span: size, sea, workers, uniforms: surfaces }),
    seen = [0, 0, 0];
  // The colours of its points: what a map of it shows, for a natural ground is drawn from its own.
  function paint(x, y, z, up, out) {
    natural.cover().colorAt(x, z, seen);
    out.setRGB(seen[0] / 255, seen[1] / 255, seen[2] / 255, THREE.SRGBColorSpace);
  }
  const mesh = createHeightfieldMesh({
      size,
      segs: Math.min(MOST_CELLS, Math.round(size / CELL)),
      heightAt: height,
      colorAt: colorAt ?? (natural ? paint : undefined),
      material: natural ? natural.material : (material ?? createOpenGroundMaterial()),
    }),
    onLand = heightfieldSampler(mesh.geometry, height);
  let groundAt = onLand;
  mesh.matrixAutoUpdate = false;
  parent.add(mesh);

  if (roads.length) {
    const laidWith = createStreetSurfaces({ ...(natural && { verge: natural.cover().tones.earth }), ...roadColours });
    for (const road of roads) {
      const { line, width = ROAD_WIDTH, surface = 'earth' } = road,
        { material: laid, tone } = laidWith[surface],
        [first, last] = [line[0], line.at(-1)],
        isRing = Math.hypot(last[0] - first[0], last[1] - first[1]) < width,
        others = roads.filter(other => other !== road),
        // an end that meets another road, or the road's own beginning, goes on into it
        wornAt = ([x, z]) => (isRing || nearestOnRoads(others, x, z).away <= width ? 0 : WORN_END),
        way = { pts: line, w: width, surface: laid, fadeStart: wornAt(first), fadeEnd: wornAt(last) };
      layRoads({ roads: [way], parent, ground: onLand, soil: () => tone, verge: () => laidWith.verge });
    }
    const streets = roads
      .filter(({ riser }) => riser)
      .map(({ line, width = ROAD_WIDTH, riser, surface = 'earth' }) => ({ line, width, riser, surface: laidWith[surface] }));
    if (streets.length) groundAt = laySteppedStreets({ streets, parent, ground: onLand, size, stone: laidWith.cobbles.tone, seed });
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
      depthAt: (x, z) => (Math.max(Math.abs(x), Math.abs(z)) > size / 2 ? 20 : Math.max(0, sea - onLand(x, z))),
      shallowColor: shallows,
      deepColor: deep,
    });
    parent.add(water.mesh);
  }
  groundAt = floorsOver(groundAt, floors);
  return {
    mesh,
    groundAt,
    seaLevel: sea,
    size,
    bound,
    rim,
    roads,
    cover: natural ? natural.cover : null,
    settle: async (outlines = []) => natural && (await natural.paint(outlines.map(({ points }) => ({ points, ...WALLS })))),
    update(elapsed) {
      if (water) water.timeUniform.value = elapsed;
    },
  };
}
