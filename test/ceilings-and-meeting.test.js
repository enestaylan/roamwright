/** Ceilings with places for lamps, hoops of light, tables to meet at, padded benches and instruments: that what they are told is where they say. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { boardCeiling, tileCeiling } from '../geometry/props/ceiling-parts.js';
import { hangingHoop } from '../geometry/props/hoop-parts.js';
import { equipmentFrame, instrumentCase, rackUnit, sliderDesk } from '../geometry/props/instrument-parts.js';
import { longBench, receptionFront, shapedTable } from '../geometry/props/meeting-parts.js';

const placeOf = ({ at }) => new Vector3().setFromMatrixPosition(at),
  // the middles of all faces, for what covers a place seen from below
  middlesOf = builder => {
    const { position, index } = builder.parts(false),
      corners = index ?? Array.from({ length: position.length / 3 }, (_, i) => i),
      all = [];
    for (let i = 0; i < corners.length; i += 3) all.push([0, 1, 2].map(axis => [0, 1, 2].map(k => position[corners[i + k] * 3 + axis])));
    return all;
  },
  // whether a face lies over (x, z), as seen from above
  covers = ([xs, , zs], x, z) => {
    const side = (i, j) => (xs[j] - xs[i]) * (z - zs[i]) - (zs[j] - zs[i]) * (x - xs[i]),
      [a, b, c] = [side(0, 1), side(1, 2), side(2, 0)];
    return (a > 0 && b > 0 && c > 0) || (a < 0 && b < 0 && c < 0);
  };

test('a ceiling of tiles is whole but for the places of its lamps', () => {
  for (const [wide, deep, lamps, long] of [
    [8, 6, 3, 2],
    [2.4, 9, 1, 1],
    [30, 20, 6, 2],
  ]) {
    const into = new GB(),
      { lights } = tileCeiling(into, { wide, deep, lamps, long, detail: 1 }),
      faces = middlesOf(into);
    assert.ok(lights.length >= lamps, `${lights.length} lamps`);
    for (const light of lights) {
      const { x, z } = placeOf(light);
      assert.ok(!faces.some(face => covers(face, x + 0.03, z + 0.05)), 'nothing hangs before a lamp');
      assert.ok(Math.abs(x) + light.wide / 2 < wide / 2 && Math.abs(z) + light.deep / 2 < deep / 2);
    }
    for (let i = 0; i < 40; i++) {
      const [x, z] = [(((i * 0.61803) % 1) - 0.5) * wide * 0.98, (((i * 0.41421) % 1) - 0.5) * deep * 0.98],
        inLight = lights.some(
          light => Math.abs(placeOf(light).x - x) < light.wide / 2 + 0.03 && Math.abs(placeOf(light).z - z) < light.deep / 2 + 0.03,
        );
      assert.ok(inLight || faces.some(face => covers(face, x, z)), `a hole at ${x}, ${z}`);
    }
  }
});

test('a ceiling of boards rises to the back, its openings are open and its hooks hang plumb', () => {
  const into = new GB(),
    at = new Matrix4().makeTranslation(3, 4, -2),
    { openings, hooks, under } = boardCeiling(into, { at, wide: 12, deep: 8, slope: 0.2, openings: [[-3, 0, 1, 2], [3, 1, 1, 2]], pane: false, hooks: 5 }); // prettier-ignore
  assert.deepEqual([openings.length, hooks.length], [2, 5]);
  const faces = middlesOf(into);
  for (const opening of openings) assert.ok(!faces.some(face => covers(face, placeOf(opening).x, placeOf(opening).z + 0.02)));
  const back = Math.max(...faces.map(([, ys, zs]) => (Math.min(...zs) < -5.9 ? Math.max(...ys) : 0))),
    front = Math.min(...faces.map(([, ys, zs]) => (Math.max(...zs) > 1.9 ? Math.min(...ys) : 9)));
  assert.ok(back - front > 1.4, `it rises ${back - front} m`);
  for (const hook of hooks) assert.deepEqual(new Vector3(0, 1, 0).transformDirection(hook.at).toArray(), [0, 1, 0]);
  assert.ok(Math.abs(under.deep - 8 / Math.cos(0.2)) < 1e-9);
});

test('a hoop hangs as wide and as low as it is told, with its seats round it', () => {
  for (const told of [
    { wide: 1.6, drop: 2 },
    { wide: 3, drop: 5, strips: 1, loose: 0, thick: 0.1, seats: 12 },
  ]) {
    const into = new GB(),
      { seats, hoop } = hangingHoop(into, told),
      { position } = into.parts(false);
    let widest = 0;
    for (let i = 0; i < position.length; i += 3) widest = Math.max(widest, Math.hypot(position[i], position[i + 2]));
    assert.ok(Math.abs(widest - told.wide / 2) < 0.03, `${widest} of ${told.wide / 2}`);
    assert.equal(placeOf(hoop).y, -told.drop);
    assert.equal(seats.length, told.seats ?? 0);
  }
});

test('whoever sits at a table looks at it from beyond its edge, however it is cut', () => {
  for (const told of [{}, { ends: 0, belly: 0, wide: 6 }, { ends: 1, belly: 0.5, wide: 4.4, deep: 1.6 }]) {
    const into = new GB(),
      { places } = shapedTable(into, told),
      faces = middlesOf(into);
    assert.ok(places.length >= 6);
    for (const place of places) {
      const { x, z } = placeOf(place),
        looks = new Vector3(0, 0, 1).transformDirection(place.at);
      assert.ok(!faces.some(face => covers(face, x, z)), 'the place is clear of the table');
      assert.ok(
        faces.some(face => covers(face, x + looks.x * 0.35 + 0.003, z + looks.z * 0.35 + 0.003)),
        'and looks at it',
      );
    }
  }
});

test('a frame holds a machine in each place, a desk has as many strips as it is told, a lead begins at a socket', () => {
  const { bays } = equipmentFrame(new GB(), { bays: [1, 2, 3] });
  assert.equal(bays.length, 3);
  assert.ok(bays[2].high > bays[0].high * 2);
  for (const bay of bays) assert.equal(rackUnit(new GB(), { at: bay.at, fits: bay }).face.high, bay.high);
  const [few, many] = [new GB(), new GB()];
  sliderDesk(few, { strips: 4 });
  sliderDesk(many, { strips: 32 });
  assert.ok(many.drawn > few.drawn * 4);
  assert.equal(instrumentCase(new GB(), { sockets: 6 }).sockets.length, 6);
  assert.equal(longBench(new GB(), { wide: 6.5, length: 0.65 }).seats.length, 10);
  assert.equal(receptionFront(new GB(), { chairs: 3 }).chairs.length, 3);
});

test('rack units follow their bays and keep patch leads on sockets at every distance', () => {
  const units = [{ kind: 'deck' }, { kind: 'patch', cords: [[2, 18, 0.18]] }, { kind: 'monitor' }];
  for (const detail of [0, 1, 2]) {
    const { bays } = equipmentFrame(new GB(), { wide: 0.6, high: 0.95, bays: [2, 1, 4], detail });
    for (const [i, fits] of bays.entries()) {
      const builder = new GB(),
        { face, sockets } = rackUnit(builder, { at: fits.at, fits, units, detail });
      assert.equal(fits.bay, i);
      assert.equal(face.high, fits.high);
      assert.equal(sockets.length, i === 1 ? 42 : 0);
      const { position } = builder.parts(false),
        front = placeOf(face).z;
      assert.ok(position.every(Number.isFinite));
      const reach = Math.max(...position.filter((_, n) => n % 3 === 2)) - front;
      if (i === 1) {
        assert.ok(reach > 0.08);
        for (const index of [2, 18]) {
          const { x, y, z } = placeOf(sockets[index]);
          assert.ok(z > front && Math.abs(x) < fits.wide / 2 && Math.abs(y - placeOf(face).y) < fits.high / 2);
        }
      }
      if (i === 2) assert.ok(reach > 0.018 && reach < 0.03);
    }
  }
  assert.throws(() => rackUnit(new GB(), { units: [{ kind: 'patch', cords: [[0, 90, 0.2]] }] }), /sockets/);
});
