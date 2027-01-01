// Whoever walks gets on: a line that leads through a counter is left before it and taken up again behind it, and in a full house nobody marches where they stand.
import assert from 'node:assert/strict';
import test from 'node:test';
import { HOUSES_READ } from '../examples/bilkent/life/staff.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { createPrismField } from '../motion/solids/prism-field.js';
import { createAtDoors } from '../motion/towns/at-doors.js';
import { corridorStops } from '../motion/towns/corridor-stops.js';
import { createFootSteps } from '../motion/towns/foot-steps.js';
import { createFootLayer } from '../motion/towns/foot-net.js';
import { wayRound } from '../motion/towns/go-round.js';
import { isOpenBetween, walkedTo } from '../motion/towns/open-between.js';
import { peopleIndoors } from '../motion/towns/people-indoors.js';
import { createPlacePeople } from '../motion/towns/place-people.js';
import { spaceStays } from '../motion/towns/standing-room.js';

const HIP = 0.16, // metres round a walker that stay free of a counter
  way = { x: [0, 10], y: [0, 0], z: [0, 0], at: [0, 10] },
  counter = createPrismField([{ points: [[4, -1], [4, 1.5], [5, 1.5], [5, -1]], y0: 0, y1: 1.1 }]), // prettier-ignore
  isClear = (x, z) => counter.clear(x, z, 0, HIP);

test('the way round a counter goes by its nearer end and back to the line, and there is none through a wall', () => {
  const { gone, points } = wayRound({ way, gone: 3.7, x: 3.7, z: 0, isClear });
  assert.ok(gone > 5 && gone < 6.5, `${gone}`);
  assert.deepEqual(points.at(-1), [gone, 0]);
  assert.ok(points.every(([x, z]) => isClear(x, z)) && points.some(([, z]) => z < -1) && !points.some(([, z]) => z > 1.5));
  assert.equal(wayRound({ way, gone: 3.7, x: 3.7, z: 0, isClear: x => x < 4 }), null);
});

test('nobody is led round over the edge of a floor, and who stands beside a flight of steps is led to its foot', () => {
  // the near end of the counter lies over a drop, the far one on the floor
  const { points } = wayRound({ way, gone: 3.7, x: 3.7, z: 0, isClear, heightAt: (x, z) => (z < -0.6 ? -2 : 0) });
  assert.ok(points.some(([, z]) => z > 1.5) && points.every(([, z]) => z > -0.6));
  // steps climb along the line from x 4 between two cheeks: their line is free, but a cheek stands before who came past it
  const cheeks = createPrismField([-0.6, 0.6].map(z => ({ points: [[4, z - 0.05], [4, z + 0.05], [8, z + 0.05], [8, z - 0.05]], y0: 0, y1: 2 }))), // prettier-ignore
    heightAt = (x, z) => (x > 4 && Math.abs(z) < 0.6 ? Math.ceil((x - 4) / 0.3) * 0.16 : 0),
    beside = { way, gone: 5, x: 5, z: 0.9, heightAt, isClear: (x, z) => cheeks.clear(x, z, heightAt(x, z), HIP) },
    back = wayRound(beside);
  assert.ok(
    back.points.some(([x]) => x < 4),
    'round the foot of the cheek',
  );
  assert.deepEqual(back.points.at(-1), [back.gone, 0]);
  assert.equal(wayRound({ ...beside, z: 0.2 }), null, 'with nothing between them and their line');
});

test('whoever is set down high up a flight of steps stands there, however low they were before', () => {
  const flight = createPrismField(Array.from({ length: 12 }, (_, i) => ({ points: [[i * 0.3, -1], [i * 0.3, 1], [3.6, 1], [3.6, -1]], y0: i * 0.17, y1: (i + 1) * 0.17 }))), // prettier-ignore
    heightAt = x => (x < 0 || x > 3.6 ? 0 : (Math.floor(x / 0.3) + 1) * 0.17),
    figure = { ax: -4, az: 0, ground: 0, out: 1, speed: 0, yaw: 0, ph: 1, n: 0 },
    steps = createFootSteps({ heightAt, figures: [figure], obstacles: flight });
  steps.putAlong({ way, gone: 2, slowed: 1, dodge: 0 }, figure);
  assert.ok(Math.hypot(figure.ax - 2, figure.az) < 0.05, `they are at ${figure.ax}`);
  assert.equal(figure.ground, heightAt(2));
});

test('only who stands in a doorway is on the floor behind it', () => {
  const { onSill } = createAtDoors({ figures: [], heightAt: x => (x > 2 ? 1.5 : 0) }),
    door = { told: { x: 0, z: 0, yaw: 0 } },
    within = { ax: 0.4, az: 0.1, ground: 1 },
    along = { ax: 2.4, az: 0.1, ground: 1.5 };
  onSill(within, door);
  onSill(along, door);
  assert.deepEqual([within.ground, along.ground], [0, 1.5]);
});

test('who is shut in looks for a way round twice a second, not in every step', () => {
  const shut = [[-0.3, -9, -0.2, 9], [0.3, -9, 0.4, 9], [-0.3, -0.4, 0.4, -0.3], [-0.3, 0.3, 0.4, 0.4]], // prettier-ignore
    cage = createPrismField(shut.map(([x0, z0, x1, z1]) => ({ points: [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], y0: 0, y1: 2 }))), // prettier-ignore
    figure = { ax: 0, az: 0, ground: 0, out: 1, speed: 0, yaw: 0, ph: 1, n: 0 },
    walker = { way, gone: 0, slowed: 1, dodge: 0, party: { members: [figure] } };
  let asked = 0;
  const obstacles = { ...cage, clear: (...at) => (asked++, cage.clear(...at)) },
    steps = createFootSteps({ heightAt: () => 0, figures: [figure], obstacles });
  let looks = 0;
  for (let i = 0; i < 150; i++) {
    const before = asked;
    steps.begin();
    steps.go(walker, figure, 1.2, 1 / 60);
    if (asked - before > 12) looks++;
  }
  assert.ok(looks > 0 && looks < 6, `${looks} looks in two and a half seconds`);
});

test('a walker held by a counter goes round it, and their legs move as far as they do', () => {
  const figure = { ax: 0, az: 0, ground: 0, out: 1, speed: 0, yaw: 0, ph: 1, n: 0 },
    walker = { way, gone: 0, slowed: 1, dodge: 0, party: { members: [figure] } },
    steps = createFootSteps({ heightAt: () => 0, figures: [figure], obstacles: counter });
  let held = 0;
  for (let i = 0; i < 200 && walker.gone < 9; i++) {
    const { ax, az } = figure;
    steps.begin();
    steps.go(walker, figure, 1.2, 0.1);
    if (Math.hypot(figure.ax - ax, figure.az - az) < 0.02 && figure.speed > 0.5) held++;
  }
  assert.ok(figure.ax > 8, `they came to ${figure.ax}`);
  assert.ok(held < 5, `${held} tenths of a second on the spot`);
});

test('in the library and the bookshop everybody who walks gets on', () => {
  for (const name of ['library-a', 'bookshop']) {
    const { rows, plan } = HOUSES_READ.find(house => house.name === name);
    for (const storey of peopleIndoors(readBuilding(plan), rows, { seed: 7 })) {
      const people = createPlacePeople({ ...storey, hour: 12.2 }),
        still = people.figures.map(() => 0);
      for (let i = 0; i < 150; i++) {
        const was = people.figures.map(({ ax, az }) => [ax, az]);
        people.update(0.1, 12.2);
        for (const [n, { ax, az, out, speed }] of people.figures.entries())
          still[n] = out === 1 && speed > 0.3 && Math.hypot(ax - was[n][0], az - was[n][1]) < 0.01 ? still[n] + 1 : 0;
        assert.ok(Math.max(0, ...still) < 15, `${name}: somebody walks on the spot`);
      }
    }
  }
});

test('who is held by a small thing beside the large ones still comes to their place', () => {
  // a post's rail across the way, 0.6 m deep, which only the layer of small things knows
  const clear = at => {
      if (Math.abs(at.x) < 2 && at.z > 1 && at.z < 1.6) at.z = 1;
    },
    figure = { ax: 0, az: 0, ground: 0, yaw: 0, out: 1, travel: 0, ph: 0 },
    steps = createFootSteps({ heightAt: () => 0, figures: [figure], obstacles: { clear: () => true, push: () => false }, clear });
  let isThere = false;
  for (let i = 0; i < 60 * 12 && !isThere; i++) {
    steps.begin();
    isThere = steps.creep(figure, 0, 3, 1 / 60);
  }
  assert.ok(isThere, `held at ${figure.az.toFixed(2)} m of 3`);
});

// A net 2 cm thick, hung across a hall from wall to wall.
const net = createPrismField([{ points: [[2, -9], [2, 9], [2.02, 9], [2.02, -9]], y0: 0, y1: 2.2 }]), // prettier-ignore
  standing = extra => ({ ax: 1.6, az: 0, ground: 0, yaw: Math.PI / 2, out: 1, speed: 0, ph: 0, n: 0, ...extra });

test('nobody comes through a net on foot, whatever the rate of frames, nor by a push aside or once they lose patience', () => {
  for (const dt of [1 / 60, 1 / 30, 0.1, 0.25]) {
    const line = { x: [0, 10], y: [0, 0], z: [0, 0], at: [0, 10] },
      walks = standing(),
      creeps = standing({ n: 1, az: 1.5 }),
      by = standing({ n: 2, ax: 1.7, az: 0.1, speed: 0 }),
      walker = { way: line, gone: 1.6, slowed: 1, dodge: 0, party: { members: [walks] } },
      steps = createFootSteps({ heightAt: () => 0, figures: [walks, creeps, by], obstacles: net });
    for (let i = 0; i < 40 / dt; i++) {
      steps.begin();
      steps.go(walker, walks, 2.2, dt);
      steps.creep(creeps, 4, 1.5, dt);
      assert.ok(
        walks.ax < 2 && creeps.ax < 2,
        `${dt} s a frame: at ${walks.ax.toFixed(2)} and ${creeps.ax.toFixed(2)} after ${(i * dt).toFixed(1)} s`,
      );
    }
    assert.ok(walks.isBarred && creeps.isBarred, 'whoever is held for good is told of');
  }
});

test('out of doors nobody is pushed through a rail of small round things, however long the frame', () => {
  const posts = Array.from({ length: 41 }, (_, i) => ({ x: 2, z: (i - 20) * 0.1, r: 0.16 })),
    { clear } = createFootLayer({ heightAt: () => 0, blocks: posts }),
    figure = standing(),
    walker = { way: { x: [0, 10], y: [0, 0], z: [0, 0], at: [0, 10] }, gone: 1.6, slowed: 1, dodge: 0, party: { members: [figure] } },
    steps = createFootSteps({ heightAt: () => 0, figures: [figure], clear });
  for (let i = 0; i < 6; i++) {
    steps.begin();
    steps.go(walker, figure, 2.2, 0.25);
    assert.ok(figure.ax < 2, `at ${figure.ax.toFixed(2)}`);
  }
});

test('a detour checks between neighbouring points and across its last short step', () => {
  for (const gone of [1.71, 2.05]) {
    const rail = (u, z) => Math.abs(u - 2) >= 0.07 || Math.abs(z) > 1,
      round = wayRound({ way, gone, x: 1.92, z: 0, isClear: rail });
    assert.ok(
      round?.points.some(([, z]) => Math.abs(z) > 1),
      'walk around an end',
    );
    assert.equal(wayRound({ way, gone, x: 1.92, z: 0, isClear: u => Math.abs(u - 2) >= 0.07 }), null);
  }
});

test('whoever is set down along a way is there, whatever stands between it and where they were', () => {
  const figure = standing(),
    steps = createFootSteps({ heightAt: () => 0, figures: [figure], obstacles: net });
  steps.putAlong({ way, gone: 6 }, figure);
  assert.ok(Math.abs(figure.ax - 6) < 1e-6, `at ${figure.ax}`);
});

test('a place to stop lies on this side of a net, and friends who are moved stay on theirs', () => {
  const isFree = (x, z) => net.clear(x, z, 0, 0.12);
  assert.ok(isFree(1.6, 0) && isFree(2.4, 0) && !isOpenBetween({ x: 1.6, z: 0 }, { x: 2.4, z: 0 }, isFree));
  assert.ok(isOpenBetween({ x: 0, z: 0 }, { x: 1.6, z: 2 }, isFree) && isOpenBetween({ x: 2, z: 0 }, { x: 3, z: 0 }, isFree));
  // the net hangs between the middle of a corridor along z and its right side
  const stops = corridorStops({ ways: [{ line: [[1.5, -3], [1.5, 3]], width: 2.6 }], from: { x: 1.5, z: -9 }, many: 9, isFree }); // prettier-ignore
  assert.ok(stops.length > 0 && stops.every(({ spots }) => spots.every(({ x }) => x < 2)));
  const friends = { rest: 'talk', spots: [{ x: 1.5, z: 0, yaw: -Math.PI / 2 }, { x: 1.5, z: 0.6, yaw: -Math.PI / 2 }] }, // prettier-ignore
    [{ stays }] = spaceStays([{ ways: [{ line: [[1.1, -3], [1.1, 3]] }], stays: [friends], heightAt: () => 0, isFree }]); // prettier-ignore
  assert.ok(
    stays[0].spots.every(({ x }) => x < 2),
    JSON.stringify(stays[0].spots),
  );
});

test('friends on a way between two rails are led out past the end of them, but not farther than they may be moved', () => {
  const rails = createPrismField([-1, 1].map(x => ({ points: [[x, -9], [x, 1.5], [x + 0.04, 1.5], [x + 0.04, -9]], y0: 0, y1: 1 }))), // prettier-ignore
    isFree = (x, z) => rails.clear(x, z, 0, 0.12),
    beside = { x: 2, z: 0 };
  assert.ok(!isOpenBetween({ x: 0, z: 0 }, beside, isFree));
  assert.ok(walkedTo({ x: 0, z: 0 }, 5, isFree)(beside) && !walkedTo({ x: 0, z: 0 }, 2.5, isFree)(beside));
  const friends = { rest: 'talk', spots: [{ x: 0, z: 0, yaw: 0 }, { x: 0, z: 0.6, yaw: Math.PI }] }, // prettier-ignore
    ways = [{ line: [[0, -9], [0, 9]] }], // prettier-ignore
    spread = reach => spaceStays([{ ways, stays: [friends], heightAt: () => 0, isFree }], { reach })[0].stays[0].spots;
  assert.ok(spread(5).every(({ x }) => Math.abs(x) > 0.85));
  assert.deepEqual(spread(1), friends.spots, 'nowhere near enough: they stay');
});

test('where there is no room beside their way, along a row of seats, people keep to it whomever they meet', () => {
  const most = narrow => {
    const people = createPlacePeople({
      ways: [{ line: [[0, -8], [0, 0], [-8, 0]], width: 1.2 }], // prettier-ignore
      doors: [{ x: 0, z: -8, yaw: 0 }, { x: -8, z: 0, yaw: Math.PI / 2 }], // prettier-ignore
      // seats along x, and one way to all of them
      stays: [3, 4.5, 6, 7.5].map(x => ({ spots: [{ x, z: -0.35, yaw: 0, y: 0 }], by: [[0, 0], [x, 0]], rest: 'sit', minutes: [0.05, 0.1], narrow })), // prettier-ignore
      ...{ heightAt: () => 0, count: 8, hour: 12, seed: 5 },
    });
    let off = 0;
    for (let i = 0; i < 30 * 200; i++) {
      people.update(1 / 30, 12);
      for (const { ax, az, out, role, speed } of people.figures)
        if (out === 1 && role === 'walk' && speed > 0.2 && ax > 1.5 && Math.min(...[3, 4.5, 6, 7.5].map(x => Math.abs(ax - x))) > 0.5)
          off = Math.max(off, Math.abs(az));
    }
    return off;
  };
  const [wide, narrow] = [most(false), most(true)];
  assert.ok(wide > 0.3 && narrow < 0.12, `${wide.toFixed(2)} m aside with room, ${narrow.toFixed(2)} without`);
});

test('in a hall parted by a net everybody finds somewhere to go, and nobody is ever on its other side', () => {
  const people = createPlacePeople({
    ways: [{ line: [[-8, 0], [1.4, 0]], width: 2 }, { line: [[-8, 0], [-8, 5]], width: 2 }], // prettier-ignore
    doors: [{ x: -8, z: 5, yaw: Math.PI }, { x: -8, z: 0, yaw: Math.PI / 2 }], // prettier-ignore
    stays: [[4, 0], [4, 1.6], [-3, 1.8], [-5, -1.8]].map(([x, z]) => ({ spots: [{ x, z, yaw: 0 }], rest: 'wait', minutes: [0.1, 0.2] })), // prettier-ignore
    ...{ heightAt: () => 0, isFree: (x, z) => net.clear(x, z, 0, 0), obstacles: net, count: 6, hour: 12, seed: 3 },
  });
  const held = people.figures.map(() => 0),
    began = people.figures.map(({ ax }) => ax < 2);
  let most = 0;
  for (let i = 0; i < 30 * 400; i++) {
    people.update(1 / 30, 12);
    for (const [n, { ax, out, isBarred }] of people.figures.entries()) {
      if (out === 1 && began[n]) assert.ok(ax < 2.01, `number ${n} at ${ax.toFixed(2)}`);
      if (ax < 2) began[n] = true;
      held[n] = isBarred ? held[n] + 1 : 0;
      most = Math.max(most, held[n]);
    }
  }
  assert.ok(most < 5, `somebody stood before the net for ${most} frames after they were told of`);
});

test('a solid wall ends a step over small obstacles before the walker chooses another route', () => {
  const figure = standing({ ax: 1.87, isFreed: true, freedFor: 2 }),
    steps = createFootSteps({ heightAt: () => 0, figures: [figure], obstacles: net });
  steps.begin();
  steps.creep(figure, 4, 0, 0.25);
  assert.ok(figure.ax < 2);
  assert.ok(figure.isBarred);
  assert.equal(figure.isFreed, false);
  figure.isBarred = false;
  steps.begin();
  steps.creep(figure, 4, 0, 0.1);
  assert.ok(figure.ax < 2);
  assert.equal(figure.isBarred, false);
});
