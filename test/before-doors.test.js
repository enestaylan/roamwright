// What stands and hangs before the houses of a street: against the front, the door free, nothing in another or past the corner.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHouseKit, createUnitShapes } from '../index.js';
import { planBeforeDoors, planDoorLanterns, standDoorLanterns } from '../geometry/towns/before-doors.js';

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

test('a lantern hangs beside the door, before the wall, its flame where its row says, and its glass burns with the windows', () => {
  const rows = planDoorLanterns({ plots, share: 1, up: 2.1, out: 0.45 });
  assert.equal(rows.length, plots.length);
  rows.forEach((row, i) => {
    const { across, out } = seenFrom(plots[i], row);
    assert.ok(Math.abs(out - 0.45) < 1e-9 && Math.abs(across) > 0.8 && Math.abs(across) < plots[i].wide / 2);
  });
  const some = planDoorLanterns({ plots, share: 0.4 }).length;
  assert.ok(some > 6 && some < 28, `${some} of ${plots.length}`);

  const houses = createHouseKit({ shapes: createUnitShapes() }),
    kit = houses.kitNew();
  standDoorLanterns([{ x: 3, z: 0, up: 2.1, yaw: Math.PI / 2, out: 0.45 }], () => houses.site({ ...kit, groundAt: () => 5 }), {
    groundAt: () => 5,
  });
  assert.ok(kit.glass.count > 0 && !kit.cloth.count, 'its panes are glass of the kit');
  const at = kit.glass.parts(true).position,
    [low, high] = [1, 1].map((k, i) => at.filter((_, j) => j % 3 === k).reduce((a, b) => (i ? Math.max(a, b) : Math.min(a, b))));
  assert.ok(low < 7.1 && high > 7.1, `its glass from ${low} to ${high}, about the flame`);
});
