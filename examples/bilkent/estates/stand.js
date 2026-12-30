/**
 * Stands the estates in the world: their houses from afar in the form a worker has made of each and finer as one comes near, the lamps and the hedges of their streets.
 * @module
 */
import { Vector2, Vector3 } from 'three';
import { orderCityHouses, orderStreetThings } from 'roamwright/geometry/towns/city-house-jobs.js';
import { NET_WEAVE } from 'roamwright/geometry/towns/play-court.js';
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';
import { ANY_WORLD, putUnderLamps } from 'roamwright/rendering/light/lamp-light.js';
import { createPlantBeds } from 'roamwright/rendering/plants/plant-beds.js';
import { createSmallPlants } from 'roamwright/rendering/plants/plant-material.js';
import { overFrames } from 'roamwright/runtime/frames/in-steps.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { createCityQuarterView } from 'roamwright/rendering/towns/city-quarter-view.js';
import { createWireMesh } from 'roamwright/rendering/towns/wire-mesh.js';
import { LOW } from '../data/planting.js';
import { ESTATES } from './extent.js';
import { orderGreen, orderHouses, orderWalls } from './work.js';

const WALL_NEAR = 70, // metres within which the bars of a garden's fence are drawn
  BY = 250, // metres from the estates within which the opening waits for them
  BOX = {
    x0: Math.min(...ESTATES.map(([x]) => x)),
    x1: Math.max(...ESTATES.map(([x]) => x)),
    z0: Math.min(...ESTATES.map(([, z]) => z)),
    z1: Math.max(...ESTATES.map(([, z]) => z)),
  };

const GREENS = LOW.privet.tones; // of the campus's own hedges

/**
 * @param {object} world What `createWorld` hands to `build`: the group all stands in (`worldGroup`), who draws it (`renderer`) and looks (`camera`), who builds it (`workers`), the ground (`land`),
 *   what stops a visitor (`spaces`), and the `seed` of it all.
 * @param {{ uniforms: object, glass: object, outside: object }} kit What the world's walls and windows share, and the material of what stands outside.
 * @returns {{ begin: () => void, isBy: () => boolean, raised: () => number, readyBefore: (at: object) => Promise<void> | null, update: () => void }} Nothing is made before `begin`: whoever opens the world at the square waits for none of it.
 *   `isBy`: whether the eye is so near that it must stand first; `raised`: how much of it stands, 0 to 1; `readyBefore` for `world.readyBefore`; `update`, once a frame.
 */
export function standEstates(
  { worldGroup: group, renderer, camera, workers, land, spaces, seed },
  { uniforms, glass: glassUniforms, outside },
) {
  const stretches = []; // of the garden walls
  let view = null,
    hasBegun = false;
  async function standHouses() {
    const { houses, plain, pieces, fittings } = await orderHouses(workers);
    view = createCityQuarterView({
      ...{
        Batch: createPieceBatch({ renderer, camera }),
        camera,
        group,
        uniforms,
        glassUniforms,
        plain,
        makeHouse: orderCityHouses(workers),
        makeThings: orderStreetThings(workers),
      },
      quarter: { houses, landmarks: [], pieces, fittings, heightAt: land.groundAt },
    });
  }
  // a stretch at a time: somebody looks about meanwhile
  function* layWalls(walls) {
    for (const { near, far, x, z } of walls) {
      const meshes = [near, far].map(parts => cityMesh(parts, outside));
      meshes[0].visible = false;
      group.add(...meshes);
      stretches.push({ meshes, at: { x, y: land.bareAt(x, z), z } });
      yield;
    }
  }
  async function standWalls() {
    const { walls, solids, meshes } = await orderWalls(workers);
    addHouses(spaces, solids, { room: 0.2 });
    await overFrames(layWalls(walls));
    group.add(createWireMesh(meshes.panels, { colour: 0x4b6355, uniforms }), createWireMesh(meshes.nets, NET_WEAVE));
  }
  async function standGreen() {
    const { hedges, bushes, blooms, reeds } = await orderGreen(workers);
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
  }
  const update = () => {
    const { x, y, z } = camera.position;
    view?.update(camera.position);
    for (const { meshes, at } of stretches) {
      const isNear = Math.hypot(at.x - x, at.y - y, at.z - z) < WALL_NEAR;
      meshes[0].visible = isNear;
      meshes[1].visible = !isNear;
    }
  };
  return {
    begin() {
      if (hasBegun) return;
      hasBegun = true;
      // the hedges and the bushes come when all else stands: from afar the trees hide them
      standHouses().then(standWalls).then(standGreen);
    },
    isBy() {
      const { x, z } = camera.position;
      return Math.hypot(Math.max(BOX.x0 - x, x - BOX.x1, 0), Math.max(BOX.z0 - z, z - BOX.z1, 0)) < BY;
    },
    raised: () => view?.raised().inSight ?? 0,
    readyBefore: at => view?.readyBefore(at) ?? null,
    update,
  };
}
