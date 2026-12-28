/** Istanbul 1580: the town of Galata under its tower, with the Golden Horn and the old city beyond. */
import { BARE_PAGE, createWorld } from 'roamwright';
import { hearthsLit } from 'roamwright/runtime/towns/effect-sites.js';
import { createSiteEffects } from 'roamwright/rendering/effects/site-effects.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { createHouseKitMeshes } from 'roamwright/rendering/towns/house-kit-meshes.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { standWorldTrees } from 'roamwright/rendering/world/world-trees.js';
import { createWorldWorkers } from 'roamwright/rendering/world/world-workers.js';
import { heightAt, landAt, layFarLands, shoreAt, SIZE, TOWN } from './ground.js';
import { raiseHarbour } from './harbour.js';
import { farCityParts } from './far-city.js';
import { BEASTS, bringLife } from './life.js';
import { DYES, HAIR, LOOKS, SKINS, STANDING } from './people.js';
import { drawMap } from './map.js';
import { LANES, name, OLD_CITY, PLACES, seed, TRACKS, VIEWS } from './place.js';
import { openForTrees } from './plots.js';
import { raiseTown } from './town.js';

const WALKED = 150, // metres from the tower as far as one can go
  near = LANES.filter(({ line }) => line.some(([x, z]) => Math.hypot(x, z) < WALKED + 40));

let farCity = null, // the old city over the water, under way on a worker while the page lays the ground
  smokes = null, // of the chimneys
  groves = [], // the trees over the water
  sail = () => {},
  fly = () => {};

const shoreLook = cityUniforms(); // of the far roofs: the hour lights their windows
// The old city over the water: its halls of the same stuffs as the town, the rest as one mesh.
function standFarCity({ halls, shore }, { stuffs, worldGroup }) {
  createHouseKitMeshes({ materials: stuffs.materials }).kitMeshes(halls, worldGroup);
  const roofs = cityMesh(shore, createCityMaterial(shoreLook));
  roofs.castShadow = false;
  worldGroup.add(roofs);
}

// Cypresses and plane trees among its houses, as every painter of the time drew it, and thick about the palace. They may come after the page has opened.
function plantOldCity({ worldGroup, camera, workers }) {
  const among = { parent: worldGroup, camera, workers, groundAt: landAt, seed: seed + 9 },
    isDry = (x, z) => shoreAt(x, z) > 26,
    inPark = (x, z) => insidePolygon(OLD_CITY.park, x, z);
  return [
    standWorldTrees({
      ...among,
      ...{ middle: [-640, 1500], size: 2300, count: 1500, kinds: ['cypress', 'broadleaf'] },
      clearAt: (x, z) => isDry(x, z) && !inPark(x, z) && OLD_CITY.halls.every(hall => Math.hypot(x - hall.x, z - hall.z) > hall.dome * 1.4),
    }),
    standWorldTrees({
      ...among,
      ...{ middle: [760, 1420], size: 960, count: 1700, kinds: ['cypress', 'broadleaf'] },
      clearAt: (x, z) => isDry(x, z) && inPark(x, z) && Math.hypot((x - 765) / 75, (z - 1500) / 190) > 1,
    }),
  ];
}

const world = await createWorld({
  ...{ name, seed, places: PLACES, views: VIEWS },
  ...BARE_PAGE,
  roads: near.map(({ line, width }) => ({ line, width: Math.max(1.6, width - 0.8), surface: 'cobbles' })),
  land: {
    size: SIZE,
    heightAt,
    sea: 0,
    country: 'meadow',
    tones: { straw: 0xa39a66, earth: 0x86745a },
    bound: WALKED,
    rim: 0,
    ways: [...TRACKS, ...near.map(({ line, width }) => ({ line, width, soft: 0.6 }))],
    areas: [
      { name: 'the slope before the wall', x: -10, z: -140, radius: 120, soft: 60, dry: 0.62, stony: 0.3 },
      { name: 'the graves', x: -10, z: -96, radius: 30, soft: 14, dry: 0.4, worn: 0.3 },
      { name: 'the town, trodden by all', points: TOWN, soft: 8, dry: 0.55, stony: 0.2, worn: 0.62 },
      { name: 'the yard of the tower', x: 2, z: 2, radius: 20, worn: 0.85 },
    ],
  },
  stuffs: { looks: { rubble: { scale: 0.72 } } }, // stones that a man can lift
  map: drawMap,
  context: { far: 7000 },
  trees: { count: 1300, kinds: ['cypress', 'olive', 'fruitTree'], clearAt: openForTrees },
  ...{ houses: false, lamps: false },
  async workers(options) {
    const pool = await createWorldWorkers({ ...options, script: new URL('./worker.js', import.meta.url) });
    farCity = pool.runOrHere('far city', () => ({}), farCityParts);
    return pool;
  },
  people: {
    list: STANDING,
    crowds: BEASTS,
    count: 46,
    clothes: DYES,
    createCrowds: dressedPeople({ looks: LOOKS, skins: SKINS, hair: HAIR }),
  },
  sky: { hour: 16.7, dayMinutes: 48, sees: 4200 },
  async build(made) {
    layFarLands(made.worldGroup);
    const { flues } = raiseTown(made),
      { camera, fxScene, sky, picture, ground } = made;
    smokes = createSiteEffects({
      ...{ fxScene, camera, groundAt: ground, air: sky.env, sun: sky.sun, hemi: sky.hemi, wind: sky.wind.wind, range: 340, pool: 9000 },
      ...(picture && { sceneDepth: picture.pipeline.sceneDepth }),
      lit: () => hearthsLit(sky.getHour()) * 0.24, // not every house cooks at once
    });
    for (const [x, y, z] of flues) smokes.sites.push({ type: 'smoke', x, y: y + 0.4, z, size: 1.5, rate: 3.6, thin: 1, hearth: true });
    made.smokes = smokes;
    fly = bringLife(made);
    groves = plantOldCity(made);
    [sail] = await Promise.all([raiseHarbour(made), farCity.then(parts => standFarCity(parts, made))]);
  },
  onFrame(passed) {
    smokes?.update(passed);
    for (const grove of groves) grove.update();
    shoreLook.uNight.value = 1 - Math.min(1, Math.max(0, world.sky.env.day));
    const seconds = performance.now() / 1000;
    sail(seconds);
    fly(seconds);
  },
});
world.bringBeasts(world.people);
window.world = world; // to try things from the browser's console: world.sky.setHour(21)
