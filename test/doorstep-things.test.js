import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hoop, loftFaces } from '../geometry/builder/city-loft.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildQuarterPiece } from '../geometry/towns/city-quarter.js';
import { planMappedQuarter } from '../geometry/towns/mapped-quarter.js';
import { DOORSTEP_KINDS } from '../geometry/towns/quarter-things.js';
import { buildFitting } from '../geometry/towns/street-fittings.js';
import { SCOOTERS, layScooter } from '../geometry/towns/scooter.js';

const FRAME = { x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 };
function sizeOf(build) {
  const faces = new CityFaces();
  faces.place(FRAME);
  build(faces);
  const { position, normal, faces: count } = faces.parts(),
    span = axis => {
      const values = position.filter((_, i) => i % 3 === axis);
      return [Math.min(...values), Math.max(...values)];
    },
    [x, y, z] = [0, 1, 2].map(span);
  assert.ok(position.every(Number.isFinite));
  return { position, normal, count, x, y, z, long: x[1] - x[0], deep: z[1] - z[0] };
}
const thing = row => sizeOf(faces => buildFitting(faces, { ...FRAME, pick: 0.37, ...row }));

test('a rounded body looks outwards all over, whichever way its rings are told', () => {
  const rings = [
    { at: [-1, 0], wide: 0.02, high: 0.02 },
    { at: [0, 0], wide: 0.5, high: 0.3 },
    { at: [1, 0], wide: 0.02, high: 0.02 },
  ];
  for (const told of [rings, [...rings].reverse()]) {
    const { position, normal } = sizeOf(faces => loftFaces(faces, told));
    for (let i = 0; i < position.length / 3; i++) {
      const [u, v, out] = position.subarray(i * 3, i * 3 + 3);
      if (Math.abs(u) < 0.9) assert.ok(v * normal[i * 4 + 1] + out * normal[i * 4 + 2] > 0);
    }
  }
  const { long, y, deep } = sizeOf(faces => hoop(faces, [0, 0.3, 0], { radius: 0.25, thick: 0.05, wide: 0.08 }));
  assert.ok(Math.abs(long - 0.6) < 0.02 && Math.abs(y[0]) < 0.01 && Math.abs(deep - 0.14) < 0.03);
});

test('a scooter stands on its wheels, as long as its form says', () => {
  for (const [name, form] of Object.entries(SCOOTERS)) {
    const { y, long, deep } = sizeOf(faces => layScooter(faces, form));
    assert.ok(Math.abs(y[0]) < 0.02, `${name} stands on the ground`);
    assert.ok(long > form.base + 2 * form.wheel - 0.02 && long < 2.3, `${name} is ${long} m long`);
    assert.ok(deep > 0.6 && deep < 0.9 && y[1] > form.seat + 0.2 && y[1] < 1.5);
  }
  const { long } = sizeOf(faces => layScooter(faces, { ...SCOOTERS.scooter, base: 1.6 }));
  assert.ok(long > 2);
});

test('what stands at a door stands on the ground, and as much of it as is asked for', () => {
  for (const { kind, often: _often, out: _out, by: _by, room: _room, count, ...more } of DOORSTEP_KINDS) {
    const { y } = thing({ kind, ...more, ...(count && { count: count[1] }) });
    assert.ok(y[0] > -0.06 && y[0] < 0.02 && y[1] < 2.1, `${kind} from ${y[0]} to ${y[1]}`);
  }
  assert.ok(thing({ kind: 'pots', count: 5 }).long > thing({ kind: 'pots', count: 1 }).long * 2);
  assert.ok(thing({ kind: 'pots', count: 1, high: 0.5, leaves: 1 }).y[1] > 1);
  assert.ok(thing({ kind: 'container', wide: 2 }).long > 2);
  assert.ok(thing({ kind: 'scooters', count: 3 }).long > 2.2);
});

test('a quarter leaves small things at its doors, beside the walls and out of the way', () => {
  const box = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], // prettier-ignore
    plan = small =>
      planMappedQuarter({
        houses: [{ outline: box(0, 60, 0, -12), height: 14, seed: 2 }, { outline: box(0, 60, 22, 10), height: 14, seed: 4 }], // prettier-ignore
        streets: [{ line: [[-10, 5], [70, 5]], width: 10 }], // prettier-ignore
        things: [{ kind: 'bench', x: 20, z: 1 }],
        ...{ seed: 5, small },
      }),
    { fittings, pieces, houseAt } = plan({ every: 3 }),
    strewn = fittings.items.filter(({ kind }) => kind !== 'bench');
  assert.ok(strewn.length > 14 && new Set(strewn.map(({ kind }) => kind)).size > 5, `${strewn.length} things`);
  for (const { x, z, kind } of strewn) {
    assert.equal(houseAt(x, z), -1, kind);
    assert.ok(Math.min(z, 10 - z) < 1.4, `${kind} leaves the way free`);
    assert.ok(Math.hypot(x - 20, z - 1) > 1.4, `${kind} keeps from the bench`);
  }
  const small = pieces.filter(({ kind }) => kind === 'small');
  assert.ok(small.length > 1 && small.every(piece => buildQuarterPiece({ fittings }, piece).faces > 0));
  assert.equal(plan(null).fittings.items.length, 1);
  assert.ok(plan({ every: 9 }).fittings.items.length < fittings.items.length * 0.6);
  const between = plan({ passage: 12 }).fittings.items.filter(({ x, z }) => x > 0 && x < 60 && z > 0 && z < 10);
  assert.equal(between.length, 1, 'none where one could not pass');
});
