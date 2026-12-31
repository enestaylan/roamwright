import assert from 'node:assert/strict';
import { test } from 'node:test';
import { todaysBodies } from '../geometry/people/crowd-today.js';
import { RITES, restsInRite, riteLong } from '../motion/people/rites.js';
import { gatheringHours, shareAt } from '../motion/towns/place-hours.js';
import { inRows } from '../motion/towns/place-spots.js';
import { createPlacePeople } from '../motion/towns/place-people.js';
import { personToday } from './posed-people.js';

const STEP = 1 / 12, // seconds
  MOVES = 6.5; // how long they are on the way to the next at most

test('whoever keeps a rite goes from one way to the next without a jump, never under the floor and never off it', () => {
  const kinds = todaysBodies(),
    person = personToday(kinds, kinds.names?.[0] ?? 'tee');
  for (const [name, { rest, steps }] of Object.entries(RITES)) {
    let [was, begun, next] = [null, 0, 0];
    for (let s = 0; s <= riteLong(name); s += STEP) {
      // (while they only stay as they are there is nothing to look at)
      while (next < steps.length && s >= begun + steps[next][1]) begun += steps[next++][1];
      if (s - begun > MOVES) continue;
      const points = person.pose({ focus: rest, rite: name, riteAt: s, ph: 1, t: 3 });
      // (as deep, and no faster, than one goes who sits down: `pastimes.test.js`)
      let [low, most] = [Infinity, 0];
      for (let i = 0; i < points.length; i++) {
        if (i % 3 === 1) low = Math.min(low, points[i]);
        if (was) most = Math.max(most, Math.abs(points[i] - was[i]));
      }
      assert.ok(low > -0.09, `${name} at ${s.toFixed(2)} s: ${low.toFixed(3)} m under the floor`);
      assert.ok(low < 0.05, `${name} at ${s.toFixed(2)} s: ${low.toFixed(3)} m off the floor`);
      assert.ok(most / STEP < 8, `${name} at ${s.toFixed(2)} s: goes ${(most / STEP).toFixed(1)} m a second`);
      was = Float64Array.from(points);
    }
  }
});

test('one may join or leave a rite only while all of them are at rest', () => {
  for (const name of Object.keys(RITES)) {
    const open = Array.from({ length: riteLong(name) * 10 }, (_, i) => restsInRite(name, i / 10));
    assert.ok(open.includes(true) && open.includes(false), name);
  }
  assert.throws(() => restsInRite('bow', 0), /no "bow".*bows/);
});

test('a hall fills for each gathering and is quiet between: five prayers by the sun, two services of a Sunday, a concert past midnight', () => {
  const prayers = gatheringHours([4.25, 11.97, 15.4, 18.12, 19.43], { long: 0.3, quiet: 0.04 }),
    services = gatheringHours([{ at: 9, long: 0.5, share: 0.3 }, 11], { long: 1.2 }),
    concert = gatheringHours([22.5], { long: 2 });
  for (const at of [4.4, 12.1, 15.6, 18.3, 19.6]) assert.ok(shareAt(prayers, at) > 1 - 1e-9, `at ${at}`);
  for (const at of [2, 8, 14, 22]) assert.ok(Math.abs(shareAt(prayers, at) - 0.04) < 1e-9, `at ${at}`);
  assert.ok(Math.abs(shareAt(services, 9.2) - 0.3) < 1e-9);
  assert.ok(shareAt(services, 11.5) > 1 - 1e-9);
  assert.ok(shareAt(services, 14) < 1e-9);
  assert.ok(shareAt(services, 10.85) > 0.3 && shareAt(services, 10.85) < 1);
  assert.ok(shareAt(concert, 0.2) > 1 - 1e-9);
  assert.ok(shareAt(concert, 12) < 1e-9);
  assert.equal(shareAt(gatheringHours([], { quiet: 0.1 }), 5), 0.1);
});

test('rows all face one way, each behind the one before, and the front ones fill first', () => {
  const yaw = 0.6,
    stays = inRows({ x: 3, z: -2, yaw, wide: 9, rows: 4, deep: 1.2, rest: 'heels' }),
    ahead = ({ x, z }) => (x - 3) * Math.sin(yaw) + (z + 2) * Math.cos(yaw),
    aside = ({ x, z }) => (x - 3) * Math.cos(yaw) - (z + 2) * Math.sin(yaw);
  for (const { spots, rest } of stays) {
    assert.equal(rest, 'heels');
    for (const spot of spots) {
      assert.equal(spot.yaw, yaw);
      assert.ok(Math.abs(aside(spot)) <= 4.5);
      assert.ok(Math.abs(ahead(spot) / 1.2 - Math.round(ahead(spot) / 1.2)) < 1e-9);
    }
  }
  assert.equal(stays.flatMap(({ spots }) => spots).length, 4 * 12);
  const busy = row => stays.filter(({ spots: [spot] }) => Math.round(-ahead(spot) / 1.2) === row).reduce((sum, stay) => sum + stay.busy, 0);
  assert.ok(busy(0) > busy(1) && busy(1) > busy(3));
});

test('those in a hall take up its rite together, at rest, and nobody gets up in the midst of it', () => {
  const rite = { name: 'prostrations', hours: [[12, 0], [12.01, 1], [12.3, 1], [12.31, 0]] }, // prettier-ignore
    people = createPlacePeople({
      ways: [{ line: [[-8, -9], [8, -9]], width: 2 }], // prettier-ignore
      doors: [{ x: -8, z: -9 }, { x: 8, z: -9 }], // prettier-ignore
      stays: inRows({ x: 0, z: 0, wide: 10, rows: 4, y: 0, rest: 'heels', at: { read: 1 }, minutes: [1, 2], rite }),
      heightAt: () => 0,
      count: 30,
      day: { out: 1, stay: 1 },
      hour: 11.9,
    }),
    at = new Map(),
    keeping = () => people.figures.filter(figure => figure.rite);
  const run = (seconds, hour) => {
    for (let i = 0; i < seconds / STEP; i++) {
      people.update(STEP, hour);
      for (const figure of people.figures) {
        const was = at.get(figure) ?? '';
        if (was !== figure.rite) assert.ok(restsInRite('prostrations', figure.riteAt), `at ${figure.riteAt.toFixed(1)} s`);
        assert.ok(!figure.bag, 'a bag stands in a row that prays');
        if (figure.rite) assert.ok(figure.role === 'heels' && figure.settled === 1 && !figure.at);
        at.set(figure, figure.rite);
      }
    }
  };
  run(20, 11.95);
  assert.equal(keeping().length, 0);
  run(200, 12.05);
  assert.ok(keeping().length > 8, `${keeping().length} at it`);
  assert.equal(new Set(keeping().map(({ riteAt }) => riteAt)).size, 1);
  run(100, 12.4);
  assert.equal(keeping().length, 0);
});

test('unequal rows stay centred and fill from the front without restarting at each change of width', () => {
  const layout = { x: 2, z: 7, beside: 1, deep: 1, fills: 0.4, seed: 5 },
    stays = inRows({ ...layout, wide: [3, 6, 8] }),
    all = stays.flatMap(group => group.spots);
  for (const [row, count] of [3, 6, 8].entries()) {
    const places = all.filter(spot => spot.z === 7 - row);
    assert.equal(places.length, count);
    assert.equal(places[0].x + places.at(-1).x, 4);
  }
  for (const { busy, spots } of stays) assert.ok(busy / spots.length <= 1.5 * layout.fills ** (7 - spots[0].z) + 1e-9);
  assert.deepEqual(inRows({ ...layout, wide: [4, 4] }), inRows({ ...layout, wide: 4, rows: 2 }));
  assert.throws(() => inRows({ ...layout, wide: [3, 4], rows: 3 }), RangeError);
});
