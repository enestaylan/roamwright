import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { furnish } from '../geometry/rooms/furnish.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { beforeClass } from '../motion/towns/before-class.js';
import { peopleIndoors } from '../motion/towns/people-indoors.js';
import { restOfHouse } from '../motion/towns/rest-of-house.js';
import { shareAt } from '../motion/towns/place-hours.js';
import { createPlacePeople } from '../motion/towns/place-people.js';
import { inRows } from '../motion/towns/place-spots.js';

const building = readBuilding({
    name: 'School',
    at: [50, -20],
    turn: 0.6,
    y: 2,
    outline: [[0, 0], [0, 12], [18, 12], [18, 0]], // prettier-ignore
    storeys: [
      {
        height: 3.4,
        rooms: {
          cut: 'z',
          at: [9],
          parts: [
            { name: 'class', use: 'classroom', doors: [{ to: 'passage', along: 0.2 }] },
            { name: 'passage', doors: [{ at: [0, 10.5], wide: 1.4 }, { at: [18, 10.5], wide: 1.4 }] }, // prettier-ignore
          ],
        },
      },
    ],
  }),
  rows = [
    { room: 'class', does: 'lecture', share: 0.6, hours: [[9, 0], [9.1, 1], [10, 1], [10.1, 0]] }, // prettier-ignore
    { does: 'pass', many: 10 },
  ],
  [options] = peopleIndoors(building, rows, { seed: 2 });

test('the seats of a room are where its chairs stand, by parties that sit side by side', () => {
  const spots = options.stays.flatMap(({ spots: own }) => own);
  assert.ok(spots.length > 10, `${spots.length} seats`);
  for (const { spots: own } of options.stays) assert.ok(own.length <= 3);
  for (const spot of spots) {
    // in the building's own frame
    const [dx, dz] = [spot.x - 50, spot.z + 20],
      [x, z] = [dx * Math.cos(0.6) - dz * Math.sin(0.6), dx * Math.sin(0.6) + dz * Math.cos(0.6)];
    assert.ok(x > 0 && x < 18 && z > 0 && z < 9, `${x.toFixed(1)}, ${z.toFixed(1)}`);
    assert.ok(Math.abs(spot.y - 2) < 0.1);
  }
});

test('they sit in the room while it is their hour and leave it after, and walk in nothing that stands there', () => {
  const people = createPlacePeople({ ...options, hour: 9.5 });
  assert.ok(people.told().staying > 5, `${people.told().staying} of ${options.count} sit there`);
  for (let i = 0; i < 6000; i++) {
    people.update(1 / 20, 10.2);
    for (const { ax, az, speed, out } of people.figures)
      if (out === 1 && speed > 0.2) assert.ok(options.isFree(ax, az), `${ax.toFixed(1)}, ${az.toFixed(1)}`);
  }
  assert.equal(people.told().staying, 0);
});

test('people arrive and leave by the public door, never a barred escape', () => {
  const plan = readBuilding({
    name: 'Gallery',
    outline: [
      [0, 0],
      [0, 6],
      [18, 6],
      [18, 0],
    ],
    storeys: [
      {
        height: 3.4,
        rooms: { name: 'hall', doors: [{ at: [0, 3] }, { at: [18, 3], barred: true }] },
      },
    ],
  });
  const [hall] = peopleIndoors(plan, [{ does: 'pass', many: 6 }]);
  assert.ok(hall.doors.length > 0);
  assert.ok(hall.doors.every(door => Math.hypot(door.x, door.z - 3) < 1));
});

test('between two lessons more go along the corridors, and to an upper storey they come by its stairs', () => {
  const upper = readBuilding({
      name: 'School',
      outline: [[0, 0], [0, 6], [18, 6], [18, 0]], // prettier-ignore
      storeys: [
        { height: 3.4, rooms: { name: 'hall', doors: [{ at: [0, 3], wide: 1.4 }] }, stairs: [{ area: [6, 1.5, 11, 3], up: '+x' }] },
        { height: 3.4, rooms: { name: 'landing' } },
      ],
    }),
    [there] = peopleIndoors(upper, [{ storey: 1, does: 'pass', many: 20, hours: [[9, 0.2], [9.8, 0.2], [9.9, 1], [10, 0.2]] }]); // prettier-ignore
  // (by its only stair no more come than find a place to stand along it)
  assert.ok(there.count > 4 && there.count <= 20, `${there.count} come`);
  assert.ok(there.doors.length >= 1, 'nobody can come up');
  assert.ok(Math.abs(shareAt(there.day.out, 9.5) - 0.2) < 1e-6 && Math.abs(shareAt(there.day.out, 9.9) - 1) < 1e-6);
});

test('a row that names no room, or nothing anybody does, is told of', () => {
  assert.throws(() => peopleIndoors(building, [{ room: 'cellar', does: 'work' }]), /no room "cellar"/);
  assert.throws(() => peopleIndoors(building, [{ room: 'class', does: 'juggle' }]), /juggle/);
});

const STUDIO = readBuilding({
  name: 'Studio',
  outline: [[0, 0], [0, 12], [18, 12], [18, 0]], // prettier-ignore
  storeys: [
    { height: 3.4, rooms: { cut: 'z', at: [9], parts: [
      { cut: 'x', at: [9], parts: [
        { name: 'show', use: 'gallery', doors: ['corridor'] },
        { name: 'gym', use: 'gym', doors: ['corridor'] },
      ] },
      { name: 'corridor', use: 'studyCorridor', doors: [{ at: [0, 10.5] }] },
    ] } },
  ],
}); // prettier-ignore

test('they stand before what is shown, run on belts, serve at a place of their own and queue before it', () => {
  const [told] = peopleIndoors(STUDIO, [
      { room: 'show', does: 'look', share: 1 },
      { room: 'gym', does: 'run', share: 1 },
      { room: 'corridor', does: 'make', spots: [[8, 11, Math.PI]], many: 1, busy: 20 },
      { room: 'corridor', line: [[8, 10], [11, 10]], serves: 10, many: 3 }, // prettier-ignore
      { does: 'pass', many: 4 },
    ]),
    rests = new Set(told.stays.map(({ rest }) => rest));
  assert.equal(told.queues.length, 1);
  assert.ok(!told.manners.carries.push && !told.manners.carries.basket, 'a counter line does not give the visitors trolleys');
  // (those who only pass stop to talk or with a telephone, as one door is all there is)
  assert.deepEqual([...rests].sort(), ['look', 'make', 'phone', 'run', 'talk']);
  assert.equal(told.queues.length, 1);
  for (const { rest, spots } of told.stays)
    if (rest === 'run') for (const { x, z, y } of spots) assert.ok(y > told.heightAt(x, z), 'the running belt is above the floor');
  assert.ok(told.doors.length >= 2, 'the only door is gone in at and out by');
  const people = createPlacePeople(told);
  people.update(1 / 20, 12);
  assert.ok(people.figures.some(({ play }) => play?.as === 'make'));
  for (let i = 0; i < 2400; i++) people.update(1 / 20, 12);
  const running = people.figures.filter(({ speed, ground, out }) => out === 1 && speed > 1.9 && ground > 0.1);
  assert.ok(running.length > 0, 'somebody runs on a belt');
  assert.ok(
    running.every(({ dressedFor }) => dressedFor === 'sport'),
    'and none of them in what they came in',
  );
  const [one] = running,
    [x, z] = [one.ax, one.az];
  people.update(1 / 20, 12);
  assert.ok(Math.hypot(one.ax - x, one.az - z) < 1e-6, 'and stays where the belt is');
});

test('who dozes keeps a seat apart, and nobody else is given it', () => {
  const [told] = peopleIndoors(building, [
      { room: 'class', does: 'lecture', share: 1 },
      { room: 'class', does: 'doze', many: 2 },
      { does: 'pass', many: 2 },
    ]),
    asleep = told.stays.filter(({ at }) => at.doze);
  assert.equal(asleep.length, 2);
  for (const { spots: [own] } of asleep)
    assert.equal(told.stays.flatMap(({ spots }) => spots).filter(({ x, z }) => x === own.x && z === own.z).length, 1);
}); // prettier-ignore
test('two houses on one storey have their own people, and one goes out of a house of one door by that door', () => {
  const parted = readBuilding({
      name: 'Row',
      outline: [[0, 0], [0, 10], [20, 10], [20, 0]], // prettier-ignore
      storeys: [
        {
          height: 3.4,
          rooms: {
            cut: 'x',
            at: [10],
            parts: [
              { name: 'clinic', use: 'classroom', doors: [{ at: [5, 10] }] },
              { name: 'cafe', use: 'classroom', doors: [{ at: [15, 10] }] },
            ],
          },
        },
      ],
    }),
    parts = peopleIndoors(parted, [{ room: 'clinic', does: 'wait' }, { room: 'cafe', does: 'eat', share: 0.3 }], { seed: 1 }); // prettier-ignore
  assert.equal(parts.length, 2);
  for (const part of parts) {
    assert.equal(part.doors.length, 2);
    assert.ok(createPlacePeople({ ...part, hour: 12 }).told().staying > 0);
    assert.ok(part.stays.every(({ spots: [{ x }] }) => x < 10 === part.doors[0].x < 10));
  }
  // A row of people on their feet has no seat or approach, but still belongs to just one of the two ways in.
  const standing = peopleIndoors(parted, [
    { room: 'clinic', does: 'wait', spots: [[4, 7]], isAlone: true, share: 1 },
    {
      room: 'cafe',
      does: 'wait',
      spots: [
        [16, 7],
        [14, 7],
      ],
      isAlone: true,
      share: 1,
      busy: 3,
    },
  ]);
  assert.equal(standing.length, 2);
  for (const { doors, stays, count } of standing) {
    const clinic = doors[0].x < 10;
    assert.equal(count, clinic ? 1 : 2);
    assert.equal(stays.length, count);
    assert.ok(stays.every(({ spots: [{ x }], busy }) => x < 10 === clinic && (clinic || busy === 3)));
  }
});

test('whoever comes to a table together sits at one table, across it, and never back to back', () => {
  const canteen = readBuilding({
      ...{ name: 'Canteen', at: [0, 0], turn: 0.3, y: 0, outline: [[0, 0], [0, 14], [16, 14], [16, 0]] }, // prettier-ignore
      storeys: [
        {
          height: 4,
          rooms: {
            ...{ name: 'hall', doors: [{ at: [8, 14], wide: 1.4 }] },
            use: [{ thing: 'footTable', along: [0.5, 0.5], rows: [4, 4], beside: 0.8, aisle: 1, seats: 'tubChair', sides: 2 }],
          },
        },
      ],
    }),
    [{ stays, manners }] = peopleIndoors(canteen, [{ room: 'hall', does: 'eat', share: 1 }], { seed: 4 }),
    inTwos = stays.filter(({ spots }) => spots.length > 1),
    before = ({ x, z, yaw }, by) => [x + Math.sin(yaw) * by, z + Math.cos(yaw) * by];
  assert.ok(inTwos.length > 5, `${inTwos.length} of ${stays.length} are for two or three`);
  for (const { spots } of inTwos) {
    const [[ax, az], [bx, bz]] = spots.map(spot => before(spot, 0.75));
    assert.ok(Math.hypot(ax - bx, az - bz) < 0.7, 'they look at one table');
  }
  // and those who come go by as many together as there are places for
  assert.ok(Math.abs(manners.together[0] - (stays.length - inTwos.length) / stays.length) < 1e-9);
});

test('the topmost storey is come to by the stair that ends on it, above a hall through two storeys too', () => {
  const passage = { name: 'passage', doors: [] },
    house = readBuilding({
      name: 'School of two storeys',
      outline: [[0, 0], [0, 12], [18, 12], [18, 0]], // prettier-ignore
      storeys: [
        {
          height: 3.4,
          rooms: { cut: 'z', at: [9], parts: [{ name: 'hall', doors: ['passage'] }, { ...passage, doors: [{ at: [0, 10.5], wide: 1.4 }] }] },
          stairs: [{ area: [8, 9.4, 14, 11.6], up: '+x', wide: 1.2 }],
        },
        {
          height: 3.4,
          rooms: { cut: 'z', at: [9], parts: [{ cut: 'x', at: [9], parts: [{ name: 'void', over: 'hall' }, { name: 'class', use: 'classroom', doors: ['passage'] }] }, passage] },
        },
      ],
    }), // prettier-ignore
    [upper] = peopleIndoors(house, [{ storey: 1, room: 'class', does: 'lecture' }]);
  assert.ok(upper.count > 4 && upper.heightAt(0, 0) === 3.4);
  assert.ok(upper.doors.length);
  for (const { x, z } of upper.doors) assert.ok(x > 7 && x < 15 && z > 9 && z < 12, `at ${x}, ${z}`);
});

test('one sits on whatever has a seat: on the high stool of a bench and on a chair as on a moulded shell', () => {
  for (const thing of ['highStool', 'chair', 'armchair', 'shellChair']) {
    const room = startRoom('here', { x: 0, z: 0 });
    furnish(room, thing, { x: 2, z: 1, yaw: 0.5 });
    assert.equal(room.seats.length, 1, thing);
    const [{ x, y, z, yaw }] = room.seats;
    assert.ok(Math.hypot(x - 2, z - 1) < 0.2 && y > 0.3 && y < 0.8 && Math.abs(yaw - 0.5) < 1e-6, thing);
  }
});

test('a hall whose people rest on its floor: they come round what stands there, and nobody goes through their midst', () => {
  const studio = readBuilding({
      ...{ name: 'Studio', at: [30, 4], turn: 0.8, y: 1.5, outline: [[0, 0], [0, 12], [10, 12], [10, 0]] }, // prettier-ignore
      storeys: [{ height: 4, rooms: { name: 'hall', doors: [{ at: [5, 12], wide: 1.4 }] } }],
    }),
    rows = inRows({ x: 5, z: 2.5, yaw: Math.PI, wide: 20, rows: 4, rest: 'heels', rite: { name: 'bows' } }),
    [storey] = peopleIndoors(
      studio,
      [
        {
          room: 'hall',
          stays: rows,
          minutes: [30, 60],
          hours: [
            [8, 0],
            [9, 1],
            [20, 0],
          ],
        },
      ],
      { seed: 1 },
    ),
    spots = storey.stays.flatMap(({ spots: own }) => own),
    inHouse = ([x, z]) => {
      const [dx, dz] = [x - 30, z - 4];
      return [dx * Math.cos(0.8) - dz * Math.sin(0.8), dx * Math.sin(0.8) + dz * Math.cos(0.8)];
    };
  assert.equal(storey.count, spots.length);
  assert.ok(Math.abs(storey.manners.together.reduce((sum, share) => sum + share, 0) - 1) < 1e-9);
  assert.ok(spots.length > 30 && spots.length < rows.flatMap(({ spots: own }) => own).length, `${spots.length} have room`);
  for (const { x, z, y, yaw } of spots) {
    const [px, pz] = inHouse([x, z]);
    assert.ok(px > 0 && px < 10 && pz > 0 && pz < 12, `${px.toFixed(1)}, ${pz.toFixed(1)}`);
    assert.ok(Math.abs(y - 1.5) < 1e-9 && Math.abs(yaw - Math.PI - 0.8) < 1e-9);
  }
  for (const { rest, rite, by } of storey.stays) assert.ok(rest === 'heels' && rite.name === 'bows' && by.length === 2);
  // the way that others walk stays by the wall of the door
  for (const { line } of storey.ways.filter(({ width }) => width >= 0.8))
    for (const point of line) assert.ok(inHouse(point)[1] > 9, `${inHouse(point)}`);
});

test('nobody walks before those who pray, wherever the door is; and whoever is there alone stays all the hours of it', () => {
  const chapel = readBuilding({
      ...{ name: 'Chapel', at: [0, 0], turn: 0, y: 0, outline: [[0, 0], [0, 12], [10, 12], [10, 0]] }, // prettier-ignore
      storeys: [{ height: 4, rooms: { name: 'nave', doors: [{ at: [5, 12], wide: 1.4 }] } }],
    }),
    waysFor = yaw => {
      const stays = inRows({ x: 5, z: 6, yaw, wide: 6, rows: 2, rest: 'heels', rite: { name: 'bows' } }),
        [{ ways }] = peopleIndoors(chapel, [{ room: 'nave', stays }]);
      return ways.filter(({ width }) => width >= 0.8 && width !== 1).concat(ways.slice(0, 1)).flatMap(({ line }) => line.map(([, z]) => z));
    }; // prettier-ignore
  for (const z of waysFor(0)) assert.ok(z < 2, `they look towards the door, the way is at ${z}`);
  for (const z of waysFor(Math.PI)) assert.ok(z > 10, `they look away from it, the way is at ${z}`);
  const hours = [[8, 0], [9, 0.6], [12, 0.6], [13, 0]], // prettier-ignore
    [{ day }] = peopleIndoors(chapel, [{ room: 'nave', stays: [{ spots: [{ x: 5, z: 3, yaw: 0 }] }], hours }]);
  assert.ok(Math.abs(shareAt(day.out, 10) - 0.6) < 1e-9 && shareAt(day.stay, 10) === 1);
});

test('those of a row that names looks are a crowd of their own, dressed so, and nobody else is', () => {
  const chapel = readBuilding({
      ...{ name: 'Chapel', at: [0, 0], turn: 0, y: 0, outline: [[0, 0], [0, 17], [10, 17], [10, 0]] }, // prettier-ignore
      storeys: [{ height: 4, rooms: { cut: 'z', at: [14], parts: [{ name: 'nave', doors: ['porch'] }, { name: 'porch', doors: [{ at: [5, 17], wide: 1.4 }] }] } }], // prettier-ignore
    }),
    [before, among, plain] = [
      { room: 'nave', looks: ['priest'], stays: [{ spots: [{ x: 5, z: 1.5, yaw: 0 }], rest: 'stand' }] },
      { room: 'nave', looks: ['suit', 'coat'], stays: inRows({ x: 5, z: 4, yaw: Math.PI, wide: 6, rows: 3, rest: 'sit' }) },
      { does: 'pass', many: 4 },
    ],
    crowds = peopleIndoors(chapel, [before, among, plain], { seed: 6 }),
    [priest, people, passing] = crowds.map(told => createPlacePeople({ ...told, hour: 11 }).figures);
  assert.deepEqual(crowds.map(({ looks }) => looks), [['priest'], ['suit', 'coat'], undefined]); // prettier-ignore
  assert.deepEqual(priest.map(({ look }) => look), ['priest']); // prettier-ignore
  assert.equal(people.length, crowds[1].stays.flatMap(({ spots }) => spots).length);
  assert.deepEqual([...new Set(people.map(({ look }) => look))].sort(), ['coat', 'suit']);
  assert.ok(passing.length === 4 && passing.every(({ look }) => look === undefined));
  // whoever only goes by keeps out of the rows of the other crowds too
  for (const { line } of crowds[2].ways.filter(({ width }) => width >= 0.8)) for (const [, z] of line) assert.ok(z > 13.9, `${z}`);
  // and a row without looks is read as it was before there were any
  const [alone] = peopleIndoors(chapel, [plain], { seed: 6 });
  assert.ok(alone.count === 4 && !('looks' in alone));
});

test('those on the seats of a room keep a rite as those on a floor do: a service, all up to sing and down to hear', () => {
  const [service] = peopleIndoors(building, [{ room: 'class', does: 'lecture', rite: { name: 'congregation' }, minutes: [60, 90] }], {
      seed: 3,
    }),
    people = createPlacePeople({ ...service, hour: 10 });
  let [together, most] = [0, 0];
  for (let i = 0; i < 1400; i++) {
    people.update(1 / 10, 10);
    const keeping = people.figures.filter(({ rite }) => rite === 'congregation');
    most = Math.max(most, keeping.length);
    if (keeping.length > 5 && new Set(keeping.map(({ riteAt }) => riteAt)).size === 1) together++;
  }
  assert.ok(most > 5 && together > 500, `${most} at it, together for ${together / 10} s`);
});

test('both rooms off a small stairwell receive their own rows, even with the stair nearer one door', () => {
  const house = readBuilding({
    name: 'Two wings',
    outline: [[0, 0], [0, 8], [20, 8], [20, 0]], // prettier-ignore
    storeys: [
      { height: 3.4, rooms: { name: 'hall', doors: [{ at: [0, 4] }] }, stairs: [{ area: [9, 1, 10.5, 6.5], up: '+z' }] },
      {
        height: 3.4,
        rooms: {
          cut: 'x',
          at: [8, 12],
          parts: [{ name: 'west', doors: ['stairs'] }, { name: 'stairs' }, { name: 'east', doors: ['stairs'] }],
        },
      },
    ],
  });
  const wings = peopleIndoors(
    house,
    ['west', 'east'].map((room, i) => ({
      storey: 1,
      room,
      looks: [room],
      stays: [{ spots: [{ x: i ? 16 : 4, z: 4 }] }],
    })),
  );
  assert.deepEqual(wings.map(({ looks }) => looks), [['west'], ['east']]); // prettier-ignore
  for (const { doors, stays } of wings) {
    assert.equal(stays.length, 1);
    assert.equal(doors.length, 2);
    for (const door of doors) assert.equal(door.x < 10, stays[0].spots[0].x < 10);
  }
});

test('some stand where they are told, and walk along the aisles between what is there', () => {
  const shop = readBuilding({
      name: 'Shop',
      turn: 0.4,
      outline: [[0, 0], [0, 10], [12, 10], [12, 0]], // prettier-ignore
      storeys: [
        {
          height: 3.4,
          rooms: {
            name: 'hall',
            things: [{ thing: 'counter', wide: 6, places: [[6, 5, 0]] }], // right across its middle
            doors: [{ at: [3, 10] }, { at: [9, 10] }],
          },
        },
      ],
    }),
    [told] = peopleIndoors(shop, [
      { room: 'hall', does: 'wait', spots: [[6, 3.8, 0], [4, 3.8, 0]], isAlone: true, share: 1, along: [[[1.5, 3], [10.5, 3]], [[1.5, 3], [1.5, 8.5], [10.5, 8.5], [10.5, 3]]] }, // prettier-ignore
      { does: 'pass', many: 3 },
    ]);
  assert.equal(told.stays.length, 2);
  assert.ok(told.stays.every(({ rest }) => rest === 'wait'));
  assert.equal(told.count, 5);
  const people = createPlacePeople({ ...told, hour: 12 });
  let stood = 0;
  for (let i = 0; i < 4000; i++) {
    people.update(1 / 20, 12);
    stood = Math.max(stood, people.told().staying);
    for (const { ax, az, speed, out } of people.figures) if (out === 1 && speed > 0.2) assert.ok(told.isFree(ax, az));
  }
  assert.ok(stood > 0);
});

test('they queue before a counter and walk round what stands in the middle, along the lines a row tells', () => {
  const cafe = readBuilding({
      name: 'Café',
      outline: [[0, 0], [0, 12], [14, 12], [14, 0]], // prettier-ignore
      storeys: [
        {
          height: 3.4,
          rooms: {
            name: 'hall',
            doors: [{ at: [7, 12], wide: 1.4 }], // prettier-ignore
            things: [
              { thing: 'hoodedStove', wide: 1.6, places: [[7, 6]] },
              { thing: 'chair', places: [[2, 2], [12, 2], [2, 9]] }, // prettier-ignore
            ],
          },
        },
      ],
    }),
    along = [[[4, 10], [10, 10], [10, 3], [4, 3], [4, 10]]], // prettier-ignore
    [told] = peopleIndoors(cafe, [
      { room: 'hall', does: { drink: 1 }, share: 1, along },
      { room: 'hall', does: 'wait', line: [[1, 6], [3.6, 6]], serves: 6, many: 5 }, // prettier-ignore
    ]),
    people = createPlacePeople({ ...told, hour: 12, isRaining: () => true });
  assert.equal(told.queues.length, 1);
  assert.ok(told.queues[0].roofed);
  let queued = 0;
  for (let i = 0; i < 4000; i++) {
    people.update(1 / 20, 12);
    queued = Math.max(queued, people.told().queueing);
    for (const { ax, az, speed, out } of people.figures)
      if (out === 1 && speed > 0.2) assert.ok(told.isFree(ax, az), `${ax.toFixed(1)}, ${az.toFixed(1)}`);
  }
  assert.ok(queued > 1, `${queued} stood in the queue`);
});

test('rooms no row tells of have people by their use, some of them none, and those told of keep their own', () => {
  const rows = [{ storey: 0, room: 'class', does: 'lecture' }],
    usual = { classroom: { does: 'study', share: 0.2 } };
  assert.deepEqual(restOfHouse(building, rows, usual), []);
  assert.deepEqual(restOfHouse(building, [], usual), [{ does: 'study', share: 0.2, storey: 0, room: 'class' }]);
  const chosen = Array.from({ length: 30 }, (_, seed) => restOfHouse(building, [], { classroom: [usual.classroom, null] }, seed).length);
  assert.ok(chosen.includes(0) && chosen.includes(1));
});

test('a lesson has somebody before it, who faces those who sit and writes on the board they look at', () => {
  const rest = { classroom: [{ does: 'lecture', share: 0.6, teacher: 'teacher in a shirt' }, null] },
    [storey] = peopleIndoors(building, restOfHouse(building, [], rest, 1).length ? restOfHouse(building, [], rest, 1) : restOfHouse(building, [], rest, 0)), // prettier-ignore
    [post] = storey.posts,
    seats = storey.stays.flatMap(({ spots }) => spots),
    ahead = ({ x, z, yaw }, to) => (to.x - x) * Math.sin(yaw) + (to.z - z) * Math.cos(yaw),
    [speaks] = post.spots,
    board = post.spots.find(([, , , at]) => at === 'board');
  assert.equal(post.look, 'teacher in a shirt');
  assert.equal(post.y, 2);
  assert.ok(board);
  const [front, wall] = [speaks, board].map(([x, z]) => ({ x, z }));
  for (const seat of seats) {
    assert.ok(ahead(seat, front) > 0.8 && ahead(seat, wall) >= ahead(seat, front) - 0.6);
    assert.ok(ahead({ ...front, yaw: speaks[2] }, seat) > 0.8 && ahead({ ...wall, yaw: board[2] }, seat) < 0);
  }
  assert.deepEqual(beforeClass({ seats: [0, 1, 2, 3].map(n => ({ x: Math.sin(n * 1.57), z: Math.cos(n * 1.57), yaw: n * 1.57 })), solids: [], floor: [[[-4, -4], [4, -4], [4, 4], [-4, 4]]] }), []); // prettier-ignore
});

test('who teaches stands before the class where the wall is stepped and where the floor is cut into parts', () => {
  // four rows that look to -z, and one chair in a nook of the wall before them
  const seats = [...[-2, -1, 0, 1, 2].flatMap(x => [3, 4, 5, 6].map(z => ({ x, z, yaw: Math.PI }))), { x: 3, z: 0.6, yaw: Math.PI }],
    nook = [[-4, 1], [2.4, 1], [2.4, -0.4], [4, -0.4], [4, 7], [-4, 7]], // prettier-ignore
    cut = [[[-4, 1], [4, 7], [-4, 7]], [[-4, 1], [2.4, 1], [4, 7]], [[2.4, 1], [2.4, -0.4], [4, 7]], [[2.4, -0.4], [4, -0.4], [4, 7]]]; // prettier-ignore
  for (const floor of [[nook], cut]) {
    const [speaks] = beforeClass({ seats, solids: [], floor });
    assert.ok(speaks, 'somebody stands before the class');
    assert.ok(speaks[1] > 1.3 && speaks[1] < 2.4 && Math.abs(speaks[0]) < 2.4, `before the rows: ${speaks}`);
    assert.ok(Math.cos(speaks[2]) > 0.9, 'with the face to them');
  }
});

test('of the rooms of one use as many hold a lesson as the list has it', () => {
  const rooms = Array.from({ length: 12 }, (_, id) => ({ id, storey: id % 3, name: `r${id}`, told: { use: 'classroom' } })),
    lessons = seed => restOfHouse({ rooms }, [], { classroom: [{ does: 'lecture' }, null] }, seed).map(({ room }) => room);
  for (const seed of [0, 1, 2, 3]) assert.equal(lessons(seed).length, 6);
  assert.notDeepEqual(lessons(1).sort(), lessons(2).sort());
});

test('up a lone stair one goes somewhere: nobody makes a knot at its head', () => {
  const building = readBuilding({
      ...{ name: 'one stair', at: [0, 0], outline: [[0, 0], [30, 0], [30, 3], [0, 3]] },
      storeys: [{ height: 3.2, rooms: { name: 'corridor', use: 'studyCorridor', doors: [{ at: [15, 0] }] } }],
    }), // prettier-ignore
    [storey] = peopleIndoors(building, [{ does: 'pass', many: 30 }], { seed: 3 }),
    people = createPlacePeople({ ...storey, hour: 12 }),
    [door] = storey.doors,
    atDoor = ({ ax, az, out, home }) => out === 1 && home !== -1 && Math.hypot(ax - door.x, az - door.z) < 1.6;
  assert.ok(storey.count > 5 && storey.count <= 30, `${storey.count} go along it`);
  let most = 0;
  for (let i = 0; i < 900; i++) {
    people.update(0.1, 12);
    if (i > 100) most = Math.max(most, people.figures.filter(atDoor).length);
  }
  assert.ok(most <= 6, `${most} at the door at once`);
});

test('two doors beside each other give the lunch crowd somewhere to go beyond the entrance', () => {
  const passage = exits => {
      const hall = readBuilding({
        name: 'Hall',
        outline: [[0, 0], [36, 0], [36, 8], [0, 8]], // prettier-ignore
        storeys: [{ height: 3.5, rooms: { name: 'hall', use: 'studyCorridor', doors: exits.map(at => ({ at, wide: 1.8 })) } }],
      });
      return peopleIndoors(hall, [
        { room: 'hall', stays: [{ spots: [{ x: 3, z: 1, yaw: 0 }], rest: 'sit' }] },
        {
          room: 'hall',
          line: [
            [6, 4],
            [12, 4],
          ],
          serves: 10,
          many: 2,
        },
        { does: 'pass', many: 18 },
      ])[0];
    },
    together = passage([
      [15, 0],
      [21, 0],
    ]),
    across = passage([
      [15, 0],
      [15, 8],
    ]),
    apart = passage([
      [3, 0],
      [33, 0],
    ]);
  assert.equal(across.stays.length, 1);
  assert.equal(apart.stays.length, 1);
  assert.equal(together.count, across.count);
  assert.equal(together.count, apart.count);
  assert.ok(together.stays.length > 6);
  for (const { spots } of together.stays.slice(1)) {
    for (const { x, z } of spots) {
      assert.ok(together.doors.every(door => Math.hypot(x - door.x, z - door.z) > 2));
      assert.ok(Math.hypot(x - Math.max(6, Math.min(12, x)), z - 4) > 0.7);
      assert.ok(together.isFree(x, z));
    }
  }
  const people = createPlacePeople({ ...together, hour: 12 });
  assert.ok(people.told().staying >= 8, `${people.told().staying} found room in the hall`);
});

test('across a wide aisle the teacher speaks and writes on the raised stage', () => {
  const house = readBuilding({
      name: 'Hall',
      at: [20, -10],
      turn: 0.4,
      y: 2,
      outline: [
        [0, 0],
        [0, 10],
        [14, 10],
        [14, 0],
      ],
      storeys: [
        {
          height: 5,
          rooms: {
            name: 'audience',
            doors: [{ at: [2, 10] }],
            hall: { foot: [12.5, 5], yaw: Math.PI / 2, rows: 5, wide: 8, gap: 3, stage: { deep: 2.4, high: 0.15 } },
          },
        },
      ],
    }),
    [part] = peopleIndoors(house, [{ room: 'audience', does: 'lecture', teacher: 'teacher in a shirt' }]),
    [teacher] = part.posts;
  assert.equal(teacher.y, 2.15);
  assert.ok(teacher.spots.some(([, , , task]) => task === 'board'));
  for (const [x, z] of teacher.spots) assert.equal(part.heightAt(x, z), teacher.y);
});
