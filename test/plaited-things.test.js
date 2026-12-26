/** Plaits, what is wound round a post, paint on its round, cloth laid out and things hung by any end: where they lie and what hangs from them. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { cover } from '../geometry/props/bound-cloth.js';
import { standing } from '../geometry/props/craft.js';
import { hungThing } from '../geometry/props/hung-thing.js';
import { laidCloth } from '../geometry/props/laid-cloth.js';
import { crossings, plait, wrap } from '../geometry/props/plait-parts.js';
import { roundPaint } from '../geometry/props/round-paint.js';
import { THINGS } from '../geometry/props/thing-kinds.js';

function made(write) {
  const into = new GB(),
    joints = write(into),
    { position, color } = into.parts(false),
    places = [];
  for (let i = 0; i < position.length; i += 3) places.push([position[i], position[i + 1], position[i + 2]]);
  assert.ok(places.length > 0 && places.flat().every(Number.isFinite));
  const span = axis => [Math.min(...places.map(place => place[axis])), Math.max(...places.map(place => place[axis]))];
  return { joints, places, color: [...color], x: span(0), y: span(1), z: span(2), drawn: into.drawn / 3 };
}
const near = (value, wanted, off, what) => assert.ok(Math.abs(value - wanted) <= off, `${what}: ${value}, not ${wanted}`),
  placeOf = ({ at }) => new Vector3().setFromMatrixPosition(at).toArray();

test('a plait hangs from its joint to where it is told, as deep as its sag, and gives places along it to hang things from', () => {
  const { x, y, joints } = made(into => plait(into, { to: [8, 0, 0], sag: 0.9, broad: 0.1, hangs: 4 }));
  near(x[0], 0, 0.06, 'it starts at its joint');
  near(x[1], 8, 0.06, 'and ends there');
  near(y[0], -0.9, 0.08, 'its middle');
  assert.equal(joints.hangs.length, 4);
  const [first, second] = joints.hangs.map(placeOf);
  assert.ok(second[1] < first[1] && second[1] > -1, 'lower towards its middle');
});

test('a plait lies along the places it is given, runs to another part, and is refused where it is told neither', () => {
  const { x, z } = made(into => plait(into, { through: [[0, 0, 0], [0, 0, 1], [2, 0, 1]], broad: 0.08 })); // prettier-ignore
  near(x[1], 2, 0.06, 'its end');
  near(z[1], 1, 0.08, 'its bend');
  const other = made(into => plait(into, { at: standing(1, 2, 0), joins: { at: standing(1, 2, 5) } }));
  near(other.z[1], 5, 0.08, 'the other part');
  assert.throws(() => plait(new GB(), {}), /joins.*to.*through/s);
});

test('the strands of a plait take a color each, and one seen from afar has fewer crossings', () => {
  const tones = cloth => new Set(made(into => plait(into, { to: [2, 0, 0], cloth })).color.map(value => value.toFixed(2))).size;
  assert.ok(tones([0xa03020, 0x2030a0, 0x30a040]) > tones(0xa03020));
  assert.ok(crossings(4, 0.1, 0) > crossings(4, 0.1, 2));
  assert.ok(crossings(4, 0.1, 1) > crossings(4, 0.2, 1), 'a broad one has longer strands');
});

test('what is wound round a post stays about it, a turn over the other, and leaves its ends where they are told', () => {
  const { places, y, joints } = made(into =>
    wrap(into, { wide: 0.4, up: 1, turns: 3, broad: 0.1, slips: 0, tails: 4, tail: 0, spreads: Math.PI * 2 }),
  );
  for (const [px, , pz] of places) assert.ok(Math.hypot(px, pz) > 0.18 && Math.hypot(px, pz) < 0.31);
  near(y[1] - y[0], 0.1 + 3 * 0.102, 0.06, 'three turns');
  assert.equal(joints.ends.length, 4);
  const quarters = new Set(joints.ends.map(end => Math.round(Math.atan2(placeOf(end)[0], placeOf(end)[2]) / (Math.PI / 2) + 4) % 4));
  assert.equal(quarters.size, 4, 'one to each side');
  const tailed = made(into => wrap(into, { wide: 0.4, up: 1, tails: 2, tail: 0.6 }));
  assert.ok(tailed.y[0] < 0.7, 'its tails hang');
});

test('paint lies on the round of what it is on, a hand over it, and says where something is stuck in it', () => {
  const { places, joints } = made(into =>
    roundPaint(into, {
      wide: 0.8,
      proud: 0.01,
      dabs: [{ at: [0, 1], wide: 0.7 }],
      strokes: [{ line: [[-0.2, 0.4], [0.3, 0.5]], wide: 0.1 }], // prettier-ignore
      holds: [[0.2, 1]],
    }),
  );
  for (const [px, , pz] of places) near(Math.hypot(px, pz), 0.41, 0.012, 'on the bark');
  assert.equal(joints.places.length, 1);
  near(Math.atan2(placeOf(joints.places[0])[0], placeOf(joints.places[0])[2]), 0.2 / 0.4, 0.02, 'round it, not across it');
});

test('a cloth laid out follows the ground under it, and is staked at its corners where it is told to be', () => {
  const groundAt = (x, z) => 0.3 * x + 0.1 * z,
    at = standing(4, groundAt(4, 2), 2, 0.5),
    { places, joints } = made(into => laidCloth(into, { at, wide: 2, deep: 1.4, creases: 0.02, groundAt }));
  for (const [x, y, z] of places) near(y - groundAt(x, z), 0.02, 0.05, 'on the slope');
  assert.equal(joints.corners.length, 4);
  const lying = made(into => laidCloth(into, {})),
    staked = made(into => laidCloth(into, { pegs: true }));
  assert.ok(staked.drawn > lying.drawn && staked.y[1] > lying.y[1]);
});

test('a thing hangs by the end it is told, all of it under its joint, and another hangs from it', () => {
  const at = standing(1, 3, 2),
    { y, x, joints } = made(into => hungThing(into, { at, thing: THINGS.jug, by: 'foot' }));
  near(y[1], 3, 1e-5, 'its upper end is at the joint');
  near((x[0] + x[1]) / 2, 1, 1e-5, 'and it hangs straight under it');
  near(placeOf(joints.end)[1], y[0], 1e-5, 'the next is hung from its lower end');
  const small = made(into => hungThing(into, { thing: THINGS.jug, by: 'foot', size: 0.5 }));
  near(small.y[0], (y[0] - 3) / 2, 1e-4, 'half as large');
  assert.throws(() => hungThing(new GB(), { thing: THINGS.jug, by: 'ear' }), /ear/);
  assert.throws(() => hungThing(new GB(), {}), /row/);
});

test('of a list of things a row of joints takes one after another', () => {
  const tall = seed => made(into => hungThing(into, { thing: [THINGS.jug, THINGS.table], by: 'foot', seed })).y[0];
  assert.notEqual(tall(2).toFixed(1), tall(3).toFixed(1));
  assert.equal(tall(2), tall(2));
});

test('a cover has a joint at each corner of its hem, to lash it down by', () => {
  const { joints, y } = made(into => cover(into, { wide: 2, deep: 1, over: 1, hangs: 0.9, uneven: 0 }));
  assert.equal(joints.corners.length, 4);
  for (const corner of joints.corners) near(placeOf(corner)[1], y[0], 0.12, 'at its hem');
  assert.equal(new Set(joints.corners.map(corner => placeOf(corner).map(Math.sign).join())).size, 4);
});
