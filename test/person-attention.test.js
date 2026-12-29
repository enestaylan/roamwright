import assert from 'node:assert/strict';
import test from 'node:test';
import { Object3D } from 'three';
import { createAttention } from '../motion/people/person-attention.js';

// Somebody at a place of the world, turned: the bones that are heeded with, and no body.
function stands({ at = [0, 0, 0], yaw = 0 } = {}) {
  const [holder, root, chest, head, lid] = Array.from({ length: 5 }, () => new Object3D());
  holder.add(root.add(chest.add(head.add(lid))));
  holder.position.set(...at);
  holder.rotation.y = yaw;
  holder.updateMatrixWorld(true);
  const face = { eye: [new Object3D(), new Object3D()], corner: [new Object3D(), new Object3D()], felt: 1 };
  return { root, chest, head, lid, lidA: 0.2, headSize: 1, face };
}
// Some seconds of it, frame by frame, as after a movement that sets what it poses anew.
function run(figure, heeds, from, to, about, seen = () => {}) {
  for (let t = from; t < to; t += 1 / 60) {
    figure.chest.rotation.set(0, 0, 0);
    figure.head.rotation.set(0, 0, 0);
    heeds.update(t, about);
    seen(t);
  }
}
const turned = ({ chest, head, face }) => chest.rotation.y + head.rotation.y + face.eye[0].rotation.y;

test('a visitor who comes near is looked at wherever somebody stands, the eyes first, and gets a nod and a smile', () => {
  const figure = stands({ at: [20, 3, -5], yaw: 1 }),
    heeds = createAttention(figure, { seed: 0.3 }),
    ahead = 1.6, // where they stand, from the way the person faces: the way 1 and 0.6 to the side
    visitor = { x: 20 + 3 * Math.sin(ahead), y: 3 + 1.67, z: -5 + 3 * Math.cos(ahead) };
  run(figure, heeds, 0, 2, { visitor: { x: 90, y: 5, z: 0 } });
  assert.equal(heeds.minds(), false);
  let eyes = null,
    head = null,
    nod = 0;
  run(figure, heeds, 2, 5, { visitor }, t => {
    if (eyes === null && figure.face.eye[0].rotation.y > 0.2) eyes = t;
    if (head === null && figure.head.rotation.y > 0.2) head = t;
    nod = Math.max(nod, figure.head.rotation.x);
  });
  assert.equal(heeds.minds(), true);
  assert.ok(eyes < head, `eyes ${eyes}, head ${head}`);
  assert.ok(Math.abs(turned(figure) - 0.6) < 0.02, `looks ${turned(figure)}`);
  assert.ok(figure.chest.rotation.y > 0.05);
  assert.ok(nod > 0.1);
  assert.ok(figure.face.corner[0].position.y > 0.004);
  // gone again: nobody is minded any more, and the smile goes with them
  run(figure, heeds, 5, 9, { visitor: { x: 40, y: 5, z: 0 } });
  assert.equal(heeds.minds(), false);
  assert.ok(figure.face.corner[0].position.y < 0.0005);
});

test('the eyes keep to somebody lower through the nod and the bow of the movement, and the face stays up', () => {
  const figure = stands(),
    heeds = createAttention(figure, { seed: 0.3 }),
    visitor = { x: 0, y: 1.37, z: 1.2 },
    wanted = Math.atan2(visitor.y - 1.67, visitor.z),
    bow = 0.12;
  let off = 0,
    up = 0;
  for (let t = 0; t < 4.5; t += 1 / 60) {
    figure.chest.rotation.set(bow / 2, 0, 0);
    figure.head.rotation.set(bow / 2, 0, 0);
    heeds.update(t, { visitor });
    if (t < 0.7) continue;
    const head = -figure.chest.rotation.x - figure.head.rotation.x;
    off = Math.max(off, Math.abs(head - figure.face.eye[0].rotation.x - wanted));
    if (t > 3.5) up = head;
  }
  assert.ok(off < 0.05, `the eyes ${off} rad beside them`);
  assert.ok(up > wanted / 2, `the head at ${up} of ${wanted}`);
});

test('nobody turns to what is behind them, and who only stands there is not looked after', () => {
  const figure = stands(),
    heeds = createAttention(figure);
  run(figure, heeds, 0, 3, { visitor: { x: 0, y: 1.7, z: -2 } });
  assert.ok(Math.abs(turned(figure)) < 0.01);
  const other = createAttention(figure, { seed: 0.7 });
  let furthest = 0;
  run(
    figure,
    other,
    0,
    60,
    { others: [{ x: 3, y: 0, z: 3, vx: 0, vz: 0 }] },
    () => (furthest = Math.max(furthest, Math.abs(turned(figure)))),
  );
  assert.ok(furthest < 0.01);
});

test('whoever walks past is followed, and a sight is looked at while nobody does', () => {
  const figure = stands(),
    passer = { x: -3, y: 0, z: 4, vx: 1, vz: 0 },
    heeds = createAttention(figure, { seed: 0.21 });
  let followed = 0;
  run(figure, heeds, 0, 40, { others: [passer] }, t => {
    passer.x = 3 * Math.sin(t / 3);
    if (Math.abs(turned(figure) - Math.atan2(passer.x, passer.z)) < 0.06 && Math.abs(turned(figure)) > 0.1) followed++;
  });
  assert.ok(followed > 300, `${followed} frames`);
  const sights = createAttention(figure, { seed: 0.21, sights: [{ x: 2, y: 5, z: 4 }] });
  let up = 0;
  run(figure, sights, 0, 40, {}, () => (up = Math.min(up, figure.head.rotation.x)));
  assert.ok(up < -0.2);
});

test('they breathe and blink, and nothing jumps', () => {
  const figure = stands(),
    heeds = createAttention(figure, { seed: 0.6, sights: [{ x: 2, y: 2, z: 4 }] });
  let blinks = 0,
    shut = false,
    before = null,
    leap = 0;
  const heights = [];
  run(figure, heeds, 0, 60, {}, () => {
    const down = figure.lid.rotation.x > -0.02;
    if (down && !shut) blinks++;
    shut = down;
    heights.push(figure.chest.position.y);
    if (before !== null) leap = Math.max(leap, Math.abs(figure.head.rotation.y - before));
    before = figure.head.rotation.y;
  });
  assert.ok(blinks > 8 && blinks < 30, `${blinks} blinks a minute`);
  assert.ok(Math.max(...heights) - Math.min(...heights) > 0.005);
  assert.ok(leap < 0.05);
});
