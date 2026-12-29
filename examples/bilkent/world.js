/**
 * The main campus of Bilkent University in Ankara as it stands today. The place is data (`data/`, `place.js`, one file a building in
 * `buildings/`); all that is built of it is the engine's.
 * @module
 */
import { Vector2, Vector3 } from 'three';
import { createWorld } from 'roamwright';
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { beginClosedHouses } from 'roamwright/geometry/premises/closed-squares.js';
import { frontGlows } from 'roamwright/geometry/premises/front-glows.js';
import { sstep } from 'roamwright/math/numbers/scalar.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { createFlowerBeds } from 'roamwright/rendering/plants/flower-beds.js';
import { createStrewnPaving } from 'roamwright/rendering/land/strewn-paving.js';
import { createWorldMap } from 'roamwright/rendering/maps/world-map.js';
import { standClosedHouses } from 'roamwright/rendering/premises/closed-houses.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createGameBall } from 'roamwright/rendering/people/game-ball.js';
import { createLineRoad } from 'roamwright/rendering/vehicles/line-road.js';
import { carsInBays, solidsOfCars } from 'roamwright/rendering/vehicles/street-traffic-view.js';
import { standPerson } from 'roamwright/rendering/people/standing-person.js';
import { createStatue } from 'roamwright/rendering/people/statue.js';
import { awakeAt } from 'roamwright/rendering/towns/city-glass.js';
import { laySlopingStreets } from 'roamwright/rendering/towns/street-heights.js';
import { lightStreets } from 'roamwright/rendering/towns/street-light-map.js';
import { createBasinMirror } from 'roamwright/rendering/water/basin-mirror.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';
import { glowsOutside } from 'roamwright/geometry/premises/glows-outside.js';
import { standWorldPremises } from 'roamwright/rendering/world/world-premises.js';
import { createGoodsStock } from 'roamwright/rendering/props/goods-stock.js';
import { createPlantBeds } from 'roamwright/rendering/plants/plant-beds.js';
import { createSmallPlants } from 'roamwright/rendering/plants/plant-material.js';
import { ANY_WORLD, putUnderLamps } from 'roamwright/rendering/light/lamp-light.js';
import { closedPlans } from './bodies.js';
import { BUILDINGS, plans } from './buildings.js';
import { buildQuarters } from './country.js';
import { LABELS } from './data/groceries.js';
import { HOUSES } from './data/houses.js';
import { CREDITS, WATERS } from './data/map.js';
import { graduateStands } from './graduate-stands.js';
import { campusGround } from './ground.js';
import { PLAIN } from './outskirts.js';
import { places, views } from './place.js';
import { plantCampus } from './planting.js';
import { campusLife } from './life/people.js';
import { BAYS, avenue, strewnByRoads, takenAt } from './roads.js';
import { STAFF_HOUSES, buildYards, gardenShrubs } from './staff-quarter.js';
import { founder } from './statue.js';
import { FILLING, FLOODS, buildThings, floatingThere, flowersAt, strewnThere } from './things.js';

const ground = campusGround(plans),
  light = cityUniforms({ fans: ground.fans }), // of the ground, the houses, and whoever and whatever stands under the lamps
  life = campusLife(views[0].hour, light),
  outlines = [...[...HOUSES, ...STAFF_HOUSES].map(({ line }) => readMapLine(line)), ...PLAIN.map(({ points }) => points)];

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

// Paint and drain covers take the place of the asphalt in a surface query.
const isHard = new Set(['asphalt', 'marking', 'metal', 'drain', 'flags', 'setts', 'granite', 'concrete', 'tile']);
const DUSK = 0.3; // of a day's light in the rooms, below which the buses' lamps are lit
// What people walk on in the square: leaves lie there, but not in the water.
const isTrodden = land => {
  const waters = [WATERS.square, WATERS.bubble].map(readMapLine);
  return (x, z) =>
    ['setts', 'granite', 'concrete', 'flags'].includes(land.surfaceAt(x, z)) && !waters.some(points => insidePolygon(points, x, z));
};
let begun = null, // the houses nobody walks into, in the workers' hands
  frame = () => {},
  clock = 0;

// Studios, laboratories and the readers' rooms are lit till late, and empty toward midnight (`awakeAt` has how the homes go).
const awake = hour => [awakeAt(hour)[0], Math.max(awakeAt(hour)[1], 0.78 * (1 - sstep(21, 24.5, hour)) * sstep(6, 8.5, hour))];
// The nights of a hill beside a city of five million: the sky low down warm with its lamps, and a moon that does not whiten the walls.
const NIGHT = {
  palette: { nightHor: [0.036, 0.034, 0.045], moon: [0.78, 0.78, 0.84], ambNight: [0.25, 0.24, 0.27] },
  day: { lighting: { moonStrength: 0.26, twilightFill: 2.1 } },
};

// The shrubs of the staff's gardens, by night under the lamps.
function plantGardens({ worldGroup: group, land, seed }, { uNight, uLampMap, uLampRect, uLampColour }, isOpen) {
  const wind = { uTime: { value: 0 }, uWind: { value: new Vector3(1.2, 0, 0.4) }, uWindAxis: { value: new Vector2(0.95, 0.32) } },
    { shrubBatchMaterial: leafy } = createSmallPlants({ seed, ...wind }),
    material = batch => putUnderLamps(leafy(batch), { uNight, uLampMap, uLampRect, uLampColour }, ANY_WORLD);
  createPlantBeds({ material, seed }).standRows(group, gardenShrubs(land.groundAt, isOpen));
}
// the ground of the houses, whose height their lamps hang over
const SLOPES = { x: -470, z: -640, width: 940, depth: 1110, step: 6 };

function build(world) {
  const { worldGroup: group, spaces, land } = world,
    premises = standWorldPremises(world, { plans, awake, kit: { stock: createGoodsStock({ labels: LABELS }) } }),
    { kit } = premises,
    faces = new CityFaces(),
    { lamps, solids } = buildThings(faces, land.groundAt),
    yards = new CityFaces(),
    fenced = buildYards(yards, land.groundAt),
    outskirts = new CityFaces(),
    isPlanted = (x, z) => !isHard.has(land.surfaceAt(x, z)) && !outlines.some(points => insidePolygon(points, x, z)),
    trees = plantCampus(world, isPlanted);
  const shut = standClosedHouses({ plans: closedPlans(Object.keys(BUILDINGS)), begun, kit, parent: group, spaces });
  group.add(cityMesh(faces, kit.outside), cityMesh(yards, kit.outside));
  plantGardens(world, kit.uniforms, isPlanted);
  buildQuarters(outskirts, land.groundAt);
  const quarters = cityMesh(outskirts, kit.outside);
  quarters.castShadow = false; // a kilometre off
  group.add(quarters);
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
    floods: [...FLOODS, ...FILLING],
    night: kit.uniforms.uNight,
    shape: world.workers.run('statue shape', { name: 'founder' }),
  });
  group.add(statue.group);
  addHouses(spaces, [...solids, ...fenced.solids, ...statue.solids], { room: 0.2 });
  const graduate = standPerson(world, { ...graduateStands, lamps: { ...graduateStands.lamps, uniforms: kit.uniforms } });
  // the library is not walked into yet, but it is lit till late
  const lit = [...plans, ...closedPlans(Object.keys(BUILDINGS)).filter(({ name }) => name.startsWith('Kütüphane'))],
    fronts = lit.flatMap(plan => frontGlows(readBuilding(plan), { groundAt: land.groundAt })),
    // and the lamps on its walls and in its courts
    hung = plans.flatMap(plan => glowsOutside(plan)).filter(({ height }) => height !== undefined);
  // the campus lies on a hill: its lamps and its doors light the ground where it is
  laySlopingStreets(kit.uniforms, { heightAt: land.groundAt, ...SLOPES });
  lightStreets(kit.uniforms, { items: lamps, houses: [], more: [...fronts, ...hung], strength: 2.6 });
  // what the lamps lay on the paving comes back up on the walls beside it
  kit.uniforms.uSpill.value = 1.3;
  const cars = carsInBays(BAYS, { heightAt: land.groundAt, seed: 5, taken: takenAt }),
    { renderer, scene, camera, workers } = world,
    parked = createLineRoad({ lines: avenue(), standing: cars, heightAt: land.groundAt, group, uniforms: kit.uniforms, glassUniforms: kit.glass, pool: workers, renderer, scene, camera }); // prettier-ignore
  addHouses(spaces, solidsOfCars(cars), { room: 0.2 });
  const mirror = createBasinMirror({ renderer, scene, camera, basins: land.pools, material: land.water.mesh.material }),
    buses = life.show(world, kit.glass),
    ball = createGameBall(group, kit.inside.cloth);
  let stands = false,
    drawn = 0;
  Promise.all([shut.ready, trees.ready, statue.ready, parked.ready, graduate.ready, buses.ready]).then(() => (stands = true));
  frame = (seconds, people) => {
    const others = people?.movers.flatMap(({ bodies }) => bodies);
    premises.update(seconds, others);
    graduate.update(seconds, others);
    ball.follow(people?.movers, seconds);
    trees.update();
    parked.update(seconds, (clock += seconds), kit.uniforms.uNight.value > 0.5);
    // before all stands nobody sees the pool, but its picture is begun, or the first look would wait for it
    if (stands || !(drawn % 12)) mirror.draw(drawn);
    drawn++;
    life.update(world.camera, seconds, kit.glass.uDaylight.value[0] < DUSK);
    world.tellRaised({ 'Planting the trees': stands ? 1 : 0 });
  };
}

window.world = await createWorld({
  ...{ name: 'Bilkent University', seed: 11, places, views, build },
  onFrame: (seconds, { people }) => frame(seconds, people),
  people: life.people,
  land(given) {
    begun = beginClosedHouses(given.workers);
    return createLaidLand({ ...given, ...ground, uniforms: light, builders: given.workers });
  },
  map: drawMap,
  // (a lecture is over three minutes long and the change after it forty seconds: time enough for those who walk between them)
  sky: { hour: views[0].hour, dayMinutes: 96, ...NIGHT },
  quality: { opens: 'high' },
  workers: { script: new URL('./worker.js', import.meta.url) },
  context: { near: 0.18, far: 4200 }, // near enough that no wall is cut away before whoever leans on it and looks askew
  tells: true,
  ...{ houses: false, trees: false, lamps: false },
});
