/**
 * Plants by name, set out where a caller says: a reed bed, a wood's undergrowth, a garden's borders, pots on a sill. Each name is one of
 * `PLANT_NAMES` (`geometry/plants/plant-models.js`), grown once for all the beds of a world and drawn as `standPlants` draws a stand.
 *
 * ```js
 * import { Group } from 'three';
 * import { createPlantBeds, standGarden } from 'roamwright/rendering/plants/plant-beds.js';
 * import { createSmallPlants } from 'roamwright/rendering/plants/plant-material.js';
 *
 * const beds = createPlantBeds({ material: createSmallPlants().shrubBatchMaterial });
 * const [bush, reed] = beds.modelsOf(['bush', 'reed']); // each near and far
 * const sway = standGarden(new Group(), [{ names: ['ivy'], rows: [[0, 0, 0, 1, 0]] }]);
 * sway(2); // seconds since the start
 * ```
 *
 * @level place
 * @need a garden's borders, reeds by a pond and pots on a sill, each plant by its name
 * @module
 */
import * as THREE from 'three';
import { plantModels } from '../../geometry/plants/plant-models.js';
import { ANY_WORLD, putUnderLamps } from '../light/lamp-light.js';
import { createSmallPlants } from './plant-material.js';
import { standPlants } from './plant-stand.js';

const ANOTHER = 101, // what parts the seeds of two plants of one kind
  FLAT = 8, // numbers of a plant in one array of them all
  TOWN_NEAR = 14; // metres: a garden is walked in close; from over its wall its far plants do

/**
 * A world's beds, bound to its material.
 * @param {object} options
 * @param {(uniforms: object) => THREE.Material} options.material - `createSmallPlants`'s `shrubBatchMaterial`; for beds under street
 *   lamps each put under them (`putUnderLamps`, rendering/light/lamp-light.js, its `world` `ANY_WORLD`).
 * @param {((uniforms: object) => THREE.Material) | null} [options.casts=null] - `createSmallPlants`'s `castMaterial`: what a garden's plants
 *   shade the ground with.
 * @param {number} [options.seed=5] - What its plants are grown from.
 * @returns {{ modelsOf: Function, standRows: Function, plantsMesh: Function }}
 *   - `modelsOf(names)`: the models of kinds that grow together, the commonest named more than once: each time another plant of it;
 *   - `standRows(group, beds, options)`: stands beds of `{ names, rows }` in `group`, the kinds of one mixed at its rows of
 *     `[x, y, z, size, turn, shade = 1]`, `y` the ground's, `shade` a number or, for a plant whose place gives it its colour (`bush`, `clipped`, `blossom`), a linear
 *     colour; or `rows` one `Float32Array` as a worker sends it, eight numbers a plant, the last three its shade; with `standPlants`'s options and `foot`, how far their roots are set into the
 *     ground, metres; returns the one batch of them all, or null;
 *   - `plantsMesh(plants, options)`: the garden a list of `{ name, matrices, colours }` makes (`createPlantList`), as a group.
 */
export function createPlantBeds({ material, casts = null, seed = 5 }) {
  const grown = new Map(),
    turned = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    place = new THREE.Vector3(),
    scale = new THREE.Vector3(),
    matrix = new THREE.Matrix4();
  function modelOf(name, variant) {
    const key = `${name}:${variant}`;
    if (!grown.has(key)) grown.set(key, plantModels(name, seed + variant * ANOTHER));
    return grown.get(key);
  }
  const modelsOf = names => names.map((name, k) => modelOf(name, names.slice(0, k).filter(one => one === name).length));

  function bedOf({ names, rows }, foot) {
    const isFlat = ArrayBuffer.isView(rows),
      count = isFlat ? rows.length / FLAT : rows.length,
      matrices = new Float32Array(count * 16),
      colours = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const [x, y, z, size, turn, shade = 1, ...others] = isFlat ? rows.subarray(i * FLAT, (i + 1) * FLAT) : rows[i];
      matrix.compose(place.set(x, y - foot, z), turned.setFromAxisAngle(up, turn), scale.setScalar(size)).toArray(matrices, i * 16);
      if (isFlat) colours.set([shade, ...others], i * 3);
      else if (typeof shade === 'number') colours.fill(shade, i * 3, i * 3 + 3);
      else colours.set(shade, i * 3);
    }
    return { matrices, colours, models: modelsOf(names) };
  }
  const standRows = (group, beds, { foot = 0.02, ...options } = {}) =>
    standPlants(
      beds.map(bed => bedOf(bed, foot)),
      { material, group, ...options },
    );

  function plantsMesh(plants, options) {
    const group = new THREE.Group();
    standPlants(
      plants.map(({ name, matrices, colours }) => ({ matrices, colours, models: modelsOf([name, name]) })),
      { material, group, nearTo: TOWN_NEAR, casts, ...options },
    );
    return group;
  }
  return { modelsOf, standRows, plantsMesh };
}

/**
 * Stand all the beds of a garden in one batch with a shared wind clock.
 * @param {THREE.Group} group The garden's parent.
 * @param {{names:readonly string[], rows:number[][]}[]} beds As `plantBeds` gives them.
 * @param {object} [o]
 * @param {number} [o.seed=5] Seed for the shapes. @param {number} [o.materialSeed] Seed for the material, by default the same.
 * @param {object} [o.wind] Wind uniforms from the sky. @param {object} [o.lamps] Ground uniforms carrying the lamp map and night level.
 * @param {number} [o.seenTo] Metres to which the plants can be seen.
 * @returns {(seconds:number)=>void} Give it the elapsed time in seconds each frame.
 */
export function standGarden(group, beds, { seed = 5, materialSeed = seed, wind, lamps, seenTo } = {}) {
  const uTime = { value: 0 },
    { shrubBatchMaterial, castMaterial } = createSmallPlants({ seed: materialSeed, uTime, ...wind });
  let material = shrubBatchMaterial;
  if (lamps) {
    const { uNight, uLampMap, uLampRect, uLampColour } = lamps;
    material = batch => putUnderLamps(shrubBatchMaterial(batch), { uNight, uLampMap, uLampRect, uLampColour }, ANY_WORLD);
  }
  createPlantBeds({ material, casts: castMaterial, seed }).standRows(group, beds, { seenTo });
  return seconds => {
    uTime.value = seconds;
  };
}
