// The bird a visitor is in flight: it follows whoever steers it without a jump, by the weight it has, and the eye behind it keeps out of walls.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { birdKind } from '../geometry/animals/bird-breeds.js';
import { birdFrame } from '../geometry/animals/bird-frame.js';
import { createSpring } from '../math/numbers/spring.js';
import { mulberry32 } from '../math/numbers/random.js';
import { POSE, WING } from '../motion/animals/bird-pose.js';
import { createSteeredBird } from '../motion/animals/steered-bird.js';
import { addHouses } from '../motion/solids/house-solids.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { createBirdReins } from '../motion/visitor/bird-reins.js';
import { createPlayer } from '../motion/visitor/player.js';
import { createVisitorBird } from '../rendering/animals/visitor-bird.js';

const FRAME = 1 / 60,
  SHUTS = [POSE.wing + WING.shut, POSE.wing + WING.count + WING.shut],
  eagle = birdFrame(birdKind('eagle'));

// A bird, and what takes it along: `go(seconds, { speed, yaw, pitch })` as a player's own ease does it, telling the most any number of its pose moved in a frame.
function flown(kind = eagle) {
  const bird = createSteeredBird(kind, { random: mulberry32(3) }),
    way = { vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0 },
    about = { room: 100 },
    last = new Float32Array(POSE.count).fill(NaN),
    kept = 1 - Math.exp(-6 * FRAME);
  function go(seconds, { speed = 0, turns = 0, pitch = 0 } = {}) {
    let most = 0;
    for (let i = 0; i < Math.round(seconds / FRAME); i++) {
      way.yaw += turns * FRAME;
      way.pitch = pitch;
      way.vx += (-Math.sin(way.yaw) * Math.cos(pitch) * speed - way.vx) * kept;
      way.vy += (Math.sin(pitch) * speed - way.vy) * kept;
      way.vz += (-Math.cos(way.yaw) * Math.cos(pitch) * speed - way.vz) * kept;
      bird.update(FRAME, way, about);
      for (let n = 0; n < POSE.count; n++) {
        assert.ok(Number.isFinite(bird.pose[n]), `number ${n} of its pose`);
        if (!SHUTS.includes(n)) most = Math.max(most, Math.abs(bird.pose[n] - last[n]) || 0);
        last[n] = bird.pose[n];
      }
    }
    return most;
  }
  return { bird, way, go };
}

test('a spring comes to its goal without passing it, at any frame rate', () => {
  const [fine, coarse] = [createSpring(), createSpring()];
  for (let i = 0; i < 120; i++) assert.ok(fine.towards(1, 6, 1 / 120) <= 1);
  for (let i = 0; i < 10; i++) coarse.towards(1, 6, 1 / 10);
  assert.ok(fine.at > 0.98);
  assert.ok(Math.abs(fine.at - coarse.at) < 1e-9);
  const after = createSpring();
  for (let i = 0; i < 300; i++) after.towards(i * 0.1, 6, 0.05, 2);
  assert.ok(Math.abs(after.at - 29.9) < 1e-6, 'and does not hang back from a goal whose speed it is told');
});

test('its wings lie open and still where nobody steers it, and beat softly as it climbs or goes along', () => {
  const { bird, go } = flown();
  go(2);
  assert.ok(go(20) < 1e-3 && bird.strokes === 0 && bird.roll === 0, 'left alone nothing of it moves');
  go(20, { speed: 24 });
  assert.ok(bird.strokes > 0 && bird.strokes < 20, `a few beats now and then: ${bird.strokes}`);
  go(2, { speed: 24, pitch: 0.6 });
  assert.ok(bird.beating > 0.4 && bird.beating < 0.6, `softly up: ${bird.beating}`);
});

test('it looks where its visitor looks, and leans a little into a turn, its left wing down in one to the left', () => {
  const { bird, way, go } = flown();
  go(1.5, { speed: 24, turns: 0.8 });
  assert.ok(bird.roll < -0.05 && bird.yaw === way.yaw, `${bird.roll}`);
  go(3, { speed: 24, turns: -6 });
  assert.ok(bird.roll > 0.2 && bird.roll < 0.25, `and never far: ${bird.roll}`);
});

test('no number of its pose jumps, whatever is asked of it', () => {
  const { go } = flown(),
    chance = mulberry32(11);
  let most = 0;
  for (let i = 0; i < 40; i++)
    most = Math.max(
      most,
      go(0.2 + chance() * 1.2, {
        speed: chance() < 0.3 ? 0 : chance() * 90 - 20,
        turns: (chance() - 0.5) * 8,
        pitch: (chance() - 0.5) * 2,
      }),
    );
  assert.ok(most < 0.2, `the most in a frame: ${most}`);
});

const HOUSE = { points: [[-6, 6], [6, 6], [6, 16], [-6, 16]], y0: 0, y1: 12 }; // prettier-ignore

function visitorIn(options = {}) {
  const spaces = createSpaces({ id: 'yard', flyable: true, bound: 300 }),
    { player, input, update, applyCamera, liftOff } = createPlayer(spaces, { fly: 24, flyFast: 70, solidClearance: 1.2, gravity: 24 }),
    camera = new THREE.PerspectiveCamera(),
    parent = new THREE.Group();
  camera.rotation.order = 'YXZ';
  Object.assign(camera, { fov: 68, aspect: 16 / 9 });
  camera.updateProjectionMatrix();
  addHouses(spaces, [HOUSE]);
  const bird = createVisitorBird({ parent, spaces, player, input, ...options });
  function go(seconds, each = () => {}) {
    for (let i = 0; i < Math.round(seconds / FRAME); i++) {
      update(FRAME);
      applyCamera(camera);
      bird.update(FRAME);
      bird.applyTo(camera);
      each();
    }
  }
  const away = () => Math.hypot(camera.position.x - player.x, camera.position.y - player.y, camera.position.z - player.z);
  return { spaces, player, input, camera, bird, go, away, liftOff };
}

test('on foot nothing is changed; taking off the eye draws back, and landing it comes home', () => {
  const { player, input, bird, go, away, liftOff } = visitorIn();
  player.z = -40;
  go(0.5);
  assert.ok(away() === 0 && !bird.isShown());
  input.fly = true;
  liftOff();
  let before = away(),
    most = 0;
  go(2, () => {
    most = Math.max(most, Math.abs(away() - before));
    before = away();
  });
  assert.ok(away() > 2.5 && bird.isShown() && most < 0.25, `${away()} m behind, ${most} m in a frame`);
  input.fly = false;
  go(4);
  assert.ok(player.grounded && away() === 0 && !bird.isShown());
});

test('at their lowest it glides a hand’s breadth over the ground, and stays where it is left without the picture moving', () => {
  const { player, input, camera, bird, go } = visitorIn();
  Object.assign(player, { x: 0, y: 8, z: -40, yaw: 0 });
  input.fly = true;
  bird.settle();
  input.up = -1;
  go(3);
  input.up = 0;
  go(1);
  const breast = bird.group.position.y - 0.17 * 0.6;
  assert.ok(breast > 0.05 && breast < 0.2, `${breast} m over the ground`);
  const [eye, at] = [camera.position.clone(), bird.group.position.clone()];
  go(12, () => assert.ok(camera.position.distanceTo(eye) < 1e-3 && bird.group.position.distanceTo(at) < 1e-3));
  assert.ok(bird.isShown());
});

test('the eye is as far behind it at its lowest as high in the air: the bird does not shrink as it rises', () => {
  const { player, input, camera, bird, go } = visitorIn(),
    far = () => camera.position.distanceTo(bird.group.position);
  Object.assign(player, { x: 0, y: 60, z: -40, yaw: 0, pitch: 0.07 });
  input.fly = true;
  bird.settle();
  go(2);
  const high = far();
  Object.assign(player, { y: 1.7, vy: 0 });
  bird.settle();
  go(4);
  assert.ok(Math.abs(far() - high) < 0.1 * high, `${far()} m behind it over the ground, ${high} m in the air`);
});

test('it is small and low in the picture, whichever way one looks', () => {
  const { player, input, camera, bird, go } = visitorIn(),
    seen = new THREE.Vector3();
  Object.assign(player, { x: 0, y: 60, z: -40, yaw: 0 });
  input.fly = true;
  bird.settle();
  for (const pitch of [0, -0.5, -0.9, 0.4]) {
    player.pitch = pitch;
    go(1);
    camera.updateMatrixWorld();
    seen.copy(bird.group.position).project(camera);
    const span =
      (bird.bird.frame.kind.span * 0.6) /
      camera.position.distanceTo(bird.group.position) /
      (2 * Math.tan((34 * Math.PI) / 180) * camera.aspect);
    assert.ok(Math.abs(seen.x) < 0.01 && seen.y < -0.35 && seen.y > -0.85, `looking ${pitch}: at ${seen.y}`);
    assert.ok(span < 0.08, `${span} of the picture’s width`);
  }
});

test('close to a wall before it the bird is still seen, from the free side', () => {
  const { player, input, camera, bird } = visitorIn();
  Object.assign(player, { x: 0, y: 6, z: 5.7, yaw: Math.PI });
  input.fly = true;
  bird.settle();
  for (let i = 0; i < 30; i++) {
    Object.assign(camera.position, { x: player.x, y: player.y, z: player.z });
    camera.rotation.set(0, player.yaw, 0);
    bird.update(FRAME);
    bird.applyTo(camera);
  }
  assert.ok(bird.isShown() && camera.position.z < 4, `the eye at ${camera.position.z}`);
});

test('the eye is never in a wall nor under the ground, whichever way one turns before a house', () => {
  const { spaces, player, input, camera, bird, go } = visitorIn();
  Object.assign(player, { x: 0, y: 5, z: 3.5, yaw: 0 });
  input.fly = true;
  bird.settle();
  let least = Infinity;
  for (let i = 0; i < 24; i++) {
    player.yaw = i * 0.7;
    player.pitch = Math.sin(i) * 1.2;
    input.forward = i % 3 ? 0 : 0.4;
    go(
      0.3,
      () =>
        (least = Math.min(least, spaces.solids.distance(camera.position.x, camera.position.y, camera.position.z, 40), camera.position.y)),
    );
  }
  assert.ok(least > 0.25, `${least} m from a face`);
});

// Six seconds through a wood: how many frames the eye was among leaves, and whether it kept the bird in the picture and never jumped.
function throughWood(seed, eye) {
  const { spaces, player, input, camera, bird, go, away } = visitorIn({ eye }),
    chance = mulberry32(seed),
    ahead = new THREE.Vector3(),
    was = new THREE.Vector3(),
    seen = new THREE.Vector3();
  spaces.crowns.add(
    Array.from({ length: 90 }, () => ({
      x: (chance() - 0.5) * 60,
      y: 0,
      z: -40 - chance() * 160,
      tall: 9 + chance() * 6,
      wide: 4 + chance() * 3,
    })),
  );
  Object.assign(player, { x: 0, y: 7, z: -30, yaw: 0 });
  input.fly = true;
  bird.settle();
  go(1);
  input.forward = 1;
  let among = 0;
  camera.getWorldDirection(was);
  go(6, () => {
    camera.getWorldDirection(ahead);
    assert.ok(was.angleTo(ahead) < 0.05, `${was.angleTo(ahead)} radians in a frame`);
    was.copy(ahead);
    assert.ok(bird.isShown() && away() > 2, 'never into its head');
    camera.updateMatrixWorld();
    seen.copy(bird.group.position).project(camera);
    assert.ok(Math.abs(seen.x) < 0.6 && Math.abs(seen.y) < 0.9, `in the picture: ${seen.x}, ${seen.y}`);
    if (spaces.crowns.distance(camera.position.x, camera.position.y, camera.position.z, 30) < 0) among++;
  });
  assert.ok(player.z < -120);
  return among;
}
test('through a wood the eye comes nearer before the crowns: the bird is seen all the way, and nothing jumps', () => {
  const sum = eye => [1, 2, 3, 4, 5, 6].reduce((all, seed) => all + throughWood(seed, eye), 0),
    slips = sum({}),
    stays = sum({ slips: 1e-4 });
  assert.ok(stays > 100 && slips < 0.65 * stays, `among leaves for ${slips} frames, and ${stays} where it stays behind`);
});

test('the reins of a bird that is not there yet turn the head, and then a key held looks about it', () => {
  const asked = [],
    told =
      name =>
      (...with_) => (asked.push([name, ...with_]), true),
    keys = new Set(['KeyX']);
  let bird = null;
  const reins = createBirdReins({ make: () => bird, keys, isFlying: () => true, turn: told('turn') });
  reins.look(3, 4, 0.5);
  reins.update(FRAME);
  assert.deepEqual(asked, [['turn', 3, 4, 0.5]]);
  bird = Object.fromEntries(['look', 'letGo', 'update', 'applyTo', 'zoom'].map(name => [name, told(name)]));
  reins.applyTo('camera');
  reins.look(3, 4, 0.5);
  reins.update(FRAME);
  keys.clear();
  reins.update(FRAME);
  assert.deepEqual(asked.slice(1), [['applyTo', 'camera'], ['look', -1.5, -2], ['update', FRAME], ['letGo'], ['update', FRAME]]);
  let isKept = false;
  reins.wheel({ deltaY: 100, preventDefault: () => (isKept = true) });
  assert.ok(isKept && asked.at(-1)[1] > 1);
});

test('the eye keeps out of the leaves of a tree the bird goes past', () => {
  const { spaces, player, input, camera, bird, go } = visitorIn();
  spaces.crowns.add([{ x: 0, y: 0, z: -40, tall: 12, wide: 9 }]);
  assert.ok(Math.abs(spaces.crowns.distance(0, 14, -40, 30) - 2) < 1e-9);
  assert.equal(spaces.crowns.distance(60, 5, 0, 30), 30);
  Object.assign(player, { x: 5.2, y: 7, z: -46, yaw: -1.2 });
  input.fly = true;
  bird.settle();
  go(1.5);
  let least = Infinity;
  for (let i = 0; i < 40; i++) {
    player.yaw += 0.2;
    go(0.1, () => (least = Math.min(least, spaces.crowns.distance(camera.position.x, camera.position.y, camera.position.z, 30))));
  }
  assert.ok(least > 0.1, `${least} m from the leaves`);
});
