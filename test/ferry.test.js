import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { FERRY, LANDING, layFerry, layLanding } from '../geometry/vehicles/ferry.js';
import { boatsOnLine, createFerryRun, FERRY_RUN } from '../motion/ships/ferry-run.js';

const FRAME = { x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 };

function bounds({ position, faces }) {
  const low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < faces * 12; i++) {
    low[i % 3] = Math.min(low[i % 3], position[i]);
    high[i % 3] = Math.max(high[i % 3], position[i]);
  }
  return { low, high };
}

test('a ferry is as long, as broad and as deep in the water as she says', () => {
  const faces = new CityFaces();
  layFerry(faces.place(FRAME));
  const { low, high } = bounds(faces);
  assert.ok(Math.abs(high[0] - low[0] - FERRY.length) < 0.3 && Math.abs(high[2] - low[2] - FERRY.beam) < 0.8);
  assert.equal(low[1], Math.fround(-FERRY.draught));
  assert.ok(faces.faces < 2500, `${faces.faces} faces`);
});

test('a landing reaches from the quay to the water and no farther, and needs room for its gangway', () => {
  const faces = new CityFaces();
  layLanding(faces.place(FRAME), { gap: 2.2, up: 4 });
  const { low, high } = bounds(faces);
  assert.ok(low[2] >= -LANDING.width / 2 - 2.2 - 0.01 && high[2] < LANDING.width / 2 + 0.3);
  assert.throws(() => layLanding(new CityFaces().place(FRAME), { gap: 1, up: 4 }), RangeError);
});

test('a ferry lies at both landings along the stream, and goes between them without a jump', () => {
  const [from, to] = [
      { x: 0, z: 0 },
      { x: 70, z: 150 },
    ],
    { round, at } = createFerryRun({ from, to, stream: [1, 0] }),
    now = {},
    last = {};
  at(FERRY_RUN.lies / 2, now);
  assert.ok(Math.hypot(now.x, now.z) < 1e-6 && now.pace === 0 && Math.abs(Math.sin(now.yaw) - 1) < 0.02);
  at(round / 2 + FERRY_RUN.lies / 2, now);
  assert.ok(Math.hypot(now.x - to.x, now.z - to.z) < 1e-6 && Math.abs(Math.sin(now.yaw) - 1) < 0.02);
  at(0, last);
  for (let seconds = 0.1; seconds < round * 1.1; seconds += 0.1) {
    at(seconds, now);
    assert.ok(Math.hypot(now.x - last.x, now.z - last.z) < 0.1 * FERRY_RUN.pace * 1.35, `she leapt at ${seconds} s`);
    assert.ok(Math.abs(now.yaw - last.yaw) < 0.03, `she swung at ${seconds} s`);
    Object.assign(last, now);
  }
});

test('two ferries on one line, half a round apart, pass each other where they keep to the right', () => {
  const line = { from: { x: 0, z: 0 }, to: { x: 60, z: 500 }, stream: [1, 0] },
    apart = aside => {
      const run = createFerryRun({ ...line, run: { aside } }),
        [one, other] = [{}, {}];
      let least = Infinity;
      for (let s = 0; s < run.round; s += 0.5) {
        run.at(s, one);
        run.at(s + run.round / 2, other);
        least = Math.min(least, Math.hypot(one.x - other.x, one.z - other.z));
      }
      return least;
    };
  assert.ok(apart(0) < 2 && apart(9) > 16);
});

test('the boats of a line go evenly apart, and in step with the line they cross', () => {
  const long = { from: { x: 0, z: 0 }, to: { x: 900, z: 300 }, stream: [1, 0] },
    short = { from: { x: 200, z: -80 }, to: { x: 200, z: 300 }, stream: [1, 0], run: { lies: 20 }, form: 'launch' },
    two = boatsOnLine(short, { boats: 2, late: 30, inStep: long }),
    { round } = createFerryRun(two[0]);
  assert.ok(two.length === 2 && two.every(({ form }) => form === 'launch'));
  assert.ok(Math.abs(two[1].late - two[0].late - round / 2) < 1e-6);
  const rounds = createFerryRun(long).round / round;
  assert.ok(Math.abs(rounds - Math.round(rounds)) < 1e-9 && rounds >= 1);
  assert.equal(boatsOnLine(long)[0].late, 0);
});
