/**
 * New York today: Times Square, from 42nd to 47th Street. The place is data (`map.js` from the open map, `towers.js`, `ground.js`, `place.js`); all
 * that is built of it is the engine's.
 * @module
 */
import { createWorld } from 'roamwright';
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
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
import { createTownAir } from './air.js';
import { fittings, ground, redSteps } from './ground.js';
import { CREDITS, STREETS } from './map.js';
import { places, views } from './place.js';
import { lines, screens, words } from './signs.js';
import { beyond, homes, houses } from './towers.js';

const uniforms = cityUniforms(),
  glassUniforms = cityGlassUniforms(uniforms, null),
  solid = createCityMaterial(uniforms),
  MAP_COLOURS = { low: [196, 194, 188], house: [142, 136, 130], street: '#fbfaf5', road: '#fbfaf5' };

let frame = () => {};
function build(world) {
  const { worldGroup: group, renderer, scene, camera, workers, seed } = world,
    mirror = createWetStreetMirror({ renderer, scene, camera, uniforms, bounds: { x0: -150, x1: 130, back: -240, edge: 250 } }),
    quarter = {
      ...{ houses, landmarks: [], fittings: { items: fittings } },
      pieces: fittings.map(({ x, z }, of) => ({ kind: 'fittings', of, x, z })),
    },
    view = createCityQuarterView({
      ...{ group, quarter, uniforms, glassUniforms, beyond, makeHouse: orderCityHouses(workers) },
      Batch: createPieceBatch({ renderer, camera }),
    }),
    tellAir = createTownAir({ uniforms, glassUniforms, noise: createNoise(seed) }),
    [walls, panes] = [new CityFaces(), new CityFaces()];
  lightStreets(uniforms, { items: fittings, houses });
  camera.layers.enable(RENDER_LAYERS.unmirrored);
  redSteps.build(walls, panes);
  const signs = createLitScreens(screens, { words, lines, renderer, uniforms, faces: walls });
  group.add(signs.mesh, cityMesh(walls, solid), cityMesh(panes, createCityGlass(glassUniforms)));
  addHouses(world.spaces, redSteps.solids, { room: 0.2 });
  let count = 0;
  frame = () => {
    tellAir(world.sky);
    const { day } = world.sky.env;
    signs.update(performance.now() / 1000, day);
    // by night the worn plates and the asphalt mirror the screens
    uniforms.uPolish.value = 0.5 * (1 - day);
    mirror.draw(0, camera.position.y < 40 && (day < 0.9 || uniforms.uWet.value > 0.05), count++);
    world.canvas.dataset.settled = String(view.update(camera.position));
  };
}

window.world = await createWorld({
  ...BARE_PAGE,
  ...{ name: 'Times Square', seed: 7, places, views, build },
  onFrame: () => frame(),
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
