import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, MeshBasicMaterial, PerspectiveCamera, Vector3 } from 'three';

import { pitchRoof } from '../geometry/premises/pitched-roof.js';
import { CityFaces, SURFACE, SURFACES } from '../geometry/builder/city-surface.js';
import { workedHeights } from '../geometry/ground/ground-heights.js';
import { layGround } from '../geometry/ground/laid-ground.js';
import { drawAround } from '../rendering/premises/drawn-around.js';
import { groundAround, layAround } from '../geometry/premises/around-house.js';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { groundUnder, readBuilding } from '../geometry/premises/building-plan.js';
import { buildingSolids, railsOf } from '../geometry/premises/building-solids.js';
import { boxesOfRoom, wallLessOf } from '../geometry/premises/room-boxes.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { createRoomSight } from '../geometry/premises/room-sight.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { createPrismField } from '../motion/solids/prism-field.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { createPlayer } from '../motion/visitor/player.js';
import { GATE_HOUSE, HALL_WING, ROUND_GATE_HOUSE, TWIN_HOUSE } from './walk-in-plan.js';

const EYE = 1.7,
  TICK = 1 / 60,
  house = readBuilding(GATE_HOUSE),
  roomOf = name => house.rooms.find(room => room.name === name);

const outOf = ({ at }, solids) =>
  solids.map(({ points, ...more }) => ({ ...more, points: points.map(([x, z]) => [x + at[0], z + at[1]]) }));

function walker({ ground = () => 0, solids = [] } = {}) {
  const spaces = createSpaces({ id: 'land', bound: 200, ground, ceiling: () => 60, waterLevel: -90 }),
    twin = readBuilding(TWIN_HOUSE);
  for (const prisms of [buildingSolids(house), outOf(twin, buildingSolids(twin)), solids]) {
    if (!prisms.length) continue;
    const field = createPrismField(prisms);
    spaces.addOverhead(field);
    spaces.solids.add(field);
  }
  return createPlayer(spaces, { eye: EYE, radius: 0.3 });
}

// Goes by the points in turn; whether it came to the last.
function goBy(actor, points, seconds = 14) {
  for (const [x, z] of points) {
    let left = seconds;
    while (Math.hypot(x - actor.player.x, z - actor.player.z) > 0.25 && left > 0) {
      actor.player.yaw = Math.atan2(-(x - actor.player.x), -(z - actor.player.z));
      actor.input.forward = 1;
      actor.update(TICK);
      left -= TICK;
    }
    if (left <= 0) return false;
  }
  actor.input.forward = 0;
  return true;
}

test('one climbs a round stair to the floor above, and it bars whoever goes against its side', () => {
  const actor = walker(),
    { round } = house.stairs.find(stair => stair.round),
    on = share => [10 + Math.sin(round.from + round.turn * share) * 1.05, 2.4 + Math.cos(round.from + round.turn * share) * 1.05];
  actor.place(...on(-0.12), 0);
  assert.ok(
    goBy(
      actor,
      Array.from({ length: 24 }, (_, i) => on((i + 1) / 23)),
      4,
    ),
    `it came to ${actor.player.x}, ${actor.player.y}, ${actor.player.z}`,
  );
  assert.ok(Math.abs(actor.player.y - EYE - 3.6) < 0.05, `it stands at ${actor.player.y - EYE}`);
  assert.ok(
    goBy(actor, [
      [9.1, 4.3],
      [10, 4.55],
      [13.4, 4.4],
    ]),
    'and goes on over the gallery',
  );
  actor.place(12.6, 4.5, 0);
  assert.ok(!goBy(actor, [[10, 2.4]], 4), 'its side bars the way');
});

test('a stair that comes up at a gallery finds no rail in its way, and the rail stands beside it', () => {
  const actor = walker();
  actor.place(14.8, 12, 0);
  assert.ok(goBy(actor, [[14.8, 10.6], [14.8, 3.5]]), `it came to ${actor.player.z}`); // prettier-ignore
  assert.ok(Math.abs(actor.player.y - EYE - 3.6) < 0.05);
  const long = railsOf(house).filter(({ from, to }) => Math.abs(from[1] - 5) < 0.01 && Math.abs(to[1] - 5) < 0.01).reduce((sum, { length }) => sum + length, 0); // prettier-ignore
  assert.ok(long > 7 && long < 8.2, `${long} m of rail along an edge of nine with a stair of 1.2`);
});

test('through arches one goes and sees, and their piers hold', () => {
  const actor = walker(),
    seen = createRoomSight(house),
    camera = new PerspectiveCamera(60, 1.6, 0.1, 200);
  actor.place(12, 7, 0);
  assert.ok(goBy(actor, [[19, 7]]), 'by the middle of an arch');
  actor.place(12, 4.67, 0);
  assert.ok(!goBy(actor, [[19, 4.67]], 4), 'against a pier');
  camera.position.set(12, EYE, 7);
  camera.lookAt(20, EYE, 7);
  camera.updateMatrixWorld();
  const matrix = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements,
    ids = seen.look({ eye: [12, EYE, 7], matrix, reach: 40, isShut: () => true });
  assert.ok(ids.has(roomOf('nave').cell));
});

test('a room that says its ceiling is open has none, nor a roof, and lets the light in', () => {
  const cell = house.cells.find(({ id }) => id === roomOf('hall').cell),
    { windows } = buildCell(house, cell),
    { faces } = buildOutside(house),
    points = faces.parts().position,
    lids = [];
  assert.ok(windows.some(({ ny, w, h }) => ny === -1 && w * h > 70));
  for (let i = 0; i < points.length; i += 12) {
    const middle = axis => (points[i + axis] + points[i + 3 + axis] + points[i + 6 + axis] + points[i + 9 + axis]) / 4,
      isLevel = Math.abs(points[i + 1] - points[i + 7]) < 1e-3 && Math.abs(points[i + 1] - points[i + 4]) < 1e-3;
    if (isLevel && middle(1) > 6.9) lids.push([middle(0), middle(2)]);
  }
  assert.ok(!lids.some(([x, z]) => x > 7.5 && x < 15.5 && z > 5.5 && z < 13.5), 'nothing lies over the hall');
  assert.ok(
    lids.some(([x]) => x > 16.5),
    'flat felt lies where the pitched roof does not',
  );
  const roofs = buildingSolids(house).filter(({ floor, y0 }) => floor && y0 > 6.5);
  assert.ok(
    roofs.some(({ points: outline }) => insidePolygon(outline, 20, 9)),
    'the flat part is stood on',
  );
  assert.ok(!roofs.some(({ points: outline }) => insidePolygon(outline, 11.5, 9.5)), 'and nothing is over the hall');
});

test('every slope of a pitched roof looks up and out', () => {
  const { position, normal } = buildOutside(readBuilding(HALL_WING)).faces.parts(),
    size = normal.length / (position.length / 3),
    slopes = new Set();
  for (let face = 0; face < position.length / 12; face++) {
    if (Math.max(...[1, 4, 7, 10].map(k => position[face * 12 + k])) < 6.2) continue;
    slopes.add([0, 1, 2].map(k => Math.sign(normal[face * 4 * size + k])).join());
  }
  assert.deepEqual([...slopes].sort(), ['-1,1,0', '0,1,-1', '0,1,1', '1,1,0']);
});

test('only the edge and underside of a roof take the soffit finish', () => {
  const faces = new CityFaces(),
    within = [
      [0, 0],
      [0, 6],
      [10, 6],
      [10, 0],
    ],
    roof = { slope: 0.4, eave: 0.6, surface: 'metal', soffit: { surface: 'paint', colour: 0xc3c2b9 } };
  pitchRoof(faces, within, { top: 6, roof, within });
  const { normal, kind } = faces.parts();
  assert.ok(kind.length > 0);
  for (let i = 0; i < kind.length; i += 4) assert.equal(kind[i] % SURFACES, normal[i + 1] > 0 ? SURFACE.metal : SURFACE.paint);
});

test('piers end under the eave, and the base of a front goes round the windows of a cellar', () => {
  const points = buildOutside(house).faces.parts().position,
    ahead = []; // the faces that look south before the south wall: their boxes along it and up
  for (let i = 0; i < points.length; i += 12) {
    const span = axis => [0, 3, 6, 9].map(corner => points[i + corner + axis]),
      [xs, ys, zs] = [span(0), span(1), span(2)];
    if (Math.min(...zs) > 14.01 && Math.max(...zs) - Math.min(...zs) < 1e-3)
      ahead.push([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]);
  }
  const eave = 7 - 0.4 * 0.6 - 0.16,
    piers = ahead.filter(([x0, x1, y0, y1]) => Math.abs(x1 - x0 - 0.5) < 0.01 && y1 - y0 > 3);
  assert.ok(piers.length > 2 && piers.every(([, , , top]) => top <= eave + 1e-3), `${piers.map(each => each[3])}`);
  const cellar = house.walls.filter(wall => wall.kind === 'outer' && wall.from[1] === 14 && wall.to[1] === 14 && wall.y < 0).flatMap(({ holes, from }) => holes.map(({ u0, u1, v0, v1 }) => [from[0] + (u0 + u1) / 2, (v0 + v1) / 2])); // prettier-ignore
  assert.ok(cellar.length > 3);
  for (const [x, y] of cellar)
    assert.ok(!ahead.some(([x0, x1, y0, y1]) => x > x0 && x < x1 && y > y0 && y < y1), `the window at ${x}, ${y} is free`);
});

test('a room with a bay is furnished in two boxes, the larger first', () => {
  const room = roomOf('library'),
    { floors } = buildCell(house, house.cells.find(({ id }) => id === room.cell)), // prettier-ignore
    boxes = boxesOfRoom(house, room, floors.get(room.id));
  assert.equal(boxes.length, 2);
  const [main, bay] = boxes.map(({ wide, deep }) => wide * deep);
  assert.ok(main > 60 && bay > 10, `${main} and ${bay} square metres`);
  assert.ok(fitRoom(house, room, floors.get(room.id)).solids.length > 0);
});

test('where a room goes on into its bay there is no wall, and nothing hangs there', () => {
  const plan = {
      name: 'Studio',
      outline: [[0, 0], [0, 8], [12, 8], [12, 0], [8, 0], [8, -3], [4, -3], [4, 0]], // prettier-ignore
      storeys: [
        {
          height: 3.4,
          rooms: { name: 'studio', use: [{ thing: 'wallClock', against: 'back', up: 2.3, off: 0, flat: true }], doors: [{ at: [6, 8] }] },
        },
      ],
    },
    studio = readBuilding(plan),
    [room] = studio.rooms,
    floor = buildCell(studio, studio.cells[0]).floors.get(room.id),
    [main, bay] = boxesOfRoom(studio, room, floor),
    across = box => wallLessOf(box, floor).map(({ x, z, hx }) => [box.x + x - hx, box.x + x + hx, box.z + z]); // its door looks along +z: nothing is turned
  for (const box of [main, bay]) {
    const mouth = across(box).filter(([from, to]) => to - from > 1); // a bay's box reaches a little into the room: its sides are open there too
    assert.equal(mouth.length, 1);
    const [[from, to, z]] = mouth;
    assert.ok(Math.abs(from - 4.2) < 0.4 && Math.abs(to - 7.8) < 0.4 && Math.abs(z) < 0.6, `${from} to ${to} at ${z}`);
  }
  const clocks = fitRoom(studio, room, floor, { isMarked: true }).fits.flatMap(({ builders, matrix, marks }) =>
    marks
      .filter(({ name }) => name === 'wallClock')
      .map(({ from }) => new Vector3().fromArray(builders.cloth.positions, from.cloth * 3).applyMatrix4(matrix)),
  );
  assert.equal(clocks.length, 2);
  for (const { x, z } of clocks) assert.ok(z < -2 || x < 4.2 || x > 7.8, `a clock hangs in the air at ${x}, ${z}`);
});

test('two houses wall to wall are walked through by a door both have', () => {
  const actor = walker();
  actor.place(20, 4, 0);
  assert.ok(goBy(actor, [[29, 4]]), `it came to ${actor.player.x}`);
});

test("around a house: the steps, the ramp and the paving are the ground's, the rest comes with the house", () => {
  const { areas, flights, grades } = groundAround(GATE_HOUSE, ROUND_GATE_HOUSE),
    heightAt = workedHeights({ heightAt: () => -0.64, grades }),
    ground = layGround({ rect: { x0: -40, z0: -40, x1: 60, z1: 60 }, heightAt, areas, flights, holes: [groundUnder(GATE_HOUSE)] }),
    { solids, things, build } = layAround(house, ROUND_GATE_HOUSE),
    [faces, panes] = [new CityFaces(), new CityFaces({ panes: true })];
  build(faces, panes);
  assert.ok(faces.faces > 500 && panes.faces === 2, `${faces.faces} faces, ${panes.faces} panes`);
  assert.equal(things.length, 2);
  assert.ok(Math.abs(ground.heightAt(11.5, 15.5)) < 1e-9 && Math.abs(ground.heightAt(11.5, 22) + 0.64) < 0.02);
  assert.ok(Math.abs(ground.heightAt(16.4, 15) + 0.32) < 0.02, `half way up the ramp ${ground.heightAt(16.4, 15)}`);
  const go = (from, points) => {
    const actor = walker({ ground: ground.heightAt, solids });
    actor.place(from[0], from[1], 0);
    actor.player.y = from[2] + EYE;
    return { came: goBy(actor, points, 8), y: actor.player.y - EYE };
  };
  assert.deepEqual(go([11.5, 21, -0.64], [[11.5, 12]]).came, true, 'up the steps, under the porch and in');
  assert.ok(go([20, 15, -0.64], [[14, 15], [11.5, 15]]).came, 'and up the ramp'); // prettier-ignore
  assert.ok(!go([9, 19, -0.64], [[9, 15.5]]).came, 'a pier of the porch bars the way');
  const over = go([12.8, 1.5, 3.6], [[12.8, -9]]);
  assert.ok(over.came && Math.abs(over.y - 3.6) < 0.05, `over the bridge at ${over.y}`);
  assert.ok(!go([12.8, -4, 3.6], [[15, -4]]).came, 'and not out of its side');
  assert.ok(go([-11.5, 7, -0.64], [[-5, 7]]).came, 'by steps on to the deck where it is open');
  assert.ok(!go([-6, 7, 0.1], [[-6, 12]]).came, 'and not over its parapet');
  assert.throws(() => layAround(house, { porch: {} }), /no "porch"/);
});

test('parasols before a café: each over its own table, high enough to stand under, its pole in the way', () => {
  const plan = { name: 'Café', outline: [[0, 0], [0, 6], [8, 6], [8, 0]], storeys: [{ height: 3, rooms: { name: 'room', doors: [{ at: [4, 6] }] } }] }, // prettier-ignore
    { solids, build } = layAround(readBuilding(plan), {
      parasols: [{ places: [[2, 9, 0], [6, 9, 1]], reach: 1.6, height: 2.3, colours: [0xa3283a, 0xf2efe6] }], // prettier-ignore
    }),
    faces = new CityFaces();
  build(faces);
  const over = Array.from({ length: faces.faces * 4 }, (_, i) => Array.from(faces.position.subarray(i * 3, i * 3 + 3))).filter(
    ([, y]) => y > 1.9,
  );
  assert.equal(solids.length, 2);
  assert.ok(insidePolygon(solids[0].points, 2, 9) && solids[0].y0 === 0 && solids[0].y1 >= 2.3);
  assert.ok(over.every(([x, , z]) => Math.min(Math.hypot(x - 2, z - 9), Math.hypot(x - 6, z - 9)) < 1.9));
  assert.ok(over.some(([x]) => x > 6.9) && over.some(([x]) => x < 1.1));
});

test('a parasol bears the house’s name on each side of its hem, and folded it hangs narrow about its pole', () => {
  const plan = { name: 'Café', outline: [[0, 0], [0, 6], [8, 6], [8, 0]], storeys: [{ height: 3, rooms: { name: 'room', doors: [{ at: [4, 6] }] } }] }, // prettier-ignore
    kind = { places: [[3, 10, 0.4]], reach: 2, sides: 4, height: 2.4, hem: 0.24, says: 'CAFÉ' },
    [open, shut] = [1, 0.1].map(share => layAround(readBuilding(plan), { parasols: [{ ...kind, open: share }] }));
  assert.equal(open.things.length, 1);
  assert.equal(open.things[0].places.length, 4);
  for (const [x, z, yaw] of open.things[0].places) {
    // each lies before its side of the cloth and looks away from the pole
    assert.ok(Math.abs((x - 3) * Math.sin(yaw) + (z - 10) * Math.cos(yaw) - Math.SQRT2) < 0.02);
  }
  assert.equal(shut.things.length, 0);
  const faces = new CityFaces();
  shut.build(faces);
  for (let i = 0; i < faces.faces * 4; i++) assert.ok(Math.hypot(faces.position[i * 3] - 3, faces.position[i * 3 + 2] - 10) < 0.45);
});

test('a court dug down along a house: the land stays, walls hold it, and one goes down by the steps to the lower door', () => {
  const outline = [[0, 0], [0, 10], [14, 10], [14, 0]], // prettier-ignore
    plan = { name: 'Below the street', outline, storeys: [{ height: 3, rooms: { name: 'hall', doors: [{ at: [10, 10], wide: 1.4 }] } }] },
    areaway = { outline: [[3, 10], [3, 12], [13, 12], [13, 10]], y: 0, top: 2.1, open: [[3, 11]], rail: { colour: 0x222222 } }, // prettier-ignore
    around = { areaways: [areaway], flights: [{ from: [3, 11], to: [7.4, 11], y0: 2.1, y1: 0, width: 1.9, steps: 14 }] },
    { areas, flights, grades, sunk } = groundAround(plan, around),
    ground = layGround({
      heightAt: workedHeights({ heightAt: () => 2.1, grades }),
      rect: { x0: -20, z0: -20, x1: 40, z1: 40 },
      ...{ areas, flights, holes: [groundUnder(plan)] },
    }),
    { solids, build } = layAround(readBuilding(plan), around);
  assert.equal(sunk.length, 1);
  assert.ok(Math.abs(ground.heightAt(10, 11)) < 0.01, 'before the door it is dug down');
  for (const [x, z] of [[10, 13], [1, 11], [15, 11]]) assert.ok(Math.abs(ground.heightAt(x, z) - 2.1) < 0.02, `the land at ${x}, ${z}`); // prettier-ignore
  assert.ok(ground.heightAt(5, 11) > 0.5 && ground.heightAt(5, 11) < 1.6, 'steps between them');
  const inWay = (x, z, y) => solids.some(({ points, y0, y1 }) => y > y0 && y < y1 && insidePolygon(points, x, z));
  assert.ok(inWay(10, 12.1, 1) && inWay(13.1, 11, 1), 'its walls hold the land');
  assert.ok(inWay(10, 12.05, 2.9), 'and a rail stands on them');
  assert.ok(!inWay(2.9, 11, 2.5), 'none where the steps lead down');
  const faces = new CityFaces();
  build(faces, new CityFaces());
  assert.ok(faces.faces > 10);
});

test('what stands outside a house is built as it is told, also where the house dresses its rooms', async () => {
  const building = readBuilding({
      ...{ name: 'dressed', outline: [[0, 0], [0, 8], [12, 8], [12, 0]], style: { dressing: 'today' } }, // prettier-ignore
      storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
    }),
    stuff = new MeshBasicMaterial(),
    drawn = drawAround({
      ...{ building, around: { things: [{ thing: 'bench', places: [[6, 10]] }] }, matrix: new Matrix4() },
      kit: { outside: stuff, clear: stuff, inside: new Proxy({}, { get: () => stuff }) },
      yieldFrame: async () => {},
    });
  let bars = [];
  await drawn.stands(solids => (bars = solids));
  assert.ok(drawn.group.children.length > 0 && bars.length > 0);
  drawn.dispose();
});

test('a terrace with a rail of glass puts its panes among the clear ones, and a parasol over it has the hem it is told', () => {
  const built = around => {
    const [faces, panes] = [new CityFaces(), new CityFaces()];
    layAround(house, around).build(faces, panes);
    return { faces, panes };
  };
  const deck = rail => ({ decks: [{ outline: [[20, 0], [20, 6], [28, 6], [28, 0]], y: 1, rail, open: [[20, 3]] }] }), // prettier-ignore
    [barred, glazed] = [built(deck({})), built(deck({ glass: true }))];
  assert.equal(barred.panes.faces, 0);
  assert.ok(glazed.panes.faces >= 6);
  const parasol = more => built({ parasols: [{ places: [[24, 3, 0.3]], y: 1, sides: 4, colours: [0xffffff], ...more }] }).faces.parts();
  assert.ok(parasol({ words: { text: 'CAFE', colour: 0xffffff } }).faces > parasol({}).faces);
  assert.notDeepEqual([...parasol({ hemColour: 0x003300 }).paint], [...parasol({}).paint]);
});

test('a parasol takes one painted finish on the metal pole and all its ribs', () => {
  const faces = new CityFaces();
  layAround({ outline: [] }, { parasols: [{ places: [[0, 0]], pole: 'metal', poleColour: 0xff0000, vented: true }] }).build(faces);
  let low = false,
    high = false;
  for (let i = 0; i < faces.faces * 4; i++) {
    if (faces.kind[i * 4] !== SURFACE.metal) continue;
    assert.deepEqual(Array.from(faces.paint.subarray(i * 4, i * 4 + 3)), [255, 0, 0]);
    if (faces.position[i * 3 + 1] < 0.5) low = true;
    if (faces.position[i * 3 + 1] > 2 && Math.abs(faces.position[i * 3]) > 0.5) high = true;
  }
  assert.ok(low && high);
});

test('an apron can carry the pattern of the square through a turned doorway', () => {
  const paving = { surface: 'setts', seed: 5, group: 'square', turn: 0.12, edge: false },
    row = {
      ...paving,
      outline: [
        [0, 0],
        [0, 2],
        [3, 2],
        [3, 0],
      ],
      y: 0.2,
    },
    {
      areas: [area],
    } = groundAround({ outline: [], turn: Math.PI / 2, y: 3 }, { aprons: [row] });
  for (const [key, value] of Object.entries(paving)) assert.equal(area[key], value);
  assert.equal(area.y, 3.2);
  assert.ok(Math.abs(area.points[2][0] - 2) < 1e-6 && Math.abs(area.points[2][1] + 3) < 1e-6);
});

test('a weighted parasol has four separate stones, with a turned obstacle only up to their top', () => {
  const angle = 0.4,
    width = 0.84,
    floor = 1.6,
    { solids, build } = layAround(
      { outline: [] },
      {
        parasols: [{ places: [[2, 3, angle]], y: floor, ballast: width, ballastColour: 0xff0000, pole: 'metal' }],
      },
    ),
    faces = new CityFaces();
  build(faces);
  const { position, kind, paint } = faces.parts(),
    [pole, foot] = solids;
  assert.ok(pole.y1 > floor + 2 && foot.y0 === floor && foot.y1 < floor + 0.2);
  const corners = new Set();
  let top = 0;
  for (let i = 0; i < position.length; i += 3) {
    const [x, y, z] = position.subarray(i, i + 3);
    if (y > floor + 0.2) continue;
    const u = (x - 2) * Math.cos(angle) - (z - 3) * Math.sin(angle),
      v = (x - 2) * Math.sin(angle) + (z - 3) * Math.cos(angle);
    assert.ok(Math.max(Math.abs(u), Math.abs(v)) <= width / 2 + 1e-5);
    if (Math.min(Math.abs(u), Math.abs(v)) > width / 2 - 1e-5) assert.ok(foot.points.some(([a, b]) => Math.hypot(x - a, z - b) < 1e-5));
    if (kind[(i / 3) * 4] % SURFACES !== SURFACE.concrete) continue;
    assert.ok(paint[(i / 3) * 4] > paint[(i / 3) * 4 + 1]);
    assert.ok(Math.hypot(u, v) > 0.05);
    corners.add([Math.sign(u), Math.sign(v)].join());
    top = Math.max(top, y);
  }
  assert.equal(corners.size, 4);
  assert.ok(Math.abs(top - foot.y1) < 1e-5);
});

test('thin canvas takes daylight on both sides and the hem drops between its ribs', () => {
  const faces = new CityFaces();
  layAround({ outline: [] }, { parasols: [{ places: [[0, 0]], height: 2.4, sides: 4, translucent: true, sag: 0.08, hem: 0.2 }] }).build(
    faces,
  );
  const { position, normal, kind } = faces.parts();
  let min = Infinity,
    lining = 0;
  for (let i = 0; i < kind.length; i += 4) {
    if (kind[i] % SURFACES !== SURFACE.cloth) continue;
    const y = position[(i / 4) * 3 + 1];
    min = Math.min(y, min);
    if (y > 2.41) {
      assert.ok(normal[i + 1] > 0);
      lining++;
    }
  }
  assert.ok(lining && Math.abs(min - 2.12) < 1e-5);
});

test('a graded apron turns with its house and meets sloping land without levelling the street', () => {
  const plan = { at: [2, 3], y: 4, turn: Math.PI / 2, outline: [] },
    apron = {
      outline: [
        [0, 0],
        [0, 2],
        [5, 2],
        [5, 0],
      ],
      meet: [1, 0, 4, 0],
    },
    { areas, grades } = groundAround(plan, { aprons: [apron] }),
    land = layGround({ rect: { x0: -8, z0: -8, x1: 8, z1: 8 }, heightAt: x => x / 2, areas });
  assert.equal(grades.length, 0);
  assert.equal(land.heightAt(3, 2.5), 4);
  assert.ok(Math.abs(land.heightAt(3, 0.5) - 2.75) < 1e-6);
  assert.equal(land.heightAt(3, -1.5), 1.5);
  assert.throws(() => groundAround(plan, { aprons: [{ ...apron, follows: true }] }), /graded apron/);
});

test('steps level the land before their foot, but leave a street that slopes along it as it is', () => {
  const outline = [[0, 0], [10, 0], [10, 8], [0, 8]], // prettier-ignore
    flight = { from: [5, 14], to: [5, 10], y0: 0, y1: 2, width: 4 },
    levels = more => groundAround({ outline }, { flights: [{ ...flight, ...more }] }).grades.map(({ y }) => y);
  assert.deepEqual(levels(), [0, 2]);
  assert.deepEqual(levels({ meets: true }), [2]);
  assert.throws(() => groundAround({ outline, name: 'A house' }, { flights: [{ ...flight, y0: undefined }] }), /A house: a flight tells the levels of both/);
}); // prettier-ignore

test('a terrace cuts the bank to its own outline but a balcony keeps the lawn below', () => {
  const plan = {
      at: [7, 9],
      y: 2,
      turn: Math.PI / 2,
      outline: [
        [0, 0],
        [0, 2],
        [2, 2],
        [2, 0],
      ],
    },
    outline = [
      [0, 2],
      [0, 5],
      [2, 5],
      [2, 2],
    ],
    decks = [
      { outline, y: 0.12, thick: 1.5, foundation: true },
      { outline: outline.map(([x, z]) => [x + 2, z]), y: 5 },
    ],
    { areas, holes } = groundAround(plan, { decks });
  assert.equal(holes.length, 1);
  const land = layGround({
    rect: { x0: 0, z0: 0, x1: 20, z1: 20 },
    heightAt: () => 2.65,
    base: { surface: 'grass', colour: 0x567841 },
    areas,
    holes,
  });
  assert.ok(land.heightAt(10, 8) < 2.12 && land.heightAt(10, 8) > 2);
  assert.equal(land.growsAt(10, 8), false);
  assert.equal(land.heightAt(10, 6), 2.65);
  assert.equal(land.growsAt(10, 6), true);
  assert.equal(land.heightAt(12.02, 8), 2.65);
});
