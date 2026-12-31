import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera } from 'three';
import { fallSeconds, fallSpeed } from '../motion/physics/free-fall.js';
import { createPlayer } from '../motion/visitor/player.js';
import { createSpaces } from '../motion/solids/spaces.js';

const FRAME = 1 / 60,
  EYE = 1.7;

// Someone who walks east over `ground` at 4 m/s: what their eye and the camera do, frame by frame.
function walkOver(ground, seconds, options = {}) {
  const spaces = createSpaces({ id: 'floor', ground }),
    landings = [],
    walker = createPlayer(spaces, { eye: EYE, walk: 4, dropHeight: 0.7, onLand: speed => landings.push(speed), ...options }),
    camera = new PerspectiveCamera(),
    frames = [];
  walker.place(0, 0, -Math.PI / 2);
  walker.input.forward = 1;
  for (let i = 0; i < seconds / FRAME; i++) {
    walker.update(FRAME);
    walker.applyCamera(camera);
    const { x, y, grounded } = walker.player;
    frames.push({ x, y, grounded, seen: camera.position.y, falling: walker.falling(), roll: camera.rotation.z });
  }
  return { frames, landings, walker };
}

const cliff = height => x => (x < 2 ? 0 : -height);
const pulls = frames => frames.slice(2).map((f, i) => (f.seen - 2 * frames[i + 1].seen + frames[i].seen) / FRAME ** 2);

test('a walker who steps off a height falls for the time and to the speed of a true fall', () => {
  for (const height of [3, 12, 60, 250]) {
    const { frames, landings } = walkOver(cliff(height), 12),
      left = frames.findIndex(f => !f.grounded),
      landed = frames.findIndex((f, i) => i > left && f.grounded);
    assert.ok(Math.abs((landed - left) * FRAME - fallSeconds(height)) < 0.04, `${height} m in ${(landed - left) * FRAME} s`);
    assert.equal(landings.length, 1);
    assert.ok(Math.abs(landings[0] - fallSpeed(height)) < 0.25, `${height} m at ${landings[0]} m/s`);
    assert.equal(frames.at(-1).y, EYE - height);
  }
});

test('the edge gives no jerk, the air takes no way, and the landing is no dead stop', () => {
  const { frames } = walkOver(cliff(12), 5),
    left = frames.findIndex(f => !f.grounded),
    landed = frames.findIndex((f, i) => i > left && f.grounded);
  assert.ok(Math.max(...pulls(frames.slice(0, landed - 1)).map(Math.abs)) < 9.81 * 1.05);
  assert.ok(Math.abs(frames[left + 20].x - frames[left + 19].x - 4 * FRAME) < 1e-3);
  assert.ok(frames[landed].seen < frames[landed].y - 0.1, 'the eye goes on down as the feet stand');
  const lowest = Math.min(...frames.map(f => f.seen));
  assert.ok(lowest > EYE * 0.45 - 12 && lowest < EYE - 12.3);
  assert.ok(Math.abs(frames.at(-1).seen - (EYE - 12)) < 0.002, 'and comes up again');
});

test('a step down is no faster than a fall and no glide, and stairs are gone down without a hop', () => {
  const step = walkOver(cliff(0.4), 2.5).frames;
  assert.ok(step.every(f => f.grounded));
  assert.ok(Math.min(...pulls(step)) > -9.81 * 1.05);
  const edge = step.findIndex(f => f.x >= 2),
    down = step.findIndex(f => f.y < EYE - 0.36);
  assert.ok((down - edge) * FRAME < 1.6 * fallSeconds(0.4), `${(down - edge) * FRAME} s`);
  const stairs = walkOver(x => -0.18 * Math.max(0, Math.min(20, Math.floor((x - 1) / 0.3))), 3.5).frames;
  assert.ok(stairs.every((f, i) => f.grounded && (!i || f.seen <= stairs[i - 1].seen + 1e-6)));
  assert.ok(Math.abs(stairs.at(-1).seen - (EYE - 3.6)) < 0.005);
});

test('one who walks down a slope to a cliff leaves it at the speed they went down at', () => {
  const { frames } = walkOver(x => (x < 6 ? -0.6 * x : -40), 4),
    left = frames.findIndex(f => !f.grounded);
  assert.ok(Math.abs(frames[left].falling - 0.6 * 4) < 0.4, `${frames[left].falling}`);
});

test('only a fast fall shakes the view, and being placed ends it', () => {
  const jump = walkOver(cliff(3), 3).frames;
  assert.ok(Math.max(...jump.map(f => Math.abs(f.roll))) < 0.0005);
  const { frames, walker } = walkOver(cliff(400), 6);
  assert.ok(Math.max(...frames.map(f => Math.abs(f.roll))) > 0.002);
  assert.ok(walker.falling() > 40);
  walker.place(0, 0);
  assert.equal(walker.falling(), 0);
  const camera = new PerspectiveCamera();
  walker.applyCamera(camera);
  assert.equal(camera.rotation.z, 0);
  assert.ok(Math.abs(camera.position.y - EYE) < 1e-9);
});

test('one who stops flying low down keeps no more of the climb than a jump', () => {
  const spaces = createSpaces({ id: 'floor', ground: () => 0 }),
    walker = createPlayer(spaces, { eye: EYE, jumpSpeed: 4.6, fly: 40 });
  walker.place(0, 0, 0);
  walker.input.fly = true;
  walker.input.up = 1;
  for (let i = 0; i < 6; i++) walker.update(FRAME);
  walker.input.fly = false;
  walker.input.up = 0;
  const from = walker.player.y;
  let top = from;
  for (let i = 0; i < 180; i++) {
    walker.update(FRAME);
    top = Math.max(top, walker.player.y);
  }
  assert.ok(top - from < 1.1);
  assert.equal(walker.player.y, EYE);
});

test('a walker comes to the face of a ledge, and not up a slope that is too steep', () => {
  const comesTo = rises => {
    const spaces = createSpaces({ id: 'floor', ground: () => 0 }),
      walker = createPlayer(spaces, { eye: EYE });
    // it rises from 4 m on
    spaces.addOverhead({ ground: x => (x < 4 ? -Infinity : rises(x - 4)), wall: () => false });
    walker.place(0, 0, -Math.PI / 2);
    walker.input.forward = 1;
    for (let i = 0; i < 6 / FRAME; i++) walker.update(FRAME);
    return walker.player;
  };
  for (const high of [0.9, 1.15, 1.5]) {
    const { x, y } = comesTo(() => high);
    assert.ok(x > 3.9 && x < 4 && y === EYE, `${high} m high: ends ${(4 - x).toFixed(2)} m before it`);
  }
  const steep = comesTo(x => x * 1.4);
  assert.ok(steep.y < EYE + 0.2, `on the slope ${(steep.y - EYE).toFixed(2)} m up`);
  assert.ok(comesTo(x => Math.min(x * 0.5, 2)).y > EYE + 1.9, 'and goes up an easy one');
});
