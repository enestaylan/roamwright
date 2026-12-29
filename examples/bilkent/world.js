/**
 * The main campus of Bilkent University in Ankara as it stands today. The place is data (`data/`, `place.js`, one file a building in
 * `buildings/`); all that is built of it is the engine's.
 * @module
 */
import { BARE_PAGE, createWorld } from 'roamwright';
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { createWorldMap } from 'roamwright/rendering/maps/world-map.js';
import { standClosedHouses } from 'roamwright/rendering/premises/closed-houses.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { lightStreets } from 'roamwright/rendering/towns/street-light-map.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';
import { standWorldPremises } from 'roamwright/rendering/world/world-premises.js';
import { closedBody } from './bodies.js';
import { BUILDINGS, plans } from './buildings.js';
import { HOUSES } from './data/houses.js';
import { CREDITS } from './data/map.js';
import { campusGround } from './ground.js';
import { places, views } from './place.js';
import { plantCampus } from './planting.js';
import { raiseStatue } from './statue.js';
import { campusLife } from './life/people.js';
import { buildThings } from './things.js';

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

const isHard = new Set(['asphalt', 'flags', 'setts', 'granite', 'concrete', 'tile']);
const DUSK = 0.3; // of a day's light in the rooms, below which the buses' lamps are lit
let frame = () => {};

function build(world) {
  const { worldGroup: group, spaces, land } = world,
    premises = standWorldPremises(world, { plans }),
    { kit } = premises,
    faces = new CityFaces(),
    { lamps, solids } = buildThings(faces, land.groundAt),
    trees = plantCampus(world, (x, z) => !isHard.has(land.surfaceAt(x, z)) && !outlines.some(points => insidePolygon(points, x, z)));
  standClosedHouses({ plans: closed.map(house => closedBody(house, land.groundAt)), kit, parent: group, spaces });
  group.add(cityMesh(faces, kit.outside));
  raiseStatue(group);
  addHouses(spaces, solids, { room: 0.2 });
  lightStreets(kit.uniforms, { items: lamps, houses: [] });
  const buses = life.show(world, kit.glass);
  let stands = false;
  Promise.all([trees.ready, buses.ready]).then(() => (stands = true));
  frame = (seconds, people) => {
    premises.update(
      seconds,
      people?.movers.flatMap(({ bodies }) => bodies),
    );
    trees.update();
    life.update(world.camera, seconds, kit.glass.uDaylight.value[0] < DUSK);
    world.canvas.dataset.settled = String(stands);
  };
}

window.world = await createWorld({
  ...{ name: 'Bilkent University', seed: 11, places, views, build },
  onFrame: (seconds, { people }) => frame(seconds, people),
  people: life.people,
  land: given => createLaidLand({ ...given, ...ground, builders: given.workers }),
  map: drawMap,
  sky: { hour: views[0].hour, dayMinutes: 48 },
  workers: { script: new URL('./worker.js', import.meta.url) },
  context: { far: 4200 },
  ...BARE_PAGE,
  ...{ houses: false, trees: false, lamps: false },
});
