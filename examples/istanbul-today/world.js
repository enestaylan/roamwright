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
import { buildRoadBridge } from 'roamwright/geometry/towns/landmark-road-bridge.js';
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';
import { RENDER_LAYERS } from 'roamwright/rendering/gpu/context.js';
import { perspectivePointScale } from 'roamwright/rendering/gpu/viewport.js';
import { createLightPoints } from 'roamwright/rendering/light/light-points.js';
import { cityGlassUniforms, createCityGlass } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { createCityQuarterView } from 'roamwright/rendering/towns/city-quarter-view.js';
import { paintStreetPeople } from 'roamwright/rendering/towns/street-people.js';
import { lightStreets } from 'roamwright/rendering/towns/street-light-map.js';
import { createStreetTrees } from 'roamwright/rendering/towns/street-trees.js';
import { laySlopingStreets } from 'roamwright/rendering/towns/street-heights.js';
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createGalataGround } from '../galata-ground/ground.js';
import { createWorldMap } from 'roamwright/rendering/maps/world-map.js';
import { BRIDGES, CREDITS } from '../galata-ground/map.js';
import { HEAD_TODAY, TOWER } from '../galata-ground/tower.js';
import { createTownAir } from './air.js';
import { FAR, lightsOf, shrinesOf } from './far.js';
import { bringLife } from './life.js';
import { SHRINES } from './outlines.js';
import { places, views } from './place.js';
import { REACH, layTown } from './streets.js';
import { garlandsOf } from './square.js';
import { queueRopes, raiseTower, towerFloods } from './tower.js';
import { planTown } from './town.js';

const SEED = 7,
  ROADWAY = 6.5; // metres of the bridge's roadway over the water

const hill = createGalataGround(),
  uniforms = cityUniforms(),
  glassUniforms = cityGlassUniforms(uniforms, null),
  solid = createCityMaterial(uniforms);
laySlopingStreets(uniforms, { heightAt: hill.heightAt, x: -REACH.town / 2, z: -REACH.town / 2, width: REACH.town, depth: REACH.town });

// The bridge over the Golden Horn, its rooms under the roadway and its anglers.
function raiseBridge(group) {
  const [[x0, z0], [x1, z1]] = readMapLine(BRIDGES.galata.line),
    { walls, glass } = buildRoadBridge(
      {
        ...{ x: (x0 + x1) / 2, y: ROADWAY, z: (z0 + z1) / 2, yaw: -Math.atan2(z1 - z0, x1 - x0) },
        size: [Math.hypot(x1 - x0, z1 - z0), BRIDGES.galata.width],
      },
      { trams: true, rooms: true, opens: 60, rods: 130, level: 0 },
    );
  group.add(cityMesh(walls, solid), cityMesh(glass, createCityGlass(glassUniforms)));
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
  frame = () => {};

// The land, and the town planned on it, for the map shows both.
async function layLand(given) {
  const land = await createLaidLand({ ...given, ...layTown(hill), uniforms, material: solid, bound: 1200 });
  quarter = planTown({ ...hill, heightAt: land.groundAt });
  return land;
}

async function build(world) {
  const { worldGroup: group, renderer, camera, workers, seed } = world,
    view = createCityQuarterView({
      ...{ group, quarter, uniforms, glassUniforms, makeHouse: orderCityHouses(workers) },
      Batch: createPieceBatch({ renderer, camera }),
    }),
    tellAir = createTownAir({ uniforms, glassUniforms, noise: createNoise(seed) }),
    far = cityMesh(
      buildFarShore({ things: [...FAR, ...shrinesOf(SHRINES, readMapLine)], heightAt: (x, z) => Math.max(0, hill.heightAt(x, z)), seed }),
      solid,
    );
  camera.layers.enable(RENDER_LAYERS.unmirrored);
  far.castShadow = false;
  group.add(far);
  raiseBridge(group);
  const scaleLights = lightShores(group);
  const lines = garlandsOf({ streets: hill.map.streets, isHouse: (x, z) => quarter.houseAt(x, z) >= 0, heightAt: hill.heightAt }),
    strung = new CityFaces();
  for (const line of [...lines, ...queueRopes(hill.heightAt)]) buildGarland(strung, line);
  const { walls, glass, lit } = raiseTower(hill.heightAt),
    washed = createCityMaterial(uniforms, { floods: towerFloods(hill.heightAt) });
  group.add(cityMesh(walls, washed), cityMesh(glass, createCityGlass(glassUniforms)), cityMesh(strung, solid));
  world.followLevel({ houses: true }, ({ reach }) => view.setReach(reach));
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
  let live = null;
  paintStreetPeople(workers).then(
    () => (live = bringLife({ world, uniforms, pool: workers, streets: hill.map.streets, houseAt: quarter.houseAt, seed })),
  );
  let seconds = 0;
  frame = dt => {
    seconds += dt;
    tellAir(world.sky);
    scaleLights(world);
    const stands = view.update(camera.position);
    world.tellRaised({ 'Raising the houses': stands ? 1 : view.raised(), 'Calling the people': live ? 1 : 0 });
    trees.update(camera.position);
    live?.(seconds, dt);
  };
}
const world = await createWorld({
  ...{ name: 'Istanbul today', seed: SEED, places, build },
  onFrame: dt => frame(dt),
  views,
  map: drawMap,
  land: layLand,
  sky: { hour: 16.6, dayMinutes: 48 },
  workers: { script: new URL('./worker.js', import.meta.url) },
  context: { far: 9000 },
  ...BARE_PAGE,
  ...{ houses: false, trees: false, people: false, lamps: false },
});
window.world = world;
