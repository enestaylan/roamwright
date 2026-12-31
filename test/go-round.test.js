// Whoever walks gets on: a line that leads through a counter is left before it and taken up again behind it, and in a full house nobody marches where they stand.
import assert from 'node:assert/strict';
import test from 'node:test';
import { HOUSES_READ } from '../examples/bilkent/life/staff.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { createPrismField } from '../motion/solids/prism-field.js';
import { createFootSteps } from '../motion/towns/foot-steps.js';
import { wayRound } from '../motion/towns/go-round.js';
import { peopleIndoors } from '../motion/towns/people-indoors.js';
import { createPlacePeople } from '../motion/towns/place-people.js';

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
