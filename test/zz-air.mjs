import assert from 'node:assert/strict';
import test, { before, describe } from 'node:test';
import { closedPlans } from '../examples/bilkent/bodies.js';
import { BUILDINGS, laidPlans, plans } from '../examples/bilkent/buildings.js';
import { HOUSES } from '../examples/bilkent/data/houses.js';
import { doorsHere } from '../examples/bilkent/dorms/life.js';
import { buildSportsGround } from '../examples/bilkent/dorms/sports-ground.js';
import { EXTRA_POSTS } from '../examples/bilkent/extras/index.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { PLAYGROUND } from '../examples/bilkent/lojmans/playground.js';
import { buildSchool } from '../examples/bilkent/lojmans/school.js';
import { buildSlope } from '../examples/bilkent/lojmans/slope.js';
import { INDOORS_HERE } from '../examples/bilkent/life/indoors.js';
import { campusOutdoors } from '../examples/bilkent/life/outdoors.js';
import { startRoads } from '../examples/bilkent/life/roads.js';
import { HOUSES_READ, OUTDOOR_POSTS } from '../examples/bilkent/life/staff.js';
import { odeonBody, odeonChair } from '../examples/bilkent/odeon/body.js';
import { AT as ODEON, LEVELS } from '../examples/bilkent/odeon/figures.js';
import { ODEON_POSTS, odeonPeople } from '../examples/bilkent/odeon/life.js';
import { buildYards } from '../examples/bilkent/staff-quarter.js';
import { standingOn } from '../examples/bilkent/standing.js';
import { buildThings } from '../examples/bilkent/things.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { PointBuckets } from '../geometry/ground/point-buckets.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { layAround } from '../geometry/premises/around-house.js';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { groundUnder, readBuilding } from '../geometry/premises/building-plan.js';
import { doorsOut } from '../geometry/premises/doors-out.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom, fittingSteps, isFitted } from '../geometry/premises/room-fittings.js';
import { buildInSquares } from '../geometry/towns/furnished-ways.js';
import { buildPlayYard } from '../geometry/towns/play-yard.js';
import { buildFitting } from '../geometry/towns/street-fittings.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { housePosts } from '../motion/towns/house-people.js';
import { peopleIndoors } from '../motion/towns/people-indoors.js';
import { layPlaces } from '../motion/towns/place-layout.js';
import { createPlacePeople } from '../motion/towns/place-people.js';
import { spotsOnGround } from '../motion/towns/spots-on-ground.js';
import { drawnSurfaces } from './drawn-surfaces.js';

const OFF = 0.03, // metres a seat, a sole or whoever lies may be off what is drawn under them
  // as far as anybody walks: the campus with the staff's quarter, round the coffee house by the traffic lights, before Bilkent Center, and the mosque's gardens
  WALKED = [
    { x0: -550, z0: -960, x1: 340, z1: 690 },
    { x0: 1000, z0: -1640, x1: 1100, z1: -1530 },
    { x0: 730, z0: -1630, x1: 920, z1: -1540 },
    { x0: 960, z0: -1880, x1: 1110, z1: -1700 },
  ],
  SEATED = { sit: 0.17, ground: 0.27, cross: 0.27, lie: 0.27, prone: 0.27 }, // how far before their spot the hips are
  RESTING = new Set([...Object.keys(SEATED), 'lean']);

const placeOf =
  ({ at: [ax, az], y: up, turn }) =>
  ([x, y, z]) => [ax + x * Math.cos(turn) + z * Math.sin(turn), up + y, az - x * Math.sin(turn) + z * Math.cos(turn)];
function addThings(drawn, fits, place) {
  for (const { builders, matrix } of fits)
    for (const builder of Object.values(builders))
      if (builder.count) drawn.addGeometry(builder.build().applyMatrix4(matrix), 'thing', place);
}

// How far whoever has a place is off what is drawn: under both hips, and under both feet.
function misses(drawn, { x, z, yaw, y, perch = 0, footAhead, tilt }, rest, heightAt) {
  const { pitch = 0, roll = 0 } = tilt ?? {},
    ahead = SEATED[rest],
    from = y ?? heightAt(x, z),
    [sin, cos] = [Math.sin(yaw), Math.cos(yaw)],
    off = (u, v, up) => drawn.off(x + cos * u + sin * v, z - sin * u + cos * v, from + up - Math.tan(pitch) * v + Math.tan(roll) * u),
    least = found => found.reduce((best, each) => (Math.abs(each) < Math.abs(best) ? each : best)),
    hips = ahead === undefined ? [] : [-0.12, 0.12].map(u => off(u, ahead - 0.03, rest === 'sit' ? 0.45 : 0)),
    soles = [-0.1, 0.1].map(u =>
      footAhead
        ? off(u, footAhead, -perch)
        : least((ahead === undefined ? [-0.06, 0.08, 0.18] : [0.38, 0.5, 0.62]).map(v => off(u, (ahead ?? 0) + v, -perch))),
    );
  return [...hips, ...soles].filter(each => Math.abs(each) > OFF);
}
function restOn(drawn, { stays, ...ground }) {
  const wrong = [];
  let count = 0;
  for (const { spots, rest = 'sit' } of spotsOnGround(stays, ground))
    for (const spot of spots) {
      count++;
      const off = misses(drawn, spot, rest, ground.heightAt);
      if (off.length) wrong.push(`${rest} at ${spot.x.toFixed(1)}, ${spot.z.toFixed(1)}: ${off.map(each => each.toFixed(2))}`);
    }
  return { count, wrong };
}

// The campus out of doors as it is drawn: its ground, the houses, what stands round them, and its own things.
function drawOutside() {
  const told = campusGround(laidPlans),
    campus = layCountry(told),
    outside = drawnSurfaces(),
    // A house beyond the campus has guests on the walks and drive around it too.
    plots = [
      ...WALKED,
      ...laidPlans.map(plan => {
        const [xs, zs] = [0, 1].map(axis => groundUnder(plan).points.map(point => point[axis]));
        return { x0: Math.min(...xs) - 25, x1: Math.max(...xs) + 25, z0: Math.min(...zs) - 25, z1: Math.max(...zs) + 25 };
      }),
    ];
  campus.tiles.forEach((tile, i) => {
    if (plots.some(({ x0, x1, z0, z1 }) => tile.x1 > x0 && tile.x0 < x1 && tile.z1 > z0 && tile.z0 < z1))
      outside.add(campus.buildTile(i), 'ground');
  });
  const isWalkedBy = ({ at: [x, z] }) => WALKED.some(({ x0, z0, x1, z1 }) => x > x0 - 60 && x < x1 + 60 && z > z0 - 60 && z < z1 + 60);
  for (const plan of [...plans, ...closedPlans(Object.keys(BUILDINGS)).filter(isWalkedBy)]) {
    for (const row of plan.fittings ?? []) {
      const steps = new CityFaces();
      buildFitting(steps, row);
      outside.add(steps, 'steps before a door');
    }
    if (!plan.storeys) continue; // (a plain house, which nobody comes nearer to than its steps)
    const building = readBuilding(plan),
      place = placeOf(building);
    outside.add(buildOutside(building).faces, 'house', place);
    if (!plan.around) continue;
    const [faces, painted] = [new CityFaces(), new CityFaces()],
      { build, things } = layAround(building, plan.around);
    build(faces, painted);
    outside.add(faces, 'round a house', place);
    if (!things.length) continue;
    const steps = fittingSteps({ ...building, stairs: [], walls: [] }, { id: null, name: building.name, y: 0, told: { things, dressing: null } }, [], {}); // prettier-ignore
    let step = steps.next();
    while (!step.done) step = steps.next();
    addThings(outside, step.value.fits, place);
  }
  const things = new CityFaces();
  buildThings(things, campus.heightAt);
  buildSportsGround(things, campus.heightAt);
  buildYards(things, campus.heightAt);
  buildSchool(things, campus.heightAt);
  buildSlope(things, campus.heightAt);
  buildPlayYard(things, PLAYGROUND, { groundAt: campus.heightAt, bareAt: campus.heightAt });
  outside.add(things, 'thing');

  const standing = standingOn({ surfaceAt: campus.surfaceAt, groundAt: campus.heightAt }, told.roads);
  for (const square of buildInSquares(standing.furnished, { heightAt: campus.heightAt })) outside.add(square, 'thing');
  const parts = campusOutdoors(
    campus.heightAt,
    startRoads(campus.heightAt, () => []),
    told.flights,
    standing.blocks,
  );

  return { campus, outside, parts, standing: standing.blocks };
}

// Whether somebody is in what stands there: its round holds half a body's breadth besides.
const isIn =
  (ax, az) =>
  ({ x, z, r }) =>
    Math.hypot(x - ax, z - az) < r - 0.25;

const { campus, outside, parts, standing } = drawOutside(),
  stands = new PointBuckets(standing, 4, ({ r }) => r),
  by = new Map();
const homes = HOUSES.map(({ line }) => readMapLine(line)),
  sills = doorsHere.map(({ x, z, house }) => ({ x, z, points: groundUnder(house).points }));
for (const hour of [8.7, 10.42, 12.7, 18.6, 22])
  for (const [pi, part] of parts.entries()) {
    const people = createPlacePeople({ ...part, hour });
    for (let second = 0; second < 20; second++) {
      for (let k = 0; k < 10; k++) people.update(0.1, hour);
      for (const { ax, az, role, settled, speed, ground, out } of people.figures) {
        if (out !== 1 || (RESTING.has(role) && settled > 0) || homes.some(home => insidePolygon(home, ax, az))) continue;
        if (sills.some(door => Math.hypot(ax - door.x, az - door.z) < 1 && insidePolygon(door.points, ax, az))) continue;
        const y = part.heightAt(ax, az);
        const over = outside.at(ax, az).filter(s => s.y > y + 0.22 && s.y < y + 1.7),
          st = standing.filter(isIn(ax, az)),
          off = outside.off(ax, az, y);
        if (!over.length && !st.length && Math.abs(off) <= OFF && Math.abs(ground - y) <= 0.45) continue;
        const key = `${ax.toFixed(0)},${az.toFixed(0)} part ${pi} ${part.name ?? ''}`,
          e = by.get(key) ?? { n: 0, roles: new Set(), hours: new Set(), what: new Set() };
        e.n++;
        e.roles.add(role + (speed > 0.05 ? '/walks' : '/still'));
        e.hours.add(hour);
        for (const s of over) e.what.add(s.what + (s.y - y).toFixed(1));
        for (const s of st) e.what.add('stand ' + JSON.stringify(s));
        if (Math.abs(off) > OFF) e.what.add('off ' + off.toFixed(2));
        if (Math.abs(ground - y) > 0.45) e.what.add('fall ' + (ground - y).toFixed(2));
        by.set(key, e);
      }
    }
  }
for (const [k, e] of [...by].sort((a, b) => b[1].n - a[1].n))
  console.log(k, e.n, [...e.roles].join(), [...e.hours].join(), [...e.what].slice(0, 5).join(' | '));
