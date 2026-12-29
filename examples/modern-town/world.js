/**
 * A town of today by a river, from a late afternoon into its evening. The place is data (`place.js`), its own vehicle and its own people too
 * (`kinds.js`, `peoples.js`); all that is built of it is the engine's.
 * @module
 */
import { createWorld } from 'roamwright';
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { skylineHouses } from 'roamwright/geometry/towns/city-skyline.js';
import { quarterLand } from 'roamwright/geometry/towns/quarter-land.js';
import { createCityFerry } from 'roamwright/rendering/towns/city-ferry.js';
import { GLOW_OVER_TOWN } from 'roamwright/rendering/towns/city-air.js';
import { roundStops } from 'roamwright/motion/towns/street-rounds.js';
import { awakeAt } from 'roamwright/rendering/towns/city-glass.js';
import { standCityQuarter } from 'roamwright/rendering/towns/city-in-world.js';
import { createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { createCityRiver } from 'roamwright/rendering/towns/city-river.js';
import { fillCityStreets } from 'roamwright/rendering/vehicles/city-streets.js';
import { metWith } from './peoples.js';
import { FERRY, RIVER, SEED, STAIRS, landmarks, places, views } from './place.js';
import './kinds.js';

const quarter = planQuarter({ seed: SEED, landmarks, stands: roundStops }),
  beyond = skylineHouses({ seed: SEED, bounds: quarterLand({ quarter }).bounds, wide: RIVER.wide }),
  land = quarterLand({ quarter, river: RIVER, beyond }),
  bridge = quarter.landmarks.at(-1),
  asked = new URL(location.href).searchParams; // `?meet=weavers`: some of the town's own people among the others

let frame = () => {};

// of an evening many are at home and still up, and few at work
const AWAKE = [1.25, 0.65],
  wideAwake = (hour, out) => awakeAt(hour, out).forEach((share, i) => (out[i] = share * AWAKE[i]));

// The river before the quay, and the ferry that crosses it.
function letRiverRun(world, uniforms) {
  const { renderer, scene, camera, worldGroup: group } = world,
    half = bridge.size[1] / 2 + 1,
    river = createCityRiver({
      ...{ renderer, scene, camera, group, ...RIVER },
      material: createCityMaterial(uniforms),
      bounds: land.bounds,
      gaps: [[bridge.x - half, bridge.x + half]],
      stairs: STAIRS,
      fended: [[FERRY - 24, FERRY + 24]],
      matchTarget: () => world.picture?.post.sceneRT ?? null, // (of one kind, so that the card builds each program once)
    }),
    ferry = createCityFerry({ group, uniforms, x: FERRY, river });
  return (dt, seconds, water) => {
    ferry.update(dt, seconds);
    river.light(water);
    river.draw(seconds);
  };
}

// What drives and who walks: made on the workers, and brought in once the town has been seen.
const fillStreets = (world, city) =>
  fillCityStreets({
    ...{ world, city, quarter },
    traffic: { count: 84 },
    people: {
      ...{ count: 640, city: 'american', season: 'cool', people: metWith(asked.get('meet')), away: 0.12, umbrellas: 0.9 },
      getRain: () => world.sky.env.rain,
    },
  });

function build(world) {
  const city = standCityQuarter({
      world,
      quarter,
      beyond,
      air: { awake: wideAwake, light: { lampColour: [9.5, 7, 4.5], spill: 1, gleam: 3, rooms: 2.4 } },
    }),
    runRiver = letRiverRun(world, city.uniforms);
  let streets = null,
    seconds = 0;
  frame = dt => {
    seconds += dt;
    const stands = city.update();
    runRiver(dt, seconds, city.air.water);
    const isFilled = streets?.update(dt) ?? false;
    streets ??= fillStreets(world, city);
    world.tellRaised({ 'Raising the houses': stands ? 1 : city.raised(), 'Calling the people': isFilled ? 1 : streets.raised() });
  };
}

let isRaining = false;
function turnRain() {
  isRaining = !isRaining;
  world.sky.holdRain(isRaining ? 1 : null);
}

const world = (window.world = await createWorld({
  tells: true,
  ...{ name: 'A town', seed: SEED, places, views, build },
  onFrame: dt => frame(dt),
  keys: [['R', 'rain', turnRain]],
  land: () => land,
  sky: { hour: views[0].hour, palette: GLOW_OVER_TOWN, dayMinutes: 48 },
  map: { colours: { low: [203, 198, 186], high: [203, 198, 186], shore: [203, 198, 186], house: [150, 132, 116], street: '#fbfaf5' } },
  workers: { script: new URL('./worker.js', import.meta.url) },
  context: { far: 2600 },
  ...{ houses: false, trees: false, people: false, lamps: false },
}));
