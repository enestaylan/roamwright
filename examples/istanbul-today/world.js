/**
 * Istanbul today: the square round the Galata Tower, its streets and stairs, and what one sees from up there over the Golden Horn. The place is
 * data (`town.js`, `streets.js`, `far.js`, `place.js`); all that is built of it is the engine's.
 * @module
 */
import { Color } from 'three';
import { BARE_PAGE, createWorld } from 'roamwright';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { orderCityHouses } from 'roamwright/geometry/towns/city-house-jobs.js';
import { buildGarland, garlandGlows } from 'roamwright/geometry/towns/street-garlands.js';
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildFarShore } from 'roamwright/geometry/towns/far-shore.js';
import { buildFerryHall } from 'roamwright/geometry/towns/ferry-hall.js';
import { buildRoadBridge } from 'roamwright/geometry/towns/landmark-road-bridge.js';
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';
import { RENDER_LAYERS } from 'roamwright/rendering/gpu/context.js';
import { perspectivePointScale } from 'roamwright/rendering/gpu/viewport.js';
import { createLightPoints } from 'roamwright/rendering/light/light-points.js';
import { createCityAir } from 'roamwright/rendering/towns/city-air.js';
import { createCityWater } from 'roamwright/rendering/towns/city-water.js';
import { cityGlassUniforms, createCityGlass } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { createCityQuarterView } from 'roamwright/rendering/towns/city-quarter-view.js';
import { lightStreets } from 'roamwright/rendering/towns/street-light-map.js';
import { createStreetTrees } from 'roamwright/rendering/towns/street-trees.js';
import { laySlopingStreets } from 'roamwright/rendering/towns/street-heights.js';
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';
import { workedHeights } from 'roamwright/geometry/ground/ground-heights.js';
import { buildQuay } from 'roamwright/geometry/towns/city-embankment.js';
import { createGalataGround } from '../galata-ground/ground.js';
import { createWorldSound } from 'roamwright/runtime/sound/world-sound.js';
import { createWorldMap } from 'roamwright/rendering/maps/world-map.js';
import { CREDITS } from '../galata-ground/map.js';
import { HEAD_TODAY, TOWER } from '../galata-ground/tower.js';
import { FAR, lightsOf, shrinesOf } from './far.js';
import { bringLife } from './life.js';
import { HEAD_WALLS, LEVELS, NEAR, QUAY_LINE, STREETS_BELOW, gradesBelow } from './karakoy.js';
import { SHRINES } from './outlines.js';
import { places, views } from './place.js';
import { BRIDGE, LANDING, bridgeDecks } from './quay.js';
import { soundsOfTown } from './sounds.js';
import { layTown } from './streets.js';
import { garlandsOf } from './square.js';
import { queueRopes, raiseTower, towerFloods } from './tower.js';
import { planTown } from './town.js';

const SEED = 7;
// Where the town talks: the square, its streets, the market by the water, the landing.
const PEOPLED = [[0, -26], [-40, -48], [31, 0], [-30, 5], [24, 30], [-40, 408], [60, 420], [104, 440], [70, 390]].map(([x, z]) => ({ x, z })); // prettier-ignore

// The ground both Galatas share, levelled by the water as it is today, with the streets there.
const shared = createGalataGround(),
  hill = {
    ...shared,
    heightAt: workedHeights({ heightAt: shared.heightAt, grades: gradesBelow(shared.shoreAt) }),
    map: { ...shared.map, streets: [...shared.map.streets, ...STREETS_BELOW] },
  },
  uniforms = cityUniforms(),
  glassUniforms = cityGlassUniforms(uniforms, null),
  solid = createCityMaterial(uniforms);
laySlopingStreets(uniforms, { heightAt: hill.heightAt, x: NEAR.x0, z: NEAR.z0, width: NEAR.x1 - NEAR.x0, depth: NEAR.z1 - NEAR.z0 });

// The bridge over the Golden Horn, its rooms under the roadway and its anglers.
function raiseBridge(group) {
  const { walls, glass } = buildRoadBridge(BRIDGE.spec, { ...BRIDGE.form, level: 0 });
  group.add(cityMesh(walls, solid), cityMesh(glass, createCityGlass(glassUniforms)));
}

// The quay's wall, with the posts and tyres its boats lie at, and the hall of the ferries before it; what one can walk on there is given back.
function raiseQuay(group) {
  const [faces, glass] = [new CityFaces(), new CityFaces()],
    { decks } = buildFerryHall(faces, glass, LANDING.at, LANDING.form, { gap: LANDING.gap });
  buildQuay(faces, QUAY_LINE, { level: -LEVELS.quay, y: LEVELS.quay, railed: false, bollards: 9, tyres: 4.5 });
  // the walls at the bridge's head, a little out from the ground's own
  for (const { line, open } of HEAD_WALLS)
    buildQuay(faces, line, { level: LEVELS.quay - LEVELS.bridge - 0.15, y: LEVELS.bridge + 0.15, moored: false, open });
  group.add(cityMesh(faces, solid), cityMesh(glass, createCityGlass(glassUniforms)));
  return decks;
}

// The lights of the far shores, the roads' whiter than the houses'.
function lightShores(group) {
  const pointScale = { value: 900 };
  for (const { isRoad, ...points } of lightsOf(hill.heightAt)) {
    const color = isRoad ? new Color(1, 0.8, 0.52) : new Color(1, 0.62, 0.3);
    group.add(createLightPoints({ ...points, color, pointScale, intensity: uniforms.uNight, emitterDiameter: 1.1, haloDiameter: isRoad ? 13 : 8, minPixels: 2.4 })); // prettier-ignore
  }
  return ({ canvas, camera }) => (pointScale.value = perspectivePointScale(canvas.height, camera.fov));
}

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
  live = null, // who is about
  frame = () => {};

// The land, and the town planned on it, for the map shows both.
async function layLand(given) {
  const land = await createLaidLand({ ...given, ...layTown(hill), uniforms, material: solid, bound: 1200 });
  quarter = planTown({ ...hill, heightAt: land.groundAt });
  return land;
}

async function build(world) {
  const { worldGroup: group, renderer, scene, camera, workers, seed } = world,
    view = createCityQuarterView({
      ...{ group, quarter, uniforms, glassUniforms, makeHouse: orderCityHouses(workers) },
      Batch: createPieceBatch({ renderer, camera }),
    }),
    air = createCityAir({ sky: world.sky, uniforms: glassUniforms }),
    // the Golden Horn and the strait, on to the horizon
    water = createCityWater({
      ...{ renderer, scene, camera, group, isWater: (x, z) => hill.shoreAt(x, z) < 0, cell: 96, wakes: 4 },
      rect: { x0: -5376, z0: -3072, x1: 5376, z1: 8064 },
      reach: { near: 130, over: 70 },
      matchTarget: () => world.picture?.post.sceneRT ?? null,
    }),
    far = cityMesh(
      buildFarShore({ things: [...FAR, ...shrinesOf(SHRINES, readMapLine)], heightAt: (x, z) => Math.max(0, hill.heightAt(x, z)), seed }),
      solid,
    );
  camera.layers.enable(RENDER_LAYERS.unmirrored);
  far.castShadow = false;
  group.add(far);
  raiseBridge(group);
  world.spaces.decks.push(...raiseQuay(group), ...bridgeDecks());
  const scaleLights = lightShores(group);
  const lines = garlandsOf({ streets: hill.map.streets, isHouse: (x, z) => quarter.houseAt(x, z) >= 0, heightAt: hill.heightAt }),
    strung = new CityFaces();
  for (const line of [...lines, ...queueRopes(hill.heightAt)]) buildGarland(strung, line);
  const { walls, glass, lit } = raiseTower(hill.heightAt),
    washed = createCityMaterial(uniforms, { floods: towerFloods(hill.heightAt) });
  group.add(cityMesh(walls, washed), cityMesh(glass, createCityGlass(glassUniforms)), cityMesh(strung, solid));
  const trees = createStreetTrees({ trees: quarter.fittings.trees, group, uniforms, seed });
  lightStreets(uniforms, {
    items: quarter.fittings.items,
    houses: quarter.houses,
    more: [...lit, ...lines.flatMap(line => garlandGlows(line, hill.heightAt))],
  });
  addHouses(world.spaces, [
    ...quarter.houses.map(({ footprint, y, height }) => ({ points: footprint, y0: y - 6, y1: y + height })),
    { points: roundOutline(TOWER.x, TOWER.z, TOWER.radius), y0: TOWER.foot - 4, y1: TOWER.foot + HEAD_TODAY.cone },
  ]);
  live = bringLife({
    world,
    uniforms,
    glassUniforms,
    water,
    pool: workers,
    streets: hill.map.streets,
    fittings: quarter.fittings,
    houseAt: quarter.houseAt,
    seed,
  });
  let seconds = 0;
  frame = dt => {
    seconds += dt;
    air.update();
    water.light(air.water);
    water.draw(seconds);
    scaleLights(world);
    trees.update(camera.position);
    const [stands, isAbout] = [view.update(camera.position), live.update(seconds, dt)];
    world.canvas.dataset.settled = String(stands && isAbout);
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
  ...BARE_PAGE,
  // the picture is the whole page: names stand on the map alone
  ...{ houses: false, trees: false, people: false, lamps: false, names: false },
});
window.world = world;
