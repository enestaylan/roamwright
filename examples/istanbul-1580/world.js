/** Istanbul 1580: the town of Galata under its tower, with the Golden Horn and the old city beyond. */
import { BARE_PAGE, createWorld } from 'roamwright';
import { createHouseKitMeshes } from 'roamwright/rendering/towns/house-kit-meshes.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';
import { createWorldWorkers } from 'roamwright/rendering/world/world-workers.js';
import { heightAt, layFarLands, SIZE } from './ground.js';
import { raiseHarbour } from './harbour.js';
import { farCityParts } from './far-city.js';
import { BEASTS, bringLife } from './life.js';
import { DYES, HAIR, LOOKS, SKINS, STANDING } from './people.js';
import { drawMap } from './map.js';
import { LANES, name, PLACES, seed, TRACKS, VIEWS } from './place.js';
import { openForTrees } from './plots.js';
import { raiseTown } from './town.js';

const WALKED = 150, // metres from the tower as far as one can go
  near = LANES.filter(({ line }) => line.some(([x, z]) => Math.hypot(x, z) < WALKED + 40));

let farCity = null, // the old city over the water, under way on a worker while the page lays the ground
  sail = () => {},
  fly = () => {};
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
    areas: [{ name: 'the yard of the tower', x: 2, z: 2, radius: 20, worn: 0.85 }],
  },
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
    raiseTown(made);
    fly = bringLife(made);
    const city = createHouseKitMeshes({ materials: made.stuffs.materials });
    [sail] = await Promise.all([raiseHarbour(made), farCity.then(parts => city.kitMeshes(parts, made.worldGroup))]);
  },
  onFrame() {
    const seconds = performance.now() / 1000;
    sail(seconds);
    fly(seconds);
  },
});
world.bringBeasts(world.people);
window.world = world; // to try things from the browser's console: world.sky.setHour(21)
