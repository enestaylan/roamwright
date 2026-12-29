/**
 * New York today: Times Square, from 42nd to 47th Street. The place is data (`map.js` from the open map, `towers.js`, `ground.js`, `place.js`); all
 * that is built of it is the engine's.
 * @module
 */
import { createWorld } from 'roamwright';
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { placeThings } from 'roamwright/geometry/towns/quarter-things.js';
import { signalPosts } from 'roamwright/geometry/towns/street-fittings.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { createSteam } from 'roamwright/rendering/effects/steam.js';
import { createLitScreens } from 'roamwright/rendering/light/lit-screens.js';
import { cityGlassUniforms, createCityGlass } from 'roamwright/rendering/towns/city-glass.js';
import { standCityQuarter } from 'roamwright/rendering/towns/city-in-world.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { createCityHorizon } from 'roamwright/rendering/towns/city-horizon.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { fillCityStreets } from 'roamwright/rendering/vehicles/city-streets.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';
import { BARE_PAGE } from 'roamwright/rendering/world/world-parts.js';
import { castScreens } from './actors.js';
import { blocks, characters, sights, staying, steam, things } from './crowd.js';
import { GRID, OWN, farHouses, island, parks, water } from './horizon.js';
import { fittings, ground, redSteps, strewn } from './ground.js';
import { CREDITS, STREETS } from './map.js';
import { places, views } from './place.js';
import { lines, screens, words } from './signs.js';
import { isOnFoot, plan, ways } from './streets.js';
import { beyond, homes, houses } from './towers.js';

const uniforms = cityUniforms(),
  glassUniforms = cityGlassUniforms(uniforms, null),
  solid = createCityMaterial(uniforms),
  LATE = 0.2, // of its rooms at least are lit all night: nobody sleeps here
  LIGHT = { skylight: [1.12, 1.14, 1.22], window: 0.7, opposite: 0.6, clears: 0.9, front: [0.46, 0.44, 0.42] }, // towers whose shaded sides look at the open sky
  POLISH = 0.5, // by night the worn plates and the asphalt mirror the screens
  DAMP = 0.6, // and by day gum, spills and what was hosed show on them
  MIRRORS = { x0: -150, x1: 130, back: -240, edge: 250 },
  WALKING = 640,
  DRIVING = 190,
  MAP_COLOURS = { low: [196, 194, 188], house: [142, 136, 130], street: '#fbfaf5', road: '#fbfaf5' };

let frame = () => {};
function build(world) {
  const { worldGroup: group, renderer, camera, ground: heightAt, seed, sky } = world,
    posts = signalPosts(plan, { heightAt, seed, isStand: isOnFoot }),
    laid = { heightAt, random: mulberry32(seed) },
    large = placeThings([...fittings, ...things, ...posts], laid),
    small = placeThings(strewn, { ...laid, kind: 'small', first: large.pieces.length }),
    items = [...large.items, ...small.items],
    quarter = { plan, houses, landmarks: [], heightAt, pieces: [...large.pieces, ...small.pieces], fittings: { items } },
    city = standCityQuarter({
      ...{ world, quarter, beyond, uniforms, glassUniforms },
      ...{
        air: { late: LATE, light: LIGHT },
        shade: { houses: [...houses, ...beyond, ...farHouses] },
        mirrors: MIRRORS,
        ...{ polish: POLISH, damp: DAMP },
        isSolid: false,
      },
    }),
    [walls, panes] = [new CityFaces(), new CityFaces()];
  redSteps.build(walls, panes);
  const signs = createLitScreens(screens, { words, lines, renderer, uniforms, faces: walls }),
    plumes = createSteam(steam, { uniforms, wind: [-0.35, 0.5] }),
    horizon = createCityHorizon({
      ...{ parent: group, glassUniforms, grid: GRID, own: OWN, houses: farHouses },
      ...{ water, parks, city: [island] },
    });
  group.add(signs.mesh, plumes.mesh, cityMesh(walls, solid), cityMesh(panes, createCityGlass(glassUniforms)));
  addHouses(world.spaces, redSteps.solids, { room: 0.2 });
  const streets = fillCityStreets({
    ...{ world, city, quarter },
    traffic: { count: DRIVING, trams: 0, buses: 0, parks: ({ kind }) => kind === 'street' },
    walkers: { ways, sights, blocks, isStand: isOnFoot, count: WALKING, seats: staying(heightAt) },
    people: { characters, city: 'american', season: 'cold', quarter: 'shops', range: 420, away: 0.08 },
  });
  streets.ready.then(async () => signs.setCast(await castScreens(world, glassUniforms)));
  let seconds = 0;
  frame = dt => {
    seconds += dt;
    signs.update(seconds, sky.env.day);
    plumes.update(seconds, sky.env.day);
    horizon.update(seconds, camera.position.y);
    const stands = city.update(),
      isPeopled = streets.update(dt);
    world.canvas.dataset.settled = String(stands && isPeopled);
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
  sky: { hour: views[0].hour, dayMinutes: 48, sees: 7500, palette: { gndLow: [0.34, 0.31, 0.34] } },
  workers: { script: new URL('./worker.js', import.meta.url) },
  context: { far: 9000 },
  ...{ trees: false, people: false, lamps: false },
});
