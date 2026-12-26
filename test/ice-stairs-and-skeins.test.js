/** Ice by the piece, a stair that winds round its post, pools in the open, birds in a V, a herd far off, an antlered skull. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GB } from '../geometry/builder/builder.js';
import { arm } from '../geometry/people/arm-part.js';
import { hand } from '../geometry/people/hand-part.js';
import { vineWeb } from '../geometry/props/line-parts.js';
import { beastSkull } from '../geometry/props/bone-parts.js';
import { flake } from '../geometry/props/flake-part.js';
import { iceBlock, icicles } from '../geometry/props/ice-parts.js';
import { houseShell } from '../geometry/props/ruin-parts.js';
import { windingStair } from '../geometry/towns/winding-stair.js';
import { laidHide } from '../geometry/towns/yard-parts.js';
import { mulberry32 } from '../math/numbers/random.js';
import { createBirdSkeins } from '../rendering/animals/bird-skeins.js';
import { layStillHerd, thinnedBeast } from '../rendering/animals/still-beast.js';
import { createOpenPools } from '../rendering/water/open-pools.js';

function boundsOf(stuff, write) {
  const into = new GB(),
    joints = write({ [stuff]: into }),
    { position } = into.parts(false),
    low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  position.forEach((value, i) => {
    assert.ok(Number.isFinite(value));
    low[i % 3] = Math.min(low[i % 3], value);
    high[i % 3] = Math.max(high[i % 3], value);
  });
  return { joints, low, high, corners: position.length / 3 };
}

test('a block of ice stands as high over the ground as it is told, its foot in it', () => {
  const { low, high } = boundsOf('ice', into => iceBlock(into, { wide: 5, high: 3, deep: 4, lean: 0 }));
  assert.ok(low[1] < -0.8 && high[1] > 2.2 && high[1] < 3.6, `${low[1]} to ${high[1]}`);
});

test('icicles hang down from their edge, none longer than the longest', () => {
  const { low, high } = boundsOf('ice', into => icicles(into, { wide: 6, count: 20, long: 2, thick: 0.2 }));
  assert.ok(high[1] <= 1e-6 && low[1] >= -2 && low[1] < -1.2);
  assert.ok(low[0] > -3.4 && high[0] < 3.4);
});

test('a winding stair rises from floor to floor within its breadth, and gives back its head', () => {
  for (const pierced of [false, true]) {
    const { low, high, joints } = boundsOf('trim', into => windingStair(into, { wide: 3, high: 5.2, above: 1, pierced }));
    assert.ok(low[1] > -0.01 && Math.abs(high[1] - 6.2) < 0.02);
    assert.ok(Math.max(-low[0], -low[2], high[0], high[2]) < 1.75);
    assert.ok(Math.abs(joints.head.at.elements[13] - 5.2) < 1e-6);
    assert.equal(joints.solids.length, 1);
  }
});

test('a shell has its door where it is told', () => {
  const into = new GB(),
    { door } = houseShell(into, { wide: 11, deep: 11, high: 16, door: 2.2, doorAside: 0, windows: 0, fallen: 0 });
  assert.ok(Math.abs(door.at.elements[12]) < 1e-9);
});

test('pools in the open are one mesh, each in its place and thinned to nothing at its edge', () => {
  const pools = [{ x: 0, y: 0, z: 0, wide: 10 }, { x: 40, y: 1, z: 5, wide: 6, deep: 3 }], // prettier-ignore
    { geometry } = createOpenPools({ pools }),
    { position, color } = geometry.attributes;
  assert.equal(color.itemSize, 4);
  geometry.computeBoundingBox();
  assert.ok(geometry.boundingBox.max.x > 41 && geometry.boundingBox.max.x < 45);
  const alphas = Array.from({ length: position.count }, (_, i) => color.getW(i));
  assert.ok(alphas.includes(0) && Math.max(...alphas) > 0.9);
});

test('birds fly in a V behind the first, and come round again', () => {
  const { mesh, update, dispose } = createBirdSkeins({ skeins: [{ x: 0, y: 50, z: 0, count: 5 }], speed: 10, loop: 100, wings: 2 }),
    at = i => new THREE.Vector3().setFromMatrixPosition(mesh.getMatrixAt(i, new THREE.Matrix4()) ?? new THREE.Matrix4().fromArray(mesh.instanceMatrix.array, i * 16)); // prettier-ignore
  update(3);
  const places = [0, 1, 2, 3, 4].map(at);
  assert.ok(Math.abs(places[0].z - 30) < 1e-6);
  assert.ok(
    places.slice(1).every(({ z }) => z < 29),
    'all behind the first',
  );
  assert.ok(places[1].x * places[2].x < 0, 'on either side of it');
  update(13);
  assert.ok(Math.abs(at(0).z - 30) < 1e-6);
  dispose();
});

test('a herd far off is laid where its middle is, of beasts made light', () => {
  const box = new THREE.BoxGeometry(0.5, 1, 1.5, 12, 12, 12).toNonIndexed(),
    white = new Float32Array(box.attributes.position.count * 3).fill(0.5),
    beast = thinnedBeast({ position: box.attributes.position.array, normal: box.attributes.normal.array, color: white }, 0.3),
    into = new GB();
  assert.ok(beast.attributes.position.count < box.attributes.position.count / 3);
  const places = layStillHerd(into, [beast, beast], { x: 100, z: -50, count: 12, spread: 20, ground: () => 3, random: mulberry32(4) });
  assert.equal(places.length, 12);
  assert.ok(places.every(({ x, z }) => Math.hypot(x - 100, z + 50) <= 20));
  assert.ok(into.parts(false).position.every((value, i) => Number.isFinite(value) && (i % 3 !== 1 || value > 2.3)));
});

test('an antlered skull has points on its horns', () => {
  const plain = boundsOf('clay', into => beastSkull(into, { long: 0.4, horns: 0.9 })),
    antlered = boundsOf('clay', into => beastSkull(into, { long: 0.4, horns: 0.9, tines: 5 }));
  assert.ok(antlered.corners > plain.corners && antlered.high[1] > plain.high[1] - 1e-6);
});

test('a part made for a house goes where it is told in a bare table of builders too, and leaves their frames as they were', () => {
  const kit = { cloth: new GB(), wood: new GB(), lean: false },
    frame = new THREE.Matrix4().makeTranslation(100, 0, 0);
  kit.cloth.M = kit.wood.M = frame;
  laidHide(kit, { aside: 5, ahead: 2 });
  const { position } = kit.cloth.parts(false);
  assert.ok(Math.abs(position[0] - 105) < 1.5 && Math.abs(position[2] - 2) < 1.5);
  assert.equal(kit.cloth.M, frame);
  assert.deepEqual(Object.keys(kit), ['cloth', 'wood', 'lean']);
});

test('a flake lies in the builder of its stuff, in a table as in one builder', () => {
  const kit = { stone: new GB() };
  flake(kit, { long: 0.3 });
  assert.ok(kit.stone.count > 0);
});

test('an arm and its hand go into a kit of builders where its own frame stands', () => {
  const kit = { cloth: new GB(), stone: new GB() };
  kit.cloth.M = kit.stone.M = new THREE.Matrix4().makeTranslation(0, 0, 50);
  const { wrist } = arm(kit, {});
  hand(kit, { at: wrist.at, fits: wrist });
  const { position } = kit.cloth.parts(false);
  assert.ok(position.length > 300 && position.every((value, i) => i % 3 !== 2 || value > 49));
});

test('a web of vines hangs between its two ends and down to the ground, and not under it', () => {
  const into = new GB();
  vineWeb(into, { from: [-3, 4.4, 0], to: [3, 3.8, 0], ropes: 9, hung: 6 });
  const box = into.build().boundingBox ?? new THREE.Box3().setFromBufferAttribute(into.build().attributes.position);
  assert.ok(box.min.y > -0.06 && box.min.y < 0.1 && box.max.y > 4 && box.max.y < 4.8);
  assert.ok(box.min.x < -2.8 && box.min.x > -3.4 && box.max.x > 2.8 && box.max.x < 3.4);
  const off = new GB();
  vineWeb(off, { at: new THREE.Matrix4().makeTranslation(0, 0, 40) });
  const { position } = off.parts(false);
  assert.ok(
    position.every((value, i) => i % 3 !== 2 || value > 38),
    'it hangs where it is put',
  );
});
