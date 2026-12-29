/**
 * The main campus of Bilkent University in Ankara as it stands today. The place is data (`data/`, `place.js`, one file a building in
 * `buildings/`); all that is built of it is the engine's.
 * @module
 */
import { BARE_PAGE, createWorld } from 'roamwright';
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { beginClosedHouses } from 'roamwright/geometry/premises/closed-squares.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { createFlowerBeds } from 'roamwright/rendering/plants/flower-beds.js';
import { createStrewnPaving } from 'roamwright/rendering/land/strewn-paving.js';
import { createWorldMap } from 'roamwright/rendering/maps/world-map.js';
import { standClosedHouses } from 'roamwright/rendering/premises/closed-houses.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { createLineRoad } from 'roamwright/rendering/vehicles/line-road.js';
import { carsInBays, solidsOfCars } from 'roamwright/rendering/vehicles/street-traffic-view.js';
import { createStatue } from 'roamwright/rendering/people/statue.js';
import { lightStreets } from 'roamwright/rendering/towns/street-light-map.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';
import { standWorldPremises } from 'roamwright/rendering/world/world-premises.js';
import { closedPlans } from './bodies.js';
import { BUILDINGS, plans } from './buildings.js';
import { HOUSES } from './data/houses.js';
import { CREDITS, WATERS } from './data/map.js';
import { campusGround } from './ground.js';
import { places, views } from './place.js';
import { plantCampus } from './planting.js';
import { peopleOfCampus } from './life/people.js';
import { BAYS, strewnByRoads, takenAt } from './roads.js';
import { founder } from './statue.js';
import { FLOODS, buildThings, floatingThere, flowersAt, strewnThere } from './things.js';

const ground = campusGround(plans),
  outlines = HOUSES.map(({ line }) => readMapLine(line));

const MAP_COLOURS = { low: [150, 166, 118], high: [186, 182, 140], house: [150, 118, 98], road: '#f7f4ea', street: '#fffdf6' };
const drawMap = given =>
  createWorldMap({
    ...given,
    land: {
      ...given.land,
      ...{ middle: { x: -20, z: 60 }, reach: 260, streets: ground.roads.map(({ line, width, name }) => ({ line, width, name })) },
      houses: outlines.map(outline => ({ outline })),
    },
    colours: MAP_COLOURS,
    credits: CREDITS,
  });

const isHard = new Set(['asphalt', 'flags', 'setts', 'granite', 'concrete', 'tile']);
// What people walk on in the square: leaves lie there, but not in the water.
const isTrodden = land => {
  const waters = [WATERS.square, WATERS.bubble].map(readMapLine);
  return (x, z) =>
    ['setts', 'granite', 'concrete', 'flags'].includes(land.surfaceAt(x, z)) && !waters.some(points => insidePolygon(points, x, z));
};
let begun = null, // the houses nobody walks into, in the workers' hands
  frame = () => {},
  clock = 0;

function build(world) {
  const { worldGroup: group, spaces, land } = world,
    premises = standWorldPremises(world, { plans }),
    { kit } = premises,
    faces = new CityFaces(),
    { lamps, solids } = buildThings(faces, land.groundAt),
    trees = plantCampus(world, (x, z) => !isHard.has(land.surfaceAt(x, z)) && !outlines.some(points => insidePolygon(points, x, z)));
  const shut = standClosedHouses({ plans: closedPlans(Object.keys(BUILDINGS)), begun, kit, parent: group, spaces });
  group.add(cityMesh(faces, kit.outside));
  group.add(createFlowerBeds(flowersAt(land.groundAt)).mesh);
  group.add(createStrewnPaving({ ...strewnThere(), groundAt: land.groundAt, isOpen: isTrodden(land) }).group);
  group.add(
    createStrewnPaving({ ...strewnByRoads(), groundAt: land.groundAt, isOpen: (x, z) => land.surfaceAt(x, z) === 'asphalt' }).group,
  );
  // the pool's leaves lie on its water
  const pool = ground.basins[0],
    inPool = readMapLine(WATERS.square);
  group.add(
    createStrewnPaving({
      ...floatingThere(),
      groundAt: () => pool.y + pool.rise - pool.depth * (1 - pool.full),
      isOpen: (x, z) => insidePolygon(inPool, x, z) && land.surfaceAt(x, z) === 'tile',
    }).group,
  );
  const statue = createStatue({
    ...founder,
    floods: FLOODS,
    night: kit.uniforms.uNight,
    shape: world.workers.run('statue shape', { name: 'founder' }),
  });
  group.add(statue.group);
  addHouses(spaces, [...solids, ...statue.solids], { room: 0.2 });
  lightStreets(kit.uniforms, { items: lamps, houses: [], strength: 1.7 });
  const cars = carsInBays(BAYS, { heightAt: land.groundAt, seed: 5, taken: takenAt }),
    { renderer, scene, camera, workers } = world,
    parked = createLineRoad({ lines: [], standing: cars, heightAt: land.groundAt, group, uniforms: kit.uniforms, glassUniforms: kit.glass, pool: workers, renderer, scene, camera }); // prettier-ignore
  addHouses(spaces, solidsOfCars(cars), { room: 0.2 });
  let stands = false;
  Promise.all([shut.ready, trees.ready, statue.ready, parked.ready]).then(() => (stands = true));
  frame = (seconds, people) => {
    premises.update(
      seconds,
      people?.movers.flatMap(({ bodies }) => bodies),
    );
    trees.update();
    parked.update(seconds, (clock += seconds), kit.uniforms.uNight.value > 0.5);
    world.canvas.dataset.settled = String(stands);
  };
}

window.world = await createWorld({
  ...{ name: 'Bilkent University', seed: 11, places, views, build },
  onFrame: (seconds, { people }) => frame(seconds, people),
  people: peopleOfCampus(views[0].hour),
  land(given) {
    begun = beginClosedHouses(given.workers);
    return createLaidLand({ ...given, ...ground, builders: given.workers });
  },
  map: drawMap,
  sky: { hour: views[0].hour, dayMinutes: 48 },
  workers: { script: new URL('./worker.js', import.meta.url) },
  context: { far: 4200 },
  ...BARE_PAGE,
  ...{ houses: false, trees: false, lamps: false },
});
