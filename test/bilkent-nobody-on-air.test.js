import assert from 'node:assert/strict';
import test, { before, describe } from 'node:test';
import { closedPlans } from '../examples/bilkent/bodies.js';
import { BUILDINGS, laidPlans, plans } from '../examples/bilkent/buildings.js';
import { HOUSES } from '../examples/bilkent/data/houses.js';
import { doorsHere } from '../examples/bilkent/dorms/life.js';
import { buildSportsGround } from '../examples/bilkent/dorms/sports-ground.js';
import { EXTRA_POSTS } from '../examples/bilkent/extras/index.js';
import { campusGround, isSoil } from '../examples/bilkent/ground.js';
import { PLAYGROUND } from '../examples/bilkent/lojmans/playground.js';
import { buildSchool } from '../examples/bilkent/lojmans/school.js';
import { buildSlope } from '../examples/bilkent/lojmans/slope.js';
import { INDOORS_HERE } from '../examples/bilkent/life/indoors.js';
import { campusOutdoors, pavedAt } from '../examples/bilkent/life/outdoors.js';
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

test('every seat in use indoors bears the hips and feet of whoever sits there', () => {
  let count = 0;
  const wrong = [];
  for (const { name, rows, plan } of [
    ...Object.entries(INDOORS_HERE)
      .filter(([file]) => !HOUSES_READ.some(house => house.name === file))
      .map(([file, told]) => ({ name: file, rows: told, plan: [BUILDINGS[file].default].flat()[0] })),
    ...HOUSES_READ,
  ]) {
    const building = readBuilding(plan),
      place = placeOf(building),
      drawn = drawnSurfaces();
    for (const cell of building.cells) {
      const { faces, floors } = buildCell(building, cell);
      drawn.add(faces, 'room', place);
      // Keep every floor for staff posts, but draw furniture only where people sit.
      for (const room of cell.rooms) {
        if (!rows.some(row => row.room === room.name && (row.storey ?? 0) === room.storey)) continue;
        if (isFitted(building, room)) addThings(drawn, fitRoom(building, room, floors.get(room.id)).fits, place);
      }
    }
    for (const storey of peopleIndoors(building, rows, { seed: 7 })) {
      const found = restOn(drawn, storey);
      count += found.count;
      wrong.push(...found.wrong.map(each => `${name}: ${each}`));
    }
    for (const { spots, y } of housePosts(HOUSES_READ.filter(house => house.name === name)))
      for (const [x, z] of spots)
        if (Math.abs(drawn.off(x, z, y)) > OFF) wrong.push(`a post of ${name} at ${x.toFixed(1)}, ${z.toFixed(1)}: ${drawn.off(x, z, y)}`);
  }
  assert.deepEqual(wrong, []);
  assert.ok(count > 600, `${count} seats`);
});

test('at the Odeon chairs, steps, stage and floors bear whoever comes, and all walk on them and through nothing', () => {
  const { faces, seats } = odeonBody(),
    { shell } = odeonChair().far,
    drawn = drawnSurfaces(),
    put = ([x, y, z]) => [ODEON.x + x, ODEON.y + y, ODEON.z + z],
    chair = { attributes: { position: { array: shell.position, count: shell.position.length / 3 } }, index: { array: shell.index, count: shell.index.length } }; // prettier-ignore
  drawn.add(faces, 'the Odeon', put);
  // The first footfall outside each double door is on raised stone. Measure from the outer face of the wall.
  const foyer = BUILDINGS.odeon.default,
    doors = doorsOut(foyer).filter(({ wide }) => wide > 1), // (the narrow ones lead to the stairs of the rooms behind its stage)
    out = foyer.front.thick / 2 + 0.3;
  assert.equal(doors.length, 3);
  for (const { x, z, y, nx, nz, wide } of doors)
    for (const across of [-wide / 4, 0, wide / 4])
      assert.ok(
        Math.abs(drawn.off(x + out * nx - across * nz, z + out * nz + across * nx, y)) < OFF,
        `stone outside ${x}, ${z} at ${across}`,
      );
  for (let i = 0; i < seats.length; i += 4)
    drawn.addGeometry(
      chair,
      'a chair',
      placeOf({ at: [ODEON.x + seats[i], ODEON.z + seats[i + 2]], y: ODEON.y + seats[i + 1], turn: seats[i + 3] }),
    );
  const parts = odeonPeople(() => ODEON.y - 6);
  for (const { spots, y } of ODEON_POSTS) for (const [x, z] of spots) assert.ok(Math.abs(drawn.off(x, z, y)) < OFF, `a post at ${x}, ${z}`);
  // the landing before its doors is whole, from the glass to the topmost of the steps
  for (let out = 13.2; out < 17; out += 0.4)
    for (const along of [-4, -2, 0, 2, 4]) assert.ok(Math.abs(drawn.off(ODEON.x + out, ODEON.z + along, ODEON.y + LEVELS.foyer)) < OFF, `no landing ${out} m out`); // prettier-ignore
  let looks = 0;
  for (const part of parts) {
    const { count, wrong } = restOn(drawn, part);
    assert.ok(count > 15, `${count} places`);
    assert.deepEqual(wrong, []);
    const people = createPlacePeople({ ...part, hour: 12.2 }),
      found = { air: [], through: [] };
    for (let second = 0; second < 90; second++) {
      for (let k = 0; k < 10; k++) people.update(0.1, 12.2);
      for (const { ax, az, role, settled } of people.figures.filter(({ out }) => out === 1)) {
        if (RESTING.has(role) && settled > 0) continue;
        looks++;
        const y = part.heightAt(ax, az),
          where = [ax - ODEON.x, y - ODEON.y, az - ODEON.z].map(value => value.toFixed(1)).join(', ');
        // (behind their doors they are in the foyer, a building of its own)
        if (ax - ODEON.x > 5 && ax - ODEON.x < 13.45 && Math.abs(az - ODEON.z) < 12.7) continue;
        if (Math.abs(drawn.off(ax, az, y)) > OFF) found.air.push(where);
        if (drawn.at(ax, az).some(surface => surface.y > y + 0.22 && surface.y < y + 1.7)) found.through.push(where);
      }
    }
    assert.deepEqual(Object.entries(found).map(([what, all]) => [what, [...new Set(all)].slice(0, 12)]), [['air', []], ['through', []]]); // prettier-ignore
  }
  assert.ok(looks > 1000, `${looks} looks`);
  for (const hour of [8.8, 12.2, 17]) {
    const people = createPlacePeople({ ...parts[0], hour });
    people.update(0.1, hour);
    const before = people.figures.filter(({ out, ax, az }) => out === 1 && Math.hypot(ax - ODEON.x - 20, az - ODEON.z) < 14);
    assert.ok(before.length >= 4, `${before.length} before its doors at ${hour}`);
  }
});

// Square metres of level paving, not of road, steps or kerbs, before a door, 9 m out and 4 to either side.
const pavedBefore = ({ x, z, nx, nz }, { isPaved, surfaceAt, heightAt }) => {
  let paved = 0;
  for (let ahead = 0.75; ahead < 9; ahead += 0.5)
    for (let aside = -4; aside <= 4; aside += 0.5) {
      const [u, v] = [x + nx * ahead + nz * aside, z + nz * ahead - nx * aside],
        isLevel = [0.3, -0.3].every(by => Math.abs(heightAt(u + by, v + by) - heightAt(u, v)) < 0.08);
      if (isLevel && isPaved(u, v) && !['asphalt', 'marking', 'granite'].includes(surfaceAt(u, v))) paved += 0.25;
    }
  return paved;
};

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
    { ...standing, surfaceAt: campus.surfaceAt },
  );

  return { campus, outside, parts, standing: standing.blocks };
}

// Whether somebody is in what stands there: its round holds half a body's breadth besides.
const isIn =
  (ax, az) =>
  ({ x, z, r }) =>
    Math.hypot(x - ax, z - az) < r - 0.25;

describe('out of doors', () => {
  let campus, outside, parts, standing, stands;
  before(() => {
    ({ campus, outside, parts, standing } = drawOutside());
    stands = new PointBuckets(standing, 4, ({ r }) => r);
  });
  test('both library entrances are on the walk across the green', () => {
    const green = parts.find(part => part.doors.some(door => door.area === 'library green'));
    const { doorways } = layPlaces(green);
    for (const file of ['library-a', 'library-b'])
      assert.ok(
        doorways.some(({ told }) => told.house?.file === file),
        `no way to ${file}`,
      );
  });
  test('some students are beside every entrance at any hour of the day, whatever is taught, and one group at least by night', () => {
    const groups = parts.filter(part => part.roundTrips),
      // (the Odeon's have people of their own, looked at above; at the sports hall the approaches are too narrow, and before the coffee house its guests sit)
      academic = plans
        .filter(({ name }) => !['Merkez Spor Salonu', 'Odeon', 'Starbucks'].includes(name))
        .flatMap(plan => doorsOut(plan, { houses: plans })),
      at = (door, other) => Math.hypot(door.x - other.x, door.z - other.z) < 0.01,
      friends = (part, hour) => {
        const people = createPlacePeople({ ...part, hour });
        people.update(0.1);
        return people.figures.filter(f => f.out);
      };
    let lesson = 0,
      change = 0;
    const doing = new Set(),
      short = [],
      isPaved = pavedAt(campus.heightAt, campus.surfaceAt);
    for (const door of academic) {
      // The upper door at FF leads onto its balcony.
      if (door.y !== undefined && door.y > groups[0].heightAt(door.x + door.nx * 0.4, door.z + door.nz * 0.4) + 1) continue;
      const matches = groups.filter(p => at(door, p.doors[0]));
      // a porch of several openings side by side is one entrance: the groups stand by its outer ones
      const isOfOnePorch = other =>
        door.nx * Math.sin(other.yaw) + door.nz * Math.cos(other.yaw) > 0.99 && Math.hypot(door.x - other.x, door.z - other.z) < 5;
      if (!matches.length && groups.filter(p => isOfOnePorch(p.doors[0])).length > 1) continue;
      // (nor has the landing of an outer stair room for two groups, and one down into a green, as behind the faculty of art, none at all)
      const isOnLanding = door.y - campus.heightAt(door.x + door.nx * 4, door.z + door.nz * 4) > 1;
      if (!matches.length && isOnLanding) continue;
      if (matches.length !== 1) short.push(`${matches.length} parts at ${door.x}, ${door.z}`);
      if (!matches.length) continue;
      const [part] = matches;
      const mid = friends(part, 11 + 50 / 60),
        count = new Set(mid.map(f => f.kin)).size;
      // (two doors on one narrow porch, as the market's way in and out, share those before them)
      const isShared = academic.some(
        o => o !== door && Math.hypot(o.x - door.x, o.z - door.z) < 9 && o.nx * door.nx + o.nz * door.nz > 0.99,
      );
      // (nor a small paved place between a green and the road, as before AB: nobody waits in the bed beside it)
      const isSmall = pavedBefore(door, { isPaved, surfaceAt: campus.surfaceAt, heightAt: part.heightAt }) < 30;
      if (count < (isShared || isOnLanding || isSmall ? 1 : 2) || count > 4) short.push(`${count} groups at ${door.x}, ${door.z}`);
      for (const f of mid) {
        doing.add(f.role);
        doing.add(f.at);
      }
      lesson += mid.length;
      change += friends(part, 11.4).length;
      for (const hour of [3, 7, 22])
        if (!(isShared || isOnLanding || friends(part, hour).length)) short.push(`nobody at ${hour} at ${door.x}, ${door.z}`);
    }
    assert.deepEqual(short, []);
    assert.ok(change > 100 && Math.abs(change - lesson) < 0.1 * lesson, `${change} between two lectures, ${lesson} in one`);
    for (const what of ['talk', 'phone', 'wait', 'drink', 'ground']) assert.ok(doing.has(what), what);
  });

  test('every seat, step, wall, lawn and place to talk on the campus bears whoever comes to it, under their hips and their feet', () => {
    const found = parts.map(part => restOn(outside, part)),
      count = found.reduce((sum, each) => sum + each.count, 0);
    assert.ok(count > 550, `${count} places`);
    const grown = parts
      // (a terrace a storey over the bank stands over whatever grows there)
      .flatMap(({ stays, heightAt }) =>
        stays.flatMap(({ spots }) => spots.filter(({ x, z }) => heightAt(x, z) < campus.heightAt(x, z) + 3.5)),
      )
      .filter(({ x, z }) => stands.some(x, z, 0, isIn(x, z), true));
    assert.deepEqual(grown.map(({ x, z }) => `${x.toFixed(1)}, ${z.toFixed(1)}`), [], 'a tree, a hedge or a lamp where somebody stays'); // prettier-ignore
    assert.deepEqual(
      found.flatMap(({ wrong }) => wrong),
      [],
    );
  });

  test('whoever keeps a post out of doors stands on the ground', () => {
    for (const { spots, y } of [...OUTDOOR_POSTS, ...EXTRA_POSTS])
      for (const [x, z] of spots) assert.ok(Math.abs(outside.off(x, z, y ?? campus.heightAt(x, z))) < OFF, `at ${x}, ${z}`);
  });

  test('dormitory walks meet the outer face of every entrance', () => {
    for (const { x, z, yaw, house } of doorsHere) {
      const { points } = groundUnder(house),
        inside = d => insidePolygon(points, x + Math.sin(yaw) * d, z + Math.cos(yaw) * d);
      assert.ok(inside(-0.01) && !inside(0.01), house.name);
    }
  });

  // By day and by night: nobody's foot is off the ground, and nobody walks through a wall, a rail, a bench or a tree. The feet of a walker are set on the ground's own height (feet-on-ground.test.js).
  test('whoever is about walks on what is drawn, and through nothing', () => {
    const homes = HOUSES.map(({ line }) => readMapLine(line)),
      // A trip ends just behind the door, inside the cut in the outdoor mesh.
      sills = doorsHere.map(({ x, z, house }) => ({ x, z, points: groundUnder(house).points })),
      found = { air: [], through: [], within: [], falls: [] },
      SQUARE = 8; // metres to a side, in which no more than so many are
    let looks = 0,
      fullest = { many: 0 };
    for (const hour of [8.7, 10.42, 12.7, 18.6, 22])
      for (const part of parts) {
        const people = createPlacePeople({ ...part, hour });
        for (let second = 0; second < 20; second++) {
          for (let k = 0; k < 10; k++) people.update(0.1, hour);
          const about = people.figures.filter(({ out }) => out === 1),
            by = new Map();
          for (const { ax, az } of about) {
            const at = `${Math.round(ax / SQUARE) * SQUARE}, ${Math.round(az / SQUARE) * SQUARE}`,
              many = (by.get(at) ?? 0) + 1;
            by.set(at, many);
            if (many > fullest.many) fullest = { many, at, hour };
          }
          for (const [n, { ax, az, role, settled, speed, ground }] of about.entries()) {
            if ((RESTING.has(role) && settled > 0) || homes.some(home => insidePolygon(home, ax, az))) continue;
            if (sills.some(door => Math.hypot(ax - door.x, az - door.z) < 1 && insidePolygon(door.points, ax, az))) continue;
            looks++;
            const y = part.heightAt(ax, az),
              where = `${ax.toFixed(1)}, ${az.toFixed(1)}`;
            // on the sill of an open house the ground told is that of the pit under its floors: there the feet are on the level before the door
            const isOnSill = isIn(ax, az) && [0.5, 1, 1.5].some(r => [0, 1, 2, 3, 4, 5, 6, 7].some(k => Math.abs(outside.off(ax + r * Math.cos((k * Math.PI) / 4), az + r * Math.sin((k * Math.PI) / 4), ground)) < OFF)); // prettier-ignore
            if (!isOnSill && Math.abs(outside.off(ax, az, y)) > OFF) found.air.push(where);
            if (!isOnSill && Math.abs(ground - y) > 0.45) found.falls.push(`${where}: ${(ground - y).toFixed(2)}`);
            const [over] = outside
              .at(ax, az)
              .filter(surface => surface.y > y + 0.22 && surface.y < y + 1.7)
              .reverse();
            if (over || stands.some(ax, az, 0, isIn(ax, az), true)) found.through.push(where);
            if (
              !(speed > 0.05) &&
              about.some((other, m) => m > n && !(other.speed > 0.05) && Math.hypot(other.ax - ax, other.az - az) < 0.3)
            )
              found.within.push(where);
          }
        }
      }
    assert.ok(looks > 10000, `${looks} looks`);
    assert.ok(fullest.many <= 22, `a crowd of ${fullest.many} at ${fullest.at} at ${fullest.hour}`);
    const limits = { air: 0.0002, through: 0.0006, within: 0.0005, falls: 0.0001 };
    const faults = Object.entries(found).filter(([what, hits]) => hits.length > looks * limits[what]);
    assert.equal(
      faults.length,
      0,
      Object.entries(found)
        .map(([what, hits]) => `${what}: ${hits.length} of ${looks}: ${[...new Set(hits)].slice(0, 24).join('; ')}`)
        .join('\n'),
    );
  });
});
