/**
 * The main campus of Bilkent University in Ankara as it stands today. The place is data (`data/`, `place.js`, one file a building in
 * `buildings/`); all that is built of it is the engine's.
 * @module
 */
import * as THREE from 'three';
import { BARE_PAGE, createWorld } from 'roamwright';
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { flowerBed } from 'roamwright/geometry/plants/flower-bed.js';
import { createStrewnPaving } from 'roamwright/rendering/land/strewn-paving.js';
import { createWorldMap } from 'roamwright/rendering/maps/world-map.js';
import { standClosedHouses } from 'roamwright/rendering/premises/closed-houses.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { createStatue } from 'roamwright/rendering/people/statue.js';
import { lightStreets } from 'roamwright/rendering/towns/street-light-map.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';
import { standWorldPremises } from 'roamwright/rendering/world/world-premises.js';
import { closedBody } from './bodies.js';
import { BUILDINGS, plans } from './buildings.js';
import { HOUSES } from './data/houses.js';
import { CREDITS, WATERS } from './data/map.js';
import { campusGround } from './ground.js';
import { places, views } from './place.js';
import { plantCampus } from './planting.js';
import { founder } from './statue.js';
import { buildThings, floatingThere, flowersAt, strewnThere } from './things.js';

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

const isHard = new Set(['asphalt', 'flags', 'setts', 'granite', 'concrete', 'tile']);
// What people walk on in the square: leaves lie there, but not in the water.
const isTrodden = land => {
  const waters = [WATERS.square, WATERS.bubble].map(readMapLine);
  return (x, z) =>
    ['setts', 'granite', 'concrete', 'flags'].includes(land.surfaceAt(x, z)) && !waters.some(points => insidePolygon(points, x, z));
};
function standFlowers(parent, groundAt) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 });
  for (const bed of flowersAt(groundAt)) {
    const { position, normal, color, index } = flowerBed(bed),
      geometry = new THREE.BufferGeometry();
    for (const [name, numbers] of Object.entries({ position, normal, color }))
      geometry.setAttribute(name, new THREE.BufferAttribute(numbers, 3));
    parent.add(new THREE.Mesh(geometry.setIndex(new THREE.BufferAttribute(index, 1)), material));
  }
}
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
  standFlowers(group, land.groundAt);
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
  lightStreets(kit.uniforms, { items: lamps, houses: [] });
  let stands = false;
  Promise.all([trees.ready, statue.ready]).then(() => (stands = true));
  frame = seconds => {
    premises.update(seconds);
    trees.update();
    world.canvas.dataset.settled = String(stands);
  };
}

window.world = await createWorld({
  ...{ name: 'Bilkent University', seed: 11, places, views, build },
  onFrame: seconds => frame(seconds),
  land: given => createLaidLand({ ...given, ...ground, builders: given.workers }),
  map: drawMap,
  sky: { hour: views[0].hour, dayMinutes: 48 },
  workers: { script: new URL('./worker.js', import.meta.url) },
  context: { far: 4200 },
  ...BARE_PAGE,
  ...{ houses: false, trees: false, people: false, lamps: false },
});
