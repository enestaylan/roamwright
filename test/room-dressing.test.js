// The small things of every room: where a list of rules sets them, and that nothing stands in the way of a door, a window or another thing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, PerspectiveCamera } from 'three';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { DRESSINGS, dressRoom, signsOf } from '../geometry/premises/room-dressing.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { createRoomSight } from '../geometry/premises/room-sight.js';
import { roomOf } from '../geometry/props/spread.js';
import { THINGS } from '../geometry/props/thing-kinds.js';
import { INDOOR_REACH } from '../rendering/towns/city-surface-shader.js';

const plan = {
  name: 'School',
  outline: [[0, 0], [0, 12], [16, 12], [16, 0]], // prettier-ignore
  front: { windows: { every: 4, width: 2.6, sill: 0.9, head: 2.7 } },
  storeys: [
    {
      height: 3.6,
      name: '1',
      rooms: {
        cut: 'z',
        at: [6, 8.4],
        parts: [
          {
            cut: 'x',
            at: [8],
            parts: [
              { name: 'greek', use: 'classroom', doors: ['way'] },
              { name: 'Z04', use: 'office', doors: ['way'] },
            ],
          },
          { name: 'way', doors: [{ at: [0, 7.2], wide: 1.6 }] },
          { name: 'reading', use: 'classroom', doors: ['way'] },
        ],
      },
    },
  ],
};

const read = (more = {}) => {
  const building = readBuilding({ ...plan, ...more }),
    floors = new Map(building.cells.flatMap(cell => [...buildCell(building, cell).floors]));
  return {
    building,
    dressed: (name, rules, options = {}) => {
      const room = building.rooms.find(each => each.name === name);
      return dressRoom(building, room, floors.get(room.id), { rules, ...options });
    },
    fitted: name => {
      const room = building.rooms.find(each => each.name === name);
      return fitRoom(building, room, floors.get(room.id));
    },
  };
};
const cornersOf = ({ fits }) =>
  fits.reduce((sum, { builders }) => sum + Object.values(builders).reduce((all, { count }) => all + count, 0), 0);

test('every room of today has its switch by the door, a blind in each window and sockets along the walls', () => {
  const { dressed } = read(),
    all = dressed('greek', DRESSINGS.today),
    of = thing => all.filter(each => each.thing === thing);
  assert.equal(of('lightSwitch').length, 1);
  assert.equal(of('wasteBin').length, 1);
  assert.ok(of('windowBlind').length >= 3 && of('wallSocket').length >= 3 && of('smokeDetector').length >= 1, JSON.stringify(all));
  // the switch stands beside the doorway at the height of a hand, in the wall to the corridor
  const [{ x, y, z }] = of('lightSwitch');
  assert.ok(Math.abs(z - 6) < 0.2 && y > 0.9 && y < 1.3 && x > 0 && x < 8);
  // a blind covers its window
  for (const { told } of of('windowBlind'))
    assert.ok(told.wide > 1 && told.wide <= 2.05 && told.high > 1.7 && told.drawn >= 0 && told.drawn <= 0.8);
});

test('a window over the dropped ceiling of a room has no blind and no radiator in it', () => {
  const { dressed } = read({
    front: { windows: { every: 4, width: 2.6, sill: 2.7, head: 3.3 } },
    storeys: [{ height: 3.6, name: '1', rooms: { name: 'greek', use: 'classroom', ceiling: { high: 2.6 }, doors: [{ at: [0, 7.2] }] } }],
  });
  assert.ok(!dressed('greek', DRESSINGS.today).some(({ thing }) => thing === 'windowBlind' || thing === 'radiator'));
});

test('the same room is dressed the same, another otherwise', () => {
  const { dressed } = read();
  assert.deepEqual(dressed('greek', DRESSINGS.today, { seed: 3 }), dressed('greek', DRESSINGS.today, { seed: 3 }));
  assert.notDeepEqual(dressed('greek', DRESSINGS.today, { seed: 3 }), dressed('greek', DRESSINGS.today, { seed: 4 }));
});

test('a projector hangs from the actual ceiling above it, including above a gallery opening', () => {
  const mount = (upper, before = 'back', base = {}) => {
    const { dressed } = read({
        storeys: [
          { height: 3.6, rooms: { name: 'hall', doors: [{ at: [8, 12] }], lamps: null, ...base } },
          ...(upper ? [{ height: 4, rooms: upper }] : []),
        ],
      }),
      frame = { x: 8, z: 6, yaw: 0, wide: 15, deep: 11 };
    return dressed('hall', [{ thing: 'hungProjector', at: 'ceiling', before, beside: 2.5 }], { frame });
  };
  const opening = { name: 'high', over: 'hall', ceiling: { high: 3 }, lamps: null },
    gallery = { cut: 'z', at: [6], parts: [opening, { name: 'gallery', sides: { high: 'open' } }] };
  assert.equal(mount(gallery)[0].y, 6.6);
  assert.ok(Math.abs(mount(gallery, 'front')[0].y - 3.3) < 1e-6);
  assert.deepEqual(mount({ ...opening, ceiling: 'open' }), []);
  assert.deepEqual(mount(null, 'front', { ceiling: 'open' }), []);
  const [besideLight] = mount({ ...opening, lamps: { every: 6, size: 0.4 } });
  assert.equal(besideLight.y, 6.6);
  assert.ok(Math.abs(besideLight.x - 8) > 0.9);
});

test('nothing it sets goes through the ceiling, the floor, or what is there', () => {
  const { dressed } = read(),
    shelf = { x0: 0, x1: 8, z0: 0, z1: 0.6, y0: 0, y1: 2.2 }; // before the whole wall of windows
  for (const { thing, y } of dressed('greek', DRESSINGS.today)) {
    assert.ok(y >= 0 && y <= 3.6, thing);
  }
  const behind = dressed('greek', DRESSINGS.today, { taken: [shelf] }).filter(
    ({ thing, z }) => z < 0.5 && ['radiator', 'wallSocket'].includes(thing),
  );
  assert.deepEqual(behind, []);
});

test('what stands on the floor or out from the wall keeps out of a doorway', () => {
  const { dressed, building } = read();
  for (const name of ['greek', 'Z04', 'way', 'reading'])
    for (const { thing, x, y, z, told } of dressed(name, DRESSINGS.today)) {
      const { wide = 0, deep = 0 } = roomOf(THINGS[thing], told);
      if (y > 2 || deep < 0.15) continue;
      for (const door of building.doors)
        assert.ok(Math.hypot(x - door.x, z - door.z) > door.opening.wide / 2 + wide / 2 - 0.05, `${thing} in a door of ${name}`);
    }
});

test('a plate reads the number of its room: its sign, its name, or the next free one of its storey', () => {
  const { building, dressed } = read({ style: { dressing: 'today', called: { office: 'Teacher' } } }),
    byName = name => signsOf(building).get(building.rooms.find(room => room.name === name).id);
  assert.deepEqual([byName('greek'), byName('Z04'), byName('reading'), byName('way')], ['101', 'Z04', '102', undefined]);
  const plates = dressed('way', building.style.dressing === 'today' ? DRESSINGS.today : []).filter(({ thing }) => thing === 'roomSign');
  assert.deepEqual(plates.map(({ told }) => [told.name.text, told.under.text]).sort(), [['101', ''], ['102', ''], ['Z04', 'Teacher']]); // prettier-ignore
});

test('pictures hang by their middle and benches stand along the wall, none before a door', () => {
  const { dressed, building } = read(),
    all = dressed('way', [
      { thing: 'beamSeats', at: 'wall', every: 5, lies: true },
      { thing: 'framedPicture', at: 'wall', every: 4, joint: 'middle', up: 1.6 },
    ]),
    seats = all.filter(({ thing }) => thing === 'beamSeats');
  assert.ok(seats.length >= 2 && all.length > seats.length, JSON.stringify(all));
  for (const { x, y, z } of seats) {
    assert.equal(y, 0);
    assert.ok(Math.min(z - 6, 8.4 - z) > 0.3, `${z}`); // off the wall
    for (const door of building.doors) assert.ok(Math.hypot(x - door.x, z - door.z) > 0.8);
  }
});

test('a world tells its own list: torches of a castle and curtains by its windows', () => {
  const { dressed } = read(),
    way = dressed('way', DRESSINGS.old),
    room = dressed('greek', DRESSINGS.old);
  assert.ok(way.filter(({ thing }) => thing === 'wallTorch').length >= 2);
  assert.ok(room.some(({ thing }) => thing === 'wallSconce') && !room.some(({ thing }) => thing === 'lightSwitch'));
  assert.equal(dressed('greek', [{ thing: 'stool', at: 'corner', lies: true, most: 1 }]).length, 1);
  assert.throws(() => dressed('greek', [{ thing: 'stool', at: 'roof' }]), /door, window, wall, corner, ceiling/);
});

test('a house says it for all its rooms, and a room for itself', () => {
  const bare = cornersOf(read().fitted('greek')),
    all = cornersOf(read({ style: { dressing: 'today' } }).fitted('greek'));
  assert.ok(all > bare + 1000, `${bare} and ${all}`);
  for (const name of ['greek', 'way'])
    assert.ok(cornersOf(read({ style: { dressing: 'old' } }).fitted(name)) > cornersOf(read().fitted(name)) + 500);
  assert.throws(() => read({ style: { dressing: 'tomorrow' } }).fitted('greek'), /There is no dressing "tomorrow"/);
});

test('a rule for bare walls sets its thing only where nothing is for so long, and the last of them leaves no long wall bare', () => {
  const { dressed } = read(),
    sheets = [{ thing: 'wallSheet', at: 'wall', bare: 3, up: 1 }],
    bare = dressed('way', sheets),
    hung = [{ thing: 'noticeBoard', at: 'wall', every: 3, up: 0.95, told: { wide: 2 } }],
    after = dressed('way', [...hung, ...sheets]).filter(({ thing }) => thing === 'wallSheet');
  assert.ok(bare.length >= 4, `${bare.length} sheets on two walls of 16 m`);
  assert.ok(after.length < bare.length, 'none where boards hang already');
});

test('a door looks as what is behind it asks for, a corridor as `ways`, and its own look comes first', () => {
  const doors = { classroom: { peep: [0.14, 0.9, 1.4] }, ways: { panes: [1, 2] } },
    { building } = read({ style: { door: { color: 0x112233 }, doors } }),
    lookTo = name => building.doors.find(({ a, b }) => [a, b].some(id => building.rooms[id]?.name === name)).look;
  assert.deepEqual(lookTo('greek'), { color: 0x112233, ...doors.classroom });
  assert.deepEqual(lookTo('Z04'), { color: 0x112233 }, 'an office has none of its own');
  assert.deepEqual(building.doors.find(({ isOuter }) => isOuter).look, { color: 0x112233 }, 'nor has the door of the house');
});

test('by the strip of glass in a closed door one sees less than by the open door', () => {
  const doors = { classroom: { peep: [0.14, 0.9, 1.4] } },
    { building } = read({ style: { doors } }),
    sight = createRoomSight(building),
    cellOf = name => building.rooms.find(each => each.name === name).cell,
    eye = [0.8, 1.6, 7.2],
    camera = new PerspectiveCamera(60, 1.6, 0.1, 100);
  camera.position.set(...eye);
  camera.lookAt(15, 1.6, 7.1);
  camera.updateMatrixWorld();
  const matrix = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements,
    open = new Set(sight.look({ eye, matrix })),
    closed = new Set(sight.look({ eye, matrix, isClosed: () => true }));
  assert.ok(open.has(cellOf('reading')), 'by the open door, half way down the corridor');
  assert.ok(!closed.has(cellOf('reading')), 'aslant by a strip of 14 cm, nothing');
});

test('a wall indoors says how high over its floor it is, and is darker where two meet', () => {
  const { building } = read(),
    room = building.rooms.find(({ name }) => name === 'way'),
    { faces } = buildCell(
      building,
      building.cells.find(({ id }) => id === room.cell),
    ),
    up = [],
    light = new Set();
  for (let at = 0; at < faces.faces * 4; at++) {
    if (Math.abs(faces.normal[at * 4 + 1]) > 10 || !faces.kind[at * 4 + 2]) continue;
    up.push([faces.position[at * 3 + 1], (faces.kind[at * 4 + 2] / 255) * INDOOR_REACH]);
    light.add(faces.kind[at * 4 + 3]);
  }
  assert.ok(up.length > 50);
  for (const [y, told] of up) assert.ok(Math.abs(Math.max(0.02, y) - told) < 0.03, `${y} m says ${told}`);
  assert.ok(light.size >= 3 && Math.max(...light) === 255 && Math.min(...light) < 170);
});

test("a house's style colours the things of its rows too, unless a row says otherwise", () => {
  const plan = things => ({
      ...{ name: 'hall', outline: [[0, 0], [0, 8], [10, 8], [10, 0]], style: { things: { beamSeats: { shell: 0xff0000 } } } }, // prettier-ignore
      storeys: [{ height: 3.4, rooms: { name: 'hall', things, doors: [{ at: [5, 8] }] } }],
    }),
    redOf = things => {
      const building = readBuilding(plan(things)),
        [room] = building.rooms,
        { fits } = fitRoom(building, room, buildCell(building, building.cells[0]).floors.get(room.id)),
        colour = fits[0].builders.polished.build().getAttribute('color');
      return Array.from({ length: colour.count }, (_, i) => colour.getX(i) > colour.getY(i) * 3 + 0.05).filter(Boolean).length;
    };
  assert.ok(redOf([{ thing: 'beamSeats', places: [[5, 3, 0]] }]) > 100);
  assert.equal(redOf([{ thing: 'beamSeats', shell: 0x2030a0, places: [[5, 3, 0]] }]), 0);
});

test('in a hall that rises in rows what hangs on the walls climbs with its floor, and nothing stands along them', () => {
  const { dressed } = read(),
    rules = [
      { thing: 'paddedPanel', at: 'wall', every: 1.8, up: 1 },
      { thing: 'bench', at: 'wall', every: 4, lies: true },
    ],
    heights = options => dressed('reading', rules, options).filter(({ thing }) => thing === 'paddedPanel').map(({ y }) => y); // prettier-ignore
  assert.equal(new Set(heights({})).size, 1);
  const climbing = heights({ floorAt: x => x / 8 });
  assert(new Set(climbing.map(y => y.toFixed(2))).size > 4, climbing.join(' '));
  assert(Math.max(...climbing) - Math.min(...climbing) < 2.01);
});

test('in a hall that climbs through two storeys what hangs on its walls climbs past the first, on the wall above and never over a window', () => {
  const panels = upper => {
    const { dressed } = read({
      storeys: [
        { height: 3.6, rooms: { name: 'hall', doors: [{ at: [8, 12] }], lamps: null } },
        ...(upper ? [{ height: 4, rooms: upper }] : []),
      ],
    });
    return dressed('hall', [{ thing: 'paddedPanel', at: 'wall', every: 1.8, up: 1 }], { floorAt: x => x / 4 }).map(({ y }) => y);
  };
  const low = panels(null),
    high = panels({ name: 'high', over: 'hall', lamps: null }),
    { high: tall } = roomOf(THINGS.paddedPanel, {});
  assert(Math.max(...low) + tall < 3.6, low.join(' '));
  assert(high.length > low.length && Math.max(...high) + tall > 3.6 && Math.max(...high) + tall < 7.6, high.join(' '));
});

test('what stands along a wall hides nothing that hangs on it', () => {
  const { dressed } = read(),
    all = dressed('way', [
      { thing: 'noticeBoard', at: 'wall', every: 9, most: 1, up: 1, told: { wide: 1.4 } },
      { thing: 'showcase', at: 'wall', every: 9, lies: true, most: 1 },
      { thing: 'framedPicture', at: 'wall', every: 2, joint: 'middle', up: 1.6 },
    ]),
    cases = all.filter(({ thing }) => thing === 'showcase');
  assert.deepEqual([...new Set(all.map(({ thing }) => thing))], ['noticeBoard', 'showcase', 'framedPicture']);
  for (const { x, z, yaw } of cases)
    for (const each of all) if (each.thing !== 'showcase' && Math.abs(each.yaw - yaw) < 0.1 && Math.abs(each.z - z) < 1) assert(Math.abs(each.x - x) > 0.7, `${each.thing} at ${each.x}, the case at ${x}`); // prettier-ignore
});

test('whoever comes to a rail over another stands on the floor before it, once', () => {
  const standsOf = things => {
      const building = readBuilding({
          ...{ name: 'shop', outline: [[0, 0], [0, 8], [10, 8], [10, 0]] }, // prettier-ignore
          storeys: [{ height: 3.4, rooms: { name: 'shop', things, doors: [{ at: [5, 8] }] } }],
        }),
        [room] = building.rooms;
      return { floor: room.y, stands: fitRoom(building, room, buildCell(building, building.cells[0]).floors.get(room.id)).stands };
    },
    rail = { thing: 'clothesRail', wall: true, wide: 1.4, high: 1, foot: 0.1, places: [[5, 0.12, 0]] },
    low = standsOf([rail]),
    both = standsOf([rail, { ...rail, y: 1.135 }]),
    high = standsOf([{ ...rail, y: 1.135 }]);
  assert.ok(low.stands.length > 0);
  assert.equal(both.stands.length, low.stands.length);
  for (const { floor, stands } of [low, both, high])
    for (const { y } of stands) assert.ok(Math.abs(y - floor) < 0.02, `${y - floor} m over the floor`);
});
