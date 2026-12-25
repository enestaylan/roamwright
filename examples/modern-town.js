/**
 * The town-of-today page: a quarter of streets, shops, flats, offices and towers by a river, all from a seed, by day, in rain and by
 * night.
 * @module
 */

import { createOrbitCamera } from 'roamwright';
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { quarterBounds, skylineHouses } from 'roamwright/geometry/towns/city-skyline.js';
import { bridgeSolids, buildSuspensionBridge } from 'roamwright/geometry/towns/landmark-bridge.js';
import { beside, sectionAt } from 'roamwright/geometry/towns/street-plan.js';
import { orderVehicles } from 'roamwright/geometry/vehicles/vehicle-jobs.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { createSpaces } from 'roamwright/motion/solids/spaces.js';
import { createWind } from 'roamwright/motion/weather/wind.js';
import { createCityFerry } from 'roamwright/rendering/towns/city-ferry.js';
import { cityGlassUniforms } from 'roamwright/rendering/towns/city-glass.js';
import { createCityLight } from 'roamwright/rendering/towns/city-light.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { createCityPicture } from 'roamwright/rendering/towns/city-picture.js';
import { createCityQuarterView } from 'roamwright/rendering/towns/city-quarter-view.js';
import { createCityRiver } from 'roamwright/rendering/towns/city-river.js';
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';
import { createRainStreaks } from 'roamwright/rendering/sky/rain-streaks.js';
import { createWorldMap } from 'roamwright/rendering/maps/world-map.js';
import { createWetStreetMirror } from 'roamwright/rendering/towns/city-wet-mirror.js';
import { createStreetBeams } from 'roamwright/rendering/vehicles/street-beams.js';
import { createStillSunShadow } from 'roamwright/rendering/shadows/still-sun-shadow.js';
import { lightStreets } from 'roamwright/rendering/towns/street-light-map.js';
import { paintStreetPeople } from 'roamwright/rendering/towns/street-people.js';
import { createStreetTrees } from 'roamwright/rendering/towns/street-trees.js';
import { WALK_AND_FLY_KEYS, createKeyGuide } from 'roamwright/runtime/pages/key-guide.js';
import { createWalkAndFly } from 'roamwright/motion/visitor/walk-and-fly.js';
import { initExample } from './stage.js';
import { townLandmarks } from './modern-town-landmarks.js';
import { peopleTown, townWorkers } from './modern-town-people.js';
import { setTraffic, standingAbout } from './modern-town-traffic.js';
import { metWith } from './modern-town-peoples.js';
import './modern-town-kinds.js';

const { canvas, renderer, camera, scene, worldGroup, seed, random, noise } = initExample({ seed: 7, fov: 50, antialias: false });
const params = new URL(location.href).searchParams;
const hour = { rain: params.has('rain'), night: params.has('night') };

// What moves in it is made on workers while the town is laid out.
const workers = townWorkers();
const vehicles = workers.then(async pool => (await Promise.all([orderVehicles(pool), paintStreetPeople(pool)]))[0]);

// The quarter: where everything stands.
const RIVER = 190; // metres broad
const quarter = planQuarter({ seed, landmarks: plan => townLandmarks(plan, RIVER) });
const { legs, nodes } = quarter.plan;
const bounds = quarterBounds(quarter.plan);
const { x0, x1 } = bounds;

// Its light, its surfaces and its windows.
const uniforms = cityUniforms();
const glassUniforms = cityGlassUniforms(uniforms, null);
const light = createCityLight({ scene, renderer, noise, uniforms, glassUniforms });
lightStreets(uniforms, { items: quarter.fittings.items, houses: quarter.houses });

const Batch = createPieceBatch({ renderer, camera });
const view = createCityQuarterView({ Batch, group: worldGroup, quarter, uniforms, glassUniforms, beyond: skylineHouses({ seed, bounds }) });
const ferryAt = (x0 + x1) / 2 - 60, // where she lands along the quay
  bridge = quarter.landmarks.find(({ make }) => make === buildSuspensionBridge),
  bridgeHalf = bridge.size[1] / 2 + 1;
const river = createCityRiver({
  renderer,
  scene,
  camera,
  group: worldGroup,
  material: createCityMaterial(uniforms),
  bounds,
  wide: RIVER,
  gaps: [[bridge.x - bridgeHalf, bridge.x + bridgeHalf]],
  stairs: [ferryAt - 118, ferryAt - 46, ferryAt + 74, ferryAt + 196],
  fended: [[ferryAt - 24, ferryAt + 24]],
});
const picture = createCityPicture({ renderer, scene, camera });
river.light(light.set(hour));

const trees = createStreetTrees({ trees: quarter.fittings.trees, group: worldGroup, uniforms, seed });

// What moves throws its shadow over those of the town, which are drawn only when the view has moved on.
const shadows = createStillSunShadow(renderer, light.sun);
shadows.cloud(hour.rain);
const ferry = createCityFerry({ group: worldGroup, uniforms, x: ferryAt, river });
shadows.moves(ferry.mesh);

// The town is shown as soon as it stands; its traffic and then its people follow as the workers have made them, a frame between them.
const beams = createStreetBeams({ renderer, uniforms });
const parked = standingAbout(quarter, seed);
let traffic = null,
  people = null;
const nextFrame = () => new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve)));
async function fillStreets() {
  const made = await vehicles;
  await nextFrame();
  traffic = setTraffic({
    quarter,
    seed,
    group: worldGroup,
    uniforms,
    glassUniforms,
    beams,
    standing: parked,
    view: { renderer, scene, camera },
    made,
    count: 84,
  });
  for (const mesh of traffic.fleet.meshes) shadows.moves(mesh);
  await nextFrame();
  people = peopleTown({
    quarter,
    traffic,
    pool: await workers,
    seed,
    group: worldGroup,
    scene,
    renderer,
    camera,
    sun: light.sun,
    uniforms,
    shadows,
    count: Number(params.get('people') ?? 420),
    city: params.get('city') ?? 'american',
    season: params.get('season') ?? (hour.rain ? 'wet' : 'cool'),
    heads: Number(params.get('heads') ?? 8),
    people: metWith(params.get('meet')),
    getWind: () => wind,
  });
}

const { wind, uniforms: windUniforms, update: updateWind } = createWind({ speed: 2 });
const wetStreet = createWetStreetMirror({ renderer, scene, camera, uniforms, bounds });
const rain = createRainStreaks({ capacity: 5000, windUniforms, random });
rain.color.set(0x7d868c);
scene.add(rain.mesh);

// The viewpoints, found in the plan so that every seed has them.
const middleX = (x0 + x1) / 2;
const nearest = (list, x, z) => list.reduce((best, leg) => (awayFrom(leg, x, z) < awayFrom(best, x, z) ? leg : best));
const awayFrom = ({ sections }, x, z) =>
  Math.hypot(sections[Math.floor(sections.length / 2)].x - x, sections[Math.floor(sections.length / 2)].z - z);
const runsBack = ({ way }) => Math.abs(way.pts[0][1] - way.pts.at(-1)[1]) > Math.abs(way.pts[0][0] - way.pts.at(-1)[0]);
const on = ({ way }, s, offset, y) => {
  const [x, z] = beside(sectionAt(way, Math.min(way.length, Math.max(0, s))), offset);
  return [x, y, z];
};
const oldStreet = nearest(
  legs.filter(leg => leg.kind === 'street' && !runsBack(leg)),
  middleX - 120,
  -70,
);
const avenue = nearest(
  legs.filter(leg => leg.kind === 'avenue' && runsBack(leg)),
  middleX,
  -110,
);
const cross = nodes[avenue.to];
const walkOf = leg => leg.half + leg.walks[0] * 0.45;
// A place before a house's front: metres along it from its middle, out from it and up.
const before = ({ footprint: [from, to], y }, along, out, up) => {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]),
    way = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
  return [(from[0] + to[0]) / 2 + way[0] * along - way[1] * out, y + up, (from[1] + to[1]) / 2 + way[1] * along + way[0] * out];
};
// How well a shop front shows: in the sun, with an awning, no tree close before it.
const shows = house => {
  const [x0, , z0] = before(house, 0, 0, 0),
    [x1, , z1] = before(house, 0, 1, 0);
  return (
    (light.way.x * (x1 - x0) + light.way.z * (z1 - z0) > 0.25 ? 6 : 0) +
    (z1 - z0 > 0.9 && z0 > bounds.edge - 60 ? 6 : 0) +
    (house.look.dress.has.awnings ? 6 : 0) +
    Math.min(6, treesBefore(house))
  );
};
const treesBefore = house => {
  const [x, , z] = before(house, -1.5, 3, 0);
  return Math.min(...quarter.fittings.trees.map(tree => Math.hypot(tree.x - x, tree.z - z)));
};
const shops = quarter.houses.filter(
  ({ look, sides, style }) => look.dress.ground === 'shop' && sides[0] === 'street' && ['walkup', 'mansion', 'terrace'].includes(style),
);
const shop = shops.reduce((best, house) => (shows(house) > shows(best) ? house : best));
// A place over a flat roof of middling height from which one looks over other roofs: the one with the least standing up close before it.
const over = ({ x, y, z, height }) => [x + 16, y + height + 11, z + 20];
const crowded = house => {
  const [x, y, z] = over(house);
  let sum = Math.hypot(house.x - middleX - 110, house.z + 75) * 0.01;
  for (const other of quarter.houses)
    for (const ahead of [0, 14, 28, 42])
      if (other.y + other.height > y - 9 - ahead * 0.1 && insidePolygon(other.footprint, x - ahead * 0.72, z - ahead * 0.69))
        sum += 4 - ahead / 14;
  return sum;
};
const lookout = quarter.houses
  .filter(({ look, height, x, z }) => look.style.roof === 'flat' && height > 19 && height < 34 && z > -230 && Math.abs(x - middleX) < 230)
  .reduce((best, house) => (crowded(house) < crowded(best) ? house : best));
// Before the nose of the page's own carrier that stands nearest the middle, on the side of the road.
const carrier = parked
  .filter(({ name }) => name === 'carrier')
  .reduce((best, one) => (Math.hypot(one.x - middleX, one.z + 90) < Math.hypot(best.x - middleX, best.z + 90) ? one : best));
const byCarrier = (aside, up, ahead) => {
  const [c, s] = [Math.cos(carrier.yaw), Math.sin(carrier.yaw)];
  return [carrier.x + aside * c + ahead * s, carrier.y + up, carrier.z - aside * s + ahead * c];
};
const views = {
  street: { eye: on(oldStreet, 9, walkOf(oldStreet) * 0.62, 1.68), target: on(oldStreet, 40, 0.4, 4.6) },
  front: { eye: before(shop, -4.6, 5.4, 1.62), target: before(shop, 1.6, 0, 2.5) },
  crossing: { eye: on(avenue, avenue.crossings[1][0] - 8, avenue.half + 2.4, 1.68), target: [cross.x, 4.2, cross.z] },
  carrier: { eye: byCarrier(3.3, 1.5, 3.4), target: byCarrier(0, 0.85, -0.1) },
  roofs: { eye: over(lookout), target: [lookout.x - 34, lookout.y + lookout.height - 5, lookout.z - 28] },
  river: { eye: [middleX - 150, 1.2, bounds.edge + 78], target: [middleX - 40, 19, -40] },
  ferry: { eye: [middleX - 96, 1.7, bounds.edge - 1.4], target: [middleX - 52, -1.6, bounds.edge + 12] },
  air: { eye: [middleX - 230, 150, 190], target: [middleX + 10, 12, -120] },
};

const groundAt = (x, z) => (z > bounds.edge ? -3.2 : 0);
const orbit = createOrbitCamera({
  camera,
  canvas,
  renderer,
  scene,
  views,
  initialView: params.get('view') in views ? params.get('view') : 'street',
  groundAt,
  minClearance: 1.5,
  minDistance: 2,
  maxDistance: 620,
  maxPolarAngle: Math.PI * 0.62,
  baseFov: 50,
  maxFov: 72,
  far: 2600,
  enablePan: true,
  onDraw: () => {},
});

// The visitor's own way through the quarter and over its river, round the houses and not through them.
const sky = createSpaces({
  id: 'town',
  flyable: true,
  ground: groundAt,
  cx: middleX,
  cz: (bounds.back + bounds.edge + 130) / 2,
  bx: (x1 - x0) / 2 + 60,
  bz: (bounds.edge + 130 - bounds.back) / 2,
});
const standing = [...quarter.houses, ...quarter.landmarks.filter(landmark => landmark !== bridge)];
addHouses(sky, [
  ...standing.map(({ footprint, y, height }) => ({ points: footprint, y0: y - 4, y1: y + height })),
  ...bridgeSolids(bridge),
]);
const about = document.getElementById('fly');
const visitor = createWalkAndFly({
  camera,
  canvas,
  orbit,
  spaces: sky,
  pace: { flightCeiling: 320 },
  onChange(going) {
    about.setAttribute('aria-pressed', String(going === 'fly'));
    document.body.classList.toggle('going', going !== null);
    if (going) for (const button of document.querySelectorAll('[data-view]')) button.setAttribute('aria-pressed', 'false');
  },
  onKey: event => event.code === 'KeyN' && !event.repeat && (document.getElementById('night').click(), true),
});
about.addEventListener('click', () => visitor.begin(visitor.going() !== 'fly'));
// A viewpoint is taken from wherever the visitor has got to.
for (const button of document.querySelectorAll('[data-view]')) button.addEventListener('click', visitor.end, true);
createKeyGuide({ keys: [...WALK_AND_FLY_KEYS, ['M · N', 'map · day or night']], root: document.querySelector('.caption'), corner: false });

// The map: the town's own plan, and what in it has a name.
const named = (name, kind, { x, z }, desc) => ({ name, kind, x, z, desc });
const [hall, tower] = quarter.landmarks;
const map = createWorldMap({
  land: {
    name: 'The river quarter',
    waterLevel: -1,
    streets: legs.map(({ way, half }) => ({ line: way.pts, width: half * 2 })),
    houses: standing.map(({ footprint }) => ({ outline: footprint })),
  },
  spaces: sky,
  visitor,
  places: [
    named('The domed hall', 'landmark', hall, 'Under its dome the quarter meets.'),
    named('The stepped tower', 'landmark', tower, 'The highest roof of the quarter.'),
    named('The footbridge', 'landmark', bridge, 'It hangs over the river from two towers.'),
    named('The ferry stage', 'landmark', { x: ferryAt, z: bounds.edge }, 'The ferry lands here and crosses again.'),
    named('The old street', 'district', sectionAt(oldStreet.way, oldStreet.way.length / 2), 'Terraces and shops.'),
    named('The avenue', 'district', cross, 'Trees, trams and offices.'),
  ],
});

for (const name of ['rain', 'night']) {
  const button = document.getElementById(name);
  button.setAttribute('aria-pressed', String(hour[name]));
  button.addEventListener('click', () => {
    hour[name] = !hour[name];
    shadows.cloud(hour.rain);
    button.setAttribute('aria-pressed', String(hour[name]));
    river.light(light.set(hour));
  });
}

// By night the clock goes on from the evening to the small hours, an hour in two minutes, and windows with it.
const EVENING = 20.5;
const SMALL_HOURS = 28;
let night = 0; // seconds the night has lasted

let drawn = 0,
  built = false,
  last = 0,
  sized = [0, 0];
function frame(now) {
  const seconds = now / 1000,
    dt = Math.min(0.1, seconds - last);
  visitor.update(dt);
  map.update(dt);
  night = hour.night ? night + dt : 0;
  light.tell(Math.min(SMALL_HOURS, EVENING + night / 120));
  // what is still to be made gets a share of the time that passes, not of the frames: on a busy device a frame may last a second
  const done = view.update(camera.position, drawn ? Math.min(0.4, Math.max(0.004, (seconds - last) * 0.3)) : 0.8),
    moved = light.follow(camera);
  trees.update(camera.position);
  shadows.begin();
  ferry.update(dt, seconds, camera);
  const drives = traffic?.update(dt, camera, hour.night),
    clothed = people?.update(dt, drives, hour.night) ?? false;
  if (moved || drawn < 3 || built !== done) renderer.shadowMap.needsUpdate = true;
  built = done;
  canvas.dataset.settled = String(done && clothed);
  rain.mesh.visible = hour.rain;
  updateWind(seconds);
  rain.update(camera.position, seconds, hour.rain ? 1 : 0, 0.7);
  if (canvas.width !== sized[0] || canvas.height !== sized[1]) {
    sized = [canvas.width, canvas.height];
    picture.size();
    wetStreet.size();
  }
  renderer.info.reset();
  const road = quarter.heightAt(camera.position.x, camera.position.z);
  beams.draw(hour.night);
  wetStreet.draw(road, hour.rain && camera.position.y < road + 14, drawn);
  river.draw(seconds, drawn);
  picture.draw(seconds - last);
  last = seconds;
  if (!drawn++) fillStreets();
  canvas.dataset.triangles = String(renderer.info.render.triangles);
  canvas.dataset.draws = String(renderer.info.render.calls);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
