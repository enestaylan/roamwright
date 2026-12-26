/**
 * The open country of a place that is a small world of its own, far from any other: its square of ground, the land that runs on round it
 * into the haze, finer ground where a small thing needs it, and its waters.
 * ```js
 * import { Group, MeshStandardMaterial } from 'three';
 * import { createCountryside } from 'roamwright/rendering/world/countryside.js';
 *
 * const island = new Group(),
 *   sand = new MeshStandardMaterial({ vertexColors: true }),
 *   country = createCountryside({ ground: sand, water: () => material });
 * country.ground(island, { x: 0, z: 0, size: 160, cells: 32, heightAt: groundAt, tint: () => [170, 150, 110], reach: 2000 });
 * country.sea(island, { x: 0, z: -900, width: 1800, depth: 900, y: 0.4 });
 * ```
 *
 * @level place
 * @need a small world of its own: a square of ground, the land that runs on round it to the horizon, and its waters
 * @module
 */

import * as THREE from 'three';
import {
  deepenSeaFloor,
  groundGeometryFromArrays,
  groundSkirtGeometry,
  groundSkirtGeometryAsync,
  groundSquareGeometry,
  groundSquareGeometryAsync,
} from '../../geometry/land/ground-square.js';
import { createFarTerrain } from '../../geometry/land/far-terrain.js';
import { refineHeightfield } from '../../geometry/land/heightfield.js';
import { createCityRing } from '../../geometry/towns/city-ring.js';
import { landscapeCover } from '../land/landscape-cover.js';
import { createMatteMaterial } from '../materials/bright-materials.js';
import { markSolid } from '../towns/standing-solids.js';
import { waterPlane } from '../water/water-material.js';
import { waterShape } from '../water/water-shape.js';

/**
 * Metres a side of a sea whose edge must lie on the horizon: from a flyer's ceiling, a few hundred metres up, a sea a few kilometres
 * across shows its edge against the sky under the horizon.
 */
export const OPEN_SEA = 40000;

const POOL = 30; // metres across: a water no wider is a pool

/**
 * The level that a flight over a place and its map keep above: its open sea's (the last laid), else its first water's; where nothing is
 * wider than a pool, its widest pool's, but for those above the ground at `ground`: a spring up a hill is no level of the place below it.
 *
 * @param {{ span: number, y: number }[]} waters - The place's sheets of water: how far across each is at its widest and how high it lies,
 *   metres (a countryside notes them as `group.userData.waters`).
 * @param {number} [ground=Infinity] - The height of the ground where a visitor arrives.
 * @returns {number | undefined} Metres; undefined where there is no such water.
 */
export function waterLevelOf(waters, ground = Infinity) {
  const sea = waters.findLast(({ span }) => span >= OPEN_SEA / 2) ?? waters.find(({ span }) => span > POOL);
  if (sea) return sea.y;
  const low = waters.filter(({ y }) => !(y > ground)),
    widest = Math.max(...low.map(({ span }) => span));
  return low.find(({ span }) => span === widest)?.y;
}

const mean = new THREE.Color(),
  one = new THREE.Color();
/**
 * The mean colour of a ground, from what its vertices carry.
 *
 * @param {THREE.Mesh} ground
 * @param {number} [samples=1500] - About how many of them are read.
 * @returns {THREE.Color | null} A colour of its own, linear; null for a ground without colours.
 */
export function meanGroundColor(ground, samples = 1500) {
  const { color } = ground.geometry.attributes;
  if (!color) return null;
  const every = Math.max(1, Math.floor(color.count / samples));
  let seen = 0;
  mean.setRGB(0, 0, 0);
  for (let i = 0; i < color.count; i += every, seen++) mean.add(one.fromBufferAttribute(color, i));
  return mean.clone().multiplyScalar(1 / seen);
}

/** The country round a square of ground, as the engine's skirt takes it. */
function countryRound({ coast, ...landscape } = {}, noise) {
  return { coast: coast && { noise, ...coast }, landscape: Object.keys(landscape).length ? landscape : undefined };
}

/**
 * @typedef {object} Square A square of ground, and the land round it.
 * @property {number} x The middle of the square, metres.
 * @property {number} z
 * @property {number} size Its side, metres.
 * @property {number} cells Cells along a side.
 * @property {(x: number, z: number) => number} heightAt The ground's height, metres.
 * @property {(x: number, z: number, height: number) => number[]} tint Its colour, sRGB, 0 to 255.
 * @property {number} [reach=0] How far from its middle the land runs on round it, metres; nothing within the square's own half.
 * @property {object} [landscape] What the land round it is like: relief and colours (`createFarTerrain`), `clumps` strewn on it
 *   (`landscapeCover`), a `cityRing` standing about it (`createCityRing`), and `coast` for a square at a shore.
 */

/**
 * Makes what lays the country of a world's places, all of them with the same materials. Each call lays a piece in a place's `group` and
 * returns its mesh:
 *
 * - `ground(group, square)` a square of ground, with the land round it when it has a `reach`; `groundAsync(group, square)` the same over
 *   frames, waiting for `square.breathe()` between its parts, so that a large one never holds a frame; `groundFromArrays(group,
 *   { square, skirt })` one that a worker has shaped;
 * - `skirt(group, mesh, square)` only the land round the ground `mesh`, seamless with its edge and coarse only where the haze is thick, so
 *   that from the air it runs on instead of ending at a cliff of nothing;
 * - `refine(group, mesh, { x, z, cells, subdivisions, height, tint })` finer ground about (`x`, `z`) in place of `cells` by `cells` of
 *   the ground's own cells, each parted into `subdivisions`; it takes the ground's drawn height along their common edge;
 * - `sea(group, { x, z, width, depth, y, material })` a rectangle of open water; `shoreSea(group, { x, z, outline, y, material })` water
 *   whose shore wanders along `outline`, [x, z] points about (`x`, `z`). Run it a little inland of the ground's own waterline, and the
 *   shore seen is where the ground meets the water, not a ruled edge.
 *
 * The group remembers what its map and its flights ask: `userData.mapTint` the first ground's `tint`, `userData.waters` each water's span,
 * level and the box it covers (`waterLevelOf`).
 *
 * @param {object} world
 * @param {THREE.Material | (() => THREE.Material)} world.ground - The ground's material (`createCountryGroundMaterial`), or what gives it.
 * @param {() => THREE.Material} [world.water] - Gives the material of a water that names none.
 * @param {() => { geometry: THREE.BufferGeometry, material: THREE.Material }} [world.stone] - Gives the unit stone that `clumps` are strewn of.
 * @param {THREE.Material} [world.city] - The material of a ring of a city's houses.
 * @param {object} [world.noise] - The noise that shapes a coast (`{ fbm, vnoise }`, as `createNoise` makes it).
 * @param {number} [world.level=0] - The height of a water that says none, metres.
 */
export function createCountryside({ ground: groundMaterial, water, stone, city, noise, level = 0 }) {
  let cityMaterial = city;
  const materialOf = () => (typeof groundMaterial === 'function' ? groundMaterial() : groundMaterial),
    ringMaterial = () => (cityMaterial ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }));

  function lay(group, geometry) {
    const mesh = new THREE.Mesh(geometry, materialOf());
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  // the land round a square, with what is strewn on it and what stands about it
  function surround(group, geometry, options) {
    const { centerX, centerZ, size, landscape } = options;
    if (landscape?.clumps && stone) {
      const { seed, cover } = landscape,
        { geometry: shape, material } = stone(),
        clumps = landscapeCover(geometry, shape, material, { centerX, centerZ, seed, cover, ...landscape.clumps });
      if (clumps) group.add(clumps);
    }
    if (landscape?.cityRing) {
      const { heightAt } = createFarTerrain(options, landscape),
        ring = createCityRing({ centerX, centerZ, seed: landscape.seed, heightAt, ...landscape.cityRing }, ringMaterial());
      if (ring) group.add(markSolid(ring));
    }
    const skirt = lay(group, geometry);
    skirt.userData.runsOn = { centerX, centerZ, size }; // for the floor of an open sea laid over it
    return skirt;
  }

  const squareOf = ({ x, z, size, cells, heightAt, tint }) => ({ centerX: x, centerZ: z, size, segments: cells, heightAt, tint });

  function noteTint(group, tint) {
    if (tint && !group.userData.mapTint) group.userData.mapTint = tint;
  }

  function skirt(group, mesh, { reach, landscape, ...square }) {
    const options = { square: mesh?.geometry, ...squareOf(square), reach, ...countryRound(landscape, noise) };
    return surround(group, groundSkirtGeometry(options), options);
  }

  function ground(group, square) {
    noteTint(group, square.tint);
    const mesh = lay(group, groundSquareGeometry(squareOf(square)));
    if (square.reach > square.size / 2) skirt(group, mesh, square);
    return mesh;
  }

  async function groundAsync(group, { breathe = async () => {}, reach = 0, landscape, ...square }) {
    noteTint(group, square.tint);
    const slow = { ...squareOf(square), breathe },
      mesh = lay(group, await groundSquareGeometryAsync(slow));
    if (reach > square.size / 2) {
      await breathe();
      const options = { ...slow, square: mesh.geometry, reach, ...countryRound(landscape, noise) };
      surround(group, await groundSkirtGeometryAsync(options), options);
    }
    return mesh;
  }

  function groundFromArrays(group, { square, skirt: round }) {
    const mesh = lay(group, groundGeometryFromArrays(square));
    if (round) lay(group, groundGeometryFromArrays(round));
    return mesh;
  }

  function refine(group, mesh, { tint, ...patch }) {
    return refineHeightfield(mesh.geometry, {
      ...patch,
      createPatch: ({ x, z, width, segments, height }) =>
        ground(group, { x, z, size: width, cells: segments, heightAt: height, tint }).geometry,
    });
  }

  // a sheet of water as a mesh of the place's group, noted there with its level and the box it lies in
  function sheet(group, geometry, { x, z, y = level, material = water() }) {
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox,
      span = Math.max(max.x - min.x, max.z - min.z);
    (group.userData.waters ??= []).push({ span, y, over: [x + min.x, z + min.z, x + max.x, z + max.z] });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.renderOrder = 5;
    group.add(mesh);
    if (span >= OPEN_SEA)
      for (const { userData, geometry: floor } of group.children)
        if (userData.runsOn) deepenSeaFloor(floor, { ...userData.runsOn, sea: y });
    return mesh;
  }

  // a level bed far under open water, which it takes its colour from
  function layBed(group, { x, z, y = level }, { under, color, over = [x, z, OPEN_SEA, OPEN_SEA] }) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(over[2], over[3]).rotateX(-Math.PI / 2), createMatteMaterial({ color }));
    mesh.position.set(over[0], y - under, over[1]);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const sea = (group, { width, depth, bed, ...where }) => {
      if (bed) layBed(group, where, bed);
      return sheet(group, waterPlane(width, depth), where);
    },
    shoreSea = (group, { outline, ...where }) => sheet(group, waterShape(outline), where);

  return { ground, groundAsync, groundFromArrays, skirt, refine, sea, shoreSea };
}
