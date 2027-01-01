// What else stands about the campus (examples/bilkent/extras) leaves the campus as it was: on level ground, in no house, water, road, stair, door or other thing, before no named view; and no face of them flickers.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BUILDINGS, laidPlans, plans } from '../examples/bilkent/buildings.js';
import { closedPlans } from '../examples/bilkent/bodies.js';
import { HOUSES } from '../examples/bilkent/data/houses.js';
import { STEPS, WATERS } from '../examples/bilkent/data/map.js';
import { EXTRA_BLOCKS, EXTRA_POSTS, EXTRA_ROWS, extraStays } from '../examples/bilkent/extras/index.js';
import { PICKUP } from '../examples/bilkent/extras/pickup.js';
import { furniture } from '../examples/bilkent/furnished.js';
import { campusGround, crossings, isSoil } from '../examples/bilkent/ground.js';
import { entrances } from '../examples/bilkent/life/entrances.js';
import { campusOutdoors, pavedAt } from '../examples/bilkent/life/outdoors.js';
import { campusGatherings } from '../examples/bilkent/life/people.js';
import { startRoads } from '../examples/bilkent/life/roads.js';
import { TOUR_STOPS } from '../examples/bilkent/life/tour-stops.js';
import { roadSheet } from '../examples/bilkent/outskirts.js';
import { spots, views } from '../examples/bilkent/place.js';
import { roadAt } from '../examples/bilkent/road-looks.js';
import { standingOn } from '../examples/bilkent/standing.js';
import { BENCHES, ROUNDED } from '../examples/bilkent/things.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { createPlaneFinder } from '../geometry/meshes/one-plane.js';
import { doorsOut, mainDoor } from '../geometry/premises/doors-out.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { boxesOf, roundPlacesOf } from '../geometry/towns/fitting-room.js';
import { groundBearing } from '../geometry/towns/feet-on-ground.js';
import { buildInSquares } from '../geometry/towns/furnished-ways.js';
import { buildFitting } from '../geometry/towns/street-fittings.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { createFootLayer } from '../motion/towns/foot-net.js';
import { keptBefore } from '../motion/towns/kept-free.js';
import { layPlaces } from '../motion/towns/place-layout.js';
import { queueSpots } from '../motion/towns/place-settling.js';
import { STANDING } from '../motion/towns/seat-measures.js';
import { createPlacePeople, PLACE_PEOPLE } from '../motion/towns/place-people.js';
import { freeBefore } from '../rendering/world/open-ground.js';
import { carsInBays, solidsOfCars } from '../rendering/vehicles/street-traffic-view.js';
import { bodiesOfFaces } from '../tools/one-plane.mjs';

const AT_WALLS = new Set(['recyclingPoint', 'cashMachine', 'returnBox', 'vendingMachine', 'parcelLockers']),
  EVERYWHERE = [-1e4, -1e4, 1e4, 1e4],
  campus = layCountry(campusGround(plans)),
  placed = EXTRA_ROWS.map(row => ({ row, blocks: roundPlacesOf(row) })),
  named = place => `${place.kind ?? 'one of its people'} at ${place.x.toFixed(1)}, ${place.z.toFixed(1)}`;

const nearLine = (line, x, z) =>
  Math.min(
    ...line.slice(1).map(([bx, bz], i) => {
      const [ax, az] = line[i],
        [dx, dz] = [bx - ax, bz - az],
        share = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(x - ax - dx * share, z - az - dz * share);
    }),
  );

const outlines = HOUSES.map(({ points, line, letter, name }) => ({ line: points ?? readMapLine(line), name: letter ?? name })),
  waters = Object.values(WATERS).filter(water => typeof water === 'string').map(readMapLine), // prettier-ignore
  stairs = STEPS.map(({ line, width }) => ({ line: readMapLine(line), width })),
  { trees, blocks: standing } = standingOn({ surfaceAt: campus.surfaceAt, groundAt: campus.heightAt }, campusGround(plans).roads),
  doors = [
    ...entrances.map(({ x, z }) => [x, z]),
    ...plans.flatMap(plan => {
      const { doors: own, at, turn = 0 } = readBuilding(plan),
        [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      return own
        .filter(({ isOuter, barred }) => isOuter && !barred)
        .map(({ x, z }) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos]);
    }),
  ],
  // the windows and doors in the outer walls, each as the line of the ground before it and the heights between which it is open
  openings = [...plans, ...closedPlans(Object.keys(BUILDINGS)).filter(({ name }) => name.startsWith('Kütüphane'))].flatMap(plan => {
    const { fronts, at, y, turn = 0 } = readBuilding(plan),
      [cos, sin] = [Math.cos(turn), Math.sin(turn)],
      inWorld = (u, w) => [at[0] + u * cos + w * sin, at[1] - u * sin + w * cos];
    return fronts.flatMap(({ from, to, holes }) => {
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1,
        point = u => inWorld(from[0] + ((to[0] - from[0]) * u) / long, from[1] + ((to[1] - from[1]) * u) / long);
      return holes.map(({ u0, u1, v0, v1 }) => ({ line: [point(u0), point(u1)], low: y + v0, high: y + v1 }));
    });
  }),
  kept = [...ROUNDED, ...BENCHES.map(({ x, z }) => ({ x, z, r: 0.5 }))];

// What is wrong with a round place on the ground, `r` metres about it; nothing if all is well.
function wrongAt({ x, z }, r, { wall = false, person = false } = {}) {
  const house = outlines.find(({ line }) => insidePolygon(line, x, z) || (!wall && nearLine([...line, line[0]], x, z) < r)),
    tree = Array.from({ length: trees.length / 5 }, (_, i) => Math.hypot(trees[i * 5] - x, trees[i * 5 + 2] - z)).some(
      far => far < r + (person ? 0.1 : 0.2),
    ),
    door = doors.find(([dx, dz]) => Math.hypot(dx - x, dz - z) < r + (wall ? 0.9 : 1.4));
  return [
    house && `in ${house.name}`,
    waters.some(line => insidePolygon(line, x, z) || nearLine([...line, line[0]], x, z) < r) && 'in the water',
    stairs.some(({ line, width }) => nearLine(line, x, z) < width / 2 + r) && 'on a stair',
    roadSheet().isOnRoad(x, z) && 'on a road',
    tree && 'in a tree',
    door && !person && `before the door at ${door.map(n => n.toFixed(1))}`,
    kept.some(thing => Math.hypot(thing.x - x, thing.z - z) < thing.r * 0.7 + r) && 'in another thing',
  ].filter(Boolean);
}

test('nothing stands in a house, in water, on a road or a stair, before a door or in another thing', () => {
  const off = placed.flatMap(({ row, blocks }) => {
    const wall = AT_WALLS.has(row.kind);
    return [...new Set(blocks.flatMap(block => wrongAt(block, Math.min(0.5, block.r * 0.7), { wall })))].map(
      what => `${named(row)}: ${what}`,
    );
  });
  assert.deepEqual(off, []);
});

test('what stands at a wall hides no window', () => {
  const off = placed
    .filter(({ row }) => AT_WALLS.has(row.kind))
    .filter(({ row }) => {
      const { points } = boxesOf(row)[0],
        ground = campus.heightAt(row.x, row.z),
        from = ([x, z], way) => (x - row.x) * way[0] + (z - row.z) * way[1],
        reach = 0.25, // how far off the wall its back may be
        half = Math.max(...points.map(point => from(point, [row.ax, row.az]))) - reach,
        behind = Math.max(...points.map(point => from(point, [row.az, -row.ax]))); // (its back, which is what is at the wall)
      return [-half, -half / 2, 0, half / 2, half].some(u =>
        openings.some(
          ({ line, low, high }) =>
            nearLine(line, row.x + row.ax * u + row.az * behind, row.z + row.az * u - row.ax * behind) < reach &&
            low < ground + 1.25 &&
            high > ground + 0.2,
        ),
      );
    })
    .map(({ row }) => named(row));
  assert.deepEqual(off, []);
});

test('the ground under each is level, so that none hangs in the air or sinks', () => {
  const off = placed.flatMap(({ row, blocks }) => {
    const heights = blocks.map(({ x, z }) => campus.heightAt(x, z)),
      most = Math.max(...heights) - Math.min(...heights);
    return most > 0.16 ? [`${named(row)}: ${most.toFixed(2)} m from end to end`] : [];
  });
  assert.deepEqual(off, []);
});

test('each foot of each of them is on the ground', () => {
  const off = EXTRA_ROWS.flatMap(row => {
    const [stood] = buildInSquares([row], { heightAt: campus.heightAt }),
      [flat] = buildInSquares([row], { heightAt: () => 0 });
    let most = 0;
    for (let at = 0; at < flat.faces * 12; at += 3) {
      if (flat.position[at + 1] > 0.02) continue;
      const [x, y, z] = stood.position.slice(at, at + 3);
      most = Math.max(most, y - flat.position[at + 1] - campus.heightAt(x, z));
    }
    return most > 0.03 ? [`${named(row)}: ${most.toFixed(2)} m`] : [];
  });
  assert.deepEqual(off, []);
});

// (a stand's chairs stand as high as its table: beyond the edge of the square they would hang in the air)
test('nothing set out on the campus reaches over the edge of a terrace or a step', () => {
  const { furnished } = standingOn({ surfaceAt: campus.surfaceAt, groundAt: campus.heightAt }, campusGround(plans).roads),
    bearing = groundBearing({ heightAt: campus.heightAt });
  assert.ok(furnished.length > 800);
  assert.deepEqual(furnished.filter(row => bearing(row) !== row).map(named), []);
});

test('whoever sits at the stand of a club has the ground of its table under their chair', () => {
  const stands = EXTRA_ROWS.filter(({ kind }) => kind === 'clubStand'),
    seats = [...EXTRA_POSTS, ...extraStays(EVERYWHERE)]
      .filter(({ rest }) => rest === 'sit')
      .flatMap(({ spots: places }) => places.map(place => (Array.isArray(place) ? { x: place[0], z: place[1] } : place)));
  assert.equal(seats.length, stands.length * 2);
  const off = seats.flatMap(({ x, z }) => {
    const [row] = stands.toSorted((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)),
      from = campus.heightAt(x, z) - campus.heightAt(row.x, row.z);
    return Math.abs(from) > 0.03 ? [`${named({ x, z })}: ${from.toFixed(2)} m`] : [];
  });
  assert.deepEqual(off, []);
});

test('none stands across the raised stone edge of a lawn', () => {
  const edges = campusGround(plans).areas.filter(({ edge, points }) => points && edge?.rise > 0.03),
    crosses = ([ax, az], [bx, bz], [cx, cz], [dx, dz]) => {
      const sideOf = (px, pz, qx, qz, x, z) => Math.sign((qx - px) * (z - pz) - (qz - pz) * (x - px));
      return sideOf(ax, az, bx, bz, cx, cz) !== sideOf(ax, az, bx, bz, dx, dz) && sideOf(cx, cz, dx, dz, ax, az) !== sideOf(cx, cz, dx, dz, bx, bz); // prettier-ignore
    },
    sides = points => points.map((point, i) => [point, points[(i + 1) % points.length]]);
  assert.ok(edges.length > 5);
  const off = EXTRA_ROWS.filter(row =>
    boxesOf(row).some(({ points }) =>
      sides(points).some(a => edges.some(({ points: edge }) => sides(edge).some(b => crosses(...a, ...b)))),
    ),
  );
  assert.deepEqual(off.map(named), []);
});

test('no two stand in one another', () => {
  const off = placed.flatMap(({ row, blocks }, i) =>
    placed
      .slice(i + 1)
      .flatMap(other =>
        blocks.some(a => other.blocks.some(b => Math.hypot(a.x - b.x, a.z - b.z) < (a.r + b.r) * 0.8))
          ? [`${named(row)} and ${named(other.row)}`]
          : [],
      ),
  );
  assert.deepEqual(off, []);
});

test('none stands at a lamp, a sign, a bin or anything else set out along the roads', () => {
  const rows = furniture({
    standing: [...ROUNDED, ...EXTRA_BLOCKS],
    crossings: crossings(),
    surfaceAt: campus.surfaceAt,
    isFree: () => true,
  });
  const off = placed.flatMap(({ row, blocks }) =>
    rows
      .filter(({ x, z }) => blocks.some(block => Math.hypot(block.x - x, block.z - z) < block.r + 0.4))
      .map(({ kind, x, z }) => `${named(row)}: at the ${kind} of ${x.toFixed(1)}, ${z.toFixed(1)}`),
  );
  assert.deepEqual(off, []);
});

test('the named views and the places of the man are free of them', () => {
  const off = [];
  for (const { name, eye, look } of views) {
    const way = Math.atan2(look[0] - eye[0], look[2] - eye[2]),
      far = Math.hypot(look[0] - eye[0], look[2] - eye[2]);
    for (const row of EXTRA_ROWS) {
      const [dx, dz] = [row.x - eye[0], row.z - eye[2]],
        aside = Math.abs(((Math.atan2(dx, dz) - way + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (Math.hypot(dx, dz) < Math.min(far, 14) && aside < 0.35) off.push(`${named(row)} before ${name}`);
    }
  }
  for (const [name, { x, z }] of Object.entries(spots))
    for (const row of EXTRA_ROWS) if (Math.hypot(row.x - x, row.z - z) < 2.5) off.push(`${named(row)} at ${name}`);
  assert.deepEqual(off, []);
});

test('whoever keeps a stand, sells, buys or stops there has ground to stand on', () => {
  const people = [...EXTRA_POSTS, ...extraStays(EVERYWHERE)].flatMap(({ spots: places }) =>
    places.map(place => (Array.isArray(place) ? { x: place[0], z: place[1] } : place)),
  );
  assert.ok(people.length > 12);
  assert.deepEqual(people.flatMap(place => wrongAt(place, 0.2, { person: true }).map(what => `${named(place)}: ${what}`)), []); // prettier-ignore
  assert.ok(EXTRA_BLOCKS.length >= EXTRA_ROWS.length);
});

let gatherings;
function outside() {
  if (!gatherings) {
    const { heightAt } = campus,
      life = campusGatherings(campusGround(plans).flights, () => ({ blocks: standing, surfaceAt: campus.surfaceAt }));
    gatherings = {
      parts: life.outdoors(
        heightAt,
        startRoads(heightAt, () => []),
      ),
      posts: life.posts.flatMap(batch => batch.posts),
    };
  }
  return gatherings;
}

test('the approach to V stays on the raised platform and the walk by the square stays east of the planting', () => {
  const { parts } = outside(),
    door = entrances.find(entry => entry.house?.name === 'V'),
    front = mainDoor(doorsOut(plans.find(plan => plan.name === 'V')));
  // The outline is the outside face of the wall. The door is set 16 cm back from that face.
  assert.ok(Math.hypot(door.x - front.x, door.z - front.z) < 0.2, 'the street door under the porch');
  const arts = parts.find(part => part.doors?.some(entry => entry.house?.name === 'V')),
    { doorPlaces } = layPlaces({ ...arts, manners: PLACE_PEOPLE }),
    approach = doorPlaces.find(place => place.told.house?.name === 'V').on;
  assert.ok(approach.off < 3 && Math.abs(arts.heightAt(approach.x, approach.z) - front.y) < 0.2, 'no shortcut down the retaining wall');
  const east = parts.flatMap(part => part.ways).filter(({ line }) => line.some(([x, z]) => Math.hypot(x - 0.3, z + 62) < 0.1));
  assert.ok(east.length && east.every(({ line }) => line.every(([x]) => x > -3)), 'the two strips are continuous');
});

// Test all districts together. An entrance can stand beside another district's table or across its path.
test('standing parties leave room across the campus and face the people or counter they attend', t => {
  const { parts, posts } = outside(),
    ways = parts.filter(part => !part.roundTrips).flatMap(part => part.ways),
    problems = [],
    places = [],
    pairGaps = new Set(),
    visitors = new Map(),
    counters = EXTRA_ROWS.filter(row => row.kind === 'clubStand' || row.kind === 'cart'),
    describe = ({ x, z }, name) => `${name} (${x.toFixed(2)}, ${z.toFixed(2)})`,
    distance = (p, q) => Math.hypot(p.x - q.x, p.z - q.z),
    middle = group => ({ x: group.reduce((s, p) => s + p.x, 0) / group.length, z: group.reduce((s, p) => s + p.z, 0) / group.length }),
    faces = (p, target, name) => {
      if ((target.x - p.x) * Math.sin(p.yaw) + (target.z - p.z) * Math.cos(p.yaw) <= 0)
        problems.push(`${describe(p, name)} faces away from ${describe(target, 'target')}`);
    };
  function visit(group, spot, name, upright) {
    const here = describe(spot, name);
    for (const other of places) {
      if (group === other.group || !(upright || other.upright) || Math.abs(spot.x - other.spot.x) >= 1.2) continue;
      const gap = distance(spot, other.spot);
      if (gap < 1.2) problems.push(`${here} is ${gap.toFixed(2)} m from ${other.here}`);
    }
    places.push({ group, spot, here, upright });
    if (upright && ways.some(({ line }) => nearLine(line, spot.x, spot.z) < 0.85)) problems.push(`${here} in a through walk`);
  }
  for (const part of parts) {
    // A stretch cut off from all doors can hold an empty reservation. Judge the formations that can actually fill.
    if (part.stays.some(stay => stay.rest === 'talk')) {
      const { stayPlaces } = layPlaces({ ...part, manners: PLACE_PEOPLE });
      for (const { told } of stayPlaces) {
        if (told.rest !== 'talk' || told.hours) continue; // customers face the counter
        const { spots } = told,
          gaps = spots.map((spot, i) => distance(spot, spots[(i + 1) % spots.length]));
        if (spots.length === 2 && !part.roundTrips) pairGaps.add(gaps[0].toFixed(2));
        if (spots.length === 3 && Math.max(...gaps) - Math.min(...gaps) < 0.03) problems.push(describe(spots[0], 'regular triangle'));
        // Two friends may take any adjacent pair in a group of three.
        for (const spot of spots) for (const friend of spots) if (friend !== spot) faces(spot, friend, 'friend');
      }
    }
    for (const stay of part.stays) {
      const { rest, spots } = stay;
      for (const spot of spots) {
        visit(stay, spot, rest, STANDING.has(rest) || rest === 'bend');
        if (rest === 'talk' || rest === 'look') {
          const friends = rest === 'look' && spot !== spots[0] ? [spots[0]] : spots.filter(other => other !== spot);
          if (friends.length) faces(spot, middle(friends), rest);
        }
        if (stay.door !== undefined) faces(spot, part.doors[stay.door], 'shuttle');
        const counter = counters.find(row => distance(spot, row) < 3);
        if (counter && (rest === 'wait' || rest === 'talk') && stay.hours) {
          faces(spot, counter, counter.stand?.name ?? 'cart');
          if (!visitors.has(counter)) visitors.set(counter, []);
          visitors.get(counter).push(spot);
        }
      }
    }
    for (const queue of part.queues ?? []) {
      const layer = createFootLayer(part);
      const row = queueSpots({ ...PLACE_PEOPLE.queue, ...queue, layer });
      for (const [i, spot] of row.entries()) {
        visit(queue, spot, 'queue', true);
        if (i) faces(spot, row[i - 1], 'queue');
      }
    }
  }
  assert.ok(pairGaps.size >= 8, 'friends away from entrances always stand the same distance apart');
  for (const post of posts)
    for (const [x, z, yaw] of post.spots) {
      const spot = { x, z, yaw };
      visit(post, spot, post.look, post.rest !== 'sit');
      const counter = counters.find(row => distance(spot, row) < 2.3);
      if (counter && (counter.kind === 'cart' || post.rest === 'sit')) faces(spot, counter, post.look);
      else if (counter && visitors.has(counter)) faces(spot, middle(visitors.get(counter)), post.look);
    }
  for (const bow of TOUR_STOPS) {
    const [guide, ...listeners] = bow;
    visit(bow, guide, 'guide', true);
    faces(guide, middle(listeners), 'guide');
    for (const listener of listeners) {
      visit(bow, listener, 'listener', true);
      faces(listener, guide, 'listener');
    }
  }
  // A group in a protected view (the simit buyers before Law, for example) never comes out.
  const kept = views.map(view => keptBefore(view, { ...view.free, seconds: Infinity })).filter(Boolean),
    expected = extraStays(EVERYWHERE)
      .filter(stay => (stay.rest === 'wait' || stay.rest === 'talk') && !stay.spots.some(p => kept.some(view => view.holds(p.x, p.z))))
      .flatMap(stay => stay.spots);
  for (const counter of counters) {
    const count = expected.filter(p => distance(p, counter) < 3).length,
      found = visitors.get(counter)?.length ?? 0;
    if (count !== found) problems.push(`${found} visitors at ${named(counter)}, expected ${count}`);
  }
  t.diagnostic(`Checked ${places.length} positions in ${parts.length} districts with ${posts.length} staff assignments`);
  assert.ok(places.length > 1500);
  assert.deepEqual(problems, []);
});

test('a visitor waiting at Young TEMA leaves room for both speakers and the steward', () => {
  const table = EXTRA_ROWS.find(row => row.stand?.name === 'YOUNG TEMA'),
    near = ({ x, z }) => Math.hypot(x - table.x, z - table.z) < 3,
    { parts } = outside(),
    stays = parts.flatMap(part => part.stays).filter(stay => near(stay.spots[0])),
    atTable = EXTRA_POSTS.flatMap(({ spots, rest, hours }) => spots.map(([x, z]) => ({ x, z, rest, hours }))).filter(near),
    speakers = stays.find(stay => stay.rest === 'talk' && stay.spots[0].z > table.z).spots,
    waiting = stays.find(stay => stay.rest === 'wait'),
    [visitor] = waiting.spots,
    steward = atTable.find(person => person.rest !== 'sit');
  assert.equal(atTable.length, 2);
  assert.equal(stays.find(stay => stay.rest === 'sit').spots.length, 1);
  assert.equal(speakers.length, 2);
  assert.equal(waiting.spots.length, 1);
  assert.deepEqual(waiting.minutes, [1, 3]);
  assert.deepEqual(waiting.hours, steward.hours);
  assert.deepEqual(wrongAt(visitor, 0.2, { person: true }), []);
  for (const { x, z } of [steward, ...speakers]) {
    const gap = Math.hypot(x - visitor.x, z - visitor.z);
    assert.ok(gap >= 1.2, `only ${gap.toFixed(2)} m to the waiting visitor`);
  }
});

test('walkers diverted around the opening view pass the staffed counters without crossing anyone there', t => {
  const { parts } = outside(),
    counters = EXTRA_ROWS.filter(row => row.kind === 'clubStand' || row.kind === 'cart'),
    keepers = EXTRA_POSTS.filter(post => post.rest !== 'sit').flatMap(post => post.spots),
    byCounter = (x, z) => counters.some(row => Math.hypot(x - row.x, z - row.z) < 3),
    square = parts.find(part => part.stays.some(stay => stay.spots.some(p => byCounter(p.x, p.z))));
  let closest = Infinity,
    near = 0;
  for (const hour of [10, 17.5]) {
    const free = freeBefore({ views }, { start: {} }),
      people = createPlacePeople({ ...square, hour, free });
    free.begin();
    for (let i = 0; i < 120; i++) {
      people.update(0.1, hour);
      free.pass(0.1);
      const waiting = people.figures.filter(f => f.out === 1 && !f.speed && f.role === 'wait' && byCounter(f.ax, f.az));
      for (const f of people.figures) {
        if (f.out !== 1 || f.speed < 0.1) continue;
        for (const [x, z] of keepers) {
          const gap = Math.hypot(f.ax - x, f.az - z);
          if (gap < 6) near++;
          closest = Math.min(closest, gap);
        }
        for (const other of waiting) if (other.kin !== f.kin) closest = Math.min(closest, Math.hypot(f.ax - other.ax, f.az - other.az));
      }
    }
  }
  t.diagnostic(`Closest pass at the counters: ${closest.toFixed(2)} m in ${near} nearby observations`);
  assert.ok(near > 0);
  assert.ok(closest >= 0.46, `only ${closest.toFixed(2)} m to a keeper or waiting visitor`);
});

test('who meets before a door stands on the paving, and not in the green along the wall', () => {
  const land = layCountry(campusGround(laidPlans)), // with the paving round the houses that nobody enters
    ground = { blocks: standing, surfaceAt: land.surfaceAt },
    parts = campusOutdoors(
      land.heightAt,
      startRoads(land.heightAt, () => []),
      campusGround(laidPlans).flights,
      ground,
    ),
    atDoors = parts.filter(({ doors, stays }) => doors?.length === 1 && stays.length),
    spots = atDoors.flatMap(({ stays }) =>
      stays.filter(({ rest }) => ['talk', 'wait', 'phone'].includes(rest)).flatMap(stay => stay.spots),
    );
  assert.ok(atDoors.length > 20 && spots.length > 60, `${spots.length} at ${atDoors.length} doors`);
  // (before a few doors there is no paving wide enough for a group)
  const paved = pavedAt(land.heightAt, land.surfaceAt),
    isPaved = ({ x, z }) => paved(x, z),
    onGreen = atDoors.filter(({ stays }) =>
      stays.some(stay => ['talk', 'wait', 'phone'].includes(stay.rest) && !stay.spots.every(isPaved)),
    );
  assert.ok(onGreen.length <= 8, onGreen.map(({ doors: [{ x, z }] }) => `${x.toFixed(1)}, ${z.toFixed(1)}`).join('; '));
  assert.ok(!onGreen.some(({ doors: [{ x, z }] }) => Math.hypot(x + 162.4, z - 112.7) < 1), 'AB has paving by its steps');
});

test('those who stand about are spread over the campus: nowhere is there a knot of them', () => {
  const upright = outside()
      .parts.flatMap(({ stays = [] }) => stays)
      .filter(({ rest, roofed }) => ['talk', 'wait', 'phone'].includes(rest) && !roofed) // (at a bus stop one waits together)
      .flatMap(({ spots }) => spots),
    knots = upright
      .map(({ x, z }) => ({ x, z, near: upright.filter(other => Math.hypot(other.x - x, other.z - z) < 6).length }))
      .filter(({ near }) => near > 8); // three parties; the terrace had seventeen in one place
  assert.ok(upright.length > 400, `${upright.length} stand about`);
  assert.deepEqual(
    knots.map(({ x, z, near }) => `${near} at ${x.toFixed(1)}, ${z.toFixed(1)}`),
    [],
  );
});

test('nobody walks through one of them on the way to a seat, a door or a cart', () => {
  const { heightAt } = campus,
    // (a bound first: a thousand people are asked at each step)
    grounds = EXTRA_ROWS.flatMap(row => boxesOf(row).map(({ points }) => ({ row, points, far: Math.max(...points.map(([x, z]) => Math.hypot(x - row.x, z - row.z))) }))), // prettier-ignore
    parts = campusOutdoors(heightAt, startRoads(heightAt, () => []), campusGround(plans).flights, { blocks: standing, surfaceAt: campus.surfaceAt }), // prettier-ignore
    through = new Set();
  for (const part of parts) {
    if (part.roundTrips) continue; // (those run on the lawns)
    const people = createPlacePeople({ ...part, hour: 10 });
    for (let k = 0; k < 300; k++) {
      people.update(0.2, 10);
      for (const { out, ax, az } of people.figures)
        if (out > 0)
          for (const { row, points, far } of grounds)
            if (Math.hypot(ax - row.x, az - row.z) <= far && insidePolygon(points, ax, az)) through.add(named(row));
    }
  }
  assert.deepEqual([...through], []);
});

test('no two faces of one of them lie in one plane and flicker', () => {
  const wrong = EXTRA_ROWS.flatMap(row => {
    const faces = new CityFaces(),
      finder = createPlaneFinder({ reach: 40, least: 0.001 });
    buildFitting(faces, { ...row, x: 0, y: 0, z: 0, ax: 1, az: 0 });
    for (const body of bodiesOfFaces(faces, row.kind)) finder.add(body);
    return finder.find().map(({ area, at }) => `${named(row)}: ${area.toFixed(4)} m2 at ${at.map(value => value.toFixed(2)).join(', ')}`);
  });
  assert.deepEqual(wrong, []);
});

test('the waiting cab is entirely inside the kerb and clear of the through lanes', () => {
  const cars = carsInBays([PICKUP.bay], { heightAt: campus.heightAt, taken: 1 });
  assert.equal(cars[0].name, 'taxi');
  assert.equal(cars[0].look.crew, 1);
  for (const [x, z] of solidsOfCars(cars)[0].points) {
    const road = roadAt(x, z);
    assert.ok(roadSheet().isOnRoad(x, z));
    assert.ok(['asphalt', 'marking'].includes(campus.surfaceAt(x, z)));
    assert.ok(Math.hypot(road.x - x, road.z - z) > road.half + 0.2);
  }
});

test('the spur to the dormitory lawn starts below the last stair and clears its rails', () => {
  const part = outside().parts.find(row => row.ways.some(({ line }) => line.some(([x, z]) => x === -66.5 && z === 520))),
    [start, finish] = part.ways.find(({ line }) => line.some(([x, z]) => x === -66.5 && z === 520) && line.some(([x]) => x < -75)).line;
  const landing = [-76, 512.7],
    meets = point => point && Math.hypot(point[0] - landing[0], point[1] - landing[1]) < 0.01,
    stairs = campusGround(plans).flights.filter(({ turnFrom, turnTo }) => meets(turnFrom) || meets(turnTo)),
    top = stairs.find(({ turnFrom }) => meets(turnFrom)),
    rails = part.blocks.filter(block => Math.abs(block.r - 0.32) < 1e-6),
    clearOfRails = (x, z) => rails.every(block => Math.hypot(x - block.x, z - block.z) >= block.r);
  assert.equal(stairs.length, 3);
  assert.ok(Math.hypot(top.to[0] - start[0], top.to[1] - start[1]) < 2, 'the path meets the top of the flight before the road');
  assert.ok(Math.abs(top.y1 - part.heightAt(...start)) < 0.22, 'the path starts level with the landing');
  for (const end of [start, [-81.6, 511.88], [-70, 513.18], [-75, 507.4]]) {
    for (let i = 0; i <= 30; i++) {
      const [x, z] = landing.map((value, k) => value + ((end[k] - value) * i) / 30);
      assert.ok(clearOfRails(x, z), `rail at ${x}, ${z}`);
    }
  }
  let last = part.heightAt(...start);
  for (let i = 0; i <= 40; i++) {
    const [x, z] = start.map((value, k) => value + ((finish[k] - value) * i) / 40),
      height = part.heightAt(x, z);
    assert.ok(Math.abs(height - last) < 0.22, `rise at ${x}, ${z}: ${height - last}`);
    assert.ok(clearOfRails(x, z), 'before the rail');
    last = height;
  }
});
