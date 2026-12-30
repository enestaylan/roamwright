/**
 * Istanbul today: the square round the Galata Tower, its streets and stairs, and what one sees from up there over the Golden Horn. The place is
 * data (`town.js`, `streets.js`, `far.js`, `place.js`); all that is built of it is the engine's.
 * @module
 */
import { Vector2, Vector3 } from 'three';
import { createWorld } from 'roamwright';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { orderCityHouses, orderStreetThings, orderPlainHouses } from 'roamwright/geometry/towns/city-house-jobs.js';
import { buildGarland, garlandGlows } from 'roamwright/geometry/towns/street-garlands.js';
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildFarShore } from 'roamwright/geometry/towns/far-shore.js';
import { bridgeGlows, buildRoadBridge } from 'roamwright/geometry/towns/landmark-road-bridge.js';
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';
import { ANY_WORLD, putUnderLamps } from 'roamwright/rendering/light/lamp-light.js';
import { floodsRound } from 'roamwright/rendering/light/flood-light.js';
import { RENDER_LAYERS } from 'roamwright/rendering/gpu/context.js';
import { createCityAir } from 'roamwright/rendering/towns/city-air.js';
import { createCityWater } from 'roamwright/rendering/towns/city-water.js';
import { cityGlassUniforms, createCityGlass } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { createCityQuarterView } from 'roamwright/rendering/towns/city-quarter-view.js';
import { createQuayside } from 'roamwright/rendering/towns/quayside.js';
import { createShoreLights } from 'roamwright/rendering/towns/shore-lights.js';
import { lightStreets } from 'roamwright/rendering/towns/street-light-map.js';
import { createPlantBeds } from 'roamwright/rendering/plants/plant-beds.js';
import { createSmallPlants } from 'roamwright/rendering/plants/plant-material.js';
import { orderStreetTrees } from 'roamwright/geometry/plants/street-tree-kinds.js';
import { createStreetTrees } from 'roamwright/rendering/towns/street-trees.js';
import { laySlopingStreets } from 'roamwright/rendering/towns/street-heights.js';
import { dressStreetLife } from 'roamwright/rendering/towns/street-life.js';
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { standingHouse } from 'roamwright/geometry/towns/city-solids.js';
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';
import { createWorldSound } from 'roamwright/runtime/sound/world-sound.js';
import { createWorldMap } from 'roamwright/rendering/maps/world-map.js';
import { CREDITS } from '../galata-ground/map.js';
import { HEAD_TODAY, TOWER } from '../galata-ground/tower.js';
import { FAR, FLOODLIT, lightsOf, shrinesOf } from './far.js';
import { buildGarden, planting } from './garden.js';
import { bringLife, WHO } from './life.js';
import { HEAD_WALLS, LEVELS, NEAR, QUAY_LINE } from './karakoy.js';
import { hill, landOptions } from './land.js';
import { SHRINES } from './outlines.js';
import { NAMED, places, views } from './place.js';
import { BRIDGE, LANDING, bridgeDecks, cookGlows, quayGarlands, roadwayAt } from './quay.js';
import { soundsOfTown } from './sounds.js';
import { garlandsOf } from './square.js';
import { queueRopes, raiseTower, towerFloods } from './tower.js';
import { planTown } from './town.js';

const SEED = 7,
  WIND = new Vector3(0.9, 0, 0.5); // off the strait, light
// Where the town talks: the square, its streets, the market by the water, the landing.
const PEOPLED = [[0, -26], [-40, -48], [31, 0], [-30, 5], [24, 30], [-40, 408], [60, 420], [104, 440], [70, 390]].map(([x, z]) => ({ x, z })); // prettier-ignore

const uniforms = cityUniforms(),
  glassUniforms = cityGlassUniforms(uniforms, null),
  solid = createCityMaterial(uniforms);
// how high the streets lie, down to the water and over the bridge, for the light and the wet on them
laySlopingStreets(uniforms, {
  heightAt: (x, z) => roadwayAt(x, z) ?? (z < NEAR.z1 ? hill.heightAt(x, z) : 0),
  ...{ x: NEAR.x0, z: NEAR.z0, width: NEAR.x1 - NEAR.x0, depth: 1088 },
});

// The bridge over the Golden Horn, its rooms under the roadway and its anglers.
function raiseBridge(group) {
  const { walls, glass } = buildRoadBridge(BRIDGE.spec, { ...BRIDGE.form, level: 0 });
  group.add(cityMesh(walls, solid), cityMesh(glass, createCityGlass(glassUniforms)));
}

// The walls at the bridge's head, a little out from the ground's own.
const QUAYSIDE = {
  quay: { line: QUAY_LINE, y: LEVELS.quay, tyres: 4.5 },
  landing: LANDING,
  walls: HEAD_WALLS.map(wall => ({ ...wall, y: LEVELS.bridge + 0.15, foot: LEVELS.quay })),
};

// A hill of stone: the map has no green but the garden's.
const MAP_COLOURS = { low: [196, 188, 170], high: [176, 166, 146], road: '#f4efe2', street: '#f4efe2' };

// The small map and the whole one: the houses as they stand, and whose numbers these are.
const drawMap = given =>
  createWorldMap({
    ...given,
    land: {
      ...given.land,
      ...{ middle: TOWER, reach: 110, streets: hill.map.streets.map(({ line, width = 5, name }) => ({ line, width, name })) },
      houses: quarter.houses.map(({ footprint }) => ({ outline: footprint })),
    },
    colours: MAP_COLOURS,
    credits: CREDITS,
  });

let quarter = null,
  plain = [], // its houses' plainest forms, once the workers have made them
  grown = null, // and its trees
  dressed = null, // what the people wear, once a worker has painted it
  live = null, // who is about
  frame = () => {};

// The land, and the town planned on it, for the map shows both.
async function layLand(given) {
  const land = await createLaidLand({ ...given, ...landOptions(), uniforms, material: solid, bound: 1200, builders: given.workers });
  quarter = planTown({ ...hill, heightAt: land.groundAt });
  plain = orderPlainHouses(given.workers, quarter.houses);
  dressed = dressStreetLife(given.workers, WHO);
  grown = orderStreetTrees(given.workers, { species: quarter.fittings.trees.map(({ species }) => species), seed: SEED });
  return land;
}

async function build(world) {
  const { worldGroup: group, renderer, scene, camera, workers, seed } = world,
    view = createCityQuarterView({
      ...{
        camera,
        group,
        quarter,
        uniforms,
        glassUniforms,
        makeHouse: orderCityHouses(workers),
        makeThings: orderStreetThings(workers),
        plain: await plain,
      },
      Batch: createPieceBatch({ renderer, camera }),
    }),
    air = createCityAir({ sky: world.sky, uniforms: glassUniforms, late: 0.42 }), // the quarter goes to bed late
    // the Golden Horn and the strait, on to the horizon
    water = createCityWater({
      ...{ renderer, scene, camera, group, isWater: (x, z) => hill.shoreAt(x, z) < 0, cell: 96, wakes: 4 },
      rect: { x0: -5376, z0: -3072, x1: 5376, z1: 8064 },
      reach: { near: 130, over: 70 },
      matchTarget: () => world.picture?.post.sceneRT ?? null,
    }),
    overSea = (x, z) => Math.max(0, hill.heightAt(x, z)),
    farOf = (things, stuff) => cityMesh(buildFarShore({ things, heightAt: overSea, seed }), stuff),
    far = [
      farOf([...FAR.filter(thing => !FLOODLIT.includes(thing)), ...shrinesOf(SHRINES, readMapLine)], solid),
      farOf(FLOODLIT, createCityMaterial(uniforms, { floods: floodsRound(FLOODLIT, { heightAt: overSea }) })),
    ];
  camera.layers.enable(RENDER_LAYERS.unmirrored);
  for (const mesh of far) mesh.castShadow = false;
  group.add(...far);
  raiseBridge(group);
  const { decks } = createQuayside({ group, material: solid, glass: createCityGlass(glassUniforms), ...QUAYSIDE }),
    shores = createShoreLights({ group, uniforms, rows: lightsOf(hill.heightAt) });
  world.readyBefore.add(view.readyBefore);
  world.spaces.decks.push(...decks, ...bridgeDecks());
  const lines = [
      ...garlandsOf({ streets: hill.map.streets, isHouse: (x, z) => quarter.houseAt(x, z) >= 0, heightAt: hill.heightAt }),
      ...quayGarlands,
    ],
    strung = new CityFaces();
  for (const line of [...lines, ...queueRopes(hill.heightAt)]) buildGarland(strung, line);
  const { walls, glass, lit } = raiseTower(hill.heightAt),
    washed = createCityMaterial(uniforms, { floods: towerFloods(hill.heightAt) });
  group.add(cityMesh(walls, washed), cityMesh(glass, createCityGlass(glassUniforms)), cityMesh(strung, solid));
  const garden = buildGarden(hill.heightAt),
    sway = { uTime: { value: 0 }, uWind: { value: WIND }, uWindAxis: { value: new Vector2(WIND.x, WIND.z).normalize() } };
  group.add(cityMesh(garden.walls, solid));
  // the beds, by night under the lamps of the square
  const { uNight, uLampMap, uLampRect, uLampColour } = uniforms,
    { shrubBatchMaterial: leafy } = createSmallPlants({ seed, ...sway }),
    material = batch => putUnderLamps(leafy(batch), { uNight, uLampMap, uLampRect, uLampColour }, ANY_WORLD);
  createPlantBeds({ material, seed }).standRows(group, planting(hill.heightAt));
  const trees = createStreetTrees({ trees: quarter.fittings.trees, group, uniforms, models: await grown });
  world.followLevel({ houses: true }, ({ reach }) => {
    view.setReach(reach);
    trees.setReach(reach);
  });
  lightStreets(uniforms, {
    items: quarter.fittings.items,
    houses: quarter.houses,
    more: [...lit, ...bridgeGlows(BRIDGE.spec, BRIDGE.form), ...cookGlows, ...lines.flatMap(line => garlandGlows(line, hill.heightAt))],
  });
  addHouses(world.spaces, [
    ...quarter.houses.map(house => standingHouse(house)),
    ...garden.solids,
    { points: roundOutline(TOWER.x, TOWER.z, TOWER.radius), y0: TOWER.foot - 4, y1: TOWER.foot + HEAD_TODAY.cone },
  ]);
  live = bringLife({
    world,
    uniforms,
    glassUniforms,
    water,
    pool: workers,
    dressed,
    streets: hill.map.streets,
    houses: quarter.houses,
    fittings: quarter.fittings,
    houseAt: quarter.houseAt,
    seed,
  });
  let seconds = 0;
  frame = dt => {
    seconds += dt;
    sway.uTime.value = seconds;
    air.update();
    water.light(air.water);
    water.draw(seconds);
    shores.update(world.canvas, camera);
    trees.update(camera.position);
    const [stands, isAbout] = [view.update(camera.position), live.update(seconds, dt)];
    world.tellRaised({ 'Raising the houses': stands ? 1 : view.raised(), 'Calling the people': isAbout ? 1 : live.raised() });
  };
}
const world = await createWorld({
  ...{ name: 'Istanbul today', seed: SEED, places, build },
  onFrame: dt => frame(dt),
  views,
  map: drawMap,
  land: layLand,
  sound: given => {
    const heard = soundsOfTown({ heightAt: given.groundAt, life: () => live });
    return createWorldSound({ ...given, homes: PEOPLED, surfaceAt: () => 'stone', also: sound => heard.play(sound, given.air.time * 24) });
  },
  sky: { hour: 16.6, dayMinutes: 48 },
  workers: { script: new URL('./worker.js', import.meta.url) },
  context: { far: 9000 },
  tells: true,
  names: { streets: hill.map.streets.filter(({ name }) => NAMED.test(name)), most: 9 },
  ...{ houses: false, trees: false, people: false, lamps: false },
});
window.world = world;
