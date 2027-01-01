/**
 * The main campus of Bilkent University in Ankara as it stands today. The place is data (`data/`, `place.js`, one file a building in
 * `buildings/`); all that is built of it is the engine's.
 * @module
 */
import { strewPaving, strewPavingWork } from 'roamwright/geometry/ground/strewn-paving.js';
import { overFrames } from 'roamwright/runtime/frames/in-steps.js';
import { Matrix4 } from 'three';
import { buildMeshFence } from 'roamwright/geometry/towns/mesh-fence.js';
import { createWireMesh } from 'roamwright/rendering/towns/wire-mesh.js';
import { gardenWire } from './ankuva/park.js';
import { PARK_WIRE } from './around/boulevard.js';
import { DRIVE_WIRE } from './around/side-drives.js';
import { WORKS_WIRE } from './data/dry-ground.js';
import { plantOut } from 'roamwright/geometry/plants/house-green.js';
import { createWorldGarden } from 'roamwright/rendering/world/world-garden.js';
import { createSoundPlaces } from 'roamwright/runtime/sound/sound-places.js';
import { createWorldSound } from 'roamwright/runtime/sound/world-sound.js';
import { LABELS as CENTER_LABELS } from './center/goods.js';
import { centerGrounds } from './center/grounds.js';
import { TAKEN as BY_MOSQUE, bays as mosqueBays } from './mosque/way.js';
import { coffeeGrounds } from './coffee-house/grounds.js';
import { soundsOfHouse } from './coffee-house/sounds.js';
import { createWorld } from 'roamwright';
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { beginClosedHouses } from 'roamwright/geometry/premises/closed-squares.js';
import { frontGlows } from 'roamwright/geometry/premises/front-glows.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { sstep } from 'roamwright/math/numbers/scalar.js';
import { buildNearAndFar } from 'roamwright/geometry/towns/furnished-ways.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { createSignalLamps } from 'roamwright/rendering/light/signal-lamps.js';
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { createFlowerBeds } from 'roamwright/rendering/plants/flower-beds.js';
import { createStandingFlocks } from 'roamwright/rendering/animals/standing-flocks.js';
import { createStrewnPaving } from 'roamwright/rendering/land/strewn-paving.js';
import { createWorldMap } from 'roamwright/rendering/maps/world-map.js';
import { standClosedHouses } from 'roamwright/rendering/premises/closed-houses.js';
import { cityBatch } from 'roamwright/rendering/towns/city-batch.js';
import { nearFarMesh } from 'roamwright/rendering/towns/near-far-mesh.js';
import { createFarCountry } from 'roamwright/rendering/towns/far-country.js';
import { OPEN_PLACE, cityUniforms } from 'roamwright/rendering/towns/city-material.js';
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
import { beginLand, createLaidLand } from 'roamwright/rendering/world/laid-land.js';
import { readyForLand } from 'roamwright/geometry/ground/laid-country.js';
import { glowsOutside } from 'roamwright/geometry/premises/glows-outside.js';
import { standWorldPremises } from 'roamwright/rendering/world/world-premises.js';
import { createGoodsStock } from 'roamwright/rendering/props/goods-stock.js';
import { closedPlans } from './bodies.js';
import { BUILDINGS, laidPlans, plans } from './buildings.js';
import { TREE_ROOM } from './around/fields.js';
import { AROUND_TREES, BORDER, COUNTRY } from './around/hold.js';
import { outlines } from './country.js';
import { LABELS } from './data/groceries.js';
import { showQuarter } from './lojmans/show.js';
import { CREDITS, WATERS } from './data/map.js';
import { clubBays } from './estates/club.js';
import { standEstates } from './estates/stand.js';
import { estateBays } from './estates/streets.js';
import { estateJobs, orderTrees } from './estates/work.js';
import { graduateStands } from './graduate-stands.js';
import { GREEN_BIRDS } from './green/life.js';
import { greenStrewn } from './green/things.js';
import { FANS, campusGround, isSoil, isSwept } from './ground.js';
import { createFrontFlags } from 'roamwright/rendering/towns/front-flags.js';
import { gateFlags } from './gates.js';
import { GATE_WIRE } from './data/gates.js';
import { FORECOURT_WIRE } from './ee-forecourt.js';
import { RAIL_WIRES } from './way-rails.js';
import { standOdeon } from './odeon/stand.js';
import { defineCityVehicles } from 'roamwright/geometry/vehicles/vehicle-kinds.js';
import { CABS, PICKUP } from './extras/pickup.js';
import { roadSheet } from './outskirts.js';
import { groups, places, views } from './place.js';
import { buildSportsGround } from './dorms/sports-ground.js';
import { orderCampusTrees, plantCampus } from './planting.js';
import { FLOCKS } from './life/birds.js';
import { VOICE_LEVELS, campusLife } from './life/people.js';
import { HABITS, lights } from './life/roads.js';
import { schoolSounds } from './lojmans/school.js';
import { BY_ROADS, FREE_BAYS, GATE_BAYS, PARKED_BY_LOT, PARKED_SHARE, strewnByRoads, weedsByRoads } from './roads.js';
import { buildYards } from './staff-quarter.js';
import { SEED, clearOfTrees, isGrown, standingHeights, standingPlaces } from './standing.js';
import { founder } from './statue.js';
import { standGateCircle } from './gate-circle.js';
import { FILLING, FLOODS, buildThings, floatingThere, flowersAt, strewnThere } from './things.js';

defineCityVehicles(CABS);

const flights = [], // the steps of the ground, once it is known
  light = cityUniforms({ ...OPEN_PLACE, fans: FANS }), // of the ground, the houses, and whoever and whatever stands under the lamps
  life = campusLife(views[0].hour, flights, () => standing, light);
let ground = null, // what the land is made of
  standing = null, // what stands on that ground and what it is of, once it is laid
  raised = null, // and how high, a little later
  isClear = null; // where no tree of it stands, once somebody is led to a place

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

const DUSK = 0.3; // of a day's light in the rooms, below which the buses' lamps are lit
// What people walk on in the square: leaves lie there, but not in the water.
const isTrodden = land => {
  const waters = [WATERS.square, WATERS.bubble].map(readMapLine);
  return (x, z) =>
    ['setts', 'granite', 'concrete', 'flags', 'precast'].includes(land.surfaceAt(x, z)) &&
    !waters.some(points => insidePolygon(points, x, z));
};
// a globe's light is a lantern's to the map of lights
const lampOf = item => (item.kind === 'globe' ? { ...item, kind: 'lantern' } : item);
const STREWN_FIRST = BY_ROADS.seenTo + 80; // metres from where one begins: as far as it is seen, half a square, and the way one goes meanwhile
const SLOPES = { x: -572, z: -960, width: 1042, depth: 1700, step: 6 }; // the ground of the houses, whose height their lamps hang over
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

async function build(world) {
  const { worldGroup: group, spaces, land, breathe } = world, // the workers are heard between two parts of it
    premises = standWorldPremises(world, { plans, awake, kit: { stock: createGoodsStock({ labels: { ...LABELS, ...CENTER_LABELS } }) } }),
    { kit } = premises,
    shape = world.workers.run('statue shape', { name: 'founder' }),
    grown = orderCampusTrees(world),
    graduate = standPerson(world, { ...graduateStands, lamps: { ...graduateStands.lamps, uniforms: kit.uniforms } });
  await breathe();
  const faces = new CityFaces(),
    { lamps, junctions, solids } = buildThings(faces, land.groundAt, land.bareAt),
    lampsOfLights = createSignalLamps({ items: junctions, signals: lights }),
    yards = new CityFaces(),
    fenced = buildYards(yards, land.groundAt),
    sports = new CityFaces(),
    playing = buildSportsGround(sports, land.groundAt),
    fences = [PARK_WIRE, WORKS_WIRE, GATE_WIRE, DRIVE_WIRE, gardenWire, FORECOURT_WIRE, ...RAIL_WIRES].map(form =>
      buildMeshFence(yards, { heightAt: land.groundAt, ...form }),
    ),
    quarter = showQuarter(world, { faces, uniforms: kit.uniforms });
  await breathe();
  // hedges and low shrubs
  const garden = createWorldGarden({ parent: group, frame: new Matrix4(), wind: world.sky?.wind, seed: world.seed });
  addHouses(spaces, plantOut(garden.plant, coffeeGrounds.greens, { ground: land.groundAt }), { room: 0.2 });
  garden.stand();
  const closed = closedPlans(Object.keys(BUILDINGS)),
    shut = standClosedHouses({ plans: closed, begun, kit, parent: group, spaces, reach: 100 });
  await breathe();
  const flying = createFrontFlags(gateFlags(land.groundAt), { uniforms: kit.uniforms, wind: [4.4, 2] }); // the wind of the Odeon's
  group.add(flying.mesh);
  lampsOfLights.update(0);
  group.add(lampsOfLights.mesh, createWireMesh([...quarter.panels, ...fences.flatMap(fence => fence.panels)], { uniforms: kit.uniforms }));
  group.add(createFlowerBeds(flowersAt(land.groundAt)).mesh);
  const byLamps = material => putUnderLamps(material, kit.uniforms);
  for (const strewn of [strewnThere(), greenStrewn()])
    group.add(createStrewnPaving({ ...strewn, lit: byLamps, groundAt: land.groundAt, isOpen: isTrodden(land) }).group);
  // along the roads: what one sees from where one begins, and the rest once all else stands
  const { x: fromX, z: fromZ } = world.camera.position,
    isAhead = line => line.some(([x, z]) => Math.hypot(x - fromX, z - fromZ) < STREWN_FIRST),
    byRoads = isMeant => [
      { ...strewnByRoads(isMeant), groundAt: land.groundAt, isOpen: (x, z) => land.surfaceAt(x, z) === 'asphalt' },
      { ...weedsByRoads(isMeant), groundAt: land.groundAt, isOpen: (x, z) => !isSwept(land.surfaceAt(x, z)) }, // before the doors feet and brooms leave none
    ],
    layByRoads = strewn => group.add(createStrewnPaving({ strewn, ...BY_ROADS, lit: byLamps }).group);
  for (const each of byRoads(isAhead)) layByRoads(strewPaving(each));
  await breathe();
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
    shape,
  });
  group.add(statue.group);
  const gateCircle = standGateCircle(world, group);
  // the campus lies on a hill: its lamps and its doors light the ground where it is
  laySlopingStreets(kit.uniforms, { heightAt: land.bareAt, ...SLOPES }); // (no lamp lights a kerb's top another way)
  // all above needs only the ground; what comes now goes by what stands on it, which a worker finds meanwhile
  await laid.told;
  Object.assign(standing, await raised);
  await breathe(); // (and the people come)
  const { furnished } = standing,
    lots = [faces, yards, sports],
    { skyAt, ...trees } = plantCampus(world, standing, kit.outside, grown, { more: () => orderTrees(world.workers), lots });
  await breathe();
  group.add(Object.assign(cityBatch(lots, kit.outside, world), { name: 'walls and fences' }));
  await breathe();
  for (const square of buildNearAndFar(furnished, { heightAt: land.groundAt, skyAt }))
    group.add(Object.assign(nearFarMesh(square, kit.outside), { name: 'furniture' }));
  await breathe();
  addHouses(
    spaces,
    [
      ...solids,
      ...playing.solids,
      ...quarter.solids,
      ...fences.flatMap(fence => fence.solids),
      ...fenced.solids,
      ...statue.solids,
      ...gateCircle.solids,
      ...standing.solids,
    ],
    { room: 0.2 },
  );
  // the lamps on the houses' walls and in their courts
  const hung = plans.flatMap(plan => glowsOutside(plan)).filter(({ height }) => height !== undefined);
  void premises.ready.then(() => {
    const fronts = premises.buildings.flatMap(({ building }) => frontGlows(building, { groundAt: land.groundAt }));
    lightStreets(kit.uniforms, {
      items: [...lamps, ...playing.lamps, ...furnished.map(lampOf)],
      houses: [],
      more: [...fronts, ...hung, ...quarter.glows],
      strength: 2.6,
    });
  });
  await breathe();
  // what the lamps lay on the paving comes back up on the walls beside it
  kit.uniforms.uSpill.value = 1.3;
  const buses = life.show(world, kit.glass),
    parked = [
      ...carsInBays([...FREE_BAYS, ...coffeeGrounds.bays, ...GATE_BAYS], {
        heightAt: land.groundAt,
        seed: 5,
        taken: PARKED_SHARE,
        byLot: PARKED_BY_LOT,
      }),
      ...carsInBays(centerGrounds.bays, { heightAt: land.groundAt, seed: 5, taken: centerGrounds.taken }),
      ...carsInBays(mosqueBays, { heightAt: land.groundAt, seed: 5, taken: BY_MOSQUE }),
      ...carsInBays([...estateBays(roadSheet().isOnRoad), ...clubBays()], {
        heightAt: land.groundAt,
        seed: 6,
        taken: ({ taken }) => taken,
      }),
      ...carsInBays([PICKUP.bay], { heightAt: land.groundAt, taken: 1 }),
    ],
    estates = standEstates(world, kit),
    { renderer, scene, camera, workers } = world,
    cars = createLineRoad({
      ...{ traffic: buses.line.traffic, standing: parked, habits: HABITS, heightAt: land.groundAt, group, pool: workers },
      ...{ uniforms: kit.uniforms, glassUniforms: kit.glass, renderer, scene, camera },
    });
  addHouses(spaces, solidsOfCars(parked), { room: 0.2 });
  const mirror = createBasinMirror({ renderer, scene, camera, basins: land.pools, material: land.water.mesh.material });
  const ball = createGameBall(group, kit.inside.cloth),
    birds = createStandingFlocks([...FLOCKS, ...GREEN_BIRDS], { heightAt: land.groundAt, lens: camera, random: mulberry32(SEED) });
  group.add(birds.group);
  shut.update(world.camera, world.quality?.getLevel().reach);
  const campusStands = Promise.all([shut.settled(), trees.ready, statue.ready, cars.ready, graduate.ready, buses.ready]),
    odeon = standOdeon(world, { kit, after: campusStands });
  let stands = false,
    drawn = 0;
  const near = Promise.all([campusStands, odeon.first]).then(() => (stands = true)),
    country = createFarCountry({ parent: group, workers, after: near, trees: AROUND_TREES, localTrees: standing.trees, treeRoom: TREE_ROOM, uniforms: { uNight: kit.uniforms.uNight, uAwake: kit.glass.uAwake }, renderer, camera }); // prettier-ignore
  world.farLand = country;
  void country.ready.then(async () => {
    for (const { stains: _laid, ...each } of byRoads(line => !isAhead(line))) layByRoads(await overFrames(strewPavingWork(each)));
  });
  world.followLevel({ houses: true }, country.setLevel);
  frame = (seconds, people) => {
    const others = people?.movers.flatMap(({ bodies }) => bodies);
    premises.update(seconds, others);
    shut.update(world.camera, world.quality?.getLevel().reach);
    graduate.update(seconds, others);
    ball.follow(people?.movers, seconds);
    trees.update((clock += seconds));
    gateCircle.update(stands);
    birds.update(seconds, kit.glass.uDaylight.value[0]);
    lampsOfLights.update(buses.line.seconds);
    odeon.update(seconds);
    country.update(seconds);
    garden.update(clock);
    flying.update(clock);
    // the estates lie a kilometre off: they come when all else stands, or first for whoever arrives there
    const isByEstates = estates.isBy();
    if (stands || isByEstates) estates.begin();
    estates.update();
    // before all stands nobody sees the pool, but its picture is begun, or the first look would wait for it
    if (stands || !(drawn % 12)) mirror.draw(drawn);
    drawn++;
    life.update(world.camera, seconds, kit.glass.uDaylight.value[0] < DUSK);
    cars.update(seconds, clock, kit.uniforms.uNight.value > 0.5);
    const raised = estates.raised();
    world.tellRaised({
      'Planting the trees': stands ? 1 : 0,
      'Raising the estates': { all: raised, inSight: isByEstates ? raised : 1 },
    });
  };
}

let laid = null;

// What stands there whoever builds it: where no worker can, the page does, later and a while at a time.
const OWN = ['statue shape', 'person bodies', 'odeon body', 'odeon roof', 'odeon chair', 'far country'],
  ESTATES = ['estate houses', 'estate trees', 'estate hedges', 'estate walls'],
  doneHere = {
    ...Object.fromEntries(OWN.map(job => [job, async () => ({ jobs: (await import('./own-jobs.js')).ownJobs() })])),
    'grown tree': async () => ({ jobs: (await import('roamwright/rendering/world/world-jobs.js')).worldJobs() }),
    ...Object.fromEntries(ESTATES.map(job => [job, async () => ({ jobs: estateJobs(() => ({ ...laid, heightAt: laid.groundAt })) })])),
  };

window.world = await createWorld({
  ...{ name: 'Bilkent University', seed: SEED, places, views, build },
  onFrame: (seconds, { people }) => frame(seconds, people),
  people: life.people,
  async land(given) {
    given.workers.doOnPage(doneHere);
    begun = beginClosedHouses(given.workers);
    let isLaidBy = null;
    const laying = new Promise(resolve => (isLaidBy = resolve)); // (without workers the page is asked for what stands on it before it knows the ground)
    // before the ground's own tiles, for all that comes next waits for it: a worker does it while the others and the page lay the ground
    const told = given.workers.hurry(() =>
      given.workers.runOrHere(
        'campus standing',
        () => null,
        async () => standingPlaces(await laying, ground.roads),
        1,
        readyForLand(given.workers),
      ),
    );
    // the page works the ground out itself while the workers do, for it takes them all more than a second
    const tiles = await beginLand(given.workers, { hasLater: true });
    ground = campusGround(laidPlans);
    flights.push(...ground.flights);
    const isIdle = () => !!standing && given.isIdle(); // (the page goes on with what needs only the ground)
    isLaidBy(
      createLaidLand({ ...given, isIdle, begun: tiles, ...ground, ...BORDER, uniforms: light, rim: COUNTRY.rim, builders: given.workers }),
    );
    laid = await laying;
    // how high it all stands is known by the time it is built, while the page sets out the people
    return Object.assign(laid, {
      told: told.then(all => {
        standing = { ...all, surfaceAt: (x, z) => laid.surfaceAt(x, z) };
        const { furnished, pits, low } = standing;
        raised = given.workers.hurry(() =>
          given.workers.runOrHere(
            'campus heights',
            () => ({ furnished, pits, low }),
            () => standingHeights(laid, standing),
            1,
            readyForLand(given.workers),
          ),
        );
        return standing;
      }),
    });
  },
  sound(given) {
    const house = soundsOfHouse(given.camera.position),
      school = createSoundPlaces(schoolSounds),
      surfaceAt = (x, z, inside) => (inside || !isSoil(laid.surfaceAt(x, z)) ? 'stone' : 'earth');
    return createWorldSound({
      ...given,
      surfaceAt,
      life: life.sounds({ strikes: laid.strikes, levels: VOICE_LEVELS }),
      also(sound) {
        const hour = given.air.time * 24;
        house.play(sound, hour);
        school.play(sound, hour);
      },
    });
  },
  map: drawMap,
  search: { entries: groups },
  addresses: { plans, isFree: (x, z, room, gone) => (isClear ??= clearOfTrees(standing.trees))(x, z, room, gone) },
  grass: { clearAt: isGrown },
  // (an hour of its day is four minutes of ours: who sits down in a lesson has time to write something)
  sky: { hour: views[0].hour, dayMinutes: 96, sees: COUNTRY.sees, ...NIGHT, fill: 3 },
  picture: { grade: { open: 1.8, contrast: 0.06, vignette: 0.16 } },
  quality: { opens: 'high' },
  workers: { script: new URL('./worker.js', import.meta.url) },
  context: { near: 0.18, far: 21000 }, // near enough that no wall is cut away before whoever leans on it and looks askew
  tells: true,
  ...{ houses: false, trees: false, lamps: false },
});
