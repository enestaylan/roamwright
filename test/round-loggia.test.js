import assert from 'node:assert/strict';
import { test } from 'node:test';
import { layAround } from '../geometry/premises/around-house.js';
import { bentSteps, roundLoggia, roundPieces, roundPoint } from '../geometry/premises/round-loggia.js';
import { insidePolygon, polygonArea } from '../math/plane/polygon.js';

const HOUSE = [[0, 0], [0, 12], [-14, 12], [-14, 20], [20, 20], [20, 0]], // prettier-ignore
  sum = list => list.reduce((total, { outline }) => total + Math.abs(polygonArea(outline)), 0),
  near = (a, b, by, what) => assert.ok(Math.abs(a - b) < by, `${what}: ${a} for ${b}`);

test('a ring is laid in pieces that together are the ring, and none of it in the house', () => {
  const free = { at: [3, 5], pieces: 60 };
  near(sum(roundPieces(free, { inner: 4, outer: 7 })), Math.PI * (49 - 16), 0.3, 'square metres');
  near(sum(roundPieces(free, { outer: 7, share: [0, 0.25] })), (Math.PI * 49) / 4, 0.3, 'a quarter of the disc');
  const corner = { at: [0, 12], from: Math.PI, sweep: Math.PI / 2, pieces: 40, house: HOUSE };
  near(sum(roundPieces(corner, { inner: 5, outer: 9 })), (Math.PI * (81 - 25)) / 4, 0.3, 'in the corner of two wings all of it is free');
  const door = roundPieces({ at: [0, 5], pieces: 40, house: HOUSE }, { outer: 4 }, { y: 0.4 });
  near(sum(door), (Math.PI * 16) / 2, 0.2, 'before a wall half of it is');
  for (const { outline, y } of door) {
    assert.equal(y, 0.4);
    const [x, z] = [0, 1].map(k => outline.reduce((total, point) => total + point[k], 0) / outline.length);
    assert.ok(!insidePolygon(HOUSE, x, z), `${x}, ${z} is within the house`);
  }
});

test('a quarter in a corner, a half before a door and a whole bandstand are one loggia with other words', () => {
  const steps = [{ outer: 5, inner: 4, y0: -0.6, y1: 0, steps: 4 }],
    forms = {
      corner: roundLoggia(
        { at: [0, 12], from: Math.PI, sweep: Math.PI / 2, house: HOUSE },
        {
          ...{ rings: [{ outer: 4, y: 0 }], steps, roof: { inner: 3, outer: 6, under: 8, thick: 0.5 } },
          ...{ balcony: { inner: 3, outer: 5, y: 4, rail: {} }, columns: [{ radius: 5.5, many: 5, foot: -0.6 }] },
        },
      ),
      door: roundLoggia(
        { at: [0, 6], from: Math.PI / 2, sweep: Math.PI },
        { rings: [{ outer: 4, y: 0 }], steps, roof: { outer: 4, under: 3.4 } },
      ),
      bandstand: roundLoggia(
        { at: [-20, -20] },
        { rings: [{ outer: 4, y: 0 }], steps, roof: { outer: 4.4, under: 3.6 }, columns: [{ radius: 3.7, many: 8 }] },
      ),
    };
  const sweeps = Object.values(forms).map(({ flights }) => flights[0].spread / Math.PI);
  assert.deepEqual(sweeps, [0.5, 1, 2]);
  assert.deepEqual(
    Object.values(forms).map(({ porches }) => porches.flatMap(({ piers }) => piers?.places ?? []).length),
    [5, 0, 8],
  );
  for (const [name, around] of Object.entries(forms)) {
    const laid = layAround({ name, at: [0, 0], y: 0, turn: 0, outline: HOUSE }, around);
    assert.ok(laid, `${name} is laid round a house`);
  }
  // the columns stand on their own ground and go up into the roof, and not through it
  const [roof, holder] = [forms.corner.porches[0], forms.corner.porches.at(-1)];
  assert.ok(holder.y + holder.under > roof.under && holder.y + holder.under + holder.thick < roof.under + roof.thick);
});

test('its balcony has a rail along its arcs, and none across it from piece to piece', () => {
  const round = { at: [0, 0], sweep: Math.PI, pieces: 6 },
    { decks } = roundLoggia(round, { balcony: { inner: 3, outer: 5, y: 3, rail: {} } });
  assert.equal(decks.length, 6);
  for (const { outline, open, rail } of decks) {
    assert.ok(rail);
    assert.equal(outline.length, 4);
    assert.equal(open.length, 2, 'its two cuts are open');
    for (const [x, z] of open) near(Math.hypot(x, z), 4, 0.01, 'the middle of a cut');
  }
});

test('steps bend along the share of the round they are told', () => {
  const round = { at: [2, 1], from: 0, sweep: Math.PI / 2 },
    flight = bentSteps(round, { outer: 6, inner: 5, share: [0.5, 1], y0: 0, y1: 0.8, steps: 5, colour: 0x5a5754 });
  near(flight.spread, Math.PI / 4, 1e-9, 'radians');
  assert.deepEqual(flight.from, roundPoint(round, 6, 0.75));
  assert.deepEqual([flight.steps, flight.colour, flight.y1], [5, 0x5a5754, 0.8]);
});

test('its roof climbs from its brims to a ridge, level under it, and its columns may be square', () => {
  const round = { at: [0, 0], from: 0, sweep: Math.PI / 2, pieces: 6 },
    told = {
      roof: { inner: 6, outer: 16, under: 3, thick: 0.3, slope: 0.4 },
      columns: [{ radius: 15, many: 4, broad: 0.4, round: false }],
    },
    { porches } = roundLoggia(round, told),
    roofs = porches.filter(({ climb }) => climb);
  assert.equal(roofs.length, 12, 'two slopes to each piece');
  for (const { climb, under } of roofs) {
    assert.equal(under, 3);
    near(Math.hypot(...climb.to), 11 * Math.cos(Math.PI / 24), 0.01, 'the ridge is in the middle');
    near(climb.high, 5 * 0.4, 0.05, 'metres up');
  }
  assert.ok(porches.some(({ piers }) => piers && piers.round === false));
});
