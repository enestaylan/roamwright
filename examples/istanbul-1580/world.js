/** Istanbul 1580: the town of Galata under its tower, with the Golden Horn and the old city beyond. */
import { BARE_PAGE, createWorld } from 'roamwright';
import { createWorldMap } from 'roamwright/rendering/maps/world-map.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';
import { CREDITS } from '../galata-ground/map.js';
import { heightAt, landAt, layFarLands, SIZE } from './ground.js';
import { raiseHarbour } from './harbour.js';
import { raiseFarCity } from './far-city.js';
import { BEASTS, bringLife } from './life.js';
import { DYES, HAIR, LOOKS, SKINS, STANDING } from './people.js';
import { LANES, name, PLACES, seed, TRACKS, VIEWS } from './place.js';
import { openForTrees } from './plots.js';
import { raiseTown } from './town.js';

const WALKED = 150, // metres from the tower as far as one can go
  near = LANES.filter(({ line }) => line.some(([x, z]) => Math.hypot(x, z) < WALKED + 40));

let sail = () => {},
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
  map: given => createWorldMap({ ...given, credits: CREDITS }),
  context: { far: 7000 },
  trees: { count: 900, kinds: ['cypress', 'olive', 'fruitTree'], clearAt: openForTrees },
  ...{ houses: false, lamps: false },
  workers: { script: new URL('./worker.js', import.meta.url) },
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
    raiseFarCity(made, landAt);
    fly = bringLife(made);
    sail = await raiseHarbour(made);
  },
  onFrame() {
    const seconds = performance.now() / 1000;
    sail(seconds);
    fly(seconds);
  },
});
world.bringBeasts(world.people);
window.world = world; // to try things from the browser's console: world.sky.setHour(21)
