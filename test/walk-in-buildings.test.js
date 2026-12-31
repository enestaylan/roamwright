import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, PerspectiveCamera } from 'three';

import { CityFaces, SURFACE } from '../geometry/builder/city-surface.js';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { groundUnder, readBuilding, readOuterDoors } from '../geometry/premises/building-plan.js';
import { buildingSolids } from '../geometry/premises/building-solids.js';
import { buildFront } from '../geometry/premises/front-faces.js';
import { planFront } from '../geometry/premises/front-plan.js';
import { hangDoor } from '../geometry/premises/hung-ways.js';
import { SLAB } from '../geometry/premises/plan-rooms.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { createRoomSight } from '../geometry/premises/room-sight.js';
import { cutBy } from '../math/plane/polygon-cut.js';
import { createDoorRevolving } from '../motion/rooms/door-revolving.js';
import { createDoorSliding } from '../motion/rooms/door-sliding.js';
import { createPrismField } from '../motion/solids/prism-field.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { createPlayer } from '../motion/visitor/player.js';
import { COURT_HOUSE, SMALL_HOUSE } from './walk-in-plan.js';

test('a door can have coated moving panes independently of its fixed lights', () => {
  const building = readBuilding(COURT_HOUSE),
    door = building.doors.find(row => row.glazed);
  for (const coat of [null, 0x344e52]) {
    const { still, moving } = hangDoor({ ...door, look: { ...door.look, panes: [1, 2], coat } }, building);
    assert.ok(still.clear.count && !still.tinted.count);
    assert.equal(moving.length, 8);
    for (const { parts } of moving) {
      assert.equal(parts.clear.count > 0, coat === null);
      assert.equal(parts.tinted.count > 0, coat !== null);
    }
  }
});

const EYE = 1.7,
  TICK = 1 / 60;

function visitorAt(plan) {
  const building = readBuilding(plan),
    field = createPrismField(buildingSolids(building)),
    spaces = createSpaces({ id: 'land', bound: 200, ground: () => 0, ceiling: () => 60, waterLevel: -90 }),
    actor = createPlayer(spaces, { eye: EYE, radius: 0.3, fly: 6 });
  spaces.addOverhead(field);
  spaces.solids.add(field);
  return { building, field, spaces, actor };
}
// Goes by the points in turn, looking at each; whether it came to the last.
function goBy(actor, points, { fly = false, seconds = 12 } = {}) {
  actor.input.fly = fly;
  for (const [x, z, y] of points) {
    let left = seconds;
    while (Math.hypot(x - actor.player.x, z - actor.player.z) > 0.25 && left > 0) {
      actor.player.yaw = Math.atan2(-(x - actor.player.x), -(z - actor.player.z));
      actor.player.pitch = fly && y !== undefined ? Math.atan2(y - actor.player.y, Math.hypot(x - actor.player.x, z - actor.player.z)) : 0;
      actor.input.forward = 1;
      actor.update(TICK);
      left -= TICK;
    }
    if (left <= 0) return false;
  }
  actor.input.forward = 0;
  return true;
}

test('a plan is read into rooms, walls and doors, and what cannot stand is refused by name', () => {
  const { rooms, cells, doors, walls } = readBuilding(SMALL_HOUSE);
  assert.equal(rooms.length, 11);
  assert.equal(cells.length, 10, 'the hall and what is over it are one');
  assert.equal(doors.filter(door => door.isOuter).length, 3);
  assert.ok(walls.some(wall => wall.falls && rooms[wall.a].name === 'gallery'));
  const [cellar, ground, upper] = SMALL_HOUSE.storeys,
    withGround = more => ({ ...SMALL_HOUSE, storeys: [cellar, { ...ground, ...more }, upper] });
  assert.throws(() => readBuilding(withGround({ rooms: { name: 'hall', doors: ['lift'] } })), /room "hall" has a door to "lift"/);
  assert.throws(
    () => readBuilding(withGround({ rooms: { cut: 'x', at: [30], parts: [{ name: 'hall' }, { name: 'b' }] } })),
    /nothing lies beyond/,
  );
  assert.throws(
    () => readBuilding({ name: 'x', outline: SMALL_HOUSE.outline, storeys: [{ height: 3, rooms: { name: 'a' } }] }),
    /no door out of doors/,
  );
  const { points, y } = groundUnder({ ...SMALL_HOUSE, at: [100, 0], y: 2, turn: Math.PI / 2 });
  assert.ok(Math.abs(points[2][0] - 112) < 1e-9 && Math.abs(points[2][1] + 20) < 1e-9 && Math.abs(y + 1.2) < 1e-9, `${points[2]} ${y}`);
});

test('the doors out of doors, read alone, are those of the whole building', () => {
  for (const plan of [SMALL_HOUSE, COURT_HOUSE]) {
    const told = ({ doors }) => doors.filter(door => door.isOuter).map(({ id: _id, wall, ...door }) => ({ ...door, thick: wall.thick }));
    assert.deepEqual(told(readOuterDoors(plan)), told(readBuilding(plan)));
  }
});

test('on foot one comes in by every door and by nothing else', () => {
  const { building, actor } = visitorAt(SMALL_HOUSE);
  for (const door of building.doors.filter(each => each.isOuter && each.kind !== 'revolving')) {
    const place = out => [door.x + door.nx * out, door.z + door.nz * out];
    actor.place(...place(3), 0);
    assert.ok(goBy(actor, [place(0.5), place(-1.5)]), `in by ${door.name}`);
    assert.ok(goBy(actor, [place(2)]), `and out by ${door.name}`);
  }
  // against every wall from out of doors, on foot and on the wing, beside the doors
  for (const front of building.fronts) {
    const [ax, az] = [(front.to[0] - front.from[0]) / front.length, (front.to[1] - front.from[1]) / front.length];
    for (let u = 0.2; u < front.length; u += 0.7) {
      const [x, z] = [front.from[0] + ax * u, front.from[1] + az * u];
      if (building.doors.some(door => door.isOuter && Math.hypot(door.x - x, door.z - z) < door.opening.wide / 2 + 0.6)) continue;
      for (const fly of [false, true]) {
        actor.place(x - az * 2, z + ax * 2, 0);
        actor.input.fly = fly;
        actor.player.yaw = Math.atan2(-az, ax) + Math.PI;
        actor.player.yaw = Math.atan2(-(x - actor.player.x), -(z - actor.player.z));
        actor.input.forward = 1;
        for (let i = 0; i < 90; i++) actor.update(TICK);
        const out = (actor.player.x - x) * -az + (actor.player.z - z) * ax;
        assert.ok(
          out > 0.2,
          `${fly ? 'flying' : 'walking'} into front ${front.number} at ${u.toFixed(1)} m: ${out.toFixed(2)} m before it`,
        );
      }
    }
  }
});

test('one goes up the stair to the gallery, down to the cellar, and falls from neither', () => {
  const { actor } = visitorAt(SMALL_HOUSE);
  actor.place(10, 8, 0);
  // the first flight lies to the right of who goes up, the second beside it
  assert.ok(goBy(actor, [[8.4, 6.2], [8.4, 1.2], [7, 1.2], [7, 5.9], [10, 6]]), `up, at ${actor.player.x}, ${actor.player.y}, ${actor.player.z}`); // prettier-ignore
  assert.ok(Math.abs(actor.player.y - EYE - 3.4) < 0.1, `on the gallery, eyes at ${actor.player.y}`);
  goBy(actor, [[10, 9]], { seconds: 3 });
  assert.ok(Math.abs(actor.player.y - EYE - 3.4) < 0.1 && actor.player.z < 6.6, 'its rail holds');
});

test('a flyer comes in by an open door and is kept in by floors and ceilings', () => {
  const { building, actor } = visitorAt(SMALL_HOUSE),
    door = building.doors.find(({ name }) => name === 'garden');
  actor.place(door.x, -4, 0);
  actor.player.y = 1.5;
  assert.ok(goBy(actor, [[door.x, -1, 1.4], [door.x, 2, 1.4]], { fly: true }), `at ${actor.player.x}, ${actor.player.y}, ${actor.player.z}`); // prettier-ignore
  actor.input.forward = 0;
  actor.input.up = 1;
  for (let i = 0; i < 240; i++) actor.update(TICK);
  assert.ok(actor.player.y < 3.4, `under the gallery's floor, at ${actor.player.y}`);
});

// The matrix from the plan's frame to the picture of an eye that looks along `yaw`, sixty degrees high and as wide as high.
function pictureFrom([x, y, z], yaw) {
  const camera = new PerspectiveCamera(60, 1, 0.1, 500);
  camera.position.set(x, y, z);
  camera.rotation.y = yaw;
  camera.updateMatrixWorld();
  return { eye: [x, y, z], matrix: new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements };
}

test('only the rooms are seen that lie behind an opening in the picture', () => {
  const building = readBuilding(SMALL_HOUSE),
    sight = createRoomSight(building),
    names = seen => [...seen].map(id => building.rooms[id].name).sort(),
    [north, south, west, east] = [0, Math.PI, Math.PI / 2, -Math.PI / 2];
  assert.equal(sight.cellAt(10, 5, 9), sight.cellAt(10, 1, 9), 'the hall goes up through both storeys');
  assert.equal(sight.cellAt(10, 1, 13), null);
  assert.deepEqual(
    names(sight.look(pictureFrom([3, 1.6, 9], south))),
    ['class2'],
    'with its back to its door one sees a class and no more',
  );
  assert.ok(names(sight.look(pictureFrom([10, 1.6, 9], east))).includes('reading'), 'through the glass');
  assert.ok(names(sight.look(pictureFrom([10, 5, 11], north))).includes('gallery'));
  assert.ok(
    !names(sight.look({ ...pictureFrom([10, 1.6, 9], west), isShut: () => true })).includes('class1'),
    'a shut door hides what is behind it',
  );
  assert.ok(names(sight.look({ ...pictureFrom([9, 1.6, 10.5], west), isShut: () => false })).includes('class2'));
  assert.ok(names(sight.look(pictureFrom([10, 1.6, 20], north))).includes('hall'), 'from the street');
  assert.deepEqual(names(sight.look(pictureFrom([10, 1.6, 20], south))), []);
  assert.deepEqual(names(sight.look({ ...pictureFrom([10, 1.6, 70], north), reach: 40 })), [], 'and not from afar');
});

test('a sliding door opens before one who comes and closes behind them', () => {
  const door = createDoorSliding({ x: 0, z: 0, y: 0, nx: 0, nz: 1, width: 1.8 }),
    body = { x: 0, y: 0, z: 3, vx: 0, vz: -1.3, radius: 0.3 };
  assert.ok(door.crosses(0, 1, 0, -1));
  for (let i = 0; i < 420; i++) {
    door.step(TICK, [body]);
    body.z += body.vz * TICK;
    assert.ok(!door.bars(body.x, body.z, body.radius), `it bars the way at ${body.z.toFixed(2)} m`);
  }
  assert.equal(door.angle, 0);
});

test('one goes in and out by the revolving door, and round with it', () => {
  const { building, actor } = visitorAt(SMALL_HOUSE),
    door = building.doors.find(({ kind }) => kind === 'revolving'),
    [{ motion }] = hangDoor(door, building).moving,
    turns = createDoorRevolving(motion),
    way = { vx: 0, vz: 0 };
  for (const [from, to] of [
    [3, -3],
    [-3, 3],
  ]) {
    // prettier-ignore
    actor.place(door.x + 0.1, door.z + from, 0);
    const { player } = actor;
    for (let i = 0; i < 1200 && Math.abs(player.z - door.z - to) > 0.3; i++) {
      player.yaw = Math.atan2(player.x - door.x, player.z - door.z - to);
      actor.input.forward = 1;
      const body = { x: player.x, y: 0, z: player.z, vx: player.vx, vz: player.vz, radius: 0.3, visitor: true };
      turns.step(TICK, [body]);
      if (turns.carry(body, way)) Object.assign(player, way);
      actor.update(TICK);
    }
    assert.ok(Math.abs(player.z - door.z - to) < 0.31, `${from > 0 ? 'in' : 'out'}: stands at ${(player.z - door.z).toFixed(2)} m`);
  }
});

test('a court is open through all storeys, its sides glass, open or walls with windows', () => {
  const { building, actor } = visitorAt(COURT_HOUSE),
    { rooms, cells, fronts, walls } = building,
    courts = rooms.filter(({ name }) => name === 'court');
  assert.equal(new Set(courts.map(({ cell }) => cell)).size, 1);
  assert.ok(cells.find(({ rooms: own }) => own.includes(courts[0])).isSky);
  const sight = createRoomSight(building),
    canteen = rooms.find(({ name }) => name === 'canteen').cell;
  assert.equal(sight.cellAt(10, 1, 10), null, 'who stands in it is out of doors');
  assert.ok(sight.look(pictureFrom([7, 1.7, 18.6], Math.atan2(-8, 10.6))).has(canteen), 'over the court one sees into the canteen');
  assert.ok(!sight.look(pictureFrom([7, 1.7, 18.6], Math.PI / 2)).has(canteen), 'and not looking the other way');
  const toCourt = walls.filter(({ b }) => b === courts[0].id);
  assert.ok(toCourt.some(({ holes }) => holes.some(({ kind }) => kind === 'way')));
  assert.ok(toCourt.some(({ holes }) => holes.some(({ kind, u0, u1 }) => kind === 'window' && u1 - u0 > 2)));
  // in by the front, over the corridor into the court by its open side, and up to a rail over it
  actor.place(3, 23, 0);
  assert.ok(goBy(actor, [[3, 18.4], [10, 18.4], [10, 10]]), `into the court, at ${actor.player.x}, ${actor.player.z}`); // prettier-ignore
  actor.place(10, 18.4, 0);
  actor.player.y = 3.4 + EYE;
  goBy(actor, [[10, 10]], { seconds: 3 });
  assert.ok(Math.abs(actor.player.y - 3.4 - EYE) < 0.1 && actor.player.z > 15, `held by the rail at ${actor.player.y}, ${actor.player.z}`);
  // one wall is blind in one storey only, and the canteen's front has its four doors
  const blind = fronts.find(({ from, to }) => from[0] === 0 && to[0] === 0);
  assert.deepEqual([...new Set(blind.holes.map(({ storey }) => storey))], [1]);
  const { door } = walls.flatMap(({ doors }) => doors.map(each => ({ door: each }))).find(({ door: each }) => each.glazed);
  assert.equal(hangDoor(door, building).moving.length, 8);
  for (const { off } of door.ways) {
    actor.place(door.x + off, door.z + 3, 0);
    assert.ok(goBy(actor, [[door.x + off, door.z - 1]]), `by the doorway at ${off.toFixed(1)} m`);
  }
});

test('an open gallery can keep its rail without a wall hiding the bars', () => {
  const { building, field } = visitorAt({
    ...COURT_HOUSE,
    fronts: [...COURT_HOUSE.fronts, { near: [10, 16], storeys: [1], parapet: false }],
  });
  const edge = building.walls.find(wall => wall.falls && building.rooms[wall.a].name === 'way');
  assert.ok(edge.holes.some(hole => hole.kind === 'way' && hole.v0 === edge.y));
  assert.ok(field.clear(10, 16.3, edge.y, 0.1));
  assert.ok(!field.clear(10, 16.02, edge.y, 0.1));
  assert.ok(field.clear(10, 16.02, edge.y + 1.1, 0.1));
});

test('a closed gallery parapet shows its court colour on both faces even when the court below draws no room', () => {
  const building = readBuilding({ ...COURT_HOUSE, style: { rail: { filled: true, colour: 0xff0000, courtColour: 0x0000ff } } }),
    walk = building.cells.find(cell => cell.rooms.some(room => room.name === 'way' && room.y > 0)),
    { position, normal, paint } = buildCell(building, walk).faces.parts();
  // Across the open bay at z = 16, between the upper floor and its handrail.
  const sides = new Set();
  for (let i = 0; i < position.length; i += 12) {
    const xs = [0, 3, 6, 9].map(offset => position[i + offset]);
    if (Math.min(...xs) > 10 || Math.max(...xs) < 10 || Math.abs(position[i + 2] - 16) > 0.11) continue;
    const heights = [1, 4, 7, 10].map(offset => position[i + offset]);
    if (Math.min(...heights) < 3.9 && Math.max(...heights) > 3.9) {
      const vertex = (i / 12) * 16;
      assert.deepEqual(Array.from(paint.slice(vertex, vertex + 3)), [0, 0, 255]);
      sides.add(Math.sign(normal[vertex + 2]));
    }
  }
  assert.ok(sides.has(1) && sides.has(-1));
});

test('nothing stands on a stair nor before it, and a room has a style of its own', () => {
  const building = readBuilding(COURT_HOUSE),
    room = building.rooms.find(({ name }) => name === 'canteen'),
    cell = building.cells.find(({ id }) => id === room.cell),
    { floors } = buildCell(building, cell),
    { solids, fits } = fitRoom(building, room, floors.get(room.id)),
    [taken] = room.taken;
  assert.ok(solids.length > 10, `${solids.length} things`);
  for (const { points } of solids) assert.equal(cutBy(points, taken).inside, null, `one stands on the stair at ${points[0]}`);
  const plain = fitRoom(building, { ...room, told: { ...room.told, style: undefined } }, floors.get(room.id)),
    coloursOf = ({ builders }) => builders.wood.build().getAttribute('color').array.slice(0, 3).join();
  assert.notEqual(coloursOf(fits[0]), coloursOf(plain.fits[0]));
});

test('a gallery that is open to a court has a painted room in its open side until its own is there', () => {
  const [ground, upper] = COURT_HOUSE.storeys,
    rooms = structuredClone(upper.rooms),
    openTo = part => (part.name === 'court' ? Object.assign(part, { sides: { reading: 'open' } }) : part.parts?.forEach(openTo));
  openTo(rooms);
  const building = readBuilding({ ...COURT_HOUSE, storeys: [ground, { ...upper, rooms }] }),
    { faces, panes, painted } = buildOutside(building),
    { cell } = building.rooms.find(({ name }) => name === 'reading'),
    side = building.walls.find(({ a, side }) => side === 'open' && building.rooms[a].cell === cell);
  assert.ok(side.length > 2);
  const pane = panes.find(({ cells, isDoor }) => isDoor && cells.length === 1 && cells[0] === cell),
    heights = [0, 1, 2, 3].map(i => painted.position[(pane.first * 4 + i) * 3 + 1]);
  assert.ok(Math.max(...heights) - Math.min(...heights) > 1.5);
  const walls = new Set();
  for (let i = 0; i < faces.faces * 12; i += 3) walls.add(faces.position.slice(i, i + 3).join());
  for (let i = 0; i < 4; i++) {
    const start = pane.first * 12 + i * 3;
    assert.ok(walls.has(painted.position.slice(start, start + 3).join()), 'the painted corner meets the reveal');
  }
});

test('an open passage with no outer reveal is closed at the face until the room stands', () => {
  const building = readBuilding({
    name: 'Arcade',
    outline: [
      [0, 0],
      [0, 6],
      [8, 6],
      [8, 0],
    ],
    storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [4, 6], kind: 'open' }] } }],
  });
  const { painted, panes } = buildOutside(building);
  const { first } = panes.find(pane => pane.isDoor);
  for (let i = 0; i < 4; i++) assert.equal(painted.position[first * 12 + i * 3 + 2], 6);
});

test('what a house says of its lamps is added to what lamps are, and they shine', () => {
  const plan = {
      ...{ name: 'house', outline: [[0, 0], [0, 6], [8, 6], [8, 0]] }, // prettier-ignore
      ...{ style: { lamps: { every: 3 } }, storeys: [{ height: 3, rooms: { name: 'hall', doors: [{ at: [4, 0] }] } }] },
    },
    building = readBuilding(plan),
    { lamps } = buildCell(building, building.cells[0]);
  assert.ok(lamps.length > 1 && lamps.every(({ r, g, b, power }) => Math.min(r, g, b) > 0.5 && power > 0));
  assert.equal(readBuilding({ ...plan, style: { lamps: null } }).rooms[0].lamps, null);
});

test('a hall is lit under its gallery too, and the lamps of a high ceiling reach its floor', () => {
  const building = readBuilding(SMALL_HOUSE),
    hall = building.rooms.find(({ name }) => name === 'hall'),
    { lamps } = buildCell(building, building.cells.find(({ id }) => id === hall.cell)), // prettier-ignore
    under = lamps.filter(({ z, y }) => z < 6.6 && y < hall.y + hall.height),
    high = lamps.filter(({ z, y }) => z > 6.6 && y > hall.y + hall.height);
  assert.ok(under.length > 1 && high.length > 1, `${under.length} under the gallery, ${high.length} over the hall`);
  assert.ok(high[0].power > under[0].power * 1.2 && high[0].range > under[0].range * 1.5, 'stronger, and further, the higher it hangs');
});

test('a ribbon has a window in every bay, and a storey its own front, a cellar too', () => {
  const ribbon = planFront({ margin: 0.5, windows: { every: 2, band: true } }, { length: 13, levels: [0, 3.4] });
  assert.equal(ribbon.length, 6);
  for (let i = 1; i < ribbon.length; i++) assert.ok(ribbon[i].u0 - ribbon[i - 1].u1 < 0.1, `a bay is left out before ${ribbon[i].u0}`);
  const strewn = planFront(
    { windows: { at: [2, { at: 5, width: 1.5 }, { at: 9, width: 0.5, sill: 0.1, head: 3 }], group: 1, width: 0.8, sill: 1, head: 2 } },
    { length: 13, levels: [0, 3.4] },
  );
  assert.deepEqual(strewn.map(({ u0, u1, v0, v1 }) => [u0, u1, v0, v1].map(value => +value.toFixed(3))), [[1.6, 2.4, 1, 2], [4.25, 5.75, 1, 2], [8.75, 9.25, 0.1, 3]]); // prettier-ignore
  const [cellar, ...above] = SMALL_HOUSE.storeys,
    cellarWindows = plan =>
      readBuilding(plan).fronts.flatMap(({ holes, storeys }) =>
        holes.filter(({ storey, kind }) => storeys[storey] === 0 && kind === 'window'),
      );
  assert.equal(cellarWindows(SMALL_HOUSE).length, 0);
  assert.ok(cellarWindows({ ...SMALL_HOUSE, storeys: [{ ...cellar, front: { windows: {} } }, ...above] }).length > 8);
});

test('one wall may have windows and balconies of several breadths, each at its place', () => {
  const holes = planFront(
    {
      windows: { width: 1, sill: 0.8, head: 2.6, at: [6, { at: 2, width: 3, sill: 0, panes: [3, 2] }, 9] },
      balconies: { from: 1, at: [2, { at: -3, wide: 3 }] },
    },
    { length: 14, levels: [0, 3.4, 6.8] },
  );
  assert.deepEqual(
    holes.filter(({ storey }) => !storey).map(({ u0, u1, v0, panes }) => [u0, u1, v0, panes[0]]),
    [[0.5, 3.5, 0, 3], [5.5, 6.5, 0.8, 2], [8.5, 9.5, 0.8, 2]], // prettier-ignore
  );
  const [first, second] = holes.filter(({ isOnto }) => isOnto).map(({ u0, u1 }) => (u0 + u1) / 2);
  assert.ok(Math.abs(first - 2.125) < 1e-9 && Math.abs(second - 11) < 1e-9);
});

test('the floor of a room stays in the room where walls of two thicknesses all but lie in one line, or its plan narrows to a point', () => {
  const plan = {
      ...{ name: 'askew', at: [0, 0], y: 0 },
      outline: [[0, 0], [0, 9], [4.96, 9], [5.04, 6], [10, 6], [10, 0]], // prettier-ignore
      storeys: [
        { height: 3, rooms: { cut: 'x', at: [5], parts: [{ name: 'long', doors: [{ to: 'short' }, { at: [0, 4] }] }, { name: 'short' }] } },
      ],
    },
    building = readBuilding(plan);
  for (const cell of building.cells) {
    const { floors } = buildCell(building, cell);
    for (const room of cell.rooms)
      for (const axis of [0, 1]) {
        const own = room.parts.flat().map(point => point[axis]);
        for (const point of floors.get(room.id).flat())
          assert.ok(point[axis] > Math.min(...own) - 0.05 && point[axis] < Math.max(...own) + 0.05, `${room.name} reaches to ${point}`);
      }
  }
});

test('where a wall goes on as an open side, the end of the wall that comes in between is closed', () => {
  const building = readBuilding({
      name: 'Two rooms on a corridor',
      outline: [[0, 0], [0, 12], [10, 12], [10, 0]], // prettier-ignore
      storeys: [
        {
          height: 3,
          rooms: {
            cut: 'x',
            at: [4],
            parts: [
              { name: 'corridor', sides: { hall: 'open' }, doors: [{ at: [2, 12], wide: 1 }] },
              { cut: 'z', at: [6], parts: [{ name: 'office', doors: ['corridor'] }, { name: 'hall' }] },
            ],
          },
        },
      ],
    }),
    between = building.walls.find(({ kind, from, to }) => kind === 'wall' && Math.abs(from[1] - 6) < 0.01 && Math.abs(to[1] - 6) < 0.01),
    half = between.thick / 2,
    corridor = building.rooms.find(({ name }) => name === 'corridor'),
    { position } = buildCell(building, building.cells[corridor.cell]).faces,
    has = (x, z) => {
      for (let i = 0; i < position.length; i += 3)
        if (Math.abs(position[i] - x) < 0.01 && Math.abs(position[i + 2] - z) < 0.01 && position[i + 1] > 1) return true;
      return false;
    };
  assert.ok(half > 0.02);
  assert.ok(has(4 - half, 6 + half) && has(4, 6 + half), 'the step goes round the end of the wall');
});

test('a projecting eave shades only the upper edge of the stone below it', () => {
  const words = { wall: { surface: 'travertinePanels', colour: 0xddddcc }, crown: { kind: 'eave', high: 0.2, out: 0.4, surface: 'metal' } };
  for (const crowned of [true, false]) {
    const faces = new CityFaces();
    buildFront(faces, { from: [0, 0], to: [8, 0], length: 8, levels: [0, 4, 8], holes: [], words }, { foot: 0, crowned });
    const wall = [];
    for (let i = 0; i < faces.faces * 4; i++) {
      if (faces.kind[i * 4] === SURFACE.travertinePanels) wall.push([faces.position[i * 3 + 1], faces.kind[i * 4 + 3]]);
    }
    assert.ok(wall.some(([y]) => y === 8));
    assert.ok(wall.every(([y, sky]) => (crowned && y === 8 ? sky < 128 : sky === 255)));
    if (crowned) assert.ok(wall.some(([y]) => Math.abs(y - 7.2) < 1e-5));
  }
});

test('the sill of a window stands out of the wall, and the rain has run down under it, never past the floor', () => {
  const built = more => {
    const words = { wall: { surface: 'render', colour: 0xc9c2b2 }, thick: 0.35, windows: { every: 4, width: 1.2, sill: 0.9, head: 2.4, ...more } }, // prettier-ignore
      levels = [0, 3.4],
      faces = new CityFaces();
    // a wall along x that looks to +z
    buildFront(
      faces,
      { from: [0, 0], to: [8, 0], levels, holes: planFront(words, { length: 8, levels }), words },
      { foot: 0, crowned: false },
    );
    return Array.from({ length: faces.faces * 4 }, (_, i) => ({
      x: faces.position[i * 3],
      up: faces.position[i * 3 + 1],
      out: faces.position[i * 3 + 2],
      drip: faces.kind[i * 4 + 2],
    }));
  };
  const plain = built({}),
    sills = built({ ledge: { out: 0.12, high: 0.05 } }).filter(({ up }) => up > 0.84 && up < 0.91),
    dirtOf = corners => corners.filter(({ up }) => up < 0.9).reduce((most, { drip }) => Math.max(most, drip), 0);
  assert.ok(Math.abs(Math.max(...sills.map(({ out }) => out)) - 0.12) < 1e-6);
  const stained = built({ stain: 1 });
  assert.ok(stained.length > plain.length);
  assert.ok(dirtOf(stained) > dirtOf(plain) + 40, `${dirtOf(stained)} under a stained sill, ${dirtOf(plain)} under a clean one`);
  assert.ok(Math.min(...stained.map(({ up }) => up)) >= 0);
  const runoff = stained.filter(c => c.drip > 0 && c.up < 0.91);
  assert.ok(runoff.length && runoff.every(c => c.out === 0 && c.up > 0), 'no second face over the wall or dirt at the floor');
  const peaks = runoff.filter(c => c.drip > 128);
  assert.equal(new Set(peaks.map(c => c.x)).size, 4, 'two stronger streams per sill');
  for (const { x } of peaks) {
    assert.ok(stained.some(c => c.out === 0 && c.x === x && c.up === 0 && !c.drip));
    assert.ok(stained.some(c => c.out === 0 && Math.abs(c.x - x) < 0.2 && c.up > 0.89 && !c.drip));
  }
});

test('a band goes on along as many cellars as it is told, and no further down', () => {
  const rowsOf = under => {
    const words = {
        wall: { surface: 'render', colour: 0xc9c2b2 },
        thick: 0.35,
        windows: null,
        bands: [{ low: 0, high: 0.4, out: 0.2, under }],
      },
      levels = [-6, -3, 0, 3, 6],
      faces = new CityFaces();
    buildFront(faces, { from: [0, 0], to: [8, 0], levels, lowest: 2, holes: [], words }, { foot: -6, crowned: false });
    const ups = new Set();
    for (let i = 0; i < faces.faces * 4; i++) if (faces.position[i * 3 + 2] > 0.19) ups.add(Math.round(faces.position[i * 3 + 1]));
    return [...ups].sort((a, b) => a - b);
  };
  // it lies over the floors, so nothing of it is left at the top of the wall, 6
  assert.deepEqual(rowsOf(0), [0, 3]);
  assert.deepEqual(rowsOf(1), [-3, 0, 3]);
  assert.deepEqual(rowsOf(9), [-6, -3, 0, 3]);
});

test('over a ceiling that hangs low nobody looks through the house: a high hall has its walls past it, a high window a board behind its top', () => {
  const low = { ceiling: { high: 2.6 } },
    building = readBuilding({
      name: 'House with a gallery',
      outline: [[0, 0], [0, 8], [12, 8], [12, 0]], // prettier-ignore
      front: { windows: { every: 3, sill: 0.9, head: 3.4 } },
      storeys: [
        { height: 4, rooms: { cut: 'x', at: [6], parts: [{ name: 'hall', ...low, doors: [{ at: [3, 8] }] }, { name: 'side', ...low, doors: ['hall'] }] } },
        { height: 4, rooms: { cut: 'x', at: [6], parts: [{ name: 'void', over: 'hall', ...low }, { name: 'gallery', ...low }] } },
      ],
    }), // prettier-ignore
    facesOf = name => {
      const { position, normal, faces } = buildCell(building, building.cells.find(({ rooms }) => rooms.some(room => room.name === name))).faces;
      return Array.from({ length: faces }, (_, i) => {
        const points = [0, 1, 2, 3].map(k => [...position.subarray((i * 4 + k) * 3, (i * 4 + k) * 3 + 3)]),
          span = axis => [Math.min(...points.map(p => p[axis])), Math.max(...points.map(p => p[axis]))];
        return { x: span(0), y: span(1), z: span(2), out: normal[i * 16] / 127 };
      });
    }, // prettier-ignore
    covers = (y, z) => f => f.out < -0.9 && f.y[0] < y && f.y[1] > y && f.z[0] < z && f.z[1] > z;
  // the wall between the hall and the room beside it, from its foot to the ceiling over the void
  const hall = facesOf('hall');
  for (let y = 0.35; y < 6.5; y += 0.1) assert.ok(hall.some(covers(y, 1.45)), `the hall's wall has a gap ${y.toFixed(2)} m up`);
  // the windows of the side room, seen from out of doors
  const boards = facesOf('side').filter(({ out, x, y }) => out > 0.9 && x[0] > 11 && y[1] > 3);
  assert.ok(boards.length > 0, 'one looks in over the ceiling');
  for (const { y } of boards) assert.ok(Math.abs(y[0] - 2.6) < 0.01 && y[1] <= 4);
});

test('what hangs is set on the face of a wall when it is told inside it, and what stands is left where it is', () => {
  const picture = { thing: 'framedPicture', wide: 1, high: 0.8, y: 1.4 },
    building = readBuilding({
      name: 'One room',
      outline: [[0, 0], [0, 8], [10, 8], [10, 0]], // prettier-ignore
      storeys: [{ height: 3, rooms: { name: 'room', doors: [{ at: [5, 8], wide: 1 }] } }],
    }),
    [room] = building.rooms,
    floor = buildCell(building, building.cells[room.cell]).floors.get(room.id),
    // how far from the line of the wall z = 0 what is told at `z` begins
    fromLine = (thing, z, yaw = 0) => {
      const told = { dressing: null, things: [{ ...thing, places: [[5, z, yaw]] }] },
        { fits } = fitRoom(building, { ...room, told }, floor, { detail: 2 });
      let least = Infinity;
      for (const { builders, matrix } of fits)
        for (const builder of Object.values(builders).filter(({ count }) => count)) {
          const { array } = builder.build().applyMatrix4(matrix).attributes.position;
          for (let i = 2; i < array.length; i += 3) least = Math.min(least, array[i]);
        }
      return least;
    };
  const onFace = fromLine(picture, 0.35);
  assert.ok(onFace > 0.3, 'the wall is 0.35 thick, all of it within the outline');
  for (const z of [0, 0.075, 0.2]) assert.ok(Math.abs(fromLine(picture, z) - onFace) < 0.001, `told at ${z}`);
  assert.ok(fromLine(picture, 2) > 1.9, 'one that is told out in the room stays there');
  assert.ok(Math.abs(fromLine(picture, 0.2, Math.PI) - onFace) > 0.05, 'nor does one that looks into the wall move');
  assert.ok(fromLine({ thing: 'doormat' }, 0.2) < 0.2, 'a mat may lie in a doorway');
  const around = { name: 'around', id: -1, y: 0, told: { things: [{ ...picture, places: [[5, -0.05, Math.PI]] }] } };
  assert.equal(fitRoom({ ...building, stairs: [], walls: [] }, around, []).fits.length, 1, 'what hangs outside has no room to hang in');
});

test('a street arcade is open at grade and has a parapet above, leaving its neighbours enclosed', () => {
  const { building, field } = visitorAt({
    name: 'Arcade',
    outline: [
      [0, 0],
      [0, 10],
      [12, 10],
      [12, 0],
    ],
    style: { rail: { filled: true } },
    storeys: [0, 1].map(level => ({
      height: 3.5,
      rooms: {
        cut: 'z',
        at: [6],
        parts: [
          { name: 'shop', doors: level ? [] : [{ at: [6, 0] }] },
          { name: 'walk', openFront: true },
        ],
      },
    })),
  });
  for (const y of [0, 3.5]) {
    const walk = building.rooms.find(room => room.name === 'walk' && room.y === y);
    const ways = building.walls.filter(wall => wall.a === walk.id && wall.b === null).flatMap(wall => wall.holes);
    assert.equal(ways.length, 3);
    assert.ok(ways.every(hole => hole.kind === 'way' && hole.v0 === (y ? y + 1 : 0)));
    assert.ok(!field.clear(5, 6, y, 0.2));
    assert.equal(field.clear(5, 9.95, y, 0.2), y === 0);
    assert.ok(field.clear(5, 9.95, y + 1.1, 0.2));
    const cell = building.cells.find(each => each.id === walk.cell);
    assert.ok(buildCell(building, cell).faces.faces > 0);
  }
});

test('an upper row clears the door below and its barred windows, with no second hole in an opening', () => {
  const words = {
    windows: {
      at: [1.5, 4, 6.5],
      width: 1.6,
      sill: 0.4,
      head: 2.4,
      guard: { bars: 6 },
      rows: [
        { sill: 2.8, head: 3.5, width: 0.7, guard: null },
        { sill: 3.1, head: 3.7 },
      ],
    },
  };
  const levels = [0, 4],
    holes = planFront(words, { length: 8, levels, doors: [{ u: 4, storey: 0, width: 2, high: 2.6 }] });
  assert.equal(holes.filter(h => h.guard).length, 2);
  assert.equal(holes.filter(h => h.v0 === 2.8 && !h.guard).length, 3);
  assert.equal(holes.length, 6);
  const count = openings => {
    const faces = new CityFaces();
    buildFront(faces, { from: [0, 0], to: [8, 0], levels, holes: openings, words }, { foot: 0, crowned: false });
    return faces.faces;
  };
  assert.equal(count(holes) - count(holes.map(h => ({ ...h, guard: null }))), 2 * 6 * 4);
});

test('where an outer wall stands on a thinner one between a tall room and a low wing, it is closed from below', () => {
  const box = (...x) => [[x[0], 0], [x[0], 6], [x[1], 6], [x[1], 0]], // prettier-ignore
    house = readBuilding({
      name: 'tall room and low wing',
      outline: box(0, 14),
      storeys: [
        { height: 4, rooms: { cut: 'x', at: [8], parts: [{ name: 'hall', doors: [{ at: [3, 6] }] }, { name: 'wing' }] } },
        { height: 4, outline: box(0, 8), rooms: { name: 'air', over: 'hall' } },
      ],
    });
  const { faces } = buildCell(house, house.cells[0]),
    foot = 4 - SLAB,
    [thin, thick] = [0, 1].map(storey => {
      const wall = house.walls.find(w => w.storey === storey && w.from[0] === 8 && w.to[0] === 8);
      return 8 - (wall.kind === 'outer' ? wall.thick : wall.thick / 2);
    }),
    ledge = Array.from({ length: faces.faces }, (_, i) =>
      [0, 1, 2, 3].map(k => [...faces.position.subarray((i * 4 + k) * 3, (i * 4 + k + 1) * 3)]),
    ).filter(corners => corners.every(([x, y]) => Math.abs(y - foot) < 1e-3 && x > thick - 1e-3 && x < thin + 1e-3));
  assert.ok(ledge.length > 0, 'the ledge has an underside');
  for (const [a, b, c] of ledge) assert.ok((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) < 0, 'it looks down');
});
