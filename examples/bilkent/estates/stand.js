/**
 * Stands the estates in the world: their houses from afar in the form a worker has made of each and finer as one comes near, the lamps and the hedges of their streets.
 * @module
 */
import { Vector2, Vector3 } from 'three';
import { orderCityHouses } from 'roamwright/geometry/towns/city-house-jobs.js';
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';
import { ANY_WORLD, putUnderLamps } from 'roamwright/rendering/light/lamp-light.js';
import { createPlantBeds } from 'roamwright/rendering/plants/plant-beds.js';
import { createSmallPlants } from 'roamwright/rendering/plants/plant-material.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { createCityQuarterView } from 'roamwright/rendering/towns/city-quarter-view.js';
import { LOW } from '../data/planting.js';
import { orderGreen, orderHouses, orderWalls } from './work.js';

const WALL_NEAR = 70; // metres within which the bars of a garden's fence are drawn

const GREENS = LOW.privet.tones; // of the campus's own hedges

/**
 * @param {object} world What `createWorld` hands to `build`: the group all stands in (`worldGroup`), who draws it (`renderer`) and looks (`camera`), who builds it (`workers`), the ground (`land`),
 *   what stops a visitor (`spaces`), and the `seed` of it all.
 * @param {{ uniforms: object, glass: object, outside: object }} kit What the world's walls and windows share, and the material of what stands outside.
 * @returns {{ ready: Promise<void>, update: () => void }} `update`, once a frame.
 */
export function standEstates(
  { worldGroup: group, renderer, camera, workers, land, spaces, seed },
  { uniforms, glass: glassUniforms, outside },
) {
  const stretches = []; // of the garden walls
  let view = null;
  const ready = orderHouses(workers).then(({ houses, plain, pieces, fittings }) => {
    view = createCityQuarterView({
      ...{
        Batch: createPieceBatch({ renderer, camera }),
        camera,
        group,
        uniforms,
        glassUniforms,
        plain,
        makeHouse: orderCityHouses(workers),
      },
      quarter: { houses, landmarks: [], pieces, fittings, heightAt: land.groundAt },
    });
  });
  ready
    .then(() => orderWalls(workers))
    .then(({ walls, solids }) => {
      for (const { near, far, x, z } of walls) {
        const meshes = [near, far].map(parts => cityMesh(parts, outside));
        group.add(...meshes);
        stretches.push({ meshes, at: { x, y: land.bareAt(x, z), z } });
      }
      addHouses(spaces, solids, { room: 0.2 });
    });
  // the hedges and the bushes come when all else stands: from afar the trees hide them
  ready
    .then(() => orderGreen(workers))
    .then(({ hedges, bushes, blooms, reeds }) => {
      const wind = { uTime: { value: 0 }, uWind: { value: new Vector3(1.2, 0, 0.4) }, uWindAxis: { value: new Vector2(0.95, 0.32) } },
        { shrubBatchMaterial: leafy } = createSmallPlants({ seed, ...wind });
      const planted = ([x, z, size, turn, ...colour]) => [x, land.bareAt(x, z), z, size, turn, colour];
      createPlantBeds({ material: batch => putUnderLamps(leafy(batch), uniforms, ANY_WORLD), seed }).standRows(
        group,
        [
          { names: ['clipped', 'clipped', 'clipped'], rows: hedges.map(({ x, z, size, turn, shade }) => [x, land.bareAt(x, z), z, size, turn, GREENS[Math.floor(shade * GREENS.length)]]) }, // prettier-ignore
          { names: ['bush', 'bush', 'bush'], rows: bushes.map(planted) },
          { names: ['blossom', 'blossom'], rows: blooms.map(planted) },
          { names: ['reed', 'reed', 'reedmace'], rows: reeds },
        ],
        { seenTo: 420 },
      );
    });
  const update = () => {
    const { x, y, z } = camera.position;
    view?.update(camera.position);
    for (const { meshes, at } of stretches) {
      const isNear = Math.hypot(at.x - x, at.y - y, at.z - z) < WALL_NEAR;
      meshes[0].visible = isNear;
      meshes[1].visible = !isNear;
    }
  };
  return { ready, update };
}
