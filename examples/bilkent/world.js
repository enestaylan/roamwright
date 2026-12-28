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
import { VISITOR_PACE } from 'roamwright/motion/visitor/walk-and-fly.js';
import { createWorldMap } from 'roamwright/rendering/maps/world-map.js';
import { standClosedHouses } from 'roamwright/rendering/premises/closed-houses.js';
import { createWalkInBuilding } from 'roamwright/rendering/premises/walk-in-building.js';
import { createWalkInKit } from 'roamwright/rendering/premises/walk-in-kit.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { lightStreets } from 'roamwright/rendering/towns/street-light-map.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';
import { createCampusAir, createMirroredSky } from './air.js';
import { closedBody } from './bodies.js';
import { BUILDINGS, plans } from './buildings/index.js';
import { HOUSES } from './data/houses.js';
import { CREDITS } from './data/map.js';
import { campusGround } from './ground.js';
import { places, views } from './place.js';
import { plantCampus } from './planting.js';
import { raiseStatue } from './statue.js';
import { buildThings } from './things.js';

const mirrored = createMirroredSky(),
  kit = createWalkInKit({ mirrored: mirrored.texture, dayWindow: 1.1, sunBounce: 0.5, dayLamp: 0.2 }),
  tellAir = createCampusAir(kit.glass);

const closed = HOUSES.filter(({ file }) => !BUILDINGS[file]), // those that nobody walks into yet
  ground = campusGround(plans),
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

let frame = () => {};

function build(world) {
  const { worldGroup: group, spaces, land, camera, visitor } = world,
    premises = plans.map(plan => createWalkInBuilding({ plan, kit, parent: group, spaces })),
    faces = new CityFaces(),
    { lamps, solids } = buildThings(faces, land.groundAt);
  standClosedHouses({ plans: closed.map(house => closedBody(house, land.groundAt)), kit, parent: group, spaces });
  group.add(cityMesh(faces, kit.outside));
  raiseStatue(group);
  addHouses(spaces, solids, { room: 0.2 });
  lightStreets(kit.uniforms, { items: lamps, houses: [] });
  const isHard = new Set(['asphalt', 'flags', 'setts', 'granite', 'concrete', 'tile']),
    trees = plantCampus(world, (x, z) => !isHard.has(land.surfaceAt(x, z)) && !outlines.some(points => insidePolygon(points, x, z)));
  const body = { x: 0, y: 0, z: 0, vx: 0, vz: 0, radius: 0.3, visitor: true };
  let stands = false;
  trees.ready.then(() => (stands = true));
  frame = seconds => {
    mirrored.paint(world.sky.env);
    kit.update(seconds, tellAir(world.sky, seconds));
    camera.updateMatrixWorld();
    const { player } = visitor,
      isAfoot = visitor.going?.() === 'walk';
    Object.assign(body, { x: player.x, y: player.y - VISITOR_PACE.eye, z: player.z, vx: player.vx, vz: player.vz });
    for (const each of premises) each.update(seconds, { camera, bodies: isAfoot ? [body] : [], visitor: isAfoot ? body : null });
    if (isAfoot && (body.vx !== player.vx || body.vz !== player.vz)) Object.assign(player, { vx: body.vx, vz: body.vz }); // a door that turns takes them along
    trees.update();
    world.canvas.dataset.settled = String(stands);
  };
}

window.world = await createWorld({
  ...{ name: 'Bilkent University', seed: 11, places, views, build },
  onFrame: seconds => frame(seconds),
  land: given => createLaidLand({ ...given, ...ground, builders: given.workers, uniforms: kit.uniforms, material: kit.outside }),
  map: drawMap,
  sky: { hour: views[0].hour, dayMinutes: 48 },
  workers: { script: new URL('./worker.js', import.meta.url) },
  context: { far: 4200 },
  ...BARE_PAGE,
  ...{ houses: false, trees: false, people: false, lamps: false },
});
