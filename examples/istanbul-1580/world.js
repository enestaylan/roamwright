/** Istanbul 1580: the town of Galata under its tower, with the Golden Horn and the old city beyond. */
import { createWorld } from 'roamwright';
import { hearthsLit } from 'roamwright/runtime/towns/effect-sites.js';
import { tellTrades } from 'roamwright/motion/people/trade-movements.js';
import { createSiteEffects } from 'roamwright/rendering/effects/site-effects.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { createHouseKitMeshes } from 'roamwright/rendering/towns/house-kit-meshes.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';
import { standWorldTrees } from 'roamwright/rendering/world/world-trees.js';
import { standGroves } from 'roamwright/rendering/world/world-groves.js';
import { overFrames } from 'roamwright/runtime/frames/in-steps.js';
import { createWorldWorkers } from 'roamwright/rendering/world/world-workers.js';
import { heightAt, landAt, layFarLands, shoreAt, SIZE, TOWN } from './ground.js';
import { raiseHarbour } from './harbour.js';
import { peopleOfTheDay } from './day.js';
import { farCityParts } from './far-city.js';
import { beastsBy, bringBeasts, bringLife } from './life.js';
import { DYES, HAIR, LOOKS, SKINS, STANDING } from './people.js';
import { drawMap } from './map.js';
import { EVENING, LANES, LANTERN_LIGHT, name, OLD_CITY, PLACES, seed, SQUARES, TRACKS, VIEWS } from './place.js';
import { LIGHTS, openForTrees, STALLS } from './plots.js';
import { BEACH, CAUSEWAYS, ON_THE_QUAY, QUAY, QUAY_ROAD, STAGES } from './quay.js';
import { raiseTown } from './town.js';

const WALKED = 150, // metres from the tower as far as one can go
  near = LANES.filter(({ line }) => line.some(([x, z]) => Math.hypot(x, z) < WALKED + 40));

let workers = null,
  farCity = null, // the old city over the water, under way on a worker while the page lays the ground
  smokes = null, // of the chimneys
  grown = null, // what grows in the yards
  goods = null, // what lies along the quay, still to be laid
  orchard = null, // and their trees
  groves = null, // the trees over the water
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

tellTrades(); // the caulkers and the fishermen
const world = await createWorld({
  ...{ name, seed, places: PLACES, views: VIEWS },
  tells: true,
  roads: [
    ...near.map(({ line, width, riser }) => ({
      line,
      width: Math.max(1.6, width - (riser ? 0.3 : 0.8)),
      surface: 'fieldstones',
      ...(riser && { riser }),
    })),
    ...SQUARES.map(({ line, width, surface = 'fieldstones' }) => ({ line, width: width * 0.6, surface })),
    ...CAUSEWAYS,
    QUAY_ROAD,
  ],
  land: {
    size: SIZE,
    heightAt,
    sea: 0,
    country: 'meadow',
    tones: { straw: 0xa39a66, earth: 0x86745a },
    bound: WALKED,
    rim: 0,
    floors: STAGES, // the porters go out on them
    ways: [...TRACKS, QUAY, ...near.map(({ line, width }) => ({ line, width, soft: 0.6 }))],
    areas: [
      { name: 'the slope before the wall', x: -10, z: -140, radius: 120, soft: 60, dry: 0.62, stony: 0.3 },
      { name: 'the graves', x: -10, z: -96, radius: 30, soft: 14, dry: 0.4, worn: 0.3 },
      { name: 'the town, trodden by all', points: TOWN, soft: 8, dry: 0.55, stony: 0.4, worn: 0.62 },
      { name: 'the yard of the tower', x: 2, z: 2, radius: 20, stony: 0.45, worn: 0.8 },
      BEACH,
    ],
  },
  stuffs: { age: 0.3, lamplight: 0xffcb8a, looks: { rubble: { tex: 'coursed rubble', scale: 0.52, bump: 4.6 } } }, // stones that a man can lift, in rough rows
  map: drawMap,
  context: { far: 7000 },
  trees: { count: 1300, kinds: ['cypress', 'olive', 'fruitTree'], clearAt: openForTrees },
  houses: false,
  lamps: { ...LANTERN_LIGHT, list: LIGHTS, posts: false },
  picture: { post: { adaptationStrength: 0.45, maxExposureStops: 1.1 } }, // the eye opens as the light goes
  async workers(options) {
    workers = await createWorldWorkers({ ...options, script: new URL('./worker.js', import.meta.url) });
    workers.doOnPage({ 'herd poses': () => import('roamwright/rendering/animals/creature-herd-cast.js') });
    farCity = workers.runOrHere('far city', () => ({}), farCityParts);
    return workers;
  },
  people: {
    list: [...STANDING, ...STALLS.sellers, ...STALLS.buyers, ...ON_THE_QUAY],
    crowds: beastsBy((job, input) => workers.run(job, input)),
    bring: bringBeasts,
    count: 14,
    movers: peopleOfTheDay,
    clothes: DYES,
    createCrowds: dressedPeople({ looks: LOOKS, skins: SKINS, hair: HAIR }),
  },
  sky: { hour: 16.7, dayMinutes: 48, sees: 4200, palette: EVENING, day: { clouds: { dusk: 0.35, turned: 0.8 } } },
  async build(made) {
    layFarLands(made.worldGroup);
    const { flues, garden, trees, fires, goods: lots } = raiseTown(made),
      { camera, fxScene, sky, picture, ground } = made;
    smokes = createSiteEffects({
      ...{ fxScene, camera, groundAt: ground, air: sky.env, sun: sky.sun, hemi: sky.hemi, wind: sky.wind.wind, range: 340, pool: 9000 },
      ...(picture && { sceneDepth: picture.pipeline.sceneDepth }),
      lit: () => hearthsLit(sky.getHour()) * 0.3, // not every house cooks at once
    });
    for (const [x, y, z] of flues) smokes.sites.push({ type: 'smoke', x, y: y + 0.4, z, size: 1.4, rate: 6, thread: true, hearth: true });
    smokes.sites.push(...fires);
    grown = garden;
    goods = lots;
    orchard = standWorldTrees({
      ...{ parent: made.worldGroup, camera, workers: made.workers, sun: () => sky.sun, groundAt: ground, count: 0, at: trees },
      ...{ kinds: ['fruitTree', 'olive', 'broadleaf'], seed: seed + 21 },
    });
    fly = bringLife(made);
    groves = standGroves({
      ...{ parent: made.worldGroup, camera, workers: made.workers, sun: () => sky.sun, groundAt: landAt },
      groves: OLD_CITY.groves,
      clearAt: (x, z) => shoreAt(x, z) > 26,
      seed: seed + 9,
    });
    made.followLevel({}, level => [groves, orchard].forEach(trees => trees.follow(level)));
    [sail] = await Promise.all([raiseHarbour(made), farCity.then(parts => standFarCity(parts, made))]);
  },
  onFrame(passed) {
    smokes?.update(passed);
    groves?.update();
    shoreLook.uNight.value = 1 - Math.min(1, Math.max(0, world.sky.env.day));
    const seconds = performance.now() / 1000;
    grown?.update(seconds);
    orchard?.update();
    sail(seconds);
    fly(seconds);
  },
});
overFrames(goods); // the first picture does not wait for them
window.world = world; // to try things from the browser's console: world.sky.setHour(21)
