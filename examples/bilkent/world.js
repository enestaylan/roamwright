/**
 * The main campus of Bilkent University in Ankara as it stands today. The place is data (`data/`, `place.js`, one file a building in
 * `buildings/`); all that is built of it is the engine's.
 * @module
 */
import { createWorld } from 'roamwright';
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { createSignals } from 'roamwright/motion/towns/signal-phases.js';
import { createSignalLamps } from 'roamwright/rendering/light/signal-lamps.js';
import { avenueSignals } from './center/junctions.js';
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { createFlowerBeds } from 'roamwright/rendering/plants/flower-beds.js';
import { createStrewnPaving } from 'roamwright/rendering/land/strewn-paving.js';
import { createWorldMap } from 'roamwright/rendering/maps/world-map.js';
import { standClosedHouses } from 'roamwright/rendering/premises/closed-houses.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { createGameBall } from 'roamwright/rendering/people/game-ball.js';
import { createLineRoad } from 'roamwright/rendering/vehicles/line-road.js';
import { carsInBays, solidsOfCars } from 'roamwright/rendering/vehicles/street-traffic-view.js';
import { standPerson } from 'roamwright/rendering/people/standing-person.js';
import { createStatue } from 'roamwright/rendering/people/statue.js';
import { laySlopingStreets } from 'roamwright/rendering/towns/street-heights.js';
import { lightStreets } from 'roamwright/rendering/towns/street-light-map.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';
import { glowsOutside } from 'roamwright/geometry/premises/glows-outside.js';
import { standWorldPremises } from 'roamwright/rendering/world/world-premises.js';
import { closedBody } from './bodies.js';
import { BUILDINGS, plans } from './buildings.js';
import { BAYS, takenAt } from './car-parks.js';
import { HOUSES } from './data/houses.js';
import { CREDITS, WATERS } from './data/map.js';
import { graduateStands } from './graduate-stands.js';
import { campusGround } from './ground.js';
import { places, views } from './place.js';
import { plantCampus } from './planting.js';
import { campusLife } from './life/people.js';
import { founder } from './statue.js';
import { buildThings, floatingThere, flowersAt, strewnThere } from './things.js';

const closed = HOUSES.filter(({ file }) => !BUILDINGS[file]), // those that nobody walks into yet
  ground = campusGround(plans),
  life = campusLife(views[0].hour),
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

const isHard = new Set(['asphalt', 'marking', 'tactile', 'flags', 'setts', 'granite', 'concrete', 'tile']);
const DUSK = 0.3; // of a day's light in the rooms, below which the buses' lamps are lit
// What people walk on in the square: leaves lie there, but not in the water.
const isTrodden = land => {
  const waters = [WATERS.square, WATERS.bubble].map(readMapLine);
  return (x, z) =>
    ['setts', 'granite', 'concrete', 'flags'].includes(land.surfaceAt(x, z)) && !waters.some(points => insidePolygon(points, x, z));
};
const SLOPES = { x: -470, z: -470, width: 940, depth: 940, step: 6 }; // the ground of the houses, whose height their lamps hang over
let frame = () => {};

function build(world) {
  const { worldGroup: group, spaces, land } = world,
    premises = standWorldPremises(world, { plans }),
    { kit } = premises,
    faces = new CityFaces(),
    { lamps, junctions, solids } = buildThings(faces, land.groundAt),
    signals = createSignals(avenueSignals),
    lights = createSignalLamps({ items: junctions, signals }),
    trees = plantCampus(world, (x, z) => !isHard.has(land.surfaceAt(x, z)) && !outlines.some(points => insidePolygon(points, x, z)));
  standClosedHouses({ plans: closed.map(house => closedBody(house, land.groundAt)), kit, parent: group, spaces });
  lights.update(0);
  group.add(lights.mesh, cityMesh(faces, kit.outside));
  group.add(createFlowerBeds(flowersAt(land.groundAt)).mesh);
  group.add(createStrewnPaving({ ...strewnThere(), groundAt: land.groundAt, isOpen: isTrodden(land) }).group);
  // the pool's leaves lie on its water
  const pool = ground.basins[0],
    inPool = readMapLine(WATERS.square);
  group.add(
    createStrewnPaving({
      ...floatingThere(),
      groundAt: () => pool.y + pool.rise - pool.depth * (1 - pool.full),
      isOpen: (x, z) => insidePolygon(inPool, x, z) && land.surfaceAt(x, z) === 'concrete',
    }).group,
  );
  const statue = createStatue({ ...founder, shape: world.workers.run('statue shape', { name: 'founder' }) });
  group.add(statue.group);
  addHouses(spaces, [...solids, ...statue.solids], { room: 0.2 });
  const graduate = standPerson(world, { ...graduateStands, lamps: { ...graduateStands.lamps, uniforms: kit.uniforms } });
  // the campus lies on a hill: its lamps and its doors light the ground where it is
  laySlopingStreets(kit.uniforms, { heightAt: land.groundAt, ...SLOPES });
  lightStreets(kit.uniforms, { items: lamps, houses: [], more: plans.flatMap(plan => glowsOutside(plan)) });
  const cars = carsInBays(BAYS, { heightAt: land.groundAt, seed: 5, taken: takenAt }),
    { renderer, scene, camera, workers } = world,
    parked = createLineRoad({ lines: [], standing: cars, heightAt: land.groundAt, group, uniforms: kit.uniforms, glassUniforms: kit.glass, pool: workers, renderer, scene, camera }); // prettier-ignore
  addHouses(spaces, solidsOfCars(cars), { room: 0.2 });
  const buses = life.show(world, kit.glass),
    ball = createGameBall(group, kit.inside.cloth);
  let stands = false,
    clock = 0;
  Promise.all([trees.ready, parked.ready, statue.ready, graduate.ready, buses.ready]).then(() => (stands = true));
  frame = (seconds, people) => {
    const others = people?.movers.flatMap(({ bodies }) => bodies);
    premises.update(seconds, others);
    graduate.update(seconds, others);
    ball.follow(people?.movers, seconds);
    trees.update();
    parked.update(seconds, (clock += seconds), kit.uniforms.uNight.value > 0.5);
    lights.update(clock);
    life.update(world.camera, seconds, kit.glass.uDaylight.value[0] < DUSK);
    world.tellRaised({ 'Planting the trees': stands ? 1 : 0 });
  };
}

window.world = await createWorld({
  ...{ name: 'Bilkent University', seed: 11, places, views, build },
  onFrame: (seconds, { people }) => frame(seconds, people),
  people: life.people,
  land: given => createLaidLand({ ...given, ...ground, builders: given.workers }),
  map: drawMap,
  // (a lecture is over three minutes long and the change after it forty seconds: time enough for those who walk between them)
  sky: { hour: views[0].hour, dayMinutes: 96 },
  quality: { opens: 'high' },
  workers: { script: new URL('./worker.js', import.meta.url) },
  context: { near: 0.18, far: 4200 }, // near enough that no wall is cut away before whoever leans on it and looks askew
  tells: true,
  ...{ houses: false, trees: false, lamps: false },
});
