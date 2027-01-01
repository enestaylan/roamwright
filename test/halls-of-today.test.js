/** What studios, sports halls, shops and halls of prayer are fitted with: the measures a game or a body asks for, and that nothing strays from its place. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { GATHERING } from '../geometry/props/gathering-kinds.js';
import { CORRIDOR } from '../geometry/props/corridor-kinds.js';
import { DESK_WORK } from '../geometry/props/desk-kinds.js';
import { DOORS } from '../geometry/props/door-kinds.js';
import { HALL_SHAPES } from '../geometry/props/hall-room-kinds.js';
import { LABORATORY } from '../geometry/props/lab-kinds.js';
import { PREMISES } from '../geometry/props/premises-kinds.js';
import { SICKROOM } from '../geometry/props/sickroom-kinds.js';
import { THINGS, buildThing } from '../geometry/props/thing-kinds.js';
import { TUBE } from '../geometry/props/tube-kinds.js';
import { fittingFloor, furnish } from '../geometry/rooms/furnish.js';
import { playingHall } from '../geometry/rooms/playing-hall.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { furnishRoom } from '../geometry/rooms/room-uses.js';
import { ceilingTruss } from '../geometry/props/service-parts.js';
import { ballRack } from '../geometry/props/ball-parts.js';
import { COURTS, courtLines, courtPlan } from '../geometry/props/court-lines.js';
import { rowedCarpet, speakingSteps, wallNiche } from '../geometry/props/devotion-parts.js';
import { brimBasin, drumSeat } from '../geometry/props/court-parts.js';
import { planFront } from '../geometry/premises/front-plan.js';
import { cashMachine, coolingBox, doormat, extinguisher } from '../geometry/props/doorside-parts.js';
import { displayScreen, framedPicture, plinth, spotRail, vitrine } from '../geometry/props/exhibit-parts.js';
import { GOODS, displayShelves, shelfGoods } from '../geometry/props/goods-shelves.js';
import { footTable, queueRail, sortingBins } from '../geometry/props/shop-parts.js';
import { ballHoop, courtNet, playTable, wallBars } from '../geometry/props/sport-parts.js';
import { cameraBody, draftingTable, frameEasel, softLight } from '../geometry/props/studio-parts.js';
import { changingBench, lockers, shoeRack, showerRow, tapRow } from '../geometry/props/washroom-parts.js';
import { roomOf } from '../geometry/props/spread.js';
import { benchVice, kiln, workBench } from '../geometry/props/workshop-parts.js';
import { wayBoard } from '../geometry/props/telling-parts.js';
import { turned } from '../geometry/props/turned.js';

const at = joint => new Vector3().setFromMatrixPosition(joint.at),
  near = (a, b, off = 1e-6) => Math.abs(a - b) < off,
  boundsOf = (part, told) => {
    const into = new GB(),
      joints = part(into, told),
      { position } = into.parts(false),
      low = [Infinity, Infinity, Infinity],
      high = [-Infinity, -Infinity, -Infinity];
    position.forEach((value, i) => {
      low[i % 3] = Math.min(low[i % 3], value);
      high[i % 3] = Math.max(high[i % 3], value);
    });
    return { low, high, joints, position, drawn: into.drawn };
  };

test('every court keeps its lines within its edge, and both its halves alike', () => {
  for (const name of Object.keys(COURTS)) {
    const { long, wide, paths } = courtPlan(name, Math.PI / 26), // an even number of points round a ring
      spots = paths.flatMap(({ points }) => points);
    for (const [x, z] of spots) assert.ok(Math.abs(x) <= long / 2 + 1e-6 && Math.abs(z) <= wide / 2 + 1e-6, `${name}: ${x}, ${z}`);
    const key = (x, z) => `${(x + 0).toFixed(2)},${(z + 0).toFixed(2)}`.replaceAll('-0.00', '0.00'),
      all = new Set(spots.map(([x, z]) => key(x, z)));
    for (const [x, z] of spots) assert.ok(all.has(key(-x, -z)), `${name} has no other half of ${x}, ${z}`);
  }
  assert.throws(() => courtPlan('quidditch'), /There is no court/);
});

test('the arc of a basketball court meets its straight ends, and a floor goes round the lines', () => {
  const { paths } = courtPlan('basketball'),
    arc = paths.find(({ points }) => points.length > 20 && points[0][0] < -10 && Math.abs(points[0][1]) > 6).points;
  assert.ok(Math.hypot(arc[0][0] + 11.008, arc[0][1] + 6.6) < 0.02);
  const { low, high, joints } = boundsOf(courtLines, { floor: 0xb98a58, around: 2 });
  assert.ok(near(high[0], 16) && near(low[2], -9.5));
  assert.deepEqual(
    joints.ends.map(end => at(end).x),
    [-14, 14],
  );
});

test('a ring hangs at the height of its game, clear of the wall or the post', () => {
  for (const held of ['wall', 'post']) {
    const { ring, face } = ballHoop(new GB(), { held, reach: 1.6 });
    assert.ok(near(at(ring).y, 3.05) && near(at(ring).z, 1.6 + 0.15 + 0.225) && near(at(face).z, 1.6));
  }
});

test('a net is never let into the floor, and sags by what it is told', () => {
  const { low, high, joints } = boundsOf(courtNet, { wide: 12, high: 1.07, deep: 1.1, sag: 0.15, base: 0 });
  assert.ok(low[1] > -1e-6 && high[1] < 1.14);
  assert.ok(near(at(joints.middle).y, 0.92));
  assert.ok(near(at(playTable(new GB(), {}).top).y, 0.76));
  assert.ok(boundsOf(wallBars, { bays: 4 }).high[0] < 1.83);
});

test('lockers show what is within where a door stands open', () => {
  assert.equal(lockers(new GB(), { across: 4, tiers: 3, ajar: 1 }).insides.length, 12);
  assert.equal(lockers(new GB(), { ajar: 0 }).insides.length, 0);
  assert.equal(changingBench(new GB(), { sides: 2 }).seats.length, 2);
  assert.equal(showerRow(new GB(), { showers: 3 }).places.length, 3);
});

test('whoever washes has a place before each tap, on a stool or on their feet', () => {
  const { places } = tapRow(new GB(), { taps: 5, stools: true });
  assert.equal(places.length, 5);
  assert.ok(places.every(place => near(at(place).y, 0.34) && at(place).z > 0.6));
  assert.ok(tapRow(new GB(), { up: 0.75, high: 1.2 }).places.every(place => at(place).y === 0));
  assert.equal(shoeRack(new GB(), { across: 5, down: 3, full: 0 }).places.length, 15);
});

test('goods stay on their shelf, whichever they are', () => {
  for (const goods of Object.keys(GOODS))
    for (const seed of [1, 2, 3]) {
      const { low, high } = boundsOf(shelfGoods, { goods, seed, wide: 1, deep: 0.3, high: 0.25 });
      assert.ok(
        low[0] >= -0.5 && high[0] <= 0.5 && low[1] >= 0 && high[1] <= 0.25 && low[2] > -0.151 && high[2] < 0.151,
        `${goods}: ${low} to ${high}`,
      );
    }
  assert.throws(() => shelfGoods(new GB(), { goods: 'dragons' }), /There are no goods/);
  const { boards } = displayShelves(new GB(), { sides: 2, shelves: 3, goods: null });
  assert.equal(boards.length, 6);
  assert.equal(boards.filter(board => at(board).z < 0).length, 3);
  assert.equal(queueRail(new GB(), {}).posts.length, 3);
  assert.ok(near(boundsOf(sortingBins, { colors: [1, 2, 3], each: 0.4 }).high[0], 0.588, 0.01));
});

test('a niche is hollow within its slab under each arch, and refuses one that is none', () => {
  for (const arch of ['pointed', 'round', 'flat']) {
    const { low, high, joints } = boundsOf(wallNiche, { arch, wide: 1, high: 2, up: 0.4, margin: 0.3 });
    assert.ok(near(low[1], 0) && near(high[1], 2.7) && low[2] >= 0 && high[2] < 0.46, `${arch}: ${low} to ${high}`);
    assert.ok(near(at(joints.floor).y, 0.4) && at(joints.floor).z < 0.45);
  }
  assert.throws(() => wallNiche(new GB(), { arch: 'onion' }), /A niche's arch/);
});

test("the floor of a niche lies over the carpet before it, with the carpet's stripes", () => {
  const carpet = boundsOf(rowedCarpet, {}).high[1],
    { position } = boundsOf(wallNiche, { up: 0 }),
    heights = Array.from({ length: position.length / 3 }, (_, i) => position[i * 3 + 1]).filter(y => y > 0.001 && y < 0.2);
  assert.ok(Math.min(...heights) > carpet + 0.004, `${Math.min(...heights)} over ${carpet}`);
});

test('a niche turned aslant reaches its wall on both sides and passes through it on neither', () => {
  for (const aslant of [0.33, -0.33]) {
    const { position, low, joints } = boundsOf(wallNiche, { wide: 1.3, high: 2.5, aslant }),
      facing = new Vector3(0, 0, 1).transformDirection(joints.face.at),
      atWall = Array.from({ length: position.length / 3 }, (_, i) => position.slice(i * 3, i * 3 + 3)).flatMap(([x, , z]) =>
        near(z, 0) ? [x] : [],
      );
    assert.ok(near(facing.x, Math.sin(aslant)) && near(facing.z, Math.cos(aslant)));
    assert.ok(near(low[2], 0));
    assert.ok(Math.min(...atWall) < -0.9 && Math.max(...atWall) > 0.9, `${atWall}`);
  }
});

test('a carpet has a row for each line of people, and steps go up as high as they are told', () => {
  const { joints, high } = boundsOf(rowedCarpet, { wide: 9, deep: 7.2, places: 0.6 });
  assert.equal(joints.rows.length, 6);
  assert.ok(high[1] < 0.02);
  const { stand } = speakingSteps(new GB(), { steps: 5, rise: 0.22 });
  assert.ok(near(at(stand).y, 1.1));
});

test('rows that lie aslant keep within the edges of their carpet and face one way', () => {
  const aslant = 0.33,
    { joints, low, high } = boundsOf(rowedCarpet, { wide: 14, deep: 20, aslant, places: 0.6, border: 0.2 });
  assert.ok(near(low[0], -7) && near(high[0], 7) && near(low[2], -10) && near(high[2], 10), `${low} to ${high}`);
  assert.ok(joints.rows.length > 17);
  for (const row of joints.rows) {
    const { x, z } = at(row),
      [ahead, along] = [new Vector3(0, 0, 1).transformDirection(row.at), new Vector3(1, 0, 0).transformDirection(row.at)];
    assert.ok(near(ahead.x, -Math.sin(aslant)) && near(ahead.z, -Math.cos(aslant)));
    for (const way of [-0.5, 0.5]) {
      const [ex, ez] = [x + along.x * row.wide * way, z + along.z * row.wide * way];
      assert.ok(Math.abs(ex) < 7 + 1e-6 && Math.abs(ez) < 10 + 1e-6, `${ex}, ${ez}`);
    }
  }
});

test('what is shown stands on its plinth, hangs on its screen and is lit from its rail', () => {
  const { top } = plinth(new GB(), { wide: 0.5, high: 1.1 }),
    { inside, shelves } = vitrine(new GB(), { at: top.at, fits: top, shelves: 2 });
  assert.ok(near(at(inside).y, 1.1) && shelves.length === 2 && inside.wide < 0.5);
  const { faces, backs } = displayScreen(new GB(), { leaves: 5 });
  assert.ok(faces.length === 5 && backs.length === 5);
  assert.ok(near(at(framedPicture(new GB(), { thick: 0.04 }).face).z, 0.04));
  assert.ok(spotRail(new GB(), { wide: 3, every: 0.5 }).lamps.every(lamp => at(lamp).y < -0.1 && at(lamp).z > 0));
});

test('picture wires reach a rail above the sheet without shifting the picture', () => {
  const bare = boundsOf(framedPicture, { high: 1, broad: 0 }),
    wired = boundsOf(framedPicture, { high: 1, broad: 0, wireDrop: 0.7 });
  assert.ok(near(bare.high[1], 0.5));
  assert.ok(near(wired.high[1], 1.2, 0.02) && near(wired.low[1], bare.low[1]));
  assert.deepEqual(at(wired.joints.face), at(bare.joints.face));
});

test('a fitting lights the room at its turned lamp joints only when asked', () => {
  const room = startRoom('workroom', { x: 2, z: -3 }),
    rail = { x: 1, y: 3, z: 1, yaw: Math.PI / 2, wide: 4, every: 1 };
  furnish(room, 'spotRail', rail);
  assert.equal(room.lamps.length, 0);
  const {
    rail: { lamps },
  } = furnish(room, 'spotRail', { ...rail, bakedLight: { power: 2, range: 9, colour: 0xff0000 } });
  assert.equal(room.lamps.length, 4);
  for (const [i, lamp] of room.lamps.entries()) {
    assert.deepEqual([lamp.x, lamp.y, lamp.z], at(lamps[i]).toArray());
    assert.ok(lamp.x > 3 && lamp.y < 3 && near(lamp.z, -0.5 - i));
    assert.deepEqual([lamp.power, lamp.range, lamp.r, lamp.g, lamp.b], [2, 9, 1, 0, 0]);
  }
  const { lamp } = furnish(room, 'softLight', { x: -2, bakedLight: { joint: 'light', down: 0 } });
  assert.equal(room.lamps.length, 5);
  const last = room.lamps.at(-1);
  assert.equal(last.down, 0);
  assert.deepEqual([last.x, last.y, last.z], at(lamp.light).toArray());
});

test('a tilted board turns its face to whoever draws, and an easel holds a canvas before its mast', () => {
  const { board } = draftingTable(new GB(), { tilt: 0.5 }),
    up = new Vector3(0, 1, 0).transformDirection(board.at);
  assert.ok(near(up.z, Math.sin(0.5), 1e-6) && near(up.y, Math.cos(0.5), 1e-6));
  assert.ok(near(at(frameEasel(new GB(), {}).ledge).y, 0.62, 0.08));
  assert.ok(at(softLight(new GB(), { aim: -0.6 }).light).y < 2, 'a lamp turned down shines from under its middle');
});

test('a vice stands on the edge of its bench, and a kiln opens either way', () => {
  const { edge, top } = workBench(new GB(), { high: 0.9 });
  assert.ok(near(at(top).y, 0.9) && near(at(edge).y, 0.9));
  assert.ok(near(at(benchVice(new GB(), { at: edge.at }).jaws).x, at(edge).x));
  for (const round of [false, true]) {
    const shut = boundsOf(kiln, { round }).high,
      open = boundsOf(kiln, { round, open: 1.3 }).high;
    assert.ok(round ? open[1] > shut[1] + 0.5 : open[2] > shut[2] + 0.5);
  }
});

test('a pipe goes the way it is told, and what lies or hangs by a door keeps to its place', () => {
  assert.ok(boundsOf(coolingBox, { way: 'up', pipe: 3 }).high[1] > 3);
  assert.ok(boundsOf(coolingBox, { way: 'down', pipe: 3 }).low[1] < -2.7);
  assert.throws(() => coolingBox(new GB(), { way: 'inwards' }), /A pipe goes/);
  assert.ok(boundsOf(doormat, {}).high[1] < 0.02);
  assert.ok(boundsOf(extinguisher, {}).low[2] >= -1e-6);
  const { low, high } = boundsOf(cashMachine, { up: 0.7, high: 1, signHigh: 0.3, out: 0.05, shelf: 0.2 });
  assert.ok(low[2] >= -1e-3 && low[1] > 0.6 && high[1] < 2.1 && high[2] > 0.24 && high[2] < 0.3, `${low} to ${high}`);
});

test('a turned piece stands where it is told', () => {
  const into = new GB();
  turned(
    into,
    [
      [0.1, 0],
      [0.1, 1],
    ],
    { sides: 8, at: [2, 1, -3] },
    [1, 1, 1],
  );
  const { position } = into.parts(false);
  assert.ok(
    position.every((value, i) =>
      i % 3 === 0 ? value > 1.89 && value < 2.11 : i % 3 === 1 ? value >= 1 && value <= 2 : value > -3.11 && value < -2.89,
    ),
  );
});

test('a hall to play in hangs its rings where the game has them, and seats who look on so that they see the court', () => {
  const room = startRoom('sports', { x: 50, z: 20 }),
    { rings, seats, heightAt, long } = playingHall(room, { games: ['basketball', 'volleyball'], net: {}, stand: { rows: 4 }, bars: 6 });
  assert.equal(long, 32);
  assert.deepEqual(
    rings.map(ring => +(ring.x - 50).toFixed(3)),
    [-12.425, 12.425],
  );
  assert.ok(seats.length > 100);
  for (const { x, y, z, yaw } of seats) assert.ok(z < -9.5 && near(y, heightAt(x, z), 1e-6) && near(yaw, 0) && y >= 0.4);
  const ring = playingHall(startRoom('ring', { x: 0, z: 0 }), {
    games: [{ long: 12, wide: 12, lines: [{ ring: [0, 0], radius: 4 }] }],
    hoops: null,
  });
  assert.ok(ring.rings.length === 0 && ring.seats.length === 0 && ring.heightAt(0, 0) === 0);
});

test('each of these things furnishes a room, with whatever it bears', () => {
  for (const name of Object.keys(GATHERING)) {
    const room = startRoom(name, { x: 0, z: 0 });
    assert.doesNotThrow(() => furnish(room, name), name);
    assert.ok(
      Object.values(room.B).some(builder => builder?.drawn),
      `${name} is drawn`,
    );
  }
});

test('a larger studio, shop or gym holds more, and whoever draws there has a stool and looks to the wall', () => {
  for (const [use, thing] of [
    ['drawingStudio', 'drawingPlace'],
    ['gym', 'pressBench'],
    ['shop', 'displayShelves'],
    ['cafe', 'footTable'],
  ]) {
    const [small, large] = [use === 'gym' ? [8, 6] : [6, 5], [14, 9]].map(
        ([wide, deep]) => furnishRoom(startRoom(use, { x: 0, z: 0 }), use, { wide, deep, doors: [[0, deep / 2]] }).placed,
      ),
      count = placed => placed.filter(each => each.thing === thing).length;
    assert.ok(count(small) >= 2 && count(large) >= 2 * count(small), `${use}: ${count(small)}, ${count(large)}`);
    if (use === 'drawingStudio') {
      // a stool here and there is gone
      const stools = large.filter(each => each.thing === 'highStool').length;
      assert.ok(stools <= count(large) && stools >= 0.75 * count(large), `${stools} stools at ${count(large)} tables`);
      assert.ok(large.filter(each => each.thing === 'highStool').every(({ yaw }) => Math.cos(yaw) < -0.85));
    }
  }
});

const { exitSign, wallPegs } = THINGS,
  TODAY = {
    ...GATHERING,
    ...DESK_WORK,
    ...TUBE,
    ...DOORS,
    ...CORRIDOR,
    ...LABORATORY,
    ...SICKROOM,
    ...HALL_SHAPES,
    ...PREMISES,
    exitSign,
    wallPegs,
  };

test('each thing of today, for an office, a kitchen, a studio, a hall or a shop, stands on the floor it says it takes, so that none reaches through its wall nor hangs before it', () => {
  const halls = [
    'lectureRows',
    'auditorium',
    'openStand',
    'grandstand',
    'courtLines',
    'galleryEdge',
    'bedCurtain',
    'armGate',
    'waterRun', // laid out by their own planners, or along a line they are told
    'forkedLamp',
  ]; // leans out over heads: it says the floor of its foot
  for (const [thing, told] of [
    ...Object.keys(TODAY).map(each => [each, {}]),
    ['lockers', { across: 3, each: 0.5 }],
    ['doorCurtain', { wide: 0.74, long: 4.92 }],
    ['spotRail', { wide: 10, every: 2.5, drop: 0.24, long: 0.25 }],
    ['standingBanner', { pole: { high: 2.45, yard: 0.44 } }],
    ['rug', { wide: 4.7, deep: 2.7 }],
    ['microphone', { high: 1.74, reach: 0.69, foot: 0.33 }],
    ['equipmentRack', { wide: 0.61, deep: 0.72, high: 1.98 }],
    ['lockers', { across: 12, tiers: 2, ajar: 1 }],
    ['lockers', { across: 12, tiers: 2, ajar: 0 }],
    ['rollScreen', { wide: 4.8, high: 2.7, off: 0.23 }],
    ['bookcase', { case: { wide: 1.37, high: 2.28 } }],
    ['wallGlobe', {}],
    ['roomSign', { plate: { wide: 0.58, high: 0.16 } }],
    ['wallHoop', { reach: 3, bays: 4 }],
    ['wallBanner', { wide: 1.38, long: 2.09 }],
    ['stackMachine', { arms: 'legs', lean: 0.56 }],
    ['pressBench', { forks: 0 }],
    ['cupboard', { wide: 1.6 }],
    ['coatRail', { wide: 1.2 }],
    ['wallNiche', { aslant: 0.3316, wide: 1.3, high: 2.5 }],
    ['lockers', { across: 7, each: 0.4, ajar: 0.4, foot: 0, seed: 19 }],
    ['showerRow', { showers: 2 }],
    ['framedPicture', { wide: 1.4 }],
    ['queueRail', { line: [[-2, -1], [-2, 1], [2, 1]] }], // prettier-ignore
    ['displayScreen', { leaves: 1 }],
    ['swivelChair', { wide: 0.7 }],
    ['paddedChair', { wide: 0.6, deep: 0.55 }],
    ['washbasins', { basins: 1, each: 0.6 }],
    ['closet', { wide: 0.5, deep: 0.7 }],
    ['squatCloset', { wide: 0.5, deep: 0.7 }],
    ['cubicles', { across: 1, ajar: 1 }],
    ['cubicles', { across: 4, ajar: 0, deep: 1.2 }],
    ['towelBox', { wide: 0.4, deep: 0.2 }],
    ['plainCounter', { wide: 3, deep: 0.6 }],
    ['refrigerator', { wide: 1.5, doors: 2 }],
  ]) {
    if (halls.includes(thing)) continue;
    const room = startRoom('floor', { x: 0, z: 0 }),
      { wide, deep, back = deep / 2 } = roomOf(THINGS[thing], told);
    furnish(room, thing, told);
    const [[left, right], [behind, before]] = extentOf(room);
    assert.ok(Math.max(-left, right) < wide / 2 + 0.03, `${thing} is ${right - left} wide and says ${wide}`);
    assert.ok(
      -behind < back + 0.03 && before < deep - back + 0.03,
      `${thing} reaches from ${behind} to ${before} and says ${-back}, ${deep - back}`,
    );
    if (back === 0) assert.ok(before > deep - 0.16, `${thing} is ${before} deep and says ${deep}`);
  }
});

test('what hangs in a furnished room lies on its wall', () => {
  const { placed } = furnishRoom(startRoom('hung', { x: 0, z: 0 }), 'gallery', { wide: 8, deep: 6 }),
    hung = placed.filter(each => each.thing === 'framedPicture');
  assert.ok(hung.length >= 8, `${hung.length} pictures`);
  for (const { x, z } of hung) assert.ok(Math.abs(Math.abs(x) - 4) < 0.01 || Math.abs(Math.abs(z) - 3) < 0.01, `${x}, ${z}`);
});

// From where to where all that stands in a room reaches, along x and along z.
function extentOf({ B }) {
  const reach = [
    [Infinity, -Infinity],
    [Infinity, -Infinity],
  ];
  for (const stuff of Object.values(B)) {
    if (!stuff?.count) continue;
    const { array } = stuff.build().attributes.position;
    for (let i = 0; i < array.length; i += 3)
      for (const [axis, at] of [array[i], array[i + 2]].entries())
        reach[axis] = [Math.min(reach[axis][0], at), Math.max(reach[axis][1], at)];
  }
  return reach;
}

test('a line at a wall: what stands next to a thing has its back level with it, however far each reaches out', () => {
  const { placed } = furnishRoom(startRoom('line', { x: 0, z: 0 }), 'kitchen', { wide: 9, deep: 7 }),
    [stove, table] = ['busyStove', 'steelTable'].map(name => placed.find(each => each.thing === name)),
    backOf = ({ thing, z }, told) => z - (roomOf(THINGS[thing], told).back ?? roomOf(THINGS[thing], told).deep / 2);
  assert.ok(Math.abs(backOf(stove, { wide: 2.4 }) - backOf(table)) < 0.001 && table.x > stove.x);
});

test('a name on a wall reads what it is told, by a word of its own or of its letters', () => {
  const widthOf = told => {
    const room = startRoom('name', { x: 0, z: 0 });
    furnish(room, 'wallName', told);
    const [[left, right]] = extentOf(room);
    return right - left;
  };
  const [short, long] = [widthOf({ text: 'EA', high: 0.7 }), widthOf({ text: 'SPOR SALONU', high: 0.7 })];
  assert.ok(long > short * 3, `${short} and ${long} m`);
  assert.ok(Math.abs(widthOf({ letters: { text: 'EA', high: 0.7 } }) - short) < 1e-6);
});

test('a rectangular pedestal table takes the depth of its setting and defaults to a square', () => {
  for (const [options, depth] of [
    [{ deep: 0.68 }, 0.68],
    [{}, 0.92],
  ]) {
    const { low, high } = boundsOf(footTable, { wide: 0.92, round: false, ...options });
    assert.ok(near(high[0] - low[0], 0.92));
    assert.ok(near(high[2] - low[2], depth));
  }
});

test('a movable notice stands on its foot, and a wall plate has none', () => {
  const sign = { posts: 1, wide: 0.36, deep: 0.32, high: 1.1, each: 0.37, rows: ['P'], barred: true },
    { low, high } = boundsOf(wayBoard, sign);
  assert.ok(near(low[1], 0) && near(high[1], sign.high));
  assert.ok(near(low[2], -0.16) && near(high[2], 0.16));
  assert.equal(THINGS.wayBoard.takesRoom(sign).deep, sign.deep);
  const striped = boundsOf(wayBoard, { ...sign, sleeve: [0xff4400, 0xffffff, 0xff4400] });
  assert.ok(near(striped.low[2], low[2]) && near(striped.high[2], high[2]));
  assert.ok(striped.position.length > boundsOf(wayBoard, sign).position.length);
  assert.ok(boundsOf(wayBoard, { ...sign, posts: 0 }).low[2] > -0.001);
  const count = barred => {
    const into = new GB();
    wayBoard(into, { ...sign, barred });
    return into.count;
  };
  assert.ok(count(true) > count(false));
});

test('what tells and airs a house: a clock at its hour, points as they stand, a pipe out to its gutter, as many fans as told', () => {
  const extent = (thing, told) => {
    const room = startRoom(thing, { x: 0, z: 0 });
    furnish(room, thing, told);
    return { reach: extentOf(room), count: Object.values(room.B).reduce((sum, stuff) => sum + (stuff?.count ?? 0), 0) };
  };
  assert.notDeepEqual(extent('pointsBoard', { home: 1, away: 1 }), extent('pointsBoard', { home: 88, away: 1 }));
  assert.ok(extent('drainpipe', { high: 8, reach: 0.9 }).reach[1][1] > 0.9, 'its head is under the eave');
  assert.ok(extent('drainpipe', { high: 8 }).reach[1][1] < 0.35);
  assert.ok(extent('roofUnit', { fans: 3 }).count > extent('roofUnit', { fans: 1 }).count);
  assert.ok(extent('wayBoard', { posts: 0, rows: ['EXIT >'] }).count < extent('wayBoard', { rows: ['EXIT >', '< HALL'] }).count);
  assert.ok(extent('ballRack', { across: 8 }).reach[0][1] > extent('ballRack', { across: 4 }).reach[0][1] * 1.7);
});

test('the stones of a court: a round seat, and water level with its rim', () => {
  for (const told of [{}, { wide: 0.9, high: 0.4, waist: 0.8, of: 'polished' }, { wide: 0.3, high: 0.7, of: 'wood' }]) {
    const { low, high, joints } = boundsOf(drumSeat, told),
      { wide = 0.45, high: tall = 0.45 } = told;
    assert.ok(low[1] >= -1e-6 && near(high[1], tall, 0.01) && near(high[0] - low[0], wide, 0.02));
    assert.ok(near(at(joints.top).y, tall));
  }
  for (const told of [
    { wide: 1.5, deep: 8 },
    { wide: 0.8, high: 0.9 },
    { wide: 3, high: 0.2, rim: 0.4 },
  ]) {
    const { low, high, joints } = boundsOf(brimBasin, told),
      { wide, deep = wide, high: tall = 0.4 } = told;
    assert.ok(near(high[1], tall, 0.01) && near(high[0] - low[0], wide, 0.01) && near(high[2] - low[2], deep, 0.01));
    assert.ok(at(joints.water).y < tall && at(joints.water).y > tall - 0.03);
  }
});

test('a window over two storeys may not end above its wall', () => {
  const plan = head => () =>
    planFront(
      { windows: { every: 4, width: 0.4, sill: 0.7, head, span: 2 }, storeys: [undefined, null] },
      { length: 12, levels: [0, 4.2, 8] },
    );
  assert.throws(plan(7), /over its wall/);
  for (const { v1 } of plan(2.9)()) assert.ok(Math.abs(v1 - 7.1) < 1e-9);
});

test('a fire point leaves space for its hose, glass, latch and sign at every distance', () => {
  for (const detail of [0, 1, 2]) {
    for (const words of [
      {},
      { cabinet: true },
      { cabinet: true, up: 0, thick: 0.1, high: 0.32, sign: 0 },
      { cabinet: true, up: 1, high: 1.2, thick: 0.3 },
    ]) {
      const { wide, deep, high } = roomOf(THINGS.extinguisher, words);
      const bounds = boundsOf(extinguisher, { ...words, detail });
      for (const [i, limit] of [wide / 2, high, deep].entries()) {
        assert.ok(
          bounds.low[i] >= (i === 0 ? -limit : 0) - 1e-5 && bounds.high[i] <= limit + 1e-5,
          JSON.stringify({ words, detail, i, limit, low: bounds.low, high: bounds.high }),
        );
      }
      if (words.cabinet) {
        const into = { clear: new GB(), cloth: new GB(), metal: new GB() };
        extinguisher(into, { ...words, detail });
        assert.ok(into.clear.drawn > 0);
        const glass = into.clear.parts(false).position.filter((_, i) => i % 3 === 2);
        assert.ok(Math.min(...glass) > (words.thick ?? 0.16) + 0.03);
      }
    }
  }
  assert.equal(roomOf(THINGS.paddedBench).high, 0.85);
  assert.equal(roomOf(THINGS.paddedBench, { back: 0 }).high, 0.45);
});

test('the ceiling lattice hangs inside its span with attachment points at the ends and underneath', () => {
  for (const options of [{}, { long: 22, wide: 1.2, bays: 14, detail: 1 }, { long: 3, wide: 0.16, bays: 12, of: 'wood', detail: 2 }]) {
    const { long = 6, wide = 0.4 } = options,
      { low, high, joints } = boundsOf(ceilingTruss, options);
    assert.ok(low.every((v, i) => near(v, [-long / 2, -wide, -wide / 2][i])));
    assert.ok(high.every((v, i) => near(v, [long / 2, 0, wide / 2][i])));
    assert.deepEqual(
      joints.ends.map(end => at(end).toArray()),
      [
        [-long / 2, -wide / 2, 0],
        [long / 2, -wide / 2, 0],
      ],
    );
    assert.deepEqual(at(joints.under).toArray(), [0, -wide, 0]);
    assert.deepEqual(at(buildThing(new GB(), 'ceilingTruss', options).frame.under).toArray(), [0, -wide, 0]);
  }
});

test('a painted run-off surrounds the playing surface once and can leave the floor of the room showing', () => {
  for (const floor of [null, 0xff0000]) {
    const into = new GB();
    courtLines(into, { court: { long: 8, wide: 4 }, around: 1, runoff: 0x0000ff, floor, over: 0.02 });
    const { position, color, index } = into.parts(false);
    let border = 0,
      middle = 0;
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = Array.from(index.slice(i, i + 3), j => new Vector3().fromArray(position, 3 * j));
      if (!near(a.y, 0.01)) continue;
      const area = b.sub(a).cross(c.sub(a)).y / 2;
      assert.ok(area > 0);
      if (color[index[i] * 3 + 2] === 1) border += area;
      else middle += area;
    }
    assert.equal(border, 10 * 6 - 8 * 4);
    assert.equal(middle, floor ? 8 * 4 : 0);
  }
});

test('a caged rack keeps the retaining bars outside the balls and within its footprint', () => {
  const options = { caged: true, full: 1, ball: 0.21, across: 4, down: 2 },
    { low, high, drawn } = boundsOf(ballRack, options),
    { deep } = roomOf(THINGS.ballRack, options);
  assert.ok(drawn > boundsOf(ballRack, { ...options, caged: false }).drawn);
  for (const edge of [-low[2], high[2]]) assert.ok(edge > options.ball / 2 && edge <= deep / 2 + 1e-6);
});

test('camera lenses stay on the tripod axis and their shoes on top at each distance', () => {
  for (const detail of [0, 1, 2]) {
    for (const [bodyWidth, length, finder, grip] of [
      [0.08, 0.05, false, false],
      [0.16, 0.2, true, true],
      [0.14, 0.46, true, false],
    ]) {
      const options = { bodyWidth, length, finder, grip, detail };
      const { low, high, joints } = boundsOf(cameraBody, options);
      assert.ok(near(at(joints.shoe).y, high[1]) && near(high[2], bodyWidth * 0.62 + length));
      assert.ok(at(joints.lens).z < high[2] && at(joints.lens).z > high[2] - length * 0.2);
      assert.ok(grip ? low[1] < 0 : near(low[1], 0));
      const { camera, legs } = buildThing(new GB(), 'studioCamera', { ...options, high: 1.45 });
      assert.ok(near(at(legs.top).y, 1.45));
      assert.ok(at(camera.lens).distanceTo(at(joints.lens).add(at(legs.top))) < 1e-6);
    }
  }
});

test('a soft box hangs from its fixing and a tube stands upright on its feet', () => {
  for (const detail of [0, 1, 2]) {
    const hung = boundsOf(softLight, { hung: true, high: 0.55, aim: -0.7, detail }),
      tube = boundsOf(softLight, { tube: 0.05, tall: 1.4, high: 1.5, aim: 0, deep: 0.17, foot: 0.26, detail });
    assert.ok(near(hung.high[1], 0) && hung.low[1] > -1.3 && at(hung.joints.light).y < -0.55);
    assert.ok(near(tube.low[1], 0, 0.015) && near(tube.high[1], 2.225));
    assert.ok(near(at(tube.joints.light).z, 0.17) && near(at(tube.joints.light).y, 1.5));
  }
});

test('a wall fitting leaves space from its back to its front, even when turned', () => {
  const floor = fittingFloor(THINGS.lockers, { x: 3, z: 4, yaw: Math.PI / 2, ajar: 0, across: 4, each: 0.4, deep: 0.48 }, 0.6);
  assert.deepEqual(
    floor.map(corner => corner.map(value => Math.round(value * 100))),
    [
      [300, 480],
      [410, 480],
      [410, 320],
      [300, 320],
    ],
  );
});
