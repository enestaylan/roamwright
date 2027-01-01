// Cars that belong to somebody: out of the bay, along the street, into the other one, and home again, with whoever drives on foot between.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCarsHome } from '../motion/towns/cars-home.js';
import { createFootSteps } from '../motion/towns/foot-steps.js';
import { createRoadWatch } from '../motion/towns/road-watch.js';

const CAR = {
  ...{ kind: { name: 'hatch', length: 4.1, width: 1.75 }, look: 'uncle' },
  way: [[-14, 0], [90, 0]], // prettier-ignore
  bays: [
    { x: 0, z: -8, yaw: 0, walk: [[1, -12], [4, -16]] }, // prettier-ignore
    { x: 75, z: 8, yaw: 0, walk: [[78, 14]] }, // prettier-ignore
  ],
};

test('a car goes to its other bay and comes home, and nothing of it jumps', () => {
  const home = createCarsHome({ cars: [CAR], heightAt: () => 0, manners: { minutes: [0.2, 0.3] } }),
    [car] = home.vehicles,
    [body] = home.bodies,
    [driver] = home.drivers.figures,
    states = [];
  let before = { ...body },
    walked = 0;
  for (let t = 0; t < 400 && states.filter(state => state === 'leaves').length < 3; t += 1 / 30) {
    const { ax, az, out } = driver;
    home.update(1 / 30);
    if (car.state !== states.at(-1)) states.push(car.state);
    assert.ok(Math.hypot(body.x - before.x, body.z - before.z) < 0.3, `a leap at ${t.toFixed(1)} s, ${car.state}`);
    if (out && driver.out) {
      const step = Math.hypot(driver.ax - ax, driver.az - az);
      assert.ok(step < 0.1);
      walked += step;
    }
    // nobody drives an empty car, and nobody is in it and on foot at once
    if (car.isLeft) assert.ok(car.v === 0);
    else assert.equal(driver.out, 0);
    before = { ...body };
  }
  const parked = [CAR.bays[0], CAR.bays[1]].map(({ x, z }) => Math.hypot(body.x - x, body.z - z));
  assert.ok(Math.min(...parked) < 0.6, 'in one of its bays');
  assert.ok(walked > 20);
  for (const state of ['starts', 'backs', 'goes', 'arrives', 'leaves']) assert.ok(states.includes(state), state);
});

test('whoever stands behind the bay it comes to does not hold it up', () => {
  const home = createCarsHome({
    cars: [CAR],
    heightAt: () => 0,
    watch: createRoadWatch({ onFoot: () => [{ ax: 75, az: 14, ground: 0, out: 1 }] }),
    manners: { minutes: [0.05, 0.06] },
  });
  let took = 0;
  while (home.vehicles[0].state !== 'arrives' && took < 200) {
    home.update(1 / 30);
    took += 1 / 30;
  }
  assert.ok(took < 60, `${took} s`);
});

test('it waits for whoever walks behind it', () => {
  const somebody = [{ ax: -3, az: 1.5, ground: 0, out: 1 }],
    home = createCarsHome({
      cars: [CAR],
      heightAt: () => 0,
      watch: createRoadWatch({ onFoot: () => somebody }),
      manners: { minutes: [0.05, 0.06] },
    }),
    [body] = home.bodies,
    fromBay = () => Math.hypot(body.x, body.z + 8);
  for (let t = 0; t < 40; t += 1 / 30) home.update(1 / 30);
  assert.ok(fromBay() < 8, `${fromBay()} metres out`);
  const [x, z] = [body.x, body.z];
  assert.ok(Math.hypot(x + 3, z - 1.5) > 2);
  somebody.pop();
  for (let t = 0; t < 15; t += 1 / 30) home.update(1 / 30);
  assert.ok(fromBay() > 12);
});

test('two that wait for each other do not wait for ever: it creeps past whoever stands beside its way, and touches nobody', () => {
  const [halfWide, asides] = [CAR.kind.width / 2, [1.16, -1.16]];
  for (const aside of asides) {
    const somebody = { ax: 30, az: 1.5 + aside, ground: 0, out: 1 },
      home = createCarsHome({
        cars: [CAR],
        heightAt: () => 0,
        watch: createRoadWatch({ onFoot: () => [somebody] }),
        manners: { minutes: [0.05, 0.06] },
      }),
      [body] = home.bodies;
    let [took, least] = [0, Infinity];
    for (; home.vehicles[0].state !== 'arrives' && took < 200; took += 1 / 30) {
      home.update(1 / 30);
      if (Math.abs(body.x - somebody.ax) < body.length / 2) least = Math.min(least, Math.abs(body.z - somebody.az));
    }
    assert.ok(took < 60, `${took} s`);
    assert.ok(least > halfWide, `${least} m from its middle`);
  }
});

test('on the way to a parked car the driver waits for a passer-by, then resumes', () => {
  const traffic = [],
    heightAt = () => 0,
    home = createCarsHome({ cars: [CAR], traffic, heightAt, manners: { minutes: [0.1, 0.1] } }),
    [driver] = home.drivers.figures,
    passer = { ax: 2.5, az: -14, out: 1, ground: 0 },
    steps = createFootSteps({ figures: [passer], heightAt, traffic });
  let waits = 0,
    passed = false;
  for (let i = 0; i < 120 * 30; i++) {
    steps.begin();
    home.update(1 / 30);
    if (!driver.out) continue;
    const off = Math.hypot(driver.ax - passer.ax, driver.az - passer.az);
    if (passer.out) {
      assert.ok(off >= 0.4);
      if (off < 0.5 && driver.speed === 0 && ++waits > 30) passer.out = 0;
    } else if (off < 0.2 && driver.speed > 0) {
      passed = true;
      break;
    }
  }
  assert.ok(passed);
});
