import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { glowsOutside } from '../geometry/premises/glows-outside.js';
import { drawCell } from '../rendering/premises/drawn-cell.js';

const outline = [[0, 0], [0, 8], [12, 8], [12, 0]], // prettier-ignore
  hall = door => ({
    name: 'House',
    outline,
    storeys: [{ height: 3.4, rooms: { cut: 'x', at: [6], parts: [{ name: 'a' }, { name: 'b', doors: [door] }] } }],
  }),
  close = (got, wanted) => got.forEach((value, i) => assert.ok(Math.abs(value - wanted[i]) < 1e-9, `${got} is not ${wanted}`));

test('the lamps around a house light the ground under them, where the house stands and as it is turned', () => {
  const around = { things: [{ thing: 'wallGlobe', y: 2.2, places: [[4, 8, 0], [8, 8, 0]] }, { thing: 'doormat', places: [[6, 9, 0]] }, null] }, // prettier-ignore
    glows = glowsOutside({ ...hall({ at: [9, 8] }), at: [100, 50], turn: Math.PI / 2, around });
  assert.equal(glows.length, 2);
  // its globe hangs before the wall, which is turned to look along x
  assert.ok(glows[0].x > 108 && glows[0].x < 108.4, `at ${glows[0].x}`);
  close([glows[0].z], [46]);
  assert.ok(glows[0].height > 2 && glows[0].height < 2.6);
  assert.ok(glows[0].strength > 0 && glows[0].strength <= 1);
  assert.ok(glowsOutside(hall({ at: [9, 8] }), { around, strength: 0.5 })[0].strength < glows[0].strength);
});

test('a glazed front throws the light of its hall out of the house and not into it, whichever way its outline goes', () => {
  const door = { at: [9, 8], glazed: { wide: 4 }, wide: 1.8 };
  for (const round of [outline, [...outline].reverse()]) {
    const [front] = glowsOutside({ ...hall(door), outline: round });
    close(front.out, [0, 1]);
    close([Math.min(front.x, front.to[0]), Math.max(front.x, front.to[0]), front.z], [7, 11, 8]);
  }
  assert.deepEqual(glowsOutside(hall({ to: 'a', glazed: { wide: 3 } })), []);
});

test('the lamps of a court light its floor, each bulb of a string where it hangs, and those of a room do not', () => {
  const things = [{ thing: 'bulbString', wide: 6, sag: 0.5, every: 1, y: 3, places: [[3, 4, Math.PI / 2]] }],
    told = sky => ({ name: 'House', outline, storeys: [{ height: 3.4, rooms: { name: 'court', sky, things } }] }),
    bulbs = glowsOutside(told(true));
  assert.equal(bulbs.length, 6);
  for (const { x, z } of bulbs) assert.ok(Math.abs(x - 3) < 0.05 && z > 1 && z < 7);
  assert.ok(Math.max(...bulbs.map(({ height }) => height)) - Math.min(...bulbs.map(({ height }) => height)) > 0.3, 'it hangs slack');
  assert.deepEqual(glowsOutside(told(false)), []);
});

test('what stands in a court is lit by its own lamps, and by nothing baked where it has none', async () => {
  const drawn = async lamps => {
    const things = [{ thing: 'table', places: [[3, 4, 0]] }, ...lamps],
      building = readBuilding({
        name: 'House',
        outline,
        storeys: [{ height: 3.4, rooms: { cut: 'x', at: [6], parts: [{ name: 'court', sky: true, things }, { name: 'room', doors: ['court', { at: [9, 8] }] }] } }],
      }), // prettier-ignore
      cell = building.cells.find(({ isSky }) => isSky),
      { group, ready } = drawCell({
        building,
        cell,
        materials: { wood: 'wood', flame: 'flame', flameOpen: 'out by day' },
        yieldFrame: async () => {},
      });
    await ready;
    const { geometry } = group.children.find(({ material }) => material === 'wood');
    return Math.max(...geometry.getAttribute('aInteriorLamp').array);
  };
  assert.equal(await drawn([]), 0);
  assert.ok((await drawn([{ thing: 'bulbString', wide: 5, y: 2.6, places: [[3, 4, 0]] }])) > 0.02);
});

test('a lit eave casts light out from its strip, round the closing edge too', () => {
  const eaves = [{ line: outline, closed: true, glow: { offset: 0.4, bright: 0.7 } }, { line: outline }],
    lights = glowsOutside({ ...hall({ at: [9, 8] }), turn: Math.PI / 2, around: { eaves } }, { strength: 0.5 });
  assert.equal(lights.length, 4);
  close(lights[0].out, [0, 1]);
  close(lights[3].to, [-0.4, 0.4]);
  close(lights[3].out, [-1, 0]);
  assert.equal(lights[3].strength, 0.35);
});
