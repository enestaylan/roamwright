/** `furnishRoom`: a room furnished by its use, in the engine's uses and one of a world's own. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { THINGS } from '../geometry/props/thing-kinds.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { ROOM_USES, furnishRoom, usesTold } from '../geometry/rooms/room-uses.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';

const ROOM = { wide: 6, deep: 5, doors: [[0, 2.5]] },
  BEHIND = new Set(['foodCounter']); // what sells over a counter along its whole front is entered from the back

for (const use of Object.keys(ROOM_USES))
  test(`a ${use} has its things inside its walls, none in the doorway`, () => {
    const room = startRoom(use, { x: 40, z: -8 }),
      door = BEHIND.has(use) ? [1, -2.5] : ROOM.doors[0],
      { placed } = furnishRoom(room, use, { ...ROOM, doors: [door] });
    assert.ok(placed.length >= 5);
    assert.equal(placed[0].thing, ROOM_USES[use][0].thing, 'what matters most is there');
    for (const { x, z, hx = 0, hz = 0, r, rot = 0 } of room.solid) {
      const [cos, sin] = [Math.abs(Math.cos(rot)), Math.abs(Math.sin(rot))],
        reachX = r ?? hx * cos + hz * sin,
        reachZ = r ?? hx * sin + hz * cos;
      assert.ok(Math.abs(x - 40) + reachX < 3.02 && Math.abs(z + 8) + reachZ < 2.52, `${x - 40}, ${z + 8} reaches through a wall`);
      assert.ok(Math.hypot(x - 40 - door[0], z + 8 - door[1]) > 0.7, 'the doorway is free');
    }
  });

test('a small room keeps what matters most', () => {
  const { placed } = furnishRoom(startRoom('cell', { x: 0, z: 0 }), 'bedchamber', { wide: 1.7, deep: 2.3 });
  assert.equal(placed[0].thing, 'bed');
  assert.ok(placed.length < furnishRoom(startRoom('hall', { x: 0, z: 0 }), 'bedchamber', ROOM).placed.length);
});

test('rows of one thing: as many as go in, in ranks, all looking one way', () => {
  const chairs = (wide, deep) =>
      furnishRoom(startRoom('class', { x: 0, z: 0 }), [{ thing: 'shellChair', rows: [6, 5], yaw: Math.PI, aisle: 0.4 }], { wide, deep })
        .placed,
    [large, small] = [chairs(9, 9), chairs(2.4, 2)];
  assert.equal(large.length, 30);
  assert.equal(new Set(large.map(({ z }) => z.toFixed(3))).size, 5);
  assert.ok(small.length < 12 && small.length > 3);
  assert.ok([...large, ...small].every(({ yaw }) => yaw === Math.PI));
});

test('what a room is for stands somewhere in it, though a door has its place', () => {
  const { placed } = furnishRoom(startRoom('small', { x: 0, z: 0 }), 'office', { wide: 4.4, deep: 5, doors: [[0, 2.5], [0, -2.5], [2.2, -0.9], [-2.2, -0.9]] }), // prettier-ignore
    walled = furnishRoom(startRoom('narrow', { x: 0, z: 0 }), [{ thing: 'bookcase', against: 'back', along: 0.5 }], { wide: 1.3, deep: 5, doors: [[0, -2.5]] }); // prettier-ignore
  assert.equal(placed[0].thing, 'officeDesk');
  assert.equal(walled.placed[0]?.thing, 'bookcase');
});

test('a share of the rooms has a thing, and it stands elsewhere in each: one use, many rooms', () => {
  const rows = [
      { thing: 'table', along: [0.5, 0.5] },
      { thing: 'bookcase', against: 'back', along: 0.5, share: 0.5, drift: 0.3 },
      { thing: 'chest', against: 'left', along: 0.5 },
    ],
    rooms = Array.from({ length: 40 }, (_, seed) => furnishRoom(startRoom('one', { x: 0, z: 0 }), rows, { ...ROOM, seed }).placed),
    shelved = rooms.map(placed => placed.find(({ thing }) => thing === 'bookcase')).filter(Boolean);
  assert.ok(shelved.length > 10 && shelved.length < 30, `${shelved.length} of 40`);
  assert.ok(new Set(shelved.map(({ x }) => x.toFixed(1))).size > 6);
  assert.ok(rooms.every(placed => placed.at(-1).thing === 'chest' && placed.at(-1).z === rooms[0].at(-1).z));
});

test('who sits in a class or at the computers faces the board', () => {
  for (const [use, seat] of [
    ['classroom', 'tabletChair'],
    ['computerRoom', 'swivelChair'],
  ]) {
    const { placed } = furnishRoom(startRoom(use, { x: 0, z: 0 }), use, { wide: 9, deep: 8, doors: [[3.5, 4]] }),
      seats = placed.filter(({ thing }) => thing === seat);
    assert.ok(seats.length > 8 && placed.some(({ thing, z }) => thing === 'rollScreen' && z < -3.5));
    assert.ok(
      seats.every(({ yaw }) => Math.cos(yaw) < -0.85), // pushed back askew, but none turned away
      `${use}: every seat looks to the back wall`,
    );
  }
});

test('a critiqueStudio leaves room between the models and the jury and faces the audience towards the work', () => {
  const { placed } = furnishRoom(startRoom('review', { x: 0, z: 0 }), 'critiqueStudio', { wide: 14, deep: 12, doors: [[0, 6]] });
  const of = thing => placed.filter(p => p.thing === thing);
  assert.equal(of('hungScreen').length, 3);
  assert.ok(of('pinUpWall').length >= 4);
  assert.equal(of('tubeTable').length, 3);
  assert.ok(of('shellChair').length > 12);
  assert.ok(of('shellChair').every(p => Math.cos(p.yaw) < -0.85 && p.z > 0));
  const models = of('modelOnPlinth').filter(p => Math.abs(p.x) < 3.5);
  assert.equal(models.length, 3);
  for (const model of models) {
    assert.ok(of('hungScreen').every(screen => screen.z < model.z));
    assert.ok(of('tubeTable').every(desk => desk.z - model.z > 2));
  }
});

test('a deskClassroom seats pairs looking at the board with a clear aisle', () => {
  const { placed } = furnishRoom(startRoom('pairs', { x: 0, z: 0 }), 'deskClassroom', { wide: 9, deep: 8, doors: [[3.5, 4]] }),
    seats = placed.filter(item => item.thing === 'shellChair'),
    desks = placed.filter(item => item.thing === 'tubeTable' && item.z > -2.5);
  assert.ok(desks.length >= 6);
  assert.equal(seats.length, desks.length * 2);
  for (const seat of seats) {
    assert.ok(Math.cos(seat.yaw) < -0.95);
    assert.ok(desks.some(d => Math.abs(seat.x - d.x) < 0.66 && seat.z > d.z && seat.z - d.z < 0.8));
    assert.ok(seat.x < 3.6);
  }
  for (const thing of ['whiteboard', 'rollScreen'])
    assert.ok(
      placed.some(item => item.thing === thing && item.z < -3.5),
      thing,
    );
});

test('what people left on tables and how they left their chairs: by chance, no two tables alike, within the tops', () => {
  const furnished = (more, seed = 1) =>
      furnishRoom(
        startRoom('café', { x: 0, z: 0 }),
        [{ thing: 'footTable', rows: [4, 3], beside: 1, aisle: 2, seats: 'tubChair', sides: 2, ...more }],
        { wide: 16, deep: 16, seed },
      ).placed,
    left = { many: 1.5, of: [['teaGlass'], ['usedTray'], ['paperCup'], ['waterBottle', { full: 0.2 }]] },
    [tidy, used] = [furnished({}), furnished({ left, askew: 1 })],
    of = (placed, name) => placed.filter(({ thing }) => thing === name),
    things = used.filter(({ thing }) => !['footTable', 'tubChair'].includes(thing));
  assert.equal(of(used, 'footTable').length, 12);
  assert.equal(of(used, 'tubChair').length, of(tidy, 'tubChair').length);
  assert.ok(things.length > 9 && things.length < 28, `${things.length} things on twelve tables`);
  assert.ok(new Set(things.map(({ thing }) => thing)).size >= 3);
  assert.ok(
    things.every(({ x, z }) => Math.abs(x) < 0.5 && Math.abs(z) < 0.5),
    'on the top',
  );
  assert.ok(new Set(of(tidy, 'tubChair').map(({ yaw }) => yaw)).size === 2, 'set out this morning');
  assert.ok(new Set(of(used, 'tubChair').map(({ yaw }) => yaw)).size > 12);
  assert.deepEqual(
    furnished({ left, askew: 1 }).map(({ x }) => x),
    used.map(({ x }) => x),
    'the same each time',
  );
});

test('people put their bags down by their seats, never in the way of what stands there', () => {
  const bags = [['dayPack'], ['sportsBag'], ['clothBag']],
    row = { thing: 'footTable', along: [0.5, 0.5], rows: [3, 3], beside: 1.4, aisle: 1.6, seats: 'tubChair', sides: 2 },
    furnished = down =>
      furnishRoom(startRoom('cafe', { x: 0, z: 0 }), [{ ...row, down }], { wide: 12, deep: 12 }).placed.filter(({ thing }) =>
        bags.some(([name]) => name === thing),
      );
  assert.equal(furnished({ many: 0, of: bags }).length, 0);
  const [some, all] = [furnished({ many: 0.4, of: bags }), furnished({ many: 1, of: bags })];
  assert.ok(some.length > 1 && some.length < all.length && all.length <= 18, `${some.length} and ${all.length} by eighteen seats`);
  assert.equal(new Set(all.map(({ thing }) => thing)).size, 3);
  assert.ok(all.every(({ y = 0 }) => y === 0));
});

test('a use, a kind and a style of a world of its own', () => {
  const list = createKindList();
  defineKind('thing', 'couch', { ...THINGS.settle, title: 'Couch', usual: { wide: 1.8, deep: 0.7, high: 0.34 } }, { list });
  const room = startRoom('den', { x: 0, z: 0 }),
    use = [
      { thing: 'couch', against: 'front', along: 0 },
      { thing: 'roundTable', along: [0.5, 0.5], bears: [['candlestick', 0, 0]] },
    ],
    { placed, flames } = furnishRoom(room, use, { ...ROOM, doors: [], style: { wood: 0x224466, wear: 0, couch: { arms: null } }, list });
  assert.deepEqual(
    placed.map(({ thing }) => thing),
    ['couch', 'roundTable', 'candlestick'],
  );
  assert.ok(Math.abs(Math.abs(placed[0].yaw) - Math.PI) < 1e-9 && placed[0].z > 2, 'its back is to the front wall');
  assert.ok(!placed[0].joints.arms);
  assert.equal(flames.length, 1);
  assert.ok(flames[0][1] > 0.95 && flames[0][1] < 1.1);
  assert.throws(() => furnishRoom(room, 'crypt', ROOM), /There is no use "crypt"/);
});

test('many tables as a day leaves them: out of line, some pushed together, some seats carried off', () => {
  const words = { thing: 'footTable', rows: [6, 4], beside: 0.8, aisle: 1, seats: 'tubChair', sides: 2 },
    laid = more => furnishRoom(startRoom('canteen', { x: 0, z: 0 }), [{ ...words, ...more }], { wide: 16, deep: 14 }).placed,
    of = (placed, kind) => placed.filter(({ thing }) => thing === kind),
    [tidy, used] = [laid({}), laid({ strewn: 1, joined: 0.6, fewer: 0.3 })],
    ranks = placed => new Set(of(placed, 'footTable').map(({ z }) => z.toFixed(2))).size,
    nearest = placed => {
      const tables = of(placed, 'footTable');
      return Math.min(...tables.flatMap((a, i) => tables.slice(i + 1).map(b => Math.hypot(a.x - b.x, a.z - b.z))));
    };
  assert.equal(of(used, 'footTable').length, of(tidy, 'footTable').length, 'no table is lost');
  assert.equal(ranks(tidy), 4);
  assert.ok(ranks(used) > 8, 'they stand in no line');
  assert.ok(nearest(used) < 0.8 && nearest(tidy) > 1.2, 'two are pushed together');
  const share = of(used, 'tubChair').length / of(tidy, 'tubChair').length;
  assert.ok(share > 0.5 && share < 0.85, `${share} of the chairs are there`);
  assert.deepEqual(
    laid({ strewn: 1, joined: 0.6 }).map(({ x }) => x),
    laid({ strewn: 1, joined: 0.6 }).map(({ x }) => x),
    'and the same every time',
  );
});

test('beside desks from wall to wall a way is kept to the rows behind', () => {
  const laid = way =>
      furnishRoom(startRoom('class', { x: 0, z: 0 }), [{ thing: 'footTable', rows: [9, 3], beside: 0.02, way }], { wide: 7, deep: 9 })
        .placed,
    right = placed => 3.5 - Math.max(...placed.map(({ x }) => x)) - 0.35;
  assert.ok(right(laid(1.4)) >= 1.3, `${right(laid(1.4))} m are free`);
  assert.ok(right(laid(0)) < 0.7);
  assert.equal(new Set(laid(1.4).map(({ z }) => z.toFixed(2))).size, 3, 'as many rows as without it');
});

test('along a wall things come in turn, along the two longer walls of a passage, and none before a door', () => {
  const list = [
      {
        ...{ against: 'long', every: 2 },
        of: [
          { thing: 'framedPicture', off: 0, up: 1.4 },
          { thing: 'radiator', off: 0 },
        ],
      },
    ],
    laid = (size, more = {}) => furnishRoom(startRoom('passage', { x: 0, z: 0 }), list, { ...size, ...more }).placed,
    walls = placed => new Set(placed.map(({ yaw }) => Math.round(yaw * 10)));
  const down = laid({ wide: 2.6, deep: 14 }),
    across = laid({ wide: 14, deep: 2.6 });
  assert.equal(down.length, 14);
  assert.equal(across.length, 14);
  assert.deepEqual([...walls(down)].sort(), [-16, 16], 'they hang on the long walls');
  assert.deepEqual([...walls(across)].sort(), [0, 31]);
  assert.equal(down.filter(({ thing }) => thing === 'radiator').length, 6);
  const beside = laid({ wide: 2.6, deep: 14 }, { doors: [[1.3, 0]] }).filter(({ x, z }) => x > 0 && Math.abs(z) < 0.7);
  assert.equal(beside.length, 0, 'the door is free');
});

test('a table keeps what was left on it and chairs stand as people got up from them, no two rooms alike', () => {
  const left = { many: 3, of: [['mug'], ['book']] },
    use = [
      { thing: 'table', along: [0.5, 0.35], left, seats: 'chair', askew: 1 },
      { thing: 'chair', against: 'left', along: 0.5, askew: 1 },
    ],
    standing = seed => furnishRoom(startRoom(`left ${seed}`, { x: 0, z: 0 }), use, { ...ROOM, seed }).placed,
    turns = placed => placed.filter(({ thing }) => thing === 'chair').map(({ yaw }) => yaw % (Math.PI / 2));
  const [one, other] = [standing(1), standing(2)];
  assert.ok(one.some(({ thing }) => ['mug', 'book'].includes(thing)));
  assert.ok(
    turns(one).every(turn => Math.abs(turn) > 1e-4),
    'none square to the wall',
  );
  assert.notDeepEqual(turns(one), turns(other));
  const set = furnishRoom(
    startRoom('set', { x: 0, z: 0 }),
    use.map(row => ({ ...row, askew: 0, left: undefined })),
    ROOM,
  ).placed;
  assert.ok(turns(set).every(turn => Math.abs(turn) < 1e-9 || Math.abs(Math.abs(turn) - Math.PI / 2) < 1e-9));
});

test('what hangs on a wall keeps clear of its windows, or is left out', () => {
  const picture = { thing: 'framedPicture', against: 'back', along: 0.5, off: 0, up: 1.2, told: { wide: 0.8, high: 0.6 } },
    use = [picture, { ...picture, flat: true }, { thing: 'chest', against: 'back', along: 0.5 }],
    window = { x: 0, z: -2.5, hx: 1, hz: 0.1, y0: 0.9, y1: 2.2 },
    placedWith = openings => furnishRoom(startRoom('hung', { x: 0, z: 0 }), use, { wide: 6, deep: 5, openings }).placed;
  const beside = placedWith([window]);
  assert.deepEqual(beside.map(({ thing }) => thing), ['framedPicture', 'framedPicture', 'chest']); // prettier-ignore
  for (const { x } of beside.slice(0, 2)) assert.ok(Math.abs(x) >= 1.4, `${x} is beside the window`);
  assert.ok(Math.abs(beside[2].x) < 1.4, 'a chest stands under it');
  assert.ok(Math.abs(placedWith([{ ...window, y0: 2, y1: 3 }])[0].x) < 0.1, 'a picture hangs under a high one');
  assert.deepEqual(placedWith([{ ...window, hx: 3 }]).map(({ thing }) => thing), ['chest']); // prettier-ignore
  const [board] = furnishRoom(startRoom('class', { x: 0, z: 0 }), [{ ...picture, anyway: true }], {
    wide: 6,
    deep: 5,
    openings: [{ ...window, hx: 3 }],
  }).placed;
  assert.ok(Math.abs(board.x) < 0.1, 'what a room cannot do without hangs before them');
});

test('shelves along a wall with windows: tall between them, low under them', () => {
  const row = { thing: 'displayShelves', against: 'back', every: 2, told: { wide: 1.8, high: 2.2 } },
    low = [{ x: 0, z: -2.4, hx: 1.9, hz: 0.3, under: 1.02 }],
    highest = use =>
      furnishRoom(startRoom('shelved', { x: 0, z: 0 }), use, { wide: 10, deep: 5, low }).placed.map(({ x, joints }) => [
        Math.abs(x),
        Math.max(...joints.shelves.boards.map(({ at }) => at.elements[13])),
      ]),
    bare = highest([row]),
    filled = highest([{ ...row, underSill: { high: 0.95, shelves: 3 } }]);
  assert.ok(
    bare.every(([x]) => x > 2.7),
    'none before the window without it',
  );
  assert.ok(filled.length > bare.length, 'the wall is filled');
  for (const [x, top] of filled) assert.ok(x > 2.7 ? top > 1.5 : top < 1, `${top} m high at ${x}`);
});

test('a use is told otherwise by the name of its things, and stays as it was itself', () => {
  const [before, bench] = [structuredClone(ROOM_USES.laboratory), { top: { color: 0xe6e6e2 } }],
    told = usesTold('laboratory', { labIsland: bench });
  assert.deepEqual(ROOM_USES.laboratory, before);
  assert.equal(told.length, before.length);
  told.forEach((row, i) =>
    assert.deepEqual(row, row.thing === 'labIsland' ? { ...before[i], told: { ...before[i].told, ...bench } } : before[i]),
  );
  assert.ok(told.some(({ thing }) => thing === 'labIsland'));
});

test('the finish of each chair is chosen once and kept across detail levels', () => {
  const colours = [0x932719, 0x335197],
    style = { paddedChair: colours.map(cloth => ({ cloth })) };
  function covers(seed, detail) {
    const room = startRoom('study', { x: 0, z: 0 }, { detail, isMarked: true });
    furnishRoom(room, 'studyHall', { wide: 12, deep: 12, style, seed });
    return room.marks.filter(({ name }) => name === 'paddedChair').map(({ told }) => told.cloth);
  }
  const first = covers(9, 2);
  assert.deepEqual(new Set(first), new Set(colours));
  assert.deepEqual(covers(9, 0), first);
  assert.notDeepEqual(covers(10, 2), first);
});
