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
import { createFollowingEye } from '../motion/visitor/following-eye.js';
import { createPlayer } from '../motion/visitor/player.js';
import { createVisitorBird } from '../rendering/animals/visitor-bird.js';

const FRAME = 1 / 60,
  SHUTS = [POSE.wing + WING.shut, POSE.wing + WING.count + WING.shut],
  eagle = birdFrame(birdKind('eagle'));

// A bird, and what takes it along: `go(seconds, { speed, yaw, pitch })` as a player's own ease does it, telling the most any number of its pose moved in a frame.
function flown(kind = eagle) {
  const bird = createSteeredBird(kind, { random: mulberry32(3) }),
    way = { vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0 },
    about = { isFast: false, isLeft: false, room: 100, over: 60 },
    last = new Float32Array(POSE.count).fill(NaN),
    kept = 1 - Math.exp(-6 * FRAME);
  function go(seconds, { speed = 0, turns = 0, pitch = 0, ...more } = {}) {
    let most = 0;
    Object.assign(about, { isFast: false, isLeft: false }, more);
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

test('it hangs on the spot, beats to gather speed, and glides once it has it', () => {
  const { bird, go } = flown();
  go(2);
  assert.ok(bird.hovering > 0.95 && bird.strokes > 3, 'on the spot');
  go(0.8, { speed: 24 });
  assert.ok(bird.beating > 0.7 && bird.hovering < 0.3, 'setting off');
  go(2.4, { speed: 24 });
  assert.ok(bird.beating < 0.1 && bird.stooping < 0.05, 'gliding');
  const strokes = bird.strokes;
  go(20, { speed: 24 });
  assert.ok(bird.strokes > strokes && bird.strokes < strokes + 25, 'a few beats now and then');
  go(1.2, { speed: 24, pitch: 0.6 });
  assert.ok(bird.beating > 0.8 && bird.pitch > 0.15, 'climbing');
});

test('it leans into a turn, its left wing down in one to the left, and never over', () => {
  const { bird, go } = flown();
  go(3, { speed: 24 });
  go(1.5, { speed: 24, turns: 0.8 });
  assert.ok(bird.roll < -0.44 && bird.roll > -0.79, `an ordinary turn to the left, 25 to 45 degrees: ${bird.roll}`);
  go(3, { speed: 24, turns: -2.4 });
  assert.ok(bird.roll > 0.8 && bird.roll < 1.2, `hard to the right: ${bird.roll}`);
});

test('it stoops where it goes down fast, and throws its wings up to brake', () => {
  const { bird, go } = flown();
  go(2, { speed: 24 });
  go(1.5, { speed: 24, pitch: -0.4 });
  assert.ok(bird.stooping < 0.3, 'on open wings at an easy pace');
  go(1.5, { speed: 70, pitch: -0.9, isFast: true });
  assert.ok(bird.stooping > 0.9 && bird.pitch < -0.7);
  go(1);
  assert.ok(bird.braking > 0.4 && bird.stooping < 0.3);
});

test('no number of its pose jumps, whatever is asked of it', () => {
  const { bird, go } = flown();
  bird.rise();
  const chance = mulberry32(11);
  let most = 0;
  for (let i = 0; i < 40; i++)
    most = Math.max(
      most,
      go(0.2 + chance() * 1.2, {
        speed: chance() < 0.3 ? 0 : chance() * 90 - 20,
        turns: (chance() - 0.5) * 8,
        pitch: (chance() - 0.5) * 2,
        isFast: chance() < 0.4,
      }),
    );
  assert.ok(most < 0.4, `the most in a frame: ${most}`); // a wing that beats goes a fifth of a radian in one
});

test('left alone high up it circles and stays near, and comes back when it is steered', () => {
  const { bird, go } = flown();
  go(7, { isLeft: true });
  assert.ok(bird.isCircling);
  let furthest = 0;
  for (let i = 0; i < 20; i++) {
    go(1, { isLeft: true });
    furthest = Math.max(furthest, Math.hypot(bird.x, bird.z));
    if (i > 2) assert.ok(Math.abs(bird.x) < 1.1 * (3.5 - bird.z), `before their eyes: ${bird.x}, ${bird.z}`);
  }
  assert.ok(furthest > 5 && furthest < 9.5 && bird.beating < 0.1 && Math.abs(bird.roll) > 0.4);
  go(2, { speed: 24 });
  assert.ok(!bird.isCircling && Math.hypot(bird.x, bird.y, bird.z) < 0.3);
});

const HOUSE = { points: [[-6, 6], [6, 6], [6, 16], [-6, 16]], y0: 0, y1: 12 }; // prettier-ignore

function visitorIn(options = {}) {
  const spaces = createSpaces({ id: 'yard', flyable: true, bound: 300 }),
    { player, input, update, applyCamera, liftOff } = createPlayer(spaces, { fly: 24, flyFast: 70, solidClearance: 1.2, gravity: 24 }),
    camera = new THREE.PerspectiveCamera(),
    parent = new THREE.Group();
  camera.rotation.order = 'YXZ';
  addHouses(spaces, [HOUSE]);
  const bird = createVisitorBird({ parent, spaces, player, input, host: {}, ...options });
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

test('brought down and left there it sits: on a roof, a ridge and the ground, not on water nor by a wall', () => {
  const { spaces, player, input, camera, bird, go } = visitorIn();
  const down = (x, y, z, up = -1) => {
    Object.assign(player, { x, y, z, vx: 0, vy: 0, vz: 0, yaw: 0 });
    Object.assign(input, { fly: true, forward: 0, up: 0 });
    bird.settle();
    input.up = up;
    go(1.5);
    input.up = 0;
    go(3);
    return bird.bird.standing;
  };
  assert.equal(down(0, 16, 11), 1, 'on the roof');
  assert.ok(Math.abs(bird.group.position.y - 12 - bird.bird.frame.stands.y) < 0.06, `its feet are on it: ${bird.group.position.y}`);
  assert.ok(camera.position.y < bird.group.position.y + 2 && bird.isShown(), 'and the eye comes down with it');
  const [x, z] = [player.x, player.z],
    strokes = bird.bird.strokes;
  player.yaw = 0.6;
  go(2);
  assert.ok(Math.abs(bird.bird.yaw) < 0.05 && bird.bird.strokes === strokes, 'it turns its head and sits still');
  assert.deepEqual([player.x, player.z], [x, z]);
  let before = bird.group.position.y,
    most = 0;
  input.forward = 1;
  go(2, () => {
    most = Math.max(most, Math.abs(bird.group.position.y - before));
    before = bird.group.position.y;
  });
  assert.ok(bird.bird.standing === 0 && bird.bird.speed > 15 && most < 0.2, `off again without a jump: ${most}`);
  assert.equal(down(0, 3, -40), 1, 'on the ground');
  assert.equal(down(0, 90, -40), 0, 'not in the air');
  assert.equal(down(0, 6, 4.4, 0), 0, 'nor by a wall');
  spaces.space.water = true;
  spaces.space.waterLevel = 1;
  assert.equal(down(0, 3, -40), 0, 'not on water');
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

test('in the bird’s own head the eye is where it was without one, and that is kept', () => {
  const kept = new Map(),
    localStorage = { getItem: name => kept.get(name) ?? null, setItem: (name, value) => kept.set(name, value) },
    first = visitorIn({ name: 'yard', host: { localStorage } });
  first.input.fly = true;
  first.go(2);
  assert.equal(first.bird.press('KeyV'), true);
  first.go(3);
  assert.ok(first.away() < 0.01 && !first.bird.isShown());
  const second = visitorIn({ name: 'yard', host: { localStorage } });
  second.input.fly = true;
  let furthest = 0;
  second.go(2, () => (furthest = Math.max(furthest, second.away())));
  assert.ok(furthest < 0.01);
  assert.equal(second.bird.zoom(1.3), true);
  second.go(3);
  assert.ok(second.away() > 2.5);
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
test('through a wood the eye goes round the crowns: the bird is seen all the way, and nothing jumps', () => {
  const sum = eye => [1, 2, 3, 4, 5, 6].reduce((all, seed) => all + throughWood(seed, eye), 0),
    slips = sum({}),
    stays = sum({ slips: 1e-4 });
  assert.ok(stays > 100 && slips < 0.6 * stays, `among leaves for ${slips} frames, and ${stays} where it stays behind`);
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
  assert.equal(reins.press('KeyV'), false);
  assert.deepEqual(asked, [['turn', 3, 4, 0.5]]);
  bird = Object.fromEntries(['look', 'letGo', 'update', 'applyTo', 'press', 'zoom'].map(name => [name, told(name)]));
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

test('who asks for less motion has a level horizon', () => {
  const eye = createFollowingEye({ lean: 0 }),
    camera = { position: { x: 0, y: 9, z: 0 }, rotation: { x: 0, y: 0, z: 0 } };
  for (let i = 0; i < 60; i++) eye.update(FRAME, { yaw: 0, pitch: 0, roll: 1, haste: 0, share: 1 });
  eye.applyTo(camera);
  assert.equal(Math.abs(camera.rotation.z), 0);
  assert.ok(camera.position.z > 2.4 && camera.position.y > 9.8);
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
