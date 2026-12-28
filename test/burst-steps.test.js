// Bursts that go on through a film, marks along a line that lies aslant, and the entries of a people who share what they are.
import assert from 'node:assert/strict';
import test from 'node:test';
import { easedMoves } from '../math/numbers/eased-keys.js';
import { burstSteps, frontSteps } from '../runtime/films/burst-steps.js';
import { castGroup, personOf } from '../runtime/films/cast-rows.js';
import { turnedMarks } from '../runtime/films/turned-marks.js';

test('bursts come on their beat, by turns at their places, and not in the spans left out', () => {
  const told = { kind: 'smoke', from: 4, to: 10, every: 1.5, at: [[0, 2, 0], 'ann'], count: 10, size: 2 };
  assert.deepEqual(burstSteps(told), [
    [4, 'burst', 'smoke', [0, 2, 0], 10, 2],
    [5.5, 'burst', 'smoke', 'ann', 10, 2],
    [7, 'burst', 'smoke', [0, 2, 0], 10, 2],
    [8.5, 'burst', 'smoke', 'ann', 10, 2],
  ]);
  assert.deepEqual(burstSteps({ ...told, but: [[5, 8]], speed: 3 }).map(([t, , , at, , , speed]) => [t, at, speed]), [[4, [0, 2, 0], 3], [8.5, 'ann', 3]]); // prettier-ignore
  assert.deepEqual(burstSteps({ ...told, nth: 2 }).map(([t]) => t), [4, 7]); // prettier-ignore
  const strayed = burstSteps({ ...told, to: 60, at: [[0, 2, 0]], strays: [1, 0.5] }).map(([, , , at]) => at);
  assert.ok(strayed.every(([x, y, z]) => Math.abs(x) <= 1 && y === 2 && Math.abs(z) <= 0.5));
  assert.equal(new Set(strayed.map(String)).size, strayed.length);
});

test('a front throws its bursts up all along it as it comes on, less as it is spent', () => {
  const rows = frontSteps({
    ...{ kind: 'spray', from: 20, to: 30.1, every: 5, marks: [[20, -200], [30, 0]], eases: true, along: [-40, 40] }, // prettier-ignore
    ...{ over: [12, 2], ahead: -2, apart: 0.3, inTurn: 2, count: 50, size: [6, 3], speed: 7 },
  });
  assert.deepEqual(rows[0], [20, 'burst', 'spray', [-40, ['ground', 12], -202], 50, 6, 7]);
  assert.deepEqual(rows[1], [20.3, 'burst', 'spray', [40, ['ground', 12], -202], 50, 6, 7]);
  assert.deepEqual(rows[2], [25, 'burst', 'spray', [-40, ['ground', 7], -102], 50, 4.5, 7]);
  assert.deepEqual(rows.at(-1), [30.3, 'burst', 'spray', [40, ['ground', 2], -2], 50, 3, 7]);
  const still = frontSteps({ kind: 'fire', from: 1, to: 1, every: 1, marks: [[0, 5], [1, 5]], goes: 'x', along: [3], height: 0.8, count: 7, size: 4 }); // prettier-ignore
  assert.deepEqual(still, [[1, 'burst', 'fire', [5, 0.8, 3], 7, 4]]);
});

test('the marks of a hall that lies aslant are the film’s own metres', () => {
  const hall = turnedMarks({ turn: Math.PI / 2, from: 1 });
  assert.deepEqual(hall.spot(2, 0.5), [-0.5, 3]);
  assert.deepEqual(hall.lens(2, 1.6, 0.5), [-0.5, 1.6, 3]);
  assert.deepEqual(hall.over(2, 1.2, 0.5), [-0.5, ['ground', 1.2], 3]);
});

test('the people of one place share what they are, and are listed with what is told of them', () => {
  const villager = personOf({ race: 'Human', faction: 'village' }),
    cast = {
      ann: villager('Ann', 'The miller', 'She runs the mill.', {}),
      bob: villager('Bob', 'A pedlar', 'He comes by.', {}, { faction: 'road' }),
    };
  assert.equal(cast.ann.faction, 'village');
  assert.equal(cast.bob.faction, 'road');
  assert.deepEqual(castGroup({ title: 'The ford', cast, who: ['ann', ['bob', 'Bob in winter']] }), {
    title: 'The ford',
    who: [['ann', 'She runs the mill.'], ['bob', 'He comes by.', 'Bob in winter']], // prettier-ignore
  });
});

test('what is told to go goes there in its time, and a later order breaks in on an earlier one', () => {
  const at = easedMoves([[2, 1, 5], [4, 2, 2], [5, 1, 9]], 1); // prettier-ignore
  assert.deepEqual([at(0), at(2.5), at(3.5)], [1, 3, 5]);
  assert.equal(at(5), 3.5, 'half on its way when it is called back');
  assert.equal(at(9), 9);
});
