/** Rows that rise with their seats, the hall made of them, and what stands at a public door: canopies and notice boards. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { todaysBodies } from '../geometry/people/crowd-today.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { readIndoors } from '../motion/towns/people-indoors.js';
import { personToday } from './posed-people.js';
import { GB } from '../geometry/builder/builder.js';
import { alongRow, rowDesk, tipSeats } from '../geometry/props/hall-seat-parts.js';
import { SHEET_SHOWS, drawnSheet } from '../geometry/props/drawn-sheet.js';
import { noticeBoard } from '../geometry/props/notice-parts.js';
import { raisedRows, rowsPlan } from '../geometry/props/raised-rows.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { tieredHall } from '../geometry/rooms/tiered-hall.js';
import { arcOf, paintedLine } from '../geometry/props/painted-line.js';
import { entranceCanopy } from '../geometry/props/canopy-parts.js';

const at = joint => new Vector3().setFromMatrixPosition(joint.at),
  boundsOf = into => {
    const { position } = into.parts(false),
      low = [Infinity, Infinity, Infinity],
      high = [-Infinity, -Infinity, -Infinity];
    position.forEach((value, i) => {
      low[i % 3] = Math.min(low[i % 3], value);
      high[i % 3] = Math.max(high[i % 3], value);
    });
    return { low, high };
  };

for (const [form, told] of Object.entries({
  'a lecture hall': {
    wide: 12,
    rows: 11,
    rise: 0.3,
    aisles: [
      [-1, 2.2],
      [1, 2.2],
    ],
  },
  'a theatre round its stage': {
    wide: 14,
    rows: 9,
    deep: 1,
    rise: 0.25,
    radius: 11,
    aisles: [
      [-0.4, 1.2],
      [0.4, 1.2],
    ],
  },
  'a stand of boards by a field': { wide: 24, rows: 5, deep: 0.7, rise: 0.42, base: 0.42, open: true, thick: 0.05 },
}))
  test(`${form}: whoever walks there stands on what is drawn`, () => {
    const into = new GB(),
      { rows, behind } = raisedRows(into, told),
      plan = rowsPlan(told);
    assert.equal(rows.length, told.rows * ((told.aisles?.length ?? 0) === 2 && told.radius ? 3 : 1));
    for (const row of rows) {
      const place = at(row);
      assert.ok(Math.abs(plan.heightAt(place.x, place.z) - place.y) < 1e-6, `row ${row.row}`);
      assert.ok(Math.abs(place.y - ((told.base ?? 0) + row.row * told.rise)) < 1e-6);
    }
    assert.ok(Math.abs(at(behind).z + told.rows * (told.deep ?? 0.95)) < 1e-6);
    assert.equal(plan.heightAt(0, 1), 0, 'before the first row is the floor');
    const { high } = boundsOf(into);
    assert.ok(Math.abs(high[1] - ((told.base ?? 0) + (told.rows - 1) * told.rise)) < 1e-6);
  });

test('an aisle goes up by half steps, and a row does not', () => {
  const plan = rowsPlan({ wide: 10, rows: 6, deep: 1, rise: 0.4, aisles: [[0, 1.2]], steps: 2 });
  assert.deepEqual(
    [-1.25, -1.75, -2.25].map(z => +plan.heightAt(0, z).toFixed(3)),
    [0.4, 0.6, 0.8],
  );
  assert.equal(plan.heightAt(3, -1.75), 0.4);
});

test('lit aisle edges replace the stone nosings on the actual steps, straight and curved', () => {
  for (const radius of [0, 9]) {
    const shape = { wide: 8, rows: 4, deep: 1, rise: 0.3, aisles: [[0, 1.2]], steps: 2, radius },
      { heightAt } = rowsPlan(shape),
      dark = new GB(),
      stone = new GB(),
      flame = new GB();
    raisedRows(dark, shape);
    raisedRows({ stone, flame }, { ...shape, stepLight: 0xffb45f });
    assert.equal(stone.drawn + flame.drawn, dark.drawn);
    const { position } = flame.parts(false),
      heights = new Set();
    for (let i = 0; i < position.length; i += 3) {
      const x = position[i],
        y = position[i + 1],
        z = position[i + 2];
      heights.add(Math.round(y * 100));
      assert.ok(Math.abs(x) <= 0.62);
      assert.ok(Math.abs(heightAt(0, -Math.round(y / 0.15) / 2 - 0.01) - y) < 1e-6);
      assert.ok(Math.abs((radius ? Math.hypot(x, radius - z) - radius : -z) - y / 0.3) < 0.033);
    }
    assert.deepEqual(
      [...heights].sort((a, b) => a - b),
      [15, 30, 45, 60, 75, 90],
    );
  }
});

test('seats and desks run along the row they stand on, straight or bent', () => {
  const { x, z, turn } = alongRow(10, 5);
  assert.ok(x > 4.7 && x < 5 && z > 1.2 && z < 1.3 && turn === -0.5, 'the ends come forward and turn to the middle');
  const into = new GB(),
    { rows } = raisedRows(into, { wide: 9, rows: 2, radius: 9 }),
    { seats } = tipSeats(into, { at: rows[1].at, fits: rows[1], tipped: 0 }),
    { places } = rowDesk(into, { at: rows[1].at, fits: rows[1] }),
    middle = new Vector3(0, 0, 9);
  assert.ok(seats.length >= 16 && seats.every(seat => !seat.tipped));
  const off = seats.map(seat => Math.hypot(at(seat).x - middle.x, at(seat).z - middle.z));
  assert.ok(Math.max(...off) - Math.min(...off) < 0.01, 'every seat is as far from the middle');
  assert.ok(
    places.every(place => Math.hypot(at(place).x, at(place).z - 9) < Math.min(...off)),
    'the desk is before them',
  );
});

test('lecture desks serve every tier and both sides of a curved aisle', () => {
  for (const radius of [0, 8]) {
    const room = startRoom('hall', { x: 12, z: 9 }),
      { seats, heightAt } = tieredHall(room, {
        rows: 4,
        wide: 9,
        radius,
        aisles: [[0, 1.2]],
        desks: { high: 0.77 },
        stage: null,
        boards: null,
      });
    assert.ok(seats.length > 50 && seats.every(seat => !seat.tipped));
    assert.equal(room.seats.length, seats.length);
    for (const seat of room.seats) assert.ok(Math.abs(seat.board - heightAt(seat.x - room.O.x, seat.z - room.O.z) - 0.77) < 1e-6);
  }
  const theatre = startRoom('theatre', { x: 0, z: 0 }),
    { seats } = tieredHall(theatre, { kind: 'auditorium', seats: { tipped: 1 }, boards: null, stage: null });
  assert.ok(seats.length && seats.every(seat => seat.tipped));
  assert.ok(theatre.seats.every(seat => !seat.board));
});

test('lecture desks leave the knees behind the panel and the feet of the desk on the tread', () => {
  const room = startRoom('hall', { x: 0, z: 0 }),
    row = { rows: 1, deep: 0.88, wide: 8, boards: null, stage: null, gap: 2 },
    { seats } = tieredHall(room, row),
    { position } = room.B.metal.parts(false),
    foot = [5, 7],
    hall = { ...row, foot, yaw: 0 },
    rooms = { name: 'hall', hall, doors: [{ at: [0, 6] }] },
    building = readBuilding({
      name: 'School',
      outline: [
        [0, 0],
        [0, 9],
        [10, 9],
        [10, 0],
      ],
      storeys: [{ height: 4, rooms }],
    }),
    spots = readIndoors(building, [{ room: 'hall', does: 'lecture', share: 1 }]).flatMap(part => part.stays.flatMap(stay => stay.spots));
  assert.equal(spots.length, seats.length);
  assert.ok(spots.length > 8 && spots.every(spot => spot.table > 0.7));
  let panel = Infinity;
  for (let i = 0; i < position.length; i += 3) {
    const x = position[i],
      y = position[i + 1],
      z = position[i + 2];
    if (y < 0.025) assert.ok(z < 0 && z > -row.deep, 'a base beyond the step');
    if (y > 0.29 && y < 0.32 && z > -0.15) panel = Math.min(panel, z);
    if (y < 0.025 && z > -row.deep / 2)
      assert.ok(
        seats.every(seat => Math.abs(seat.x - x) > 0.16),
        'a post in front of a leg',
      );
  }
  assert.ok(Number.isFinite(panel));
  const person = personToday(todaysBodies(), 'tee'),
    spot = spots[0],
    origin = spot.z - (foot[1] - row.gap - 0.15); // half the stage allowance for a hall without one
  for (const at of ['listen', 'write', 'type']) {
    const points = person.pose({ focus: 'sit', at, table: spot.table, t: 3, ph: 1 });
    let knee = -Infinity,
      heel = Infinity;
    for (let i = 0; i < points.length; i += 3) {
      const y = points[i + 1],
        z = origin + points[i + 2];
      if (y > 0.31 && y < 0.69) knee = Math.max(knee, z);
      if (y < 0.025) heel = Math.min(heel, z);
    }
    assert.ok(knee > origin && knee + 0.02 < panel, at + ' knee ' + knee + ' panel ' + panel);
    assert.ok(heel > -row.deep && heel < -0.1, at + ' heel ' + heel);
  }
});

test('a hall tells where people sit and speak, and bars its rows', () => {
  const room = startRoom('hall', { x: 100, z: 50 }),
    { seats, speaker, heightAt, stage } = tieredHall(room, { wide: 8, rows: 5 });
  assert.ok(seats.length > 40);
  for (const seat of seats) assert.ok(Math.abs(seat.y - heightAt(seat.x, seat.z) - 0.44) < 0.01 && Math.abs(seat.yaw) < 1e-6);
  assert.equal(speaker.y, stage.high);
  assert.ok(Math.abs(Math.abs(speaker.yaw) - Math.PI) < 1e-6, 'who speaks looks at them');
  assert.ok(room.solid.length >= 5 && room.solid.every(({ x, z }) => Math.abs(x - 100) < 5 && Math.abs(z - 50) < 9));
  const theatre = tieredHall(startRoom('theatre', { x: 0, z: 0 }), {
    kind: 'auditorium',
    rows: 6,
    radius: 12,
    stage: { high: 0.9, deep: 5 },
    boards: null,
  });
  assert.ok(theatre.seats.length > 60 && theatre.stage.high === 0.9);
});

test('the rows of a kind are as many, as broad and as bent as the whole is told', () => {
  const { floor, seats } = buildThing(new GB(), 'auditorium', { rows: 4, wide: 6, radius: 7, aisles: [] });
  assert.equal(floor.rows.length, 4);
  assert.ok(floor.rows.every(row => row.radius >= 7 && row.wide >= 6));
  assert.equal([seats].flat().length, 4);
  assert.equal(tieredHall(startRoom('bare', { x: 0, z: 0 }), { rows: 3, seats: null, boards: null, stage: null }).seats.length, 0);
});

test('a canopy stands at the height it is told in every shape, and refuses one that is none', () => {
  for (const shape of ['flat', 'sloped', 'folded', 'arched', 'awning'])
    for (const glazed of [false, true]) {
      const into = new GB(),
        { posts, face, lamps } = entranceCanopy(into, { shape, glazed, wide: 5, deep: 2, high: 3, posts: 2, lamps: 3 }),
        { low, high } = boundsOf(into);
      assert.ok(low[1] > -1e-6 && low[1] < 0.02 && high[1] > 3, `${shape} from ${low[1]} to ${high[1]}`);
      assert.ok(Math.abs(high[0] - 2.5) < 0.06 && high[2] < 2.1);
      assert.equal(posts.length, 2);
      assert.equal(lamps.length, 3);
      assert.ok(at(face).z === 2);
    }
  assert.throws(() => entranceCanopy(new GB(), { shape: 'onion' }), /A canopy is flat/);
});

test('the papers of a notice board stay within its frame, and more of them hang on a full one', () => {
  const sheetsOf = told => noticeBoard(new GB(), { wide: 2.4, high: 1.2, seed: 4, ...told }).sheets,
    full = sheetsOf({ full: 1 });
  assert.ok(full.length > sheetsOf({ full: 0.3 }).length);
  assert.equal(sheetsOf({ full: 0 }).length, 0);
  for (const sheet of full) {
    const { x, y } = at(sheet);
    assert.ok(Math.abs(x) + sheet.wide / 2 < 1.24 && y - sheet.high / 2 > 0 && y + sheet.high / 2 < 1.2);
  }
  // one in the middle of a hall is read from both its sides, each paper on the board and none within it
  const sides = sheetsOf({ stands: true, both: true, full: 1 }).map(sheet => at(sheet).z);
  assert.ok(sides.filter(z => z > 0).length > 5 && sides.filter(z => z < 0).length > 5, `${sides}`);
  assert.ok(
    sides.every(z => Math.abs(z) > 0.009 && Math.abs(z) < 0.03),
    `${sides}`,
  );
});

test('charcoal, still life and architectural studies stay on the paper in either orientation', () => {
  for (const shows of ['figure', 'stillLife', 'elevation', 'axonometric', 'plan']) {
    const drawings = new Set();
    for (let seed = 0; seed < 12; seed++) {
      const into = new GB(),
        lies = seed % 2 === 1,
        wide = lies ? 0.84 : 0.42,
        high = lies ? 0.59 : 0.6;
      drawnSheet(into, { shows, wide, high, lies, seed, inks: [0x303032], curls: 0 });
      const { low, high: top } = boundsOf(into);
      assert.ok(low[0] >= -wide / 2 - 1e-5 && top[0] <= wide / 2 + 1e-5, shows);
      const along = lies ? 2 : 1,
        out = lies ? 1 : 2,
        foot = lies ? -high / 2 : 0;
      assert.ok(low[along] >= foot - 1e-5 && top[along] <= foot + high + 1e-5, shows);
      assert.ok(top[out] > 0.002 && top[out] < 0.0075, shows);
      drawings.add(into.build().getAttribute('position').array.join());
    }
    assert.equal(drawings.size, 12, shows);
  }
});

test('each kind of sheet draws something, none past its paper', () => {
  for (const shows of SHEET_SHOWS)
    for (const seed of [1, 2, 3]) {
      const into = new GB();
      drawnSheet(into, { shows, seed, wide: 0.6, high: 0.8 });
      const { low, high } = boundsOf(into);
      assert.ok(low[0] > -0.31 && high[0] < 0.31 && low[1] > -0.01 && high[1] < 0.81, `${shows}: ${low} to ${high}`);
    }
  assert.throws(() => drawnSheet(new GB(), { shows: 'music' }), /A sheet shows plan/);
  // a notice is written within its sheet, however long its rows, and lies flat on it
  const written = new GB();
  drawnSheet(written, { text: 'Is the reading room open?\nyes', wide: 0.3, high: 0.42, curls: 0 });
  const { array } = written.build().attributes.position;
  for (let i = 0; i < array.length; i += 3)
    assert.ok(
      Math.abs(array[i]) <= 0.151 && array[i + 1] > -0.001 && array[i + 1] < 0.421 && array[i + 2] < 0.012,
      `${array.slice(i, i + 3)}`,
    );
});

test('a painted line is as broad as told, and a rectangle has whole corners', () => {
  const into = new GB();
  paintedLine(
    into,
    [
      [-1, -2],
      [1, -2],
      [1, 2],
      [-1, 2],
    ],
    { wide: 0.1, closed: true, lies: true },
    [1, 1, 1],
  );
  const { low, high } = boundsOf(into);
  assert.ok(Math.abs(high[0] - 1.05) < 1e-5 && Math.abs(low[2] + 2.05) < 1e-5 && high[1] === low[1]);
  assert.equal(arcOf(2).length, 26);
});

test('the rows of a kind are made coarser from afar', () => {
  const drawnAt = detail => {
    const into = new GB();
    buildThing(into, 'lectureRows', { detail });
    return into.drawn;
  };
  assert.ok(drawnAt(1) < drawnAt(0) * 0.6 && drawnAt(2) <= drawnAt(1));
});

test('the band round a padded seat changes neither the faces nor the shape and leaves bare boards alone', () => {
  const draw = (filled, welt) => {
    const into = new GB();
    tipSeats(into, { wide: 0.55, filled, cloth: 0x102070, tipped: 0, ...(welt != null && { welt }) });
    return into.parts(false);
  };
  const plain = draw('padded'),
    edged = draw('padded', 0xb02a11);
  assert.deepEqual(edged.position, plain.position);
  assert.deepEqual(edged.normal, plain.normal);
  let band = 0,
    cloth = 0;
  for (let i = 0; i < plain.color.length; i += 3) {
    if (plain.color[i + 2] <= plain.color[i] * 2) continue;
    if (edged.color[i] > edged.color[i + 2] * 2) band++;
    else if (edged.color[i + 2] === plain.color[i + 2]) cloth++;
  }
  assert.ok(band > 0 && cloth > 0, 'both the rust band and blue cloth are visible');
  assert.deepEqual(draw('boards', 0xb02a11).color, draw('boards').color);
});
