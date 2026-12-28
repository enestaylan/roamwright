/** What lies loose on the ground: geometry/land/ground-litter.js. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { CLAWED_FOOT, footfalls, layFootprints, layHoofprints, lipStones, strewGrit } from '../geometry/land/ground-litter.js';
import { potsherd } from '../geometry/props/potsherd.js';
import { hewnFace, rockCleft } from '../geometry/land/rock-cleft.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';

const { sph, rock } = createUnitShapes(),
  ground = (x, z) => 0.1 * x + 0.05 * z;
// Keeps where each piece was laid.
function sink() {
  const pieces = [];
  return {
    pieces,
    add: (shape, color, matrix) => pieces.push(new Vector3().setFromMatrixPosition(matrix)),
    box: (x, y, z) => pieces.push(new Vector3(x, y, z)),
  };
}

test('grit lies on the ground, within its area and out of the way it is told', () => {
  const one = sink(),
    again = sink(),
    options = { shape: rock, count: 300, area: [-4, 2, 4, 9], ground, but: x => Math.abs(x) < 1, seed: 7 };
  strewGrit(one, options);
  strewGrit(again, options);
  assert.ok(one.pieces.length > 180 && one.pieces.length < 270);
  assert.ok(
    one.pieces.every(({ x, y, z }) => Math.abs(x) >= 1 && Math.abs(x) <= 4 && z >= 2 && z <= 9 && Math.abs(y - ground(x, z)) < 1e-9),
  );
  assert.deepEqual(one.pieces, again.pieces);
});

test('grit lies where a function says, by its own sizes, and what is high is told of', () => {
  const laid = sink(),
    barred = [];
  strewGrit(laid, {
    shape: rock,
    count: 200,
    spot: (chance, i) => (i % 4 ? [10 + chance(), i] : null),
    size: x => [x / 10, x / 5],
    high: [0.5, 1],
    sunk: 0.5,
    ground,
    bars: 1,
    block: stone => barred.push(stone),
    seed: 5,
  });
  assert.equal(laid.pieces.length, 150);
  assert.ok(laid.pieces.every(({ x, y, z }) => x >= 10 && x <= 11 && y < ground(x, z) - 0.24 && y > ground(x, z) - 1.11));
  assert.ok(barred.length > 5 && barred.length < 100);
});

test('footfalls go left and right by turns along the whole of a bent line', () => {
  const falls = footfalls([[0, 0], [0, 6], [6, 6]], { step: 0.6, apart: 0.3, wander: 0 }); // prettier-ignore
  assert.equal(falls.length, 20);
  assert.ok(falls.every(({ side }, i) => side === (i % 2 ? 1 : -1)));
  assert.ok(
    falls.slice(0, 10).every(({ x, side }) => Math.abs(x - side * 0.15) < 1e-9),
    'the right foot is at +x of who walks to +z',
  );
  const last = falls.at(-1);
  assert.ok(last.x > 5.5 && Math.abs(last.turn - Math.PI / 2) < 0.2);
});

test('each step leaves a ball and a heel on the ground', () => {
  const prints = sink(),
    steps = layFootprints(prints, { shape: sph, line: [[0, 0], [0, 7]], ground, step: 0.7 }); // prettier-ignore
  assert.equal(steps, 10);
  assert.equal(prints.pieces.length, 20);
  assert.ok(prints.pieces.every(({ x, y, z }) => Math.abs(y - ground(x, z) + 0.01) < 1e-9));
});

test('the slabs round a hole leave it open', () => {
  const slabs = sink();
  lipStones(slabs, { shape: rock, ground, x: 3, z: -2, wide: 4, deep: 2, count: 24 });
  assert.equal(slabs.pieces.length, 24);
  assert.ok(slabs.pieces.every(({ x, z }) => Math.hypot((x - 3) / 2, z + 2) >= 0.99 && Math.hypot((x - 3) / 2, z + 2) < 1.4));
});

test('grit on a trodden way lies along all of it, more at its edges than in the middle', () => {
  const way = sink();
  strewGrit(way, { shape: rock, count: 600, line: [[0, 0], [0, 20], [15, 20]], wide: 3, ground, seed: 5 }); // prettier-ignore
  const first = way.pieces.filter(({ z }) => z < 17),
    out = first.map(({ x }) => Math.abs(x));
  assert.ok(way.pieces.every(({ x, z }) => x >= -1.51 && x <= 15 && z >= -0.01 && z <= 21.51));
  assert.ok(way.pieces.some(({ x }) => x > 14));
  assert.ok(out.filter(aside => aside > 0.75).length > out.length * 0.7);
});

test('a cleft is shut where it is told to be, and down to its floor where it has a roof', () => {
  const told = { halfWidth: z => 2 + Math.abs(z) * 0.1, from: -20, to: 20, roofed: z => z < 0, roof: 8 },
    solids = [],
    shut = sink();
  rockCleft(shut, rock, { ...told, ends: [-20, 20], block: solid => solids.push(solid) });
  assert.equal(solids.filter(({ x }) => !x).length, 2);
  assert.ok(
    shut.pieces.some(({ x, y, z }) => !x && y < 0 && z < -20),
    'rock behind the slabs in the cavern',
  );
  assert.ok(!shut.pieces.some(({ x, y, z }) => !x && y < 0 && z > 0), 'and none under the sky');
  const open = sink();
  rockCleft(open, rock, told);
  assert.ok(open.pieces.length < shut.pieces.length);
});

test('a hewn face keeps the way through its wall free', () => {
  const face = sink();
  hewnFace(face, rock, { z: 5, thick: 2, from: 3, to: 9 });
  assert.ok(face.pieces.length >= 28 && face.pieces.every(({ x, z }) => Math.abs(x) >= 3 && Math.abs(Math.abs(z - 5) - 1) < 1e-9));
});

test('a potsherd is a metre wide, curved, thicker at the lip, and another by its seed', () => {
  const [wall, rim, other] = [{}, { rim: true }, { seed: 3 }].map(potsherd),
    { min, max } = wall.boundingBox;
  assert.ok(max.x - min.x > 0.8 && max.x - min.x < 1.25 && max.y > 0.1 && min.y > -0.05);
  assert.equal(rim.attributes.position.count, wall.attributes.position.count);
  assert.notDeepEqual(rim.attributes.position.array, wall.attributes.position.array);
  assert.notDeepEqual(other.attributes.position.array, wall.attributes.position.array);
  assert.deepEqual(potsherd().attributes.position.array, wall.attributes.position.array);
});

test('a bare foot leaves its toes, the great one on the inner side of each', () => {
  const at = [],
    sink = { add: (shape, color, matrix) => at.push([matrix.elements[12], matrix.elements[14]]) },
    steps = layFootprints(sink, { shape: null, line: [[0, 0], [0, 7]], ground: () => 0, wander: 0, apart: 0.3, bare: true }); // prettier-ignore
  assert.equal(at.length, steps * 8);
  for (let i = 0; i < steps; i++) {
    const [heel, , , great, , , , small] = at.slice(i * 8);
    assert.ok(Math.abs(great[0]) < Math.abs(small[0]), 'the great toe lies nearer the middle of the way');
    assert.ok(great[1] > heel[1], 'ahead of the heel');
  }
});

test('a clawed foot leaves its pad with three claws before it, splayed to either side', () => {
  const at = [],
    sink = { add: (shape, color, matrix) => at.push(matrix.clone()) },
    steps = layFootprints(sink, { shape: null, line: [[0, 0], [0, 20]], ground: () => 0, wander: 0, step: 3, long: 2, foot: CLAWED_FOOT }); // prettier-ignore
  assert.equal(at.length, steps * 4);
  const [pad, one, middle, other] = at.map(({ elements }) => ({
    x: elements[12],
    z: elements[14],
    turned: Math.atan2(elements[8], elements[10]),
  }));
  for (const claw of [one, middle, other]) assert.ok(claw.z > pad.z + 0.5);
  assert.ok((one.x - middle.x) * (other.x - middle.x) < 0 && (one.turned - middle.turned) * (other.turned - middle.turned) < 0);
});

test('a gallop leaves four open shoes to a stride, on both sides of its line', () => {
  const given = [],
    count = layHoofprints({ add: (shape, color, at) => given.push(at.clone()) }, { shape: null, line: [[0, 0], [0, 17.5]], ground: () => 2 }), // prettier-ignore
    places = given.map(({ elements }) => [elements[12], elements[13], elements[14]]);
  assert.equal(count, 16);
  assert.equal(given.length, 16 * 7);
  assert.ok(places.every(([x, y, z]) => Math.abs(x) < 0.5 && y === 2 && z > -0.2 && z < 17.7));
  assert.ok(places.some(([x]) => x > 0.25) && places.some(([x]) => x < -0.25));
  // the shoe is open behind: nothing of the first lies straight behind its middle
  const first = places.slice(0, 7);
  assert.ok(Math.max(...first.map(([, , z]) => z)) > -Math.min(...first.map(([, , z]) => z)));
});
