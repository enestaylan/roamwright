/**
 * New York today: Times Square, from 42nd to 47th Street. The place is data (`map.js` from the open map, `towers.js`, `ground.js`, `place.js`); all
 * that is built of it is the engine's.
 * @module
 */
import { createWorld } from 'roamwright';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { standCitySquare } from 'roamwright/rendering/world/city-square.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';
import { castScreens } from './actors.js';
import { SIRENS, blocks, characters, flocks, sights, staying, steam, things } from './crowd.js';
import { GRID, OWN, farHouses, island, parks, water } from './horizon.js';
import { fittings, ground, redSteps, strewn } from './ground.js';
import { CREDITS, STREETS } from './map.js';
import { stairs } from './pavement.js';
import { places, views } from './place.js';
import { flags, lines, screens, tall, words } from './signs.js';
import { isOnFoot, plan, ways } from './streets.js';
import { beyond, homes, houses } from './towers.js';

const uniforms = cityUniforms(),
  material = createCityMaterial(uniforms),
  // of its rooms at least so many are lit all night, for nobody sleeps here; the towers' shaded sides look at the open sky
  AIR = { late: 0.42, light: { skylight: [1.12, 1.14, 1.22], window: 0.7, opposite: 0.6, clears: 0.9, front: [0.46, 0.44, 0.42], rooms: 2 } }, // prettier-ignore
  // the screens light the haze over the square far up, and under a cloud all of it
  SKY = { gndLow: [0.34, 0.31, 0.34], nightZen: [0.03, 0.027, 0.039], nightHor: [0.12, 0.105, 0.122], ovNight: [0.225, 0.187, 0.192] }, // prettier-ignore
  // by night the worn plates and the asphalt mirror the screens; by day gum, spills and what was hosed show on them
  GROUND = { polish: 0.5, damp: 0.6, dazzles: true, mirrors: { x0: -150, x1: 130, back: -240, edge: 250 } },
  TRAFFIC = {
    count: 190,
    trams: 0,
    buses: 0,
    parks: ({ kind }) => kind === 'street',
    habits: { plates: ['??? ####'], cabNumbers: true, dirt: 0.8 },
  },
  PEOPLE = { characters, city: 'american', season: 'cold', quarter: 'shops', headDistance: 10, range: 420, away: 0.08 },
  MAP_COLOURS = { low: [196, 194, 188], house: [142, 136, 130], street: '#fbfaf5', road: '#fbfaf5' };

let square = null;
const build = world => {
  square = standCitySquare({
    ...{ world, plan, houses, beyond, uniforms, material, strewn, isStand: isOnFoot, stands: [redSteps, stairs] },
    things: [...fittings, ...things, ...tall],
    screens: { rows: screens, words, lines },
    ...{ steam: { rows: steam, wind: [-0.35, 0.5] }, flags, flocks, sirens: SIRENS },
    horizon: { grid: GRID, own: OWN, houses: farHouses, water, parks, city: [island] },
    quarter: { air: AIR, ...GROUND, shade: { houses: [...houses, ...beyond, ...farHouses] }, isSolid: false },
    streets: { traffic: TRAFFIC, walkers: { ways, sights, blocks, count: 640, seats: staying(world.ground) }, people: PEOPLE },
    words: { houses: 'Raising the towers' },
    onPeopled: async ({ signs, glassUniforms }) => signs.setCast(await castScreens(world, glassUniforms)),
  });
};

window.world = await createWorld({
  tells: true,
  ...{ name: 'Times Square', seed: 7, places, views, build },
  onFrame: dt => square?.update(dt),
  start: { x: views[0].eye[0], z: views[0].eye[2], look: [views[0].look[0], views[0].look[2]] },
  roads: STREETS.map(({ name, width, line }) => ({ name, width, line: readMapLine(line) })),
  land: given => createLaidLand({ ...given, ...ground, uniforms, material }),
  houses: () => ({ homes }),
  names: { streets: STREETS.map(({ name, line }) => ({ name, line: readMapLine(line) })) },
  map: { colours: MAP_COLOURS, credits: [...CREDITS] },
  sky: { hour: views[0].hour, dayMinutes: 48, sees: 7500, palette: SKY },
  sound: { surfaceAt: () => 'stone', also: sound => square?.sound(sound) },
  workers: { script: new URL('./worker.js', import.meta.url) },
  context: { far: 9000 },
  ...{ trees: false, people: false, lamps: false },
});
