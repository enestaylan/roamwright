// The teaching directory gives numbers and uses, without seat counts or positions on the plan.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Vector3 } from 'three';
import fa from '../examples/bilkent/buildings/fa.js';
import fb from '../examples/bilkent/buildings/fb.js';
import fc from '../examples/bilkent/buildings/fc.js';
import fd from '../examples/bilkent/buildings/fd.js';
import ff from '../examples/bilkent/buildings/ff.js';
import v from '../examples/bilkent/buildings/v.js';
import { SOUTH_INDOORS } from '../examples/bilkent/life/indoors-south.js';
import { HOUSES_READ } from '../examples/bilkent/life/staff.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { ceilingOf } from '../geometry/premises/plan-rooms.js';
import { boxesOfRoom } from '../geometry/premises/room-boxes.js';
import { dressRoom, signsOf } from '../geometry/premises/room-dressing.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { houseJobs } from '../motion/towns/house-people.js';
import { readIndoors } from '../motion/towns/people-indoors.js';
import { shareAt } from '../motion/towns/place-hours.js';

test('the floor runs through each FA hall and both passages without slab joints', () => {
  const { rooms, storeys } = readBuilding(fa);
  for (const { index, y } of storeys) {
    const ways = rooms.filter(
      room => room.storey === index && ['hall', 'spine', 'corridorNorth', 'corridorSouth', 'eastStairs'].includes(room.name),
    );
    assert.equal(ways.length, 5);
    for (const room of ways) {
      assert.equal(room.floor.surface, 'terrazzo');
      assert.equal(room.floor.colour, ways[0].floor.colour);
      assert.equal(room.y, y);
    }
  }
});

test('FA plaster reaches the skirting and the glazed drawing rooms have metal surrounds', () => {
  const building = readBuilding(fa);
  for (const room of building.rooms) {
    assert.ok(!room.wall.dado, room.where);
    if (room.told.use !== 'drawingStudio') continue;
    const door = building.doors.find(({ a, b }) => a === room.id || b === room.id);
    assert.deepEqual(door.look.panes, [1, 1]);
    assert.equal(door.look.of, 'iron');
    assert.equal(door.look.case.trim, 0);
    assert.equal(room.wall.casing.colour, door.look.color);
    assert.equal(room.floor.surface, 'tile');
  }
});

test('the nine FA plates lead to teaching rooms with their own schedules', () => {
  const building = readBuilding(fa),
    plates = signsOf(building),
    directory = new Map();
  for (const [id, sign] of plates) {
    const { name, storey, told } = building.rooms[id];
    assert.equal(storey, Number(sign[3]));
    assert.equal(told.doors[0].sign, sign);
    assert.ok(
      SOUTH_INDOORS.fa.some(row => row.storey === storey && row.room === name),
      sign,
    );
    directory.set(sign, told.use);
  }
  assert.equal(plates.size, 9);
  assert.deepEqual([...directory.keys()].sort(), [
    'FA-118',
    'FA-122',
    'FA-213',
    'FA-214',
    'FA-217',
    'FA-220',
    'FA-313',
    'FA-314',
    'FA-317',
  ]);
  assert.equal(directory.get('FA-213'), 'computerRoom');
  assert.equal(directory.get('FA-313'), 'classroom');
  for (const number of [214, 217, 220, 314, 317]) assert.match(directory.get(`FA-${number}`), /Studio$/);
  assert.equal(building.rooms.filter(room => room.told.use === 'washroom').length, 4);
});

function floorOf(building, room) {
  return buildCell(
    building,
    building.cells.find(cell => cell.id === room.cell),
  ).floors.get(room.id);
}

for (const [name, plan] of [
  ['FA', fa],
  ['FB', fb],
  ['FC', fc],
  ['FF', ff],
  ['V', v],
]) {
  test(`the ${name} numbers fit on the corridor walls beside the doors`, () => {
    const building = readBuilding(plan),
      mounted = [];
    for (const room of building.rooms) {
      if (!['spine', 'corridorSouth', 'corridorNorth', 'corridorEast', 'hall'].includes(room.name)) continue;
      for (const { thing, told } of dressRoom(building, room, floorOf(building, room), {
        rules: building.style.dressing,
        seed: room.id + 1,
      })) {
        if (thing !== 'roomSign') continue;
        mounted.push(told.name.text);
        if (plan === fa) {
          assert.equal(told.plate.band, 0);
          assert.equal(told.under.text, '');
          assert.ok(told.name.high < told.plate.high);
        }
      }
    }
    assert.deepEqual(mounted.sort(), [...signsOf(building).values()].sort());
  });
}

test('at ten the FA classroom and half the numbered labs and studios have seats for a class', () => {
  const building = readBuilding(fa),
    classes = [];
  for (const [id, sign] of signsOf(building)) {
    const { name, storey } = building.rooms[id],
      rows = SOUTH_INDOORS.fa.filter(row => row.storey === storey && row.room === name),
      parts = readIndoors(building, rows, { seed: 7 }),
      people = parts.reduce((sum, part) => sum + part.count * shareAt(part.day.out, 10), 0);
    assert.ok(people > 0 && parts.some(part => part.stays.length && part.doors.length), sign);
    // The two first-floor rooms have no published teaching use.
    if (storey === 1) continue;
    if (sign === 'FA-313') {
      assert.equal(rows[0].does, 'lecture');
      assert.ok(people > 2, sign);
    } else if (people > 2) classes.push(sign);
  }
  assert.equal(classes.length, 3, classes.join(', '));
});

test('FB keeps the cinema void, the two photography rooms and all sixteen directory entries', () => {
  const building = readBuilding(fb),
    byNumber = new Map();
  for (const [id, sign] of signsOf(building)) {
    const room = building.rooms[id];
    assert.equal(room.told.doors[0].sign, sign);
    assert.equal(room.storey, sign.length === 5 || sign[3] === 'Z' ? 0 : Number(sign[3]), sign);
    byNumber.set(sign, room);
  }
  const room = n => byNumber.get(`FB-${n}`);
  assert.equal(byNumber.size, 20);
  assert.ok(room('Z06'));
  assert.equal(room(22).told.hall.kind, 'auditorium');
  assert.ok(building.rooms.some(r => r.storey === 1 && r.under === room(22)));
  assert.equal(room(212).told.use, 'photoStudio');
  assert.equal(room(216).told.use, 'darkroom');
  assert.equal(room(209).told.hall.boards.thing, 'slidingBoards');
  assert.equal(room(309).told.hall.kind, 'auditorium');
  assert.equal(room(310).told.use, 'classroom');
  assert.equal(room(314).told.use, 'computerRoom');
  for (const number of [110, 114, 115, 119, 120, 121, 220, 319, 320, 321]) assert.match(room(number).told.use, /Studio$/);
  for (const number of [219, 221]) assert.ok(room(number));
});

test('the FB hall seats fit inside the splayed walls and leave headroom even in the rear row', () => {
  const building = readBuilding(fb);
  for (const room of building.rooms.filter(r => r.told.hall && r.storey > 0)) {
    const floor = floorOf(building, room),
      { seats } = fitRoom(building, room, floor, { detail: 2 });
    assert.ok(seats.length > 20);
    for (const { x, z, y } of seats) {
      for (const dx of [-0.25, 0.25])
        for (const dz of [-0.25, 0.25]) {
          assert.ok(
            floor.some(part => insidePolygon(part, x + dx, z + dz)),
            `${room.told.sign} at ${x}, ${z}`,
          );
        }
      assert.ok(y > room.y && y - room.y + 1.6 < room.height);
    }
  }
});

test('FB screens stand against the stage wall above the floor, with a dim cinema and lit steps', () => {
  const building = readBuilding(fb);
  for (const room of building.rooms.filter(r => r.told.hall)) {
    const cell = buildCell(
        building,
        building.cells.find(c => c.id === room.cell),
      ),
      { fits, seats } = fitRoom(building, room, cell.floors.get(room.id), { isMarked: true }),
      things = fits.flatMap(f => f.marks),
      { foot, stage, boards } = room.told.hall,
      wall = Math.min(
        ...cell.floors
          .get(room.id)
          .flat()
          .map(([, z]) => z),
      );
    assert.ok(Math.abs(foot[1] - stage.deep / 2 - wall) < 1e-6);
    if (boards.thing === 'wallScreen') {
      assert.ok(boards.y - boards.high / 2 > (stage.high ?? 0.2));
      assert.ok(boards.y + boards.high / 2 < ceilingOf(room));
    }
    if (room.name !== 'film') continue;
    const over = building.rooms.find(r => r.under === room),
      rows = things.find(m => m.name === 'auditorium');
    assert.equal(seats.length, 108);
    assert.equal(cell.windows.length, 0);
    assert.equal(over.wall.colour, room.wall.colour);
    assert.ok(cell.lamps.length > 0 && over.lamps.size < 0.2 && over.lamps.power < 0.5);
    assert.ok(rows.to.flame > rows.from.flame);
    // A long drape has an uneven hem. Check the fabric as drawn, including its brackets beside the screen case.
    const curtains = [],
      screen = new Box3(),
      vertex = new Vector3();
    for (const { marks, builders, matrix } of fits)
      for (const { name, from, to } of marks) {
        if (name !== 'rollScreen' && name !== 'doorCurtain') continue;
        const bounds = name === 'rollScreen' ? screen : new Box3();
        if (name === 'doorCurtain') curtains.push(bounds);
        for (const [key, builder] of Object.entries(builders))
          for (let i = from[key]; i < to[key]; i++) bounds.expandByPoint(vertex.fromArray(builder.positions, i * 3).applyMatrix4(matrix));
      }
    assert.equal(curtains.length, 2);
    assert.ok(Math.abs(screen.min.z - wall) < 1e-5);
    for (const panel of curtains) {
      assert.ok(!panel.intersectsBox(screen));
      assert.ok(panel.min.y > (stage.high ?? 0.2));
      assert.ok(Math.abs(panel.min.z - wall) < 1e-5);
    }
    assert.equal(things.filter(m => m.name === 'roundSpeaker').length, 2);
    assert.equal(boards.thing, 'rollScreen');
    assert.ok(boards.y + boards.from >= 2);
    assert.ok(boards.y + boards.from + boards.high < over.y + ceilingOf(over));
  }
});

test('FB exhibitions upstairs have seats between classes beside the work on display', () => {
  const building = readBuilding(fb);
  for (const storey of [1, 2, 3]) {
    const room = building.rooms.find(r => r.storey === storey && r.name === 'hall'),
      { fits } = fitRoom(building, room, floorOf(building, room), { isMarked: true }),
      names = fits.flatMap(f => f.marks.map(m => m.name)),
      rules = SOUTH_INDOORS.fb.filter(r => r.storey === storey && r.room === room.name),
      people = readIndoors(building, rules, { seed: 7 });
    assert.ok(!names.includes('plinth'));
    assert.ok(names.includes('modelOnPlinth') || names.includes('castOnPlinth'));
    assert.ok(names.includes('paddedBench'));
    assert.ok(people.some(part => part.stays.length && part.doors.length && part.count * shareAt(part.day.out, 10) > 0));
    assert.ok(people.every(part => !shareAt(part.day.out, 23)));
  }
});

test('the barred FB escape opens off the north passage and leaves the court as the only entrance', () => {
  const building = readBuilding(fb),
    doors = building.doors.filter(d => d.isOuter);
  assert.equal(doors.filter(d => !d.barred).length, 1);
  const closed = doors.filter(d => d.barred);
  assert.equal(closed.length, 1);
  const [{ x, z, nx, nz, wall, a, storey }] = closed;
  assert.equal(storey, 0);
  // The map locates the opening on the outer face. The door hangs halfway through the wall.
  const dx = x + (nx * wall.thick) / 2,
    dz = z + (nz * wall.thick) / 2;
  assert.ok(Math.hypot(dx - 62.5, dz + 16.1) < 0.01, `${dx}, ${dz}`);
  const east = building.at[0] + Math.cos(building.turn) * dx + Math.sin(building.turn) * dz,
    south = building.at[1] - Math.sin(building.turn) * dx + Math.cos(building.turn) * dz;
  assert.ok(Math.hypot(east - 63, south - 266) < 0.2, `${east}, ${south}`);
  assert.ok(
    building.walls.some(
      w => w.kind === 'open' && [w.a, w.b].includes(a) && [w.a, w.b].some(id => building.rooms[id]?.name === 'corridorNorth'),
    ),
  );
  assert.equal(building.rooms.filter(r => r.told.use === 'washroom').length, 4);
});

test('FB has two morning lectures including the class in 310 and five of ten numbered studios at work', () => {
  const building = readBuilding(fb),
    teaching = [];
  for (const [id, sign] of signsOf(building)) {
    const { name, storey } = building.rooms[id],
      rows = SOUTH_INDOORS.fb.filter(r => (r.storey ?? 0) === storey && r.room === name),
      parts = readIndoors(building, rows, { seed: 7 }),
      at = hour => parts.reduce((sum, part) => sum + part.count * shareAt(part.day.out, hour), 0);
    assert.ok(
      parts.some(part => part.stays.length && part.doors.length),
      sign,
    );
    assert.ok(at(10) > 0 || at(15) > 0, sign);
    if (at(10) > 2 && storey > 0) teaching.push(sign);
    if (['FB-22', 'FB-209', 'FB-309', 'FB-310'].includes(sign)) assert.equal(rows[0].does, 'lecture');
  }
  assert.deepEqual(teaching.sort(), ['FB-115', 'FB-119', 'FB-120', 'FB-209', 'FB-220', 'FB-310', 'FB-314', 'FB-319']);
});

const FC_CLASSES = ['Z11', 'Z13', 'Z23B', 'Z23C', 'Z23D', '209'];
const FC_STUDIOS = ['111', '113', '117', '123', '217', '223'];

test('FC keeps the four Z23 suffixes distinct and the classrooms face their teaching walls', () => {
  const building = readBuilding(fc),
    directory = signsOf(building),
    numbers = [...FC_CLASSES, ...FC_STUDIOS, 'Z23A', '109', '120', '220'];
  assert.deepEqual([...directory.values()].sort(), numbers.map(n => 'FC-' + n).sort());
  for (const [id, sign] of directory) {
    const room = building.rooms[id],
      number = sign.slice(3);
    assert.equal(room.storey, number[0] === 'Z' ? 0 : Number(number[0]), sign);
    assert.equal(room.told.doors[0].sign, sign);
    if (FC_STUDIOS.includes(number)) assert.equal(room.told.use, 'drawingStudio', sign);
    if (!FC_CLASSES.includes(number)) continue;
    assert.equal(room.told.serves, 'classroom', sign);
    const floor = floorOf(building, room),
      { seats } = fitRoom(building, room, floor, { detail: 2 }),
      towards = { '+x': Math.PI / 2, '-x': -Math.PI / 2, '+z': 0 }[room.told.towards];
    assert.ok(seats.length >= 8, sign);
    for (const seat of seats) {
      assert.ok(seat.desk > 0.6 && Math.cos(seat.yaw - towards) > 0.95, sign);
      assert.ok(
        floor.some(part => insidePolygon(part, seat.x, seat.z)),
        sign,
      );
    }
  }
  assert.equal(building.rooms.filter(r => r.told.use === 'washroom').length, 4);
  assert.equal(building.doors.filter(d => d.isOuter && !d.barred).length, 1);
  assert.equal(building.doors.filter(d => d.isOuter && d.barred).length, 1);
});

test('FC runs three lectures per period and trades studio groups after lunch', () => {
  const building = readBuilding(fc),
    lessons = new Map();
  for (const [id, sign] of signsOf(building)) {
    const { name, storey } = building.rooms[id],
      number = sign.slice(3),
      rows = SOUTH_INDOORS.fc.filter(r => (r.storey ?? 0) === storey && r.room === name),
      parts = readIndoors(building, rows, { seed: 7 }),
      at = hour => parts.reduce((sum, part) => sum + part.count * shareAt(part.day.out, hour), 0);
    assert.ok(
      parts.some(part => part.stays.length && part.doors.length),
      sign,
    );
    assert.ok(at(10) > 0 || at(15) > 0, sign);
    if (FC_CLASSES.includes(number)) assert.equal(rows[0].does, 'lecture', sign);
    lessons.set(number, at);
  }
  const busy = (rooms, hour) => rooms.filter(number => lessons.get(number)(hour) > 2);
  for (const hour of [9, 10, 11, 12, 14, 15, 16, 17]) assert.equal(busy(FC_CLASSES, hour).length, 3, String(hour));
  assert.equal(busy(FC_CLASSES, 13).length, 0);
  assert.deepEqual(busy(FC_STUDIOS, 10), ['111', '117', '223']);
  assert.deepEqual(busy(FC_STUDIOS, 15), ['113', '123', '217']);
});

const FF_HALLS = ['FF-B05', 'FF-B06', 'FF-B22'];
const FF_CLASSES = ['FF-110', 'FF-111', 'FF-114', 'FF-115', 'FF-213', 'FF-217'];
const FF_LABS = ['FF-207', 'FF-208', 'FF-211', 'FF-212', 'FF-216'];
const FF_STUDIOS = ['FFB-008', 'FF-B11', 'FF-Z01', 'FF-Z05', 'FF-Z07', 'FF-101', 'FF-105', 'FF-106', 'FF-107', 'FF-205'];

test('FF has all 26 teaching numbers and the media lab on the right floors', () => {
  const building = readBuilding(ff),
    directory = signsOf(building),
    numbers = [...FF_HALLS, ...FF_CLASSES, ...FF_LABS, ...FF_STUDIOS, 'FFB-007', 'FF-201', 'FF-202'];
  assert.deepEqual([...directory.values()].sort(), numbers.sort());
  for (const [id, sign] of directory) {
    const { told, storey } = building.rooms[id];
    assert.equal(storey, sign.includes('B') ? 0 : sign[3] === 'Z' ? 1 : 1 + Number(sign[3]), sign);
    assert.equal(told.doors[0].sign, sign);
    if (FF_STUDIOS.includes(sign)) assert.match(told.serves ?? told.use, /Studio$/, sign);
    if (FF_HALLS.includes(sign)) assert.equal(told.hall.kind, 'auditorium', sign);
    if (FF_CLASSES.includes(sign)) assert.equal(told.serves, 'classroom', sign);
    if (FF_LABS.includes(sign)) assert.equal(told.serves ?? told.use, 'computerRoom', sign);
  }
  const ground = building.rooms.filter(room => room.storey === 1);
  assert.ok(ground.some(room => room.told.serves === 'gallery'));
  assert.ok(ground.some(room => room.told.use === 'cafe' && room.told.raised));
  assert.equal(building.rooms.filter(room => room.told.use === 'washroom').length, 3);
});

test('the two FF production studios keep their double doors and centre aisles free', () => {
  const building = readBuilding(ff);
  for (const [id, sign] of signsOf(building)) {
    if (!['FFB-008', 'FF-B11'].includes(sign)) continue;
    const room = building.rooms[id],
      floor = floorOf(building, room),
      door = building.doors.find(d => d.a === id || d.b === id),
      { fits, lamps, solids, seats } = fitRoom(building, room, floor, { isMarked: true }),
      parts = fits.flatMap(f => f.marks),
      count = name => parts.filter(p => p.name === name).length,
      video = sign === 'FFB-008';
    assert.equal(count('studioCamera'), video ? 2 : 1);
    assert.ok(count('doorCurtain') >= 2);
    assert.equal(door.wide, 1.6);
    if (video) {
      assert.equal(room.lamps, null);
      assert.equal(count('spotRail'), 7);
      assert.equal(lamps.length, 26);
      assert.ok(lamps.every(lamp => lamp.y - room.y > 2.4 && lamp.y - room.y < room.ceiling.high));
      assert.equal(count('mixingDesk'), 2);
      assert.equal(count('computerPlace'), 2);
      assert.ok(parts.filter(p => p.name === 'softLight' && p.told.tube).length >= 10);
    } else {
      assert.equal(count('rollScreen'), 1);
      assert.equal(count('hungProjector'), 1);
      assert.equal(count('backdrop'), 1);
      assert.equal(count('tabletChair'), 18);
      // Bags can take a chair out of use. Leave room for the afternoon class.
      assert.ok(seats.filter(s => s.thing === 'tabletChair').length >= 12);
    }
    const clear = (x, z, half) => {
      for (const dx of [-half, 0, half])
        for (const dz of [-half, 0, half]) {
          assert.ok(
            floor.some(part => insidePolygon(part, x + dx, z + dz)),
            sign,
          );
          assert.ok(!solids.some(s => insidePolygon(s.points, x + dx, z + dz)), sign + ' blocked at ' + [x + dx, z + dz]);
        }
    };
    for (let step = 1; step <= 21; step++) clear(door.x, door.z + (video ? -1 : 1) * step * 0.58, 0.45);
    for (const row of SOUTH_INDOORS.ff.filter(row => !row.storey && row.room === room.name)) {
      for (const [x, z] of row.spots ?? []) clear(x, z, 0.24);
    }
  }
  assert.ok(building.rooms.some(r => !r.storey && r.told.use === 'pottery'));
});

test('FF exhibits stand clear of visitors and the entrance under three lit tracks', () => {
  const building = readBuilding(ff),
    room = building.rooms.find(r => r.told.serves === 'gallery'),
    door = building.doors.find(d => d.a === room.id || d.b === room.id),
    floor = floorOf(building, room),
    { fits, lamps, solids, seats } = fitRoom(building, room, floor, { isMarked: true }),
    parts = fits.flatMap(fit => fit.marks),
    count = name => parts.filter(part => part.name === name).length;
  assert.equal(room.lamps, null);
  assert.equal(count('spotRail'), 3);
  assert.equal(lamps.length, 30);
  assert.equal(new Set(lamps.map(light => light.x.toFixed(2))).size, 3);
  assert.ok(lamps.every(({ x, y, z }) => y > 3 && y < room.ceiling.high && floor.some(part => insidePolygon(part, x, z))));
  assert.ok(parts.filter(part => part.name === 'framedPicture' && part.told.wireDrop).length >= 12);
  assert.equal(count('airUnit'), 1);
  assert.ok(count('plinth') >= 12);
  assert.equal(count('plinth'), count('cardModel') + count('plasterSolids'));
  assert.equal(seats.length, count('plinth') * 2);
  // The radiators under the end windows project 15 cm into the room.
  const endWall = Math.min(...floor.flat().map(([, z]) => z));
  for (const { points } of solids) {
    if (points.every(([, z]) => z <= endWall + 0.16)) continue;
    const xs = points.map(([x]) => x);
    assert.ok(Math.max(...xs) < door.x - door.wide / 2 || Math.min(...xs) > door.x + door.wide / 2);
  }
  for (const { x, z, isStation } of seats) {
    assert.ok(isStation);
    for (const dx of [-0.25, 0.25])
      for (const dz of [-0.25, 0.25]) {
        assert.ok(floor.some(part => insidePolygon(part, x + dx, z + dz)));
        assert.ok(!solids.some(({ points }) => insidePolygon(points, x + dx, z + dz)), `visitor at ${x}, ${z}`);
      }
  }
});

test('FF screens face the basement rows with the whole picture above the stage', () => {
  const building = readBuilding(ff);
  for (const [id, sign] of signsOf(building)) {
    if (!FF_HALLS.includes(sign)) continue;
    const room = building.rooms[id],
      { hall, things } = room.told,
      screen = things.find(t => t.thing === 'wallScreen'),
      [[x, z, yaw]] = screen.places,
      floor = floorOf(building, room),
      [frame] = boxesOfRoom(building, room, floor),
      mount = dressRoom(building, room, floor, { rules: building.style.dressing, frame, seed: room.id + 1 }).find(
        row => row.thing === 'hungProjector',
      );
    assert.ok(screen.y - screen.high / 2 > 0.9 && screen.y + screen.high / 2 < ceilingOf(room), sign);
    assert.equal(x, hall.foot[0], sign);
    assert.ok(z < hall.foot[1] && Math.cos(yaw - hall.yaw) < -0.99, sign);
    assert.ok(mount.z > z && Math.cos(mount.yaw - hall.yaw) > 0.99, sign);
  }
});

test('FF leaves the auditorium doors and rear rows clear and spreads work across the west wing', () => {
  const building = readBuilding(ff);
  for (const [id, sign] of signsOf(building)) {
    if (![...FF_HALLS, 'FF-114', 'FF-216', 'FF-Z01'].includes(sign)) continue;
    const room = building.rooms[id],
      floor = floorOf(building, room),
      { seats } = fitRoom(building, room, floor, { detail: 2 }),
      door = building.doors.find(d => d.a === id || d.b === id),
      chairs = seats.filter(seat => !seat.isStation);
    assert.ok(chairs.length >= (sign === 'FF-Z01' ? 16 : 32), sign);
    for (const { x, y, z } of chairs) {
      assert.ok(
        floor.some(part => insidePolygon(part, x, z)),
        sign,
      );
      assert.ok(Math.hypot(door.x - x, door.z - z) > 1, sign);
      assert.ok(y > room.y && y - room.y + 1.6 < room.height - 0.3, sign);
    }
    if (sign !== 'FF-114' && sign !== 'FF-216') continue;
    const xs = chairs.map(chair => chair.x);
    assert.ok(Math.max(...xs) - Math.min(...xs) > 10, sign);
    assert.ok(
      chairs.every(chair => Math.cos(chair.yaw) > 0.95),
      sign,
    );
  }
});

test('FF alternates classrooms, labs and auditoria and keeps the jury studio working late', () => {
  const building = readBuilding(ff),
    lessons = new Map(),
    periods = [9, 10, 11, 12, 14, 15, 16, 17];
  for (const [id, sign] of signsOf(building)) {
    const { name, storey } = building.rooms[id],
      rows = SOUTH_INDOORS.ff.filter(r => (r.storey ?? 0) === storey && r.room === name),
      parts = readIndoors(building, rows, { seed: 7 }),
      at = hour => parts.reduce((sum, part) => sum + part.count * shareAt(part.day.out, hour), 0);
    assert.ok(
      parts.some(part => part.stays.length && part.doors.length),
      sign,
    );
    if (FF_CLASSES.includes(sign) || FF_HALLS.includes(sign) || FF_LABS.includes(sign)) {
      assert.equal(rows[0].does, FF_LABS.includes(sign) ? 'work' : 'lecture', sign);
      assert.equal(periods.filter(hour => at(hour) > 2).length, 4, sign);
    } else assert.ok(at(10) > 0 || at(15) > 0, sign);
    lessons.set(sign, at);
  }
  const busy = (rooms, hour) => rooms.filter(sign => lessons.get(sign)(hour) > 2).length;
  for (const hour of periods) {
    assert.equal(busy(FF_CLASSES, hour), 3);
    assert.ok([1, 2].includes(busy(FF_HALLS, hour)));
    assert.equal(busy(FF_HALLS, hour) + busy(FF_LABS, hour), 4);
  }
  assert.equal(busy([...FF_CLASSES, ...FF_HALLS, ...FF_LABS], 13), 0);
  assert.equal(busy(FF_STUDIOS, 10), 5);
  assert.equal(busy(FF_STUDIOS, 15), 5);
  assert.ok(lessons.get('FFB-008')(10) > 2 && lessons.get('FFB-008')(15) === 0);
  assert.ok(lessons.get('FF-B11')(15) > 2 && lessons.get('FF-B11')(10) === 0);
  assert.ok(lessons.get('FF-107')(22) > 0);
});

test('V has one lift opening on to the landing of the stair on all four floors, clear of the door to the washroom', () => {
  const building = readBuilding(v),
    stops = building.lifts[0].stops;
  assert.deepEqual(
    stops.map(stop => stop.storey),
    [0, 1, 2, 3],
  );
  for (const { storey, door } of stops) {
    const landing = building.storeys[storey].rooms.find(room => room.name === 'stairs'),
      floor = floorOf(building, landing),
      { seats } = fitRoom(building, landing, floor, { detail: 2 }),
      wash = building.rooms.find(room => room.name === 'washrooms' && room.storey === storey),
      other = building.doors.find(d => d.a === wash.id || d.b === wash.id);
    const washFloor = floorOf(building, wash);
    for (const seat of fitRoom(building, wash, washFloor, { detail: 2 }).seats)
      assert.ok(
        washFloor.some(part => insidePolygon(part, seat.x, seat.z)),
        seat.thing,
      );
    assert.ok([door.a, door.b].includes(landing.id));
    assert.ok(Math.hypot(door.x - other.x, door.z - other.z) > 2);
    for (const dz of [-0.6, 0, 0.6]) {
      assert.ok(floor.some(part => insidePolygon(part, door.x - 1.1, door.z + dz)));
    }
    for (const seat of seats) {
      assert.ok(
        floor.some(part => insidePolygon(part, seat.x, seat.z)),
        seat.thing,
      );
      assert.ok(Math.hypot(seat.x - door.x, seat.z - door.z) > 1.4, seat.thing);
      assert.ok(Math.hypot(seat.x - other.x, seat.z - other.z) > 1, seat.thing);
    }
  }
});

test('V and the FB cinema have clear stages and a projector fixed to the high ceiling', () => {
  for (const plan of [v, fb]) {
    const building = readBuilding(plan),
      halls = building.rooms.filter(room => room.told.hall && (plan === v || room.name === 'film'));
    assert.equal(halls.length, plan === v ? 4 : 1);
    for (const room of halls) {
      const floor = floorOf(building, room),
        upper = building.rooms.find(each => each.under === room),
        [frame] = boxesOfRoom(building, room, floor),
        mount = dressRoom(building, room, floor, { rules: room.told.dressing, frame, seed: room.id + 1 }).find(
          row => row.thing === 'hungProjector',
        ),
        { fits, seats } = fitRoom(building, room, floor, { isMarked: true }),
        parts = fits.flatMap(f => f.marks),
        count = name => parts.filter(p => p.name === name).length;
      assert.ok(Math.abs(mount.y + room.y - upper.y - ceilingOf(upper)) < 1e-6);
      assert.ok(Math.cos(mount.yaw) < -0.99);
      assert.equal(count('hungProjector'), 1);
      assert.equal(count('exitSign'), 1);
      assert.equal(count('standingBoard') + count('wallSheet') + count('framedPicture') + count('noticeBoard'), 0);
      assert.equal(seats.length, plan === v ? 155 : 108);
      if (plan === v) {
        assert.equal(count('wallClock'), 1);
        assert.equal(count('roundSpeaker'), 6);
        assert.equal(count('slidingBoards'), 1);
        assert.equal(count('rollScreen'), 1);
      }
    }
  }
});

test('V uses two of its four lecture halls each period and leaves them empty at lunch', () => {
  const building = readBuilding(v),
    directory = signsOf(building),
    lessons = [],
    periods = [9, 10, 11, 12, 14, 15, 16, 17];
  assert.deepEqual([...directory.values()].sort(), ['V-01', 'V-02', 'V-03', 'V-04']);
  for (const [id, sign] of directory) {
    const room = building.rooms[id],
      { name, storey, told } = room,
      rows = SOUTH_INDOORS.v.filter(r => (r.storey ?? 0) === storey && r.room === name),
      parts = readIndoors(building, rows, { seed: 7 }),
      busy = hour => parts.some(part => part.count * shareAt(part.day.out, hour) > 2);
    assert.equal(told.doors[0].sign, sign);
    assert.equal(told.hall.rows, 11);
    assert.ok(
      parts.some(part => part.stays.length && part.doors.length),
      sign,
    );
    assert.equal(periods.filter(busy).length, 4, sign);
    assert.ok(!busy(13), sign);
    lessons.push(busy);
  }
  for (const hour of periods) assert.equal(lessons.filter(busy => busy(hour)).length, 2);
});

test('the art school passages seat the groups between classes clear of the thresholds', () => {
  for (const [wing, plan] of Object.entries({ fd, ff })) {
    const building = readBuilding(plan);
    const groups = SOUTH_INDOORS[wing].filter(row => row.seats?.includes('paddedBench') && row.many);
    assert.ok(groups.length >= 4);
    for (const row of groups) {
      const room = building.rooms.find(r => r.name === row.room && r.storey === row.storey);
      const where = [wing, row.storey, row.room].join(' ');
      const within = buildCell(
        building,
        building.cells.find(c => c.id === room.cell),
      ).floors.get(room.id);
      const { seats } = fitRoom(building, room, within, { detail: 2 });
      const pads = seats.filter(s => s.thing === 'paddedBench');
      const doors = building.doors.filter(door => door.a === room.id || door.b === room.id);
      const rules = room.told.dressing;
      const fixtures = dressRoom(building, room, within, { rules, seed: room.id + 1 });
      assert.ok(
        fixtures.some(item => item.thing === 'extinguisher' && item.told.cabinet),
        where,
      );
      assert.ok(
        fixtures.some(item => item.thing === 'wallSocket'),
        where,
      );
      assert.ok(
        fixtures.some(item => item.thing === 'noticeBoard'),
        where,
      );
      assert.ok(pads.length >= row.many, where + ' seats ' + pads.length);
      for (const seat of pads) {
        assert.ok(Math.abs(seat.y - room.y - 0.45) < 1e-5, where);
        for (const door of doors) assert.ok(Math.hypot(door.x - seat.x, door.z - seat.z) > door.wide / 2 + 0.35, where);
        for (const gap of [0, 0.9])
          assert.ok(
            within.some(poly => insidePolygon(poly, seat.x + gap * Math.sin(seat.yaw), seat.z + gap * Math.cos(seat.yaw))),
            where,
          );
      }
      const parts = readIndoors(building, [row], { seed: 7 });
      const at = hour => parts.reduce((sum, part) => sum + part.count * shareAt(part.day.out, hour), 0);
      assert.ok(at(10) > 0 && at(23) === 0, where + ' at ten ' + at(10));
    }
  }
});

test('south houses have figures for the upper floors, each lesson, both food queues and their tills', () => {
  const read = houseJobs(HOUSES_READ)['people indoors'];
  for (const { name, file, most, teachers, rows, staff } of HOUSES_READ) {
    if (!((file ?? name) in SOUTH_INDOORS)) continue;
    const parts = read(name),
      needed = parts.reduce((sum, part) => sum + part.count, 0),
      posts = parts.flatMap(part => part.posts ?? []),
      sellers = posts.filter(post => post.look === 'seller'),
      classes = rows.filter(row => row.does === 'lecture');
    // Each floor takes its figures before the hour decides which of them come out.
    assert.ok(needed > 0 && needed <= most, `${name} needs ${needed} of ${most}`);
    if (name === 'food-court') assert.equal(parts.flatMap(part => part.queues).length, 2);
    if (name === 'bookshop')
      assert.deepEqual(
        staff.map(post => post.look),
        ['shopkeeper'],
      );
    assert.equal(sellers.length, name === 'food-court' ? 2 : 0, name);
    assert.ok(sellers.every(post => shareAt(post.hours, 13) === 1 && shareAt(post.hours, 23) === 0));
    assert.equal(posts.length, classes.length + sellers.length, name);
    for (const { look, hours } of posts) {
      assert.ok(posts.filter(post => post.look === look).length <= teachers[look], look);
      if (look === 'seller') continue;
      assert.ok(
        classes.some(row => row.teacher === look && row.hours === hours),
        name,
      );
    }
    if (name === 'v') {
      const present = hour => posts.filter(post => shareAt(post.hours, hour) > 0.5).length;
      assert.deepEqual([9, 10, 11, 12, 13, 14, 15, 16, 17].map(present), [2, 2, 2, 2, 0, 2, 2, 2, 2]);
    }
  }
});

test('FFB-007 has two playback racks and working desks off the entrance line during lab hours', () => {
  const building = readBuilding(ff),
    [id] = [...signsOf(building)].find(([, sign]) => sign === 'FFB-007'),
    room = building.rooms[id],
    door = building.doors.find(d => d.a === id || d.b === id),
    { fits, solids, seats } = fitRoom(building, room, floorOf(building, room), { isMarked: true }),
    marks = fits.flatMap(f => f.marks),
    racks = marks.filter(m => m.name === 'equipmentRack'),
    rows = SOUTH_INDOORS.ff.filter(r => !r.storey && r.room === room.name),
    people = readIndoors(building, rows, { seed: 7 }),
    at = hour => people.reduce((n, p) => n + p.count * shareAt(p.day.out, hour), 0);
  assert.equal(racks.length, 2);
  for (const { told } of racks) {
    assert.equal(told.units.length, told.bays.length);
    assert.equal(told.units.at(-1).kind, 'monitor');
    assert.ok(told.units.some(u => u.kind === 'deck'));
  }
  assert.equal(marks.filter(m => m.name === 'monitor').length, 2);
  assert.equal(seats.filter(s => s.thing === 'swivelChair').length, 3);
  // A door-width path turns gently to the right of the chairs and reaches the playback bench.
  for (let z = door.z; z > -1.4; z -= 0.05) {
    const centre = door.x + 0.38 * Math.min(1, Math.max(0, (4.7 - z) / 1.35));
    for (const offset of [-0.5, -0.25, 0, 0.25, 0.5])
      assert.ok(!solids.some(({ points }) => insidePolygon(points, centre + offset * door.wide, z)), `aisle at ${z}`);
  }
  assert.deepEqual([9, 12, 18].map(at), [0, 2, 0]);
});

test('the evening audience at FB-309 uses the same seats after the class leaves', () => {
  const building = readBuilding(fb),
    [id] = [...signsOf(building)].find(([, plate]) => plate === 'FB-309'),
    { name, storey, told } = building.rooms[id],
    rows = SOUTH_INDOORS.fb.filter(r => r.storey === storey && r.room === name),
    audience = rows.filter(r => shareAt(r.hours, 20) > 0);
  assert.equal(told.hall.boards.thing, 'wallScreen');
  assert.equal(audience.length, 1);
  assert.deepEqual(audience[0].does, { listen: 1 });
  assert.ok(!audience[0].teacher);
  const parts = readIndoors(building, rows, { seed: 7 }),
    count = hour => parts.reduce((sum, part) => sum + part.count * shareAt(part.day.out, hour), 0);
  assert.ok(count(15) > 0 && count(19) > 0 && count(20) > 0);
  const seatsNeeded = groups => readIndoors(building, groups, { seed: 7 }).reduce((sum, part) => sum + part.count, 0);
  assert.equal(seatsNeeded(rows), seatsNeeded([rows[0]]));
  const together = rows.map(row => ({ ...row, hours: 1 }));
  assert.equal(seatsNeeded(together), seatsNeeded([rows[0]]) + seatsNeeded(audience));
  assert.equal(shareAt(SOUTH_INDOORS.fb.find(row => row.room === 'film').hours, 20), 0);
  for (const hour of [18, 22]) assert.equal(count(hour), 0);
  for (let i = 0; i < 24 * 6; i++) assert.ok(rows.filter(r => shareAt(r.hours, i / 6) > 0).length <= 1);
});

test('the five art buildings vary the exercises on their easels, tables and pin-up walls', () => {
  for (const plan of [fa, fb, fc, fd, ff]) {
    const classes = new Set(),
      palettes = new Set();
    for (const room of readBuilding(plan).rooms) {
      const { use, style } = room.told;
      if (use === 'drawingStudio') {
        const subject = style.drawingPlace.table.shows;
        assert.deepEqual(subject, style.pinUpWall.shows);
        classes.add(subject.join(' '));
      }
      if (use === 'paintingStudio') {
        const work = style.easelWithCanvas.canvas;
        const key = [work.shows, work.paper, ...work.inks].join(' ');
        assert.ok(!palettes.has(key), plan.name);
        palettes.add(key);
      }
    }
    assert.ok(classes.size >= 5 && palettes.size >= 2, plan.name);
  }
});
