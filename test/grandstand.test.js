/** A raked stand of concrete: its steps, the room under it, what carries and guards it, and its seats. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { railsOf } from '../geometry/premises/building-solids.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { airGrille } from '../geometry/props/service-parts.js';
import { ballHoop } from '../geometry/props/sport-parts.js';
import { shellSeats } from '../geometry/props/shell-seats.js';
import { THINGS, buildThing } from '../geometry/props/thing-kinds.js';
import { spaceFrame } from '../geometry/props/space-frame.js';
import { raisedRows, rowsPlan } from '../geometry/props/raised-rows.js';
import { shellPlan, standShell } from '../geometry/props/stand-shell.js';
import { insidePolygon } from '../math/plane/polygon.js';

const STAND = { wide: 14, rows: 9, deep: 0.85, rise: 0.42, base: 0.8 };

const triangles = function* (builder) {
  const { position, normal, index } = builder.parts(true),
    corner = (list, i) => [list[i * 3], list[i * 3 + 1], list[i * 3 + 2]],
    count = index?.length ?? position.length / 3;
  for (let i = 0; i < count; i += 3) {
    const ids = [0, 1, 2].map(k => (index ? index[i + k] : i + k));
    yield { at: ids.map(id => corner(position, id)), normals: ids.map(id => corner(normal, id)) };
  }
};

test('the slab hangs under every tread and leaves headroom at the back', () => {
  const { heightAt } = rowsPlan(STAND),
    { underAt, long, top } = shellPlan(STAND);
  assert.ok(Math.abs(top - (0.8 + 8 * 0.42)) < 1e-9);
  for (let reach = 0.05; reach < long; reach += 0.1) {
    assert.ok(heightAt(0, -reach) - underAt(0, -reach) >= 0.2 - 1e-6, `solid at ${reach.toFixed(2)}`);
  }
  assert.ok(underAt(0, -long + 0.1) > 3);
  assert.equal(underAt(8, -3), 0, 'beside it there is none');
});

test('every face of the shell is lit on the side one sees it from', () => {
  const into = new GB();
  standShell(into, { ...STAND, piers: 3, pad: 0xa02a30 });
  for (const { at, normals } of triangles(into)) {
    const [a, b, c] = at.map(point => point),
      [u, v] = [b.map((value, k) => value - a[k]), c.map((value, k) => value - a[k])],
      face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      way = normals.reduce((sum, n) => sum + n[0] * face[0] + n[1] * face[1] + n[2] * face[2], 0);
    assert.ok(way >= -1e-9);
  }
});

test('its rows, aisles and shell share no face in one plane', () => {
  const rows = new GB();
  raisedRows(rows, { ...STAND, open: 'shell', aisles: [[0.3, 1.2]] });
  const { under } = shellPlan(STAND);
  for (const { at } of triangles(rows))
    for (const [, y, z] of at) assert.ok(z > -1e-6 || y > under(-z) + 0.05, `a riser ends within the concrete at ${z}`);
});

test('blocks of seats have their own colour, and each seat its joint', () => {
  const colours = told => {
      const into = new GB(),
        joints = shellSeats(into, { others: [{ row: 7, colour: 0xffff00 }, { stretch: 0, colour: 0x0000ff }], colour: 0xff0000, ...told }); // prettier-ignore
      return { rgb: [...into.parts(false).color.slice(0, 3)].map(value => value > 0.2), joints };
    },
    on = (row, stretch) => ({ fits: { wide: 5.06, row, stretch } });
  assert.deepEqual(colours(on(1, 1)).rgb, [true, false, false]);
  assert.deepEqual(colours(on(8, 1)).rgb, [true, true, false]);
  assert.deepEqual(colours(on(8, 0)).rgb, [false, false, true]);
  assert.equal(colours(on(1, 1)).joints.seats.length, 10);
});

test('a seat on a raked floor is as deep as a seat, however deep its row is', () => {
  for (const [kind, deep] of ['lectureRows', 'auditorium', 'grandstand'].flatMap(name => [[name], [name, 1.4]])) {
    const into = new GB(),
      { recipe, usual } = THINGS[kind],
      told = [],
      { part } = recipe.seats,
      spy = Object.assign((_, own) => part(_, own), part, { work: (_, own) => (told.push(own.deep), part.work(_, own)) });
    buildThing(into, kind, { ...(deep && { floor: { deep } }), seats: { part: spy, ...recipe.seats, part: spy } });
    assert.ok(told.length > 0 && told.every(own => own < 0.5), `${kind}, rows of ${deep ?? usual.deep} m: ${told[0]}`);
  }
});

test('in a hall one sits on it, walks up it, and goes under its high end', () => {
  const building = readBuilding({
      name: 'Hall',
      outline: [[0, 0], [0, 16], [22, 16], [22, 0]], // prettier-ignore
      storeys: [
        {
          height: 6,
          rooms: {
            name: 'court',
            doors: [{ at: [10, 16], wide: 2 }],
            hall: { ...STAND, kind: 'grandstand', aisles: [[0, 1.2]], stage: null, boards: null, gap: 0, foot: [12, 8], yaw: -Math.PI / 2, shell: { piers: 2 } }, // prettier-ignore
          },
        },
      ],
    }),
    [room] = building.rooms,
    { floors } = buildCell(building, building.cells[0]),
    { solids, seats } = fitRoom(building, room, floors.get(room.id)),
    over = (x, z) => solids.filter(({ points }) => insidePolygon(points, x, z));
  assert.ok(seats.length > 180);
  assert.ok(seats.every(({ x, y }) => x > 12 && y > 1.1 && y < 4.8));
  // near its back, between two pairs of piers
  const [slab, ...more] = over(19.2, 8.3);
  assert.ok(slab.floor && slab.y0 > 2.6 && slab.y1 > slab.y0, 'a slab over one’s head');
  assert.ok(
    more.every(({ y0 }) => y0 > 2.2),
    'nothing on it bars the way below',
  );
  assert.ok(
    over(12.07, 8).some(({ y0, y1 }) => y0 < 0.1 && y1 > 1.2),
    'the parapet stops whoever walks at it',
  );
});

test('the rail of a gallery behind a stand is open where its aisles come up', () => {
  const at = side =>
      readBuilding({
        name: 'Hall',
        outline: [[0, 0], [0, 10], [12, 10], [12, 0]], // prettier-ignore
        storeys: [
          { height: 4, rooms: { name: 'court', doors: [{ at: [4, 10] }] } },
          { height: 4, rooms: { cut: 'x', at: [8], parts: [{ name: 'air', over: 'court' }, { name: 'gallery', sides: { air: side } }] } }, // prettier-ignore
        ],
      }),
    long = building => railsOf(building).reduce((sum, { length }) => sum + length, 0),
    gates = [[[8, 3], [8, 4.2]], [[8, 8], [8, 12]]]; // prettier-ignore
  assert.equal(railsOf(at('open')).length, 1);
  assert.equal(railsOf(at({ open: { gates } })).length, 2);
  assert.ok(long(at('open')) - long(at({ open: { gates } })) > 2.8);
});

test('an arm that reaches far has as many crosses as it is told, and holds the same board', () => {
  const [plain, braced] = [0, 4].map(bays => {
    const into = new GB(),
      { ring } = ballHoop(into, { reach: 3, bays });
    return { count: into.drawn, ring };
  });
  assert.ok(braced.count > plain.count);
  assert.deepEqual(braced.ring.at.elements, plain.ring.at.elements);
});

test('each machine stands within the room it takes, its seat before its back and its stack beside it', () => {
  for (const [name, told] of [...['push', 'down', 'legs'].map(arms => ['stackMachine', { arms }]), ['strideTrainer', {}]]) {
    const { usual, takesRoom } = THINGS[name],
      into = new GB(),
      joints = buildThing(into, name, told),
      { wide, deep, high } = takesRoom({ ...usual, ...told }),
      { position } = into.parts(false),
      most = axis => position.filter((_, i) => i % 3 === axis).reduce((far, value) => Math.max(far, Math.abs(value)), 0);
    assert.ok(
      most(0) <= wide / 2 + 0.06 && most(2) <= deep / 2 + 0.06 && most(1) <= high + 0.1,
      `${name} ${most(0)} ${most(1)} ${most(2)}`,
    );
    assert.ok(
      position.filter((_, i) => i % 3 === 1).every(y => y > -0.001),
      `${name} stands on the floor`,
    );
    if (joints.machine) assert.ok(joints.machine.seat.at.elements[13] === 0.48);
  }
});

test('a space frame hangs in two layers under its joint, within its length and breadth', () => {
  const into = new GB();
  spaceFrame(into, { long: 12, wide: 6, high: 1.1, bay: 2 });
  const { position } = into.parts(false),
    of = axis => position.filter((_, i) => i % 3 === axis),
    ends = axis => [of(axis).reduce((a, b) => Math.min(a, b)), of(axis).reduce((a, b) => Math.max(a, b))];
  assert.ok(ends(0).every(x => Math.abs(Math.abs(x) - 6) < 0.05) && ends(2).every(z => Math.abs(Math.abs(z) - 3) < 0.05));
  assert.ok(Math.abs(ends(1)[0] + 1.1) < 0.05 && Math.abs(ends(1)[1]) < 0.02);
});

test('a grille on a wall looks out of it and is as high as it is deep under a ceiling', () => {
  const into = new GB();
  airGrille(into, { wide: 0.9, deep: 0.35, onWall: true });
  const { position } = into.parts(false),
    most = axis => Math.max(...position.filter((_, i) => i % 3 === axis));
  assert.ok(Math.abs(most(0) - 0.45) < 0.01 && Math.abs(most(1) - 0.175) < 0.01);
  assert.ok(most(2) > 0.015 && Math.min(...position.filter((_, i) => i % 3 === 2)) > -1e-6);
});
