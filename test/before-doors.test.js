// What stands before the houses of a street: against the front, the door free, nothing in another or past the corner.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planBeforeDoors } from '../geometry/towns/before-doors.js';

const plots = Array.from({ length: 40 }, (_, i) => ({ x: i * 9, z: i * 2, wide: 6 + (i % 4), deep: 7 + (i % 3), turn: i * 0.7 })),
  things = ['bench', 'jars', 'barrel', { thing: 'basket', words: { wide: 0.5 } }],
  // a row as the house sees it: along its front, and out from it
  seenFrom = ({ x, z, turn, deep }, row) => {
    const [dx, dz] = [row.x - x, row.z - z];
    return { across: dx * Math.cos(turn) - dz * Math.sin(turn), out: dx * Math.sin(turn) + dz * Math.cos(turn) - deep / 2 };
  };

test('things stand against the fronts, the doors are free, and none stands in another', () => {
  const each = plots.map(plot =>
    planBeforeDoors({ plots: [plot], things, share: 1, seed: plot.x }).map(row => ({ ...row, ...seenFrom(plot, row), plot })),
  );
  assert.ok(each.flat().length > 60);
  for (const rows of each) {
    for (const { across, out, wide, deep, plot } of rows) {
      assert.ok(out - deep / 2 >= 0.09 && out < 0.75, `${out} m from the wall`);
      assert.ok(Math.abs(across) - wide / 2 >= 0.75, 'before the door');
      assert.ok(Math.abs(across) + wide / 2 <= plot.wide / 2, 'past the corner');
    }
    const along = rows.toSorted((a, b) => a.across - b.across);
    for (let i = 1; i < along.length; i++) assert.ok(along[i].across - along[i - 1].across >= (along[i].wide + along[i - 1].wide) / 2);
  }
});

test('it takes a share of the fronts, keeps free what it is told, and says which thing it does not know', () => {
  const some = planBeforeDoors({ plots, things, share: 0.3, seed: 2 });
  assert.ok(some.length > 5 && some.length < 60, `${some.length}`);
  assert.deepEqual(planBeforeDoors({ plots, things, share: 0.3, seed: 2 }), some);
  assert.equal(planBeforeDoors({ plots, things, share: 0 }).length, 0);
  assert.equal(planBeforeDoors({ plots, things, share: 1, but: () => true }).length, 0);
  assert.equal(planBeforeDoors({ plots, things: ['stall'], share: 1, deep: 0.4 }).length, 0);
  assert.throws(() => planBeforeDoors({ plots, things: ['a cloud'] }), /there is no thing "a cloud"/);
});
