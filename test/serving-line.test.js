/** The counters and their guards, trays and cutlery, and a large kitchen's things: that their parts fit each other at any size and in any stuff. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { burners, extractHood, legTable, sinkTop, stoveBody, uprightCabinet, wireShelving } from '../geometry/props/kitchen-parts.js';
import { counterCase, glassGuard, heatLamps, sunkPans, trayRail } from '../geometry/props/serving-parts.js';
import { metalBench } from '../geometry/props/sheet-metal.js';
import { cutlery, looseCutlery, tray, trayTrolley } from '../geometry/props/tray-parts.js';

const placeOf = ({ at }) => new Vector3().setFromMatrixPosition(at),
  boundsOf = builder => {
    const { position } = builder.parts(false),
      low = [Infinity, Infinity, Infinity],
      high = [-Infinity, -Infinity, -Infinity];
    position.forEach((value, i) => {
      low[i % 3] = Math.min(low[i % 3], value);
      high[i % 3] = Math.max(high[i % 3], value);
    });
    return { low, high };
  },
  near = (a, b, words) => assert.ok(Math.abs(a - b) < 0.002, `${words}: ${a}, not ${b}`);

test('a counter of any size carries its pans, its guard, its lamps and its rail', () => {
  for (const [wide, deep, high] of [
    [1.2, 0.6, 0.75],
    [3.6, 0.8, 0.9],
    [9, 1.1, 1.05],
  ]) {
    const into = new GB(),
      { top, front, opening, shelves } = counterCase(into, { wide, deep, high, opened: 0.7, shelves: 2 }),
      { pans } = sunkPans(into, { at: opening.at, fits: opening }),
      { under } = glassGuard(into, { at: top.at, fits: top }),
      lamps = heatLamps(new GB(), { at: under.at, fits: under });
    trayRail(into, { at: front.at, fits: front });
    near(placeOf(top).y, high, 'its top');
    assert.equal(shelves.length, 2);
    assert.ok(pans.length === Math.round(opening.wide / 0.35) || pans.length === 1);
    for (const pan of pans) {
      const { x, y, z } = placeOf(pan);
      assert.ok(
        Math.abs(x) + pan.wide / 2 <= wide / 2 && Math.abs(z) + pan.deep / 2 <= deep / 2 && y < high,
        'a pan lies within the counter',
      );
    }
    assert.ok(placeOf(under).y > high + 0.2 && lamps);
    const { low, high: most } = boundsOf(into);
    near(low[1], 0, 'its foot');
    assert.ok(most[2] > deep / 2 + 0.25, 'the rail stands out to the guests');
  }
});

test('a counter of wood with a top of stone goes into those builders, and nothing of it into metal', () => {
  const into = { wood: new GB(), stone: new GB(), polished: new GB(), metal: new GB() };
  counterCase(into, { of: 'wood', color: 0x6b4a30, topOf: 'stone', top: 0xd8d4cb });
  assert.ok(into.wood.drawn > 0 && into.stone.drawn > 0);
  assert.equal(into.polished.drawn + into.metal.drawn, 0);
});

test('a tray holds the places of a meal, and cutlery lies within what it is given', () => {
  const { places } = tray(new GB(), { wide: 0.5, deep: 0.4 });
  for (const place of places) assert.ok(Math.abs(placeOf(place).x) < 0.25 && Math.abs(placeOf(place).z) < 0.2);
  for (const of of ['fork', 'knife', 'spoon']) {
    const into = new GB(),
      { top } = looseCutlery(into, { of, wide: 0.24, deep: 0.3, count: 40 }),
      { low, high } = boundsOf(into);
    assert.ok(low[0] > -0.16 && high[0] < 0.16 && low[2] > -0.17 && high[2] < 0.17, `${of}: ${low} to ${high}`);
    assert.ok(placeOf(top).y > 0.02);
  }
  const set = new GB(),
    bare = new GB();
  cutlery(set, {});
  cutlery(bare, { napkin: false });
  assert.ok(bare.drawn < set.drawn);
  assert.equal(trayTrolley(new GB(), { columns: 3, ledges: 7 }).trays.length, 21);
});

test('pots stand on rings, water falls into basins, and what is told many is many', () => {
  const into = new GB(),
    { top, doors, knobs } = stoveBody(into, { wide: 2.4, ovens: 3 }),
    { rings } = burners(into, { at: top.at, fits: top });
  assert.deepEqual([doors.length, knobs.length, rings.length], [3, 10, 12]);
  for (const ring of rings) assert.ok(Math.abs(placeOf(ring).x) < 1.2 && placeOf(ring).y > placeOf(top).y);
  const legs = legTable(into, { topped: false, wide: 2, high: 0.9 }),
    { basins, taps } = sinkTop(into, { at: legs.top.at, fits: legs.top, basins: 3 });
  for (const [i, tap] of taps.entries()) {
    const [mouth, floor] = [placeOf(tap), placeOf(basins[i])];
    assert.ok(Math.abs(mouth.x - floor.x) < basins[i].wide / 2 && Math.abs(mouth.z - floor.z) < basins[i].deep / 2 && mouth.y > floor.y);
  }
  assert.equal(wireShelving(new GB(), { shelves: 6 }).boards.length, 6);
  assert.equal(uprightCabinet(new GB(), { glazed: true, shelves: 5, doors: 3, wide: 2 }).boards.length, 5);
  near(placeOf(extractHood(new GB(), { under: 2.2 }).under).y, 2.2, 'a hood hangs as high as it is told');
});

test('white metal is never brighter than white', () => {
  const into = new GB(),
    { casing } = metalBench(into, { seed: 5, detail: 0 }, 0xffffff);
  for (let i = 0; i < 40; i++) casing([i, 0, 0], [i + 0.5, 1, 1], { ease: 0 });
  assert.ok(into.parts(false).color.every(value => value <= 1));
});
