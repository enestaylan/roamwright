/**
 * New York today: Times Square, from 42nd to 47th Street. The place is data (`map.js` from the open map, `towers.js`, `ground.js`, `place.js`); all
 * that is built of it is the engine's.
 * @module
 */
import { createWorld } from 'roamwright';
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { orderCityHouses } from 'roamwright/geometry/towns/city-house-jobs.js';
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';
import { RENDER_LAYERS } from 'roamwright/rendering/gpu/context.js';
import { cityGlassUniforms, createCityGlass } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { createCityQuarterView } from 'roamwright/rendering/towns/city-quarter-view.js';
import { createWetStreetMirror } from 'roamwright/rendering/towns/city-wet-mirror.js';
import { lightStreets } from 'roamwright/rendering/towns/street-light-map.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';
import { createLitScreens } from 'roamwright/rendering/light/lit-screens.js';
import { BARE_PAGE } from 'roamwright/rendering/world/world-parts.js';
import { signalPosts } from 'roamwright/geometry/towns/street-fittings.js';
import { placeThings } from 'roamwright/geometry/towns/quarter-things.js';
import { awakeAt } from 'roamwright/rendering/towns/city-glass.js';
import { createCityAir } from 'roamwright/rendering/towns/city-air.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { isOnFoot, plan } from './streets.js';
import { things } from './crowd.js';
import { fittings, ground, redSteps } from './ground.js';
import { CREDITS, STREETS } from './map.js';
import { castScreens } from './actors.js';
import { bringLife } from './life.js';
import { places, views } from './place.js';
import { lines, screens, words } from './signs.js';
import { beyond, homes, houses } from './towers.js';

const uniforms = cityUniforms(),
  glassUniforms = cityGlassUniforms(uniforms, null),
  solid = createCityMaterial(uniforms),
  MAP_COLOURS = { low: [196, 194, 188], house: [142, 136, 130], street: '#fbfaf5', road: '#fbfaf5' };

const LATE = 0.42; // of its rooms at least are lit all night: nobody sleeps here
function awake(hour, out) {
  awakeAt(hour, out);
  if (hour > 17 || hour < 6) out.forEach((share, i) => (out[i] = Math.max(share, LATE)));
  return out;
}

let frame = () => {};
function build(world) {
  const { worldGroup: group, renderer, scene, camera, workers, seed } = world,
    mirror = createWetStreetMirror({ renderer, scene, camera, uniforms, bounds: { x0: -150, x1: 130, back: -240, edge: 250 } }),
    posts = signalPosts(plan, { heightAt: world.ground, seed, isStand: isOnFoot }),
    stands = placeThings([...fittings, ...things, ...posts], { heightAt: world.ground, random: mulberry32(seed) }),
    quarter = { ...{ houses, landmarks: [], fittings: stands }, pieces: stands.pieces },
    view = createCityQuarterView({
      ...{ group, quarter, uniforms, glassUniforms, beyond, makeHouse: orderCityHouses(workers) },
      Batch: createPieceBatch({ renderer, camera }),
    }),
    air = createCityAir({ sky: world.sky, uniforms: glassUniforms, awake }),
    [walls, panes] = [new CityFaces(), new CityFaces()];
  lightStreets(uniforms, { items: fittings, houses });
  camera.layers.enable(RENDER_LAYERS.unmirrored);
  redSteps.build(walls, panes);
  const signs = createLitScreens(screens, { words, lines, renderer, uniforms, faces: walls });
  group.add(signs.mesh, cityMesh(walls, solid), cityMesh(panes, createCityGlass(glassUniforms)));
  addHouses(world.spaces, redSteps.solids, { room: 0.2 });
  let count = 0,
    live = null;
  bringLife({ world, uniforms, glassUniforms, houses, posts }).then(async update => {
    live = update;
    signs.setCast(await castScreens(world, glassUniforms));
  });
  frame = dt => {
    air.update();
    const { day } = world.sky.env;
    signs.update(performance.now() / 1000, day);
    // by night the worn plates and the asphalt mirror the screens
    uniforms.uPolish.value = 0.5 * (1 - day);
    mirror.draw(0, camera.position.y < 40 && (day < 0.9 || uniforms.uWet.value > 0.05), count++);
    const isPeopled = !!live?.(dt);
    world.canvas.dataset.settled = String(view.update(camera.position) && isPeopled);
  };
}

window.world = await createWorld({
  ...BARE_PAGE,
  ...{ name: 'Times Square', seed: 7, places, views, build },
  onFrame: dt => frame(dt),
  start: { x: views[0].eye[0], z: views[0].eye[2], look: [views[0].look[0], views[0].look[2]] },
  roads: STREETS.map(({ name, width, line }) => ({ name, width, line: readMapLine(line) })),
  land: given => createLaidLand({ ...given, ...ground, uniforms, material: solid }),
  houses: () => ({ homes }),
  map: { colours: MAP_COLOURS, credits: [...CREDITS] },
  sky: { hour: views[0].hour, dayMinutes: 48 },
  workers: { script: new URL('./worker.js', import.meta.url) },
  context: { far: 3600 },
  ...{ trees: false, people: false, lamps: false },
});
