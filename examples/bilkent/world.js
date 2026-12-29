/**
 * The main campus of Bilkent University in Ankara as it stands today. The place is data (`data/`, `place.js`, one file a building in
 * `buildings/`); all that is built of it is the engine's.
 * @module
 */
import { Matrix4 } from 'three';
import { plantOut } from 'roamwright/geometry/plants/house-green.js';
import { createWorldGarden } from 'roamwright/rendering/world/world-garden.js';
import { createWorldSound } from 'roamwright/runtime/sound/world-sound.js';
import { coffeeGrounds } from './coffee-house/grounds.js';
import { soundsOfHouse } from './coffee-house/sounds.js';
import { createWorld } from 'roamwright';
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { beginClosedHouses } from 'roamwright/geometry/premises/closed-squares.js';
import { frontGlows } from 'roamwright/geometry/premises/front-glows.js';
import { sstep } from 'roamwright/math/numbers/scalar.js';
import { buildInSquares, solidsOfRows } from 'roamwright/geometry/towns/furnished-ways.js';
import { createOutlineField } from 'roamwright/math/plane/outline-field.js';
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
import { putUnderLamps } from 'roamwright/rendering/light/lamp-light.js';
import { laySlopingStreets } from 'roamwright/rendering/towns/street-heights.js';
import { lightStreets } from 'roamwright/rendering/towns/street-light-map.js';
import { createBasinMirror } from 'roamwright/rendering/water/basin-mirror.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';
import { glowsOutside } from 'roamwright/geometry/premises/glows-outside.js';
import { standWorldPremises } from 'roamwright/rendering/world/world-premises.js';
import { closedPlans } from './bodies.js';
import { BUILDINGS, plans } from './buildings.js';
import { buildQuarters } from './country.js';
import { HOUSES } from './data/houses.js';
import { CREDITS, WATERS } from './data/map.js';
import { graduateStands } from './graduate-stands.js';
import { furniture } from './furnished.js';
import { campusGround, crossings, doorsOfCampus } from './ground.js';
import { PLAIN } from './outskirts.js';
import { places, views } from './place.js';
import { plantCampus } from './planting.js';
import { campusLife } from './life/people.js';
import { BAYS, BY_ROADS, avenue, strewnByRoads, takenAt, weedsByRoads } from './roads.js';
import { founder } from './statue.js';
import { FILLING, FLOODS, ROUNDED, buildThings, floatingThere, flowersAt, strewnThere } from './things.js';

const OPEN_SKY = [1.18, 1.06, 0.93]; // what the light of the sky is multiplied by on walls and paving: no narrow street warms it
const ground = campusGround(plans),
  light = cityUniforms({ skylight: OPEN_SKY, fans: ground.fans }), // of the ground, the houses, and whoever and whatever stands under the lamps
  life = campusLife(views[0].hour, light),
  outlines = [...HOUSES.map(({ line }) => readMapLine(line)), ...PLAIN.map(({ points }) => points)];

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

const isHard = new Set(['asphalt', 'flags', 'setts', 'granite', 'concrete', 'tile', 'drain']);
const DUSK = 0.3; // of a day's light in the rooms, below which the buses' lamps are lit
// What people walk on in the square: leaves lie there, but not in the water.
const isTrodden = land => {
  const waters = [WATERS.square, WATERS.bubble].map(readMapLine);
  return (x, z) =>
    ['setts', 'granite', 'concrete', 'flags'].includes(land.surfaceAt(x, z)) && !waters.some(points => insidePolygon(points, x, z));
};
// a globe's light is a lantern's to the map of lights
const lampOf = item => (item.kind === 'globe' ? { ...item, kind: 'lantern' } : item);
// of Ankara, nearly all of them; `?` and `#` are each car's own
const PLATES = ['06 ?? ###', '06 ??? ##', '06 ?? ###', '06 ??? ##', '06 ? ####', '06 ?? ###', '06 ??? ##', '34 ?? ###'];
// No grass grows in a house, and no tree.
const houseAt = createOutlineField(outlines),
  isOutside = (x, z) => houseAt(x, z) < 0;
const SLOPES = { x: -470, z: -470, width: 940, depth: 940, step: 6 }; // the ground of the houses, whose height their lamps hang over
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

function build(world) {
  const { worldGroup: group, spaces, land } = world,
    premises = standWorldPremises(world, { plans, awake }),
    { kit } = premises,
    faces = new CityFaces(),
    { lamps, solids } = buildThings(faces, land.groundAt),
    outskirts = new CityFaces(),
    isOpen = (x, z) => isOutside(x, z) && !isHard.has(land.surfaceAt(x, z)),
    furnished = furniture({ standing: ROUNDED, crossings: crossings(), isFree: isOpen }),
    kept = [
      ...[...furnished, ...ROUNDED].map(({ x, z }) => ({ x, z, r: 2 })),
      ...crossings().map(({ x, z }) => ({ x, z, r: 7 })),
      ...doorsOfCampus().map(({ x, z, nx, nz }) => ({ x: x + nx * 2.2, z: z + nz * 2.2, r: 3.6 })),
    ],
    trees = plantCampus(world, isOpen, kept);
  // hedges and low shrubs
  const garden = createWorldGarden({ parent: group, frame: new Matrix4(), wind: world.sky?.wind, seed: world.seed });
  addHouses(spaces, plantOut(garden.plant, coffeeGrounds.greens, { ground: land.groundAt }), { room: 0.2 });
  garden.stand();
  const shut = standClosedHouses({ plans: closedPlans(Object.keys(BUILDINGS)), begun, kit, parent: group, spaces });
  group.add(cityMesh(faces, kit.outside));
  for (const square of buildInSquares(furnished, { heightAt: land.groundAt }))
    group.add(Object.assign(cityMesh(square, kit.outside), { name: 'furniture' }));
  buildQuarters(outskirts, land.groundAt);
  const quarters = cityMesh(outskirts, kit.outside);
  quarters.castShadow = false; // a kilometre off
  group.add(quarters);
  group.add(createFlowerBeds(flowersAt(land.groundAt)).mesh);
  const byLamps = material => putUnderLamps(material, kit.uniforms);
  group.add(createStrewnPaving({ ...strewnThere(), lit: byLamps, groundAt: land.groundAt, isOpen: isTrodden(land) }).group);
  group.add(
    createStrewnPaving({
      ...strewnByRoads(),
      ...BY_ROADS,
      lit: byLamps,
      groundAt: land.groundAt,
      isOpen: (x, z) => land.surfaceAt(x, z) === 'asphalt',
    }).group,
  );
  group.add(createStrewnPaving({ ...weedsByRoads(), ...BY_ROADS, lit: byLamps, groundAt: land.groundAt }).group);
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
  addHouses(spaces, [...solids, ...statue.solids, ...solidsOfRows(furnished, { heightAt: land.groundAt })], { room: 0.2 });
  // the library is not walked into yet, but it is lit till late
  const lit = [...plans, ...closedPlans(Object.keys(BUILDINGS)).filter(({ name }) => name.startsWith('Kütüphane'))],
    fronts = lit.flatMap(plan => frontGlows(readBuilding(plan), { groundAt: land.groundAt })),
    // and the lamps on its walls and in its courts
    hung = plans.flatMap(plan => glowsOutside(plan)).filter(({ height }) => height !== undefined);
  // the campus lies on a hill: its lamps and its doors light the ground where it is
  laySlopingStreets(kit.uniforms, { heightAt: land.groundAt, ...SLOPES });
  lightStreets(kit.uniforms, { items: [...lamps, ...furnished.map(lampOf)], houses: [], more: [...fronts, ...hung], strength: 2.6 });
  // what the lamps lay on the paving comes back up on the walls beside it
  kit.uniforms.uSpill.value = 1.3;
  const cars = carsInBays([...BAYS, ...coffeeGrounds.bays], { heightAt: land.groundAt, seed: 5, taken: takenAt }),
    { renderer, scene, camera, workers } = world,
    parked = createLineRoad({ lines: avenue(), standing: cars, heightAt: land.groundAt, plates: PLATES, group, uniforms: kit.uniforms, glassUniforms: kit.glass, pool: workers, renderer, scene, camera }); // prettier-ignore
  addHouses(spaces, solidsOfCars(cars), { room: 0.2 });
  const mirror = createBasinMirror({ renderer, scene, camera, basins: land.pools, material: land.water.mesh.material });
  const graduate = standPerson(world, { ...graduateStands, lamps: { ...graduateStands.lamps, uniforms: kit.uniforms } }),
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
    trees.update((clock += seconds));
    garden.update(clock);
    parked.update(seconds, clock, kit.uniforms.uNight.value > 0.5);
    // before all stands nobody sees the pool, but its picture is begun, or the first look would wait for it
    if (stands || !(drawn % 12)) mirror.draw(drawn);
    drawn++;
    life.update(world.camera, seconds, kit.glass.uDaylight.value[0] < DUSK);
    world.tellRaised({ 'Planting the trees': stands ? 1 : 0 });
  };
}

let laid = null;

window.world = await createWorld({
  ...{ name: 'Bilkent University', seed: 11, places, views, build },
  onFrame: (seconds, { people }) => frame(seconds, people),
  people: life.people,
  async land(given) {
    begun = beginClosedHouses(given.workers);
    laid = await createLaidLand({ ...given, ...ground, uniforms: light, builders: given.workers });
    return laid;
  },
  sound(given) {
    const house = soundsOfHouse(given.camera.position),
      surfaceAt = (x, z) => (house.isWithin(x, z) || isHard.has(laid?.surfaceAt(x, z)) ? 'stone' : 'earth');
    return createWorldSound({ ...given, surfaceAt, also: sound => house.play(sound, given.air.time * 24) });
  },
  map: drawMap,
  grass: { clearAt: isOutside },
  // (a lecture is over three minutes long and the change after it forty seconds: time enough for those who walk between them)
  sky: { hour: views[0].hour, dayMinutes: 96, ...NIGHT, fill: 3 },
  picture: { grade: { open: 1.8, contrast: 0.06, vignette: 0.16 } },
  quality: { opens: 'high' },
  workers: { script: new URL('./worker.js', import.meta.url) },
  context: { near: 0.18, far: 4200 }, // near enough that no wall is cut away before whoever leans on it and looks askew
  tells: true,
  ...{ houses: false, trees: false, lamps: false },
});
