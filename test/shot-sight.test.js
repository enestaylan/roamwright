import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { buildSightBvh, querySightBvh } from '../math/light/sight-bvh.js';
import { createSceneShots } from '../rendering/camera/scene-shots.js';
import { createCellLod } from '../rendering/batches/cell-lod.js';
import { noteFarForm, noteStanding } from '../runtime/frames/detail-forms.js';
import { inPicture, lookFrom, stopsCamera, blockersOf } from '../rendering/camera/shot-sight-lines.js';
import { standTreeCells } from '../rendering/plants/plant-cells.js';
import { createSightSet } from '../rendering/camera/shot-sight-set.js';
import { applyShotAdjustment } from '../rendering/camera/shot-sight-moves.js';
import { isCut, isShown } from '../rendering/camera/shot-sight-picture.js';
import { solveShotSight } from '../rendering/camera/shot-sight-solver.js';
import { SHOT_SIGHT_BOUNDS } from '../rendering/camera/shot-sight-bounds.js';

const FPS = 1 / 60;

/** A box as an obstacle of the set. */
function boxed(id, x0, y0, z0, x1, y1, z1, more = {}) {
  const geometry = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return {
    kind: 'mesh',
    id,
    name: id,
    bvh: buildSightBvh(geometry.attributes.position.array, geometry.index.array),
    invMatrix: null,
    side: 0,
    box: [x0, y0, z0, x1, y1, z1],
    wall: false,
    ...more,
  };
}

/** Somebody standing at (x, z), as an obstacle. */
function body(id, x, z) {
  const face = [x, 1.6, z];
  return {
    kind: 'body',
    id,
    name: id,
    actorId: id,
    box: [x - 0.4, 0, z - 0.4, x + 0.4, 1.8, z + 0.4],
    parts: [
      { part: 'head', a: face, b: face, radius: 0.11 },
      { part: 'shoulder', a: [x - 0.2, 1.42, z], b: [x + 0.2, 1.42, z], radius: 0.11 },
      { part: 'torso', a: [x, 0.92, z], b: [x, 1.1, z], radius: 0.16 },
      { part: 'legs', a: [x, 0.18, z], b: [x, 0.92, z], radius: 0.13 },
    ],
  };
}

const head = (id, x, z, more = {}) => ({
  kind: 'head',
  id,
  actorId: id,
  point: [x, 1.6, z],
  facing: [0, 0, 1],
  speaking: true,
  followed: false,
  primary: true,
  ignore: [],
  ...more,
});

/** Two seconds of a shot from (0, 1.6, 5) at somebody who stands at the middle and speaks. */
function shot(obstacles, { heads = [head('speaker', 0, 0)], lines = [], eye = [0, 1.6, 5], ...more } = {}) {
  const moments = [];
  for (let t = 0; t < 2; t += 0.25) moments.push({ t, eye, aim: [0, 1.5, 0], fov: 40, aspect: 16 / 9, heads, obstacles, lines });
  return { moments, step: 0.25, groundAt: () => 0, lensFloor: 0.4, ...more };
}

const eyeOf = (plan, eye = [0, 1.6, 5]) => {
  const e = { x: eye[0], y: eye[1], z: eye[2] };
  applyShotAdjustment(e, { x: 0, y: 1.5, z: 0 }, plan);
  return [e.x, e.y, e.z];
};

function assertWithin(plan) {
  assert.ok(Math.abs(plan.dYaw) <= SHOT_SIGHT_BOUNDS.turn + 1e-9);
  assert.ok(Math.abs(plan.dY) <= SHOT_SIGHT_BOUNDS.lift + 1e-9);
  assert.ok(plan.distScale >= SHOT_SIGHT_BOUNDS.nearest - 1e-9 && plan.distScale <= 1);
}

test('a tree of triangles answers a line, a cone and only what is near the boxes asked for', () => {
  const far = new THREE.BoxGeometry(1, 1, 1).translate(50, 0, 0),
    near = new THREE.BoxGeometry(1, 1, 1);
  const positions = [...near.attributes.position.array, ...far.attributes.position.array],
    index = [...near.index.array, ...[...far.index.array].map(i => i + 24)];
  const all = buildSightBvh(positions, index),
    clipped = buildSightBvh(positions, index, 0, index.length, [[-2, -2, -2, 2, 2, 2]]);
  const along = (x, spread = 0) => ({ x, y: 0, z: 5, dx: 0, dy: 0, dz: -1, from: 0, to: 20, spread });
  assert.equal(all.triOrder.length, 24);
  assert.equal(clipped.triOrder.length, 12);
  assert.ok(Math.abs(querySightBvh(clipped, along(0), 0) - 4.5) < 1e-6);
  assert.equal(querySightBvh(clipped, along(0.6), 0), -1);
  assert.ok(querySightBvh(clipped, along(0.6, 0.05), 0) > 4);
  assert.equal(buildSightBvh(positions, index, 0, index.length, [[9, 9, 9, 10, 10, 10]]), null);
});

test('a shot with nothing in the way is left as it is', () => {
  const plan = solveShotSight(shot([body('bystander', 2.4, 0)]));
  assert.equal(plan.status, 'clear');
  assert.deepEqual(eyeOf(plan), [0, 1.6, 5]);
});

test('a rope, a post, a wall end and a shoulder are stepped past by a little', () => {
  for (const [what, most] of [
    [boxed('rope', -0.02, 0, 2.5, 0.02, 4, 2.54), 8],
    [boxed('post', -0.15, 0, 2.4, 0.15, 4, 2.7), 15],
    [boxed('wall', -6, 0, 2.4, 0.05, 6, 2.6, { wall: true }), 15],
    [body('other', -0.12, 2.8), 20],
  ]) {
    const plan = solveShotSight(shot([what]));
    assert.equal(plan.status, 'cleared', what.id);
    assert.equal(plan.reason, '', what.id);
    assertWithin(plan);
    assert.ok(Math.abs(plan.dYaw) <= (most * Math.PI) / 180, `${what.id}: turned ${(plan.dYaw * 180) / Math.PI}`);
    const [x, y, z] = eyeOf(plan);
    assert.ok(Math.hypot(x, y - 1.6, z) <= 5 * SHOT_SIGHT_BOUNDS.shrink, `${what.id}: no further off`);
    const moments = shot([what]).moments.map(m => ({ ...m, eye: [x, y, z] }));
    assert.equal(solveShotSight({ ...shot([what]), moments }).status, 'clear', `${what.id}: clear from there`);
  }
});

test('a stepped camera still sees past somebody who stands a hand further on than foretold', () => {
  for (const [x, z] of [
    [-0.2, 0.6],
    [0.1, 0.9],
    [-0.06, 1.5],
    [0.14, 2.2],
  ]) {
    const [ex, ey, ez] = eyeOf(solveShotSight(shot([body('other', x, z)]))),
      off = 0.13 * Math.sign(ex);
    const there = shot([body('other', x + off, z)], { eye: [ex, ey, ez] });
    assert.equal(solveShotSight(there).status, 'clear', `from ${x}`);
  }
});

test('a camera steps aside well clear of something that moves by itself, and never for its sake', () => {
  const post = boxed('post', -0.15, 0, 2.4, 0.15, 4, 2.7),
    chain = (x, z) => boxed(`chain ${x}`, x - 0.05, 0, z - 0.05, x + 0.05, 3, z + 0.05, { moves: true });
  assert.equal(solveShotSight(shot([post, chain(9, 0)])).status, 'cleared', 'far off it is nothing to the shot');
  for (const side of [1, -1]) {
    const plan = solveShotSight(shot([post, chain(0.7 * side, 2.5)]));
    assert.equal(plan.status, 'cleared');
    assert.ok(eyeOf(plan)[0] * side < 0, 'to the side it does not hang on');
  }
  for (const obstacles of [[chain(0, 2.5)], [post, ...[-1.2, -0.7, 0.7, 1.2].map(x => chain(x, 2.5))]]) {
    const plan = solveShotSight(shot(obstacles));
    assert.equal(plan.status, 'left');
    assert.match(plan.reason, /moves by itself/);
    assert.deepEqual(eyeOf(plan), [0, 1.6, 5]);
  }
});

test('someone who passes for a blink leaves a shot alone, a rope that crosses for less than half a second too', () => {
  const passing = shot([]);
  passing.moments[3] = { ...passing.moments[3], obstacles: [boxed('rope', -0.02, 0, 2.5, 0.02, 4, 2.54)] };
  assert.equal(solveShotSight(passing).status, 'clear');
  const blink = shot([]);
  blink.moments[3] = { ...blink.moments[3], obstacles: [body('runner', 0, 2.8)] };
  assert.equal(solveShotSight({ ...blink, momentAt: () => shot([]).moments[0] }).status, 'clear');
  assert.equal(solveShotSight({ ...blink, momentAt: () => blink.moments[3] }).status, 'cleared');
});

test('ropes that take turns before a face are stepped past as one would be that stayed', () => {
  const rigging = taut => {
    const ropes = shot([]);
    ropes.moments = ropes.moments.map((m, k) => ({
      ...m,
      obstacles: k < taut ? [boxed(`rope ${k}`, -0.02, 0, 2.5, 0.02, 4, 2.54)] : [],
    }));
    return solveShotSight(ropes).status;
  };
  assert.equal(rigging(1), 'clear', 'one for a moment');
  assert.equal(rigging(5), 'cleared', 'one after the other');
});

test('the camera does not cross the line between two who talk', () => {
  // the speaker looks along x at another; a post hides him, and from the far side of the line nothing would
  const lines = [[0, 0, 3, 0]],
    eye = [4.6, 1.6, 1.9];
  const plan = solveShotSight(shot([boxed('post', 2.2, 0, 0.8, 2.5, 4, 1.1)], { lines, eye }));
  const [, , z] = eyeOf(plan, eye);
  assert.ok(z > 0, 'still on its own side');
});

test('the camera stays out of the ground, of bodies and of walls', () => {
  const hemmed = [
    body('blocker', 0, 2.8),
    boxed('left', -0.6, 0, 3, -0.4, 6, 8, { wall: true, side: 2 }),
    boxed('right', 0.4, 0, 3, 0.6, 6, 8, { wall: true, side: 2 }),
  ];
  const plan = solveShotSight(shot(hemmed));
  assertWithin(plan);
  const [x, y] = eyeOf(plan);
  assert.ok(x > -0.4 && x < 0.4, 'between the walls');
  assert.ok(y > 0.15);
});

test('a shot nothing can clear is left as it is, and says why', () => {
  const plan = solveShotSight(shot([boxed('wall', -30, 0, 2.4, 30, 30, 2.6, { wall: true })]));
  assert.equal(plan.status, 'left');
  assert.deepEqual([plan.dYaw, plan.dY, plan.distScale], [0, 0, 1]);
  assert.ok(plan.reason);
  assert.match(plan.blocker, /wall/);
});

test('a move that would hide somebody else is not made', () => {
  const heads = [head('speaker', 0, 0), head('listener', 0.9, -0.4, { speaking: false, primary: false })];
  const obstacles = [body('other', -0.12, 2.8)];
  const plan = solveShotSight(shot(obstacles, { heads }));
  const [x, y, z] = eyeOf(plan);
  const after = solveShotSight({
    ...shot(obstacles, { heads }),
    moments: shot(obstacles, { heads }).moments.map(m => ({ ...m, eye: [x, y, z] })),
  });
  assert.equal(after.status, 'clear');
});

test('a camera that moves about somebody keeps them where they were in the picture, and as far off or nearer', () => {
  const at = { x: 1, y: 2.4, z: 6 },
    looked = { x: 0.4, y: 1.2, z: -3 },
    seen = (e, a, p) => inPicture([e.x, e.y, e.z], lookFrom([e.x, e.y, e.z], [a.x, a.y, a.z], 40, 16 / 9), p, [0, 0, 0]);
  const pivot = [4, 0.7, -0.3], // metres ahead, to the right and over
    look = lookFrom([at.x, at.y, at.z], [looked.x, looked.y, looked.z], 40, 16 / 9),
    who = ['x', 'y', 'z'].map((axis, i) => at[axis] + look.forward[i] * pivot[0] + look.right[i] * pivot[1] + look.up[i] * pivot[2]);
  const before = seen(at, looked, who);
  for (const move of [
    { dYaw: 0.4, dY: 0, distScale: 1 },
    { dYaw: -0.3, dY: 0.8, distScale: 1 },
    { dYaw: 0.2, dY: 0, distScale: 0.8 },
  ]) {
    const eye = { ...at },
      aim = { ...looked };
    applyShotAdjustment(eye, aim, { ...move, pivot });
    const after = seen(eye, aim, who),
      far = Math.hypot(who[0] - eye.x, who[1] - eye.y, who[2] - eye.z) / Math.hypot(...pivot);
    assert.ok(Math.abs(far - move.distScale) < 0.02, `${JSON.stringify(move)}: ${far} of the way off`);
    for (const k of [0, 1])
      assert.ok(Math.abs(after[k] * move.distScale - before[k]) < 0.06, `${JSON.stringify(move)}: ${before} ${after}`);
  }
});

test('what cannot all be cleared is cleared as far as it can be, with nothing new in the way', () => {
  // a rope that can be stepped past, and a wall before one of two whom nothing uncovers
  const heads = [head('speaker', 0, 0), head('walled', -1.2, -0.3, { speaking: false, primary: false })],
    about = [boxed('rope', -0.02, 0, 2.5, 0.02, 4, 2.54), boxed('board', -1.35, 1.3, -0.05, -1.05, 1.9, 0)],
    plan = solveShotSight(shot(about, { heads }));
  assert.equal(plan.status, 'cleared');
  assert.match(plan.reason, /not all/);
  const [x, y, z] = eyeOf(plan),
    left = solveShotSight({ ...shot(about, { heads }), moments: shot(about, { heads }).moments.map(m => ({ ...m, eye: [x, y, z] })) });
  assert.equal(left.blocker, 'board');
});

test('somebody hidden for a moment of a long shot is freed though something else stays in the way', () => {
  // for half a second of twelve a cart passes before the speaker; a friend beside them is behind a board from every side
  const heads = [head('speaker', 0, 0), head('walled', -1.2, -0.3, { speaking: false, primary: false })],
    board = boxed('board', -1.35, 1.3, -0.05, -1.05, 1.9, 0),
    long = shot([board], { heads });
  long.moments = Array.from({ length: 48 }, (_, k) => ({
    ...long.moments[0],
    t: k * 0.25,
    obstacles: k === 22 || k === 23 ? [board, boxed('cart', -0.5, 0, 2.4, 0.5, 4, 2.7)] : k < 4 ? [board] : [],
  }));
  const plan = solveShotSight(long);
  assert.equal(plan.status, 'cleared');
  const [x, y, z] = eyeOf(plan),
    after = solveShotSight({ ...long, moments: long.moments.slice(22, 24).map(m => ({ ...m, eye: [x, y, z] })) });
  assert.equal(after.blocker, 'board', 'the cart hides nobody any more');
});

test('a move that only makes the hidden one count for less in the picture has not freed them', () => {
  // the listener stands so far to the side that a step nearer takes him from those the shot is looked at for; an ox hides him all along
  const heads = [head('speaker', 0, 0), head('listener', 2.2, 0, { speaking: false, primary: false, facing: [0, 0, -1] })],
    ox = { ...body('ox', 1.18, 2.32), parts: [{ part: 'torso', a: [1.18, 0.5, 2.32], b: [1.18, 2.2, 2.32], radius: 0.35 }] };
  ox.box = [0.8, 0, 1.9, 1.6, 2.6, 2.7];
  const plan = solveShotSight({ ...shot([ox], { heads }), step: 1 }, { turn: 0.1, lift: 0, nearest: 0.9 });
  assert.equal(plan.blocker, 'ox');
  assert.equal(plan.status, 'left');
});

test('whom a picture shows is in it and large enough to be made out', () => {
  const eye = [0, 1.6, 5],
    look = lookFrom(eye, [0, 1.6, 0], 40, 16 / 9);
  assert.ok(isShown(head('near', 0, 0), eye, look));
  assert.ok(!isShown(head('beside', 6, 0), eye, look), 'out of the picture');
  assert.ok(!isShown(head('behind', 0, 9), eye, look), 'behind the lens');
  assert.ok(!isShown(head('far', 0, -60), eye, look), 'too small');
});

test("a camera that cuts somebody's head off steps so that it is in the picture", () => {
  // he is taller than the lens looks for: his chest is in the middle and his face over the upper edge
  const giant = head('giant', 0, -2.7, { speaking: false, primary: false, large: 1.7, facing: [0, 0, -1], chest: [0, 2, -2.7] });
  giant.point = [0, 2.75, -2.7];
  const more = { heads: [giant], eye: [0, 3.4, 5] },
    cut = shot([], more);
  cut.moments = cut.moments.map(m => ({ ...m, aim: [0, 0.6, -3], fov: 28 }));
  const before = lookFrom([0, 3.4, 5], [0, 0.6, -3], 28, 16 / 9);
  assert.ok(isCut(giant, [0, 3.4, 5], before, [0, 0.6, -3]));
  const plan = solveShotSight(cut);
  assert.equal(plan.blocker, 'the edge of the picture');
  assert.equal(plan.status, 'cleared');
  assert.equal(solveShotSight({ ...cut, moments: cut.moments.slice(0, 1) }).status, 'clear', 'one who walks past the lens moves no camera');
});

test('the edge of a pillar that just reaches the middle of the picture stands in the way as far as it fills it, a thread there does not', () => {
  const eye = [0, 1.6, 5],
    aim = [0, 1.6, 0],
    look = lookFrom(eye, aim, 40, 16 / 9),
    edge = 0.0344 * look.halfX * 2, // between the lines that are felt for about the aim, two metres before the lens
    before = wide => {
      const hides = [],
        thing = boxed('thing', edge, 0, 2.99, edge + wide, 3.4, 3);
      blockersOf({ targets: [{ kind: 'aim', id: 'aim', point: aim }], obstaclesOf: () => [thing] }, eye, look, 0.1, (_, by) =>
        hides.push(by.id),
      );
      return hides;
    };
  assert.deepEqual([before(1.2), before(0.003)], [['thing'], []]);
});

test('of a giant as much more of the face must be free as it is larger', () => {
  const rope = boxed('rope', 0.12, 0, 0.6, 0.15, 3, 0.63); // beside a man's face, and before a giant's
  assert.equal(solveShotSight(shot([rope]), { grazes: 0 }).status, 'clear');
  assert.notEqual(solveShotSight(shot([rope], { heads: [head('speaker', 0, 0, { large: 1.8 })] }), { grazes: 0 }).blocker, '');
});

test('for a graze alone the camera takes a small step or none', () => {
  // a rope by the edge of a face, and a fence that leaves the camera nothing but a wide step
  const by = more => shot([boxed('rope', 0.058, 0, 2.48, 0.09, 1.8, 2.52), ...more]).moments.map(m => ({ ...m, aim: [0, 2.3, 0] }));
  const stepOf = (more, bounds) => solveShotSight({ ...shot([]), moments: by(more) }, bounds);
  const near = stepOf([]);
  assert.equal(near.status, 'cleared');
  assert.ok(Math.abs(near.dYaw) < 0.2);
  const fence = [boxed('left', 0.12, 0, 2.2, 0.9, 9, 2.24, { wall: true }), boxed('right', -0.9, 0, 2.2, -0.12, 9, 2.24, { wall: true })];
  const still = { lift: 0, nearest: 0.999 };
  assert.equal(stepOf(fence, { ...still, grazeWorth: 9 }).status, 'cleared', 'there is a way');
  assert.equal(stepOf(fence, still).status, 'clear', 'and it is too far for that');
});

test('of the moves that free a face the camera takes one with more room about it, though it is further', () => {
  // 3 degrees round there are 6 centimetres to spare and 6 degrees round 10; nowhere are there more, unless it comes nearer
  const fence = [boxed('left', -9, 0, 2.48, 0.04, 9, 2.52, { wall: true }), boxed('right', 0.37, 0, 2.48, 9, 9, 2.52, { wall: true })],
    { status, dYaw } = solveShotSight(shot(fence), { lift: 0, nearest: 0.999 });
  assert.equal(status, 'cleared');
  assert.equal(Math.round((Math.abs(dYaw) * 180) / Math.PI), 6);
});

test('a gap between two of the moves is found where the moves themselves clear it in part', () => {
  // a high fence with a gap 8 degrees round, which is wider towards 10 after its first quarter
  const gate = shot([]);
  gate.moments = gate.moments.map((m, k) => ({
    ...m,
    obstacles: [
      boxed('fence', -9, 0, 2.48, 0.266, 9, 2.52, { wall: true }),
      boxed('fence', k < 2 ? 0.436 : 0.53, 0, 2.48, 9, 9, 2.52, { wall: true }),
    ],
  }));
  for (let seed = 1; seed < 5; seed++) {
    const plan = solveShotSight({ ...gate, step: 1, seed });
    assert.equal(plan.status, 'cleared');
    assert.equal(plan.reason, '', `${(plan.dYaw * 180) / Math.PI} degrees`);
  }
});

test('a camera steps to the side from which the faces are still seen', () => {
  // a wide post before the listener, and beside him a speaker seen from the side, who would show the lens his back from the one hand
  const post = boxed('post', -0.5, 0, 2.4, 0.5, 4, 2.7);
  for (const side of [1, -1]) {
    const heads = [
      head('listener', 0, 0, { speaking: false, primary: false }),
      head('speaker', -0.8 * side, -0.3, { facing: [side, 0, 0], speaking: true, primary: true }),
    ];
    for (let seed = 1; seed < 7; seed++) {
      const plan = solveShotSight(shot([post], { heads, seed }));
      assert.equal(plan.status, 'cleared');
      assert.equal(plan.reason, '');
      assert.ok(eyeOf(plan)[0] * side > 0.5, `${side}, ${seed}: before him`);
    }
  }
});

// A film of two shots on a flat field: the second looks at its speaker through a post, unless `post` is false.
function film({ post = true, mark, ready = false, resolveAnchor, prop, between = [], cue, tops, dur = 12, steps = [] } = {}) {
  const scene = new THREE.Scene();
  if (post) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4, 0.3), new THREE.MeshBasicMaterial());
    mesh.name = 'post';
    mesh.position.set(10, 2, 2.5);
    scene.add(mesh);
  }
  scene.updateMatrixWorld(true);
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 100);
  const actors = { teller: { id: 'teller', kind: 'human', height: 1.75, seed: 0.3, group: { scale: { y: 1 } }, head: {} } };
  const ev = {
    id: 'two_shots',
    dur,
    cast: { teller: { p: [10, 0], face: [10, 5] } },
    steps: [
      [4, 'pose', 'teller', 'talk'],
      ...(prop ? [[0, 'prop', 'cart', 'show', 0, 0, 0]] : []),
      ...(cue === undefined ? [] : [[cue, 'cue', 'mast', 'fall']]),
      ...steps,
    ],
    cam: [[0, 0, 1.7, 5, 0, 1.4, 0, 1, 40], ...between, [6, 10, 1.7, 5, 10, 1.4, 0, 1, 40, mark]],
  };
  const space = { id: 'field', ground: () => 0, tops };
  const shots = createSceneShots({
    camera,
    actorList: Object.values(actors),
    actors,
    getSpace: () => space,
    lensBlocked: () => false,
    shotSight: { scene, resolveAnchor, getPropObject: () => prop },
  });
  const d = {
    A: { x: 0, y: 0, z: 0 },
    t: 0,
    blend: 1,
    ready,
    p: new THREE.Vector3(),
    l: new THREE.Vector3(),
    rig: new THREE.Object3D(),
  };
  const play = (to, dt = FPS) => {
    d.ready = true;
    while (d.t < to) {
      d.t += dt;
      shots.shoot(d, ev, dt);
    }
    return [d.p.x, d.p.y, d.p.z];
  };
  return { d, ev, scene, shots, play, seek: t => ((d.ready = true), (d.t = t), shots.shoot(d, ev, 0), [d.p.x, d.p.y, d.p.z]) };
}

test('a film steps aside from its cut on, holds it all through the shot, and does the same at any frame rate and when sought', () => {
  const films = [film(), film(), film()],
    [first, slow, sought] = films;
  first.play(6.1);
  slow.play(5.9, 1 / 17);
  slow.play(6.1, 1 / 17);
  sought.seek(6.1);
  const [plan, ...others] = films.map(f => f.d.sight.summary().shots[1]);
  assert.equal(plan.status, 'cleared');
  for (const other of others) assert.deepEqual(other, plan);

  const held = film(),
    plain = film({ post: false });
  const offs = [];
  for (const t of [6.02, 8, 11.5]) {
    const [a, b] = [held.play(t), plain.play(t)];
    offs.push(Math.hypot(a[0] - b[0], a[2] - b[2]));
  }
  assert.ok(Math.max(...offs) - Math.min(...offs) < 0.02, `held: ${offs}`);
  const { shots } = held.d.sight.summary();
  assert.deepEqual(
    shots.map(s => s.status),
    ['clear', 'cleared'],
  );
});

test('a prop that has moved its own parts since the film began is looked at again before the shot', () => {
  const cart = () => {
    const root = new THREE.Group(),
      load = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4, 0.3), new THREE.MeshBasicMaterial());
    load.position.set(20, 2, 2.5);
    root.add(load);
    return Object.assign(root, { load, userData: { tick() {} } });
  };
  const still = cart(),
    rolls = cart(),
    late = cart();
  const [a, b, c] = [still, rolls, late].map(prop => film({ post: false, prop }));
  for (const f of [a, b, c]) f.play(2);
  assert.equal(b.d.sight.summary().shots[1].status, 'clear', 'as it stood');
  rolls.load.position.x = 10;
  for (const f of [a, b, c]) f.play(6.1);
  assert.equal(a.d.sight.summary().shots[1].status, 'clear');
  assert.equal(b.d.sight.summary().shots[1].status, 'cleared');
  late.load.position.x = 10;
  c.play(8);
  assert.equal(c.d.sight.summary().shots[1].status, 'clear', 'a shot keeps the plan it began with');

  const soon = cart(),
    short = film({ post: false, prop: soon, between: [[5, 0, 1.7, 5, 0, 1.4, 0, 1, 40]] });
  short.play(2);
  soon.load.position.x = 10;
  short.play(4.9);
  assert.equal(short.d.sight.summary().shots[2].status, 'cleared', 'though another shot comes before it');
});

test('what a cue has moved to somebody’s side is told to them where it lies then, played and sought', () => {
  const chest = () => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 0.6), new THREE.MeshBasicMaterial());
    mesh.position.set(10.8, 6, 0);
    return mesh;
  };
  for (const way of ['play', 'seek']) {
    const tops = [],
      mesh = chest(),
      f = film({ post: false, cue: 3, tops });
    f.scene.add(mesh);
    f.scene.updateMatrixWorld(true);
    f.play(2.9);
    assert.equal(tops.length, 0, 'it hangs high over them');
    mesh.position.y = 0.25;
    f.scene.updateMatrixWorld(true);
    f[way](5.1);
    f.play(5.5);
    assert.ok(tops.length > 0 && tops.every(it => it.host.visible && Math.abs(it.top - 0.5) < 0.01), way);
  }
  const tops = [],
    f = film({ post: false, tops }),
    mesh = chest();
  f.scene.add(mesh);
  f.play(2.9);
  mesh.position.y = 0.25;
  f.play(9);
  assert.equal(tops.length, 0, 'a film with no cue looks once');
});

test('what stands about people late in a film does not hold up its start: it is told of while it plays, and at once where it is sought', () => {
  const chests = (...at) =>
    at.map(x => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 0.6), new THREE.MeshBasicMaterial());
      mesh.position.set(x, 0.25, 0.9);
      return mesh;
    });
  const opened = () => {
    const tops = [],
      f = film({ post: false, tops, dur: 60, steps: [[30, 'move', 'teller', 40, 0, 6]] });
    f.scene.add(...chests(10.8, 40));
    f.scene.updateMatrixWorld(true);
    return { ...f, by: x => tops.filter(it => Math.abs(it.x - x) < 1).length };
  };
  const played = opened();
  while (!played.d.sight?.settled(played.ev, 12)) played.shots.shoot(played.d, played.ev, 0);
  const atStart = [played.by(10.8), played.by(40)];
  assert.ok(atStart[0] > 0, 'what is near them as it opens is known before the curtain lifts');
  played.play(20);
  assert.ok(played.by(40) > 0, 'and the rest long before they come to it');
  assert.equal(played.by(10.8), atStart[0], 'nothing is told of twice');
  const sought = opened();
  sought.seek(45);
  assert.ok(sought.by(40) > 0);
  sought.seek(1);
  assert.ok(sought.by(10.8) > 0);
});

test('a shot that is clear, and one the script marks, stay byte for byte as written', () => {
  const plain = film({ post: false }),
    clear = film(),
    marked = film({ mark: 'framed' });
  for (const t of [1, 3.3, 5.9]) assert.deepEqual(clear.seek(t), plain.seek(t));
  for (const t of [6.2, 9, 11.9]) assert.deepEqual(marked.seek(t), plain.seek(t));
});

test('a plan that comes while its shot is on the picture eases in', () => {
  const late = film();
  late.ev.cam = [[0, 10, 1.7, 5, 10, 1.4, 0, 1, 40]];
  late.ev.steps = [[0, 'pose', 'teller', 'talk']];
  late.d.blend = 0.1;
  late.d.fromPos = new THREE.Vector3();
  late.d.fromQuat = new THREE.Quaternion();
  let last = late.play(FPS),
    most = 0;
  for (let t = 2 * FPS; t < 4; t += FPS) {
    const now = late.play(t);
    most = Math.max(most, Math.hypot(now[0] - last[0], now[2] - last[2]));
    last = now;
  }
  assert.ok(Math.abs(last[0] - 10) > 0.2, 'it stepped aside');
  assert.ok(most < 0.06, `no jump: ${most}`);
});

test('a shot whose plan is not made at its cut stays as written to its end and holds up no frame; what is settled first is moved', t => {
  const early = film(),
    settled = film(),
    plain = film({ post: false });
  for (const { ev } of [early, settled, plain]) ev.cam[1][0] = FPS * 1.5; // cut to in the second frame
  settled.shots.shoot(settled.d, settled.ev, 0);
  assert.equal(settled.d.sight.settled(settled.ev, 0), true);
  settled.d.sight.settle();
  assert.equal(settled.d.sight.settled(settled.ev, 12), true);
  let now = 0;
  const slow = t.mock.method(performance, 'now', () => (now += 5)); // one piece of work a frame
  for (const at of [FPS * 2, 1, 2]) {
    const written = plain.play(at);
    assert.deepEqual(early.play(at), written, `${at} s`);
    assert.notDeepEqual(settled.play(at), written, `${at} s`);
  }
  slow.mock.restore();
  assert.equal(early.d.sight.summary().waitedMs, 0);
  assert.deepEqual(early.seek(1), settled.seek(1), 'sought again, it steps aside');
});

test('what is told of its bounds is asked less, and answers the same', () => {
  for (const x of [-0.5, -0.1, 0.05, 0.3]) {
    const about = [
      body('a', x, 2.2),
      boxed('mast', x + 0.3, 0, 1.4, x + 0.36, 4, 1.46),
      body('b', 6, 1),
      boxed('hut', -9, 0, -2, -7, 3, 2),
    ];
    assert.deepEqual(solveShotSight(shot(about.map(o => ({ ...o, box: null })))), solveShotSight(shot(about)));
  }
});

test('a camera may step past a rope, and not through a wall or into one', () => {
  const from = [0, 1.6, 5],
    to = [1.5, 1.6, 5];
  assert.equal(stopsCamera(boxed('rope', 0.7, 0, 4.98, 0.72, 4, 5.02), from, to, 0.11), false);
  assert.equal(stopsCamera(boxed('wall', 0.7, 0, 2, 0.8, 4, 8), from, to, 0.11), true);
  assert.equal(stopsCamera(boxed('post', 1.55, 0, 4.9, 1.7, 4, 5.1), from, to, 0.11), true);
  assert.equal(stopsCamera(boxed('wall', 1.7, 0, 2, 1.8, 4, 8), from, to, 0.11), false);
});

test('the set takes in what its distance from the camera hides just now, and no far form of it', () => {
  const scene = new THREE.Scene(),
    trunk = new THREE.BoxGeometry(0.3, 6, 0.3),
    bark = new THREE.MeshBasicMaterial(),
    near = new THREE.InstancedMesh(trunk, bark, 2),
    far = new THREE.InstancedMesh(trunk, bark, 2),
    hidden = new THREE.Mesh(trunk, bark),
    matrices = [2, 40].flatMap(x => new THREE.Matrix4().makeTranslation(x, 3, 0).toArray());
  near.count = 0;
  near.visible = hidden.visible = false;
  noteStanding(near, () => [{ matrices, count: 2 }]);
  noteFarForm(far);
  far.setMatrixAt(0, new THREE.Matrix4().makeTranslation(2, 3, 0));
  scene.add(near, far, hidden);
  const set = createSightSet({ scene, leftOut: () => false }),
    box = [-5, 0, -5, 5, 5, 5];
  for (const _ of set.look([box], new Map()));
  assert.deepEqual(
    set.near(box).map(o => o.id),
    [near.id],
  );
});

test('trees packed for the camera of now stand before every other camera too, each once', () => {
  const scene = new THREE.Scene(),
    group = new THREE.Group(),
    forms = [0.4, 0.3].map(wide => new THREE.BoxGeometry(wide, 6, wide)),
    matrices = new Float32Array([2, 40, 400].flatMap(x => new THREE.Matrix4().makeTranslation(x, 3, 0).toArray()));
  standTreeCells({ matrices, colours: new Float32Array(9) }, forms, {
    material: new THREE.MeshStandardMaterial(),
    group,
    cell: 30,
    reach: [20],
  });
  scene.add(group);
  const set = createSightSet({ scene, camera: new THREE.PerspectiveCamera(), leftOut: () => false }),
    box = [-5, 0, -5, 5, 5, 5];
  for (const _ of set.look([box], new Map()));
  const near = set.near(box);
  assert.equal(near.length, 1);
  assert.ok(Math.abs(near[0].box[3] - 2.2) < 1e-6, 'in its finest form');

  // and in a land whose cells of trees are packed into shared batches
  const land = new THREE.Scene(),
    [mesh, lo] = forms.map(form => new THREE.InstancedMesh(form, new THREE.MeshStandardMaterial(), 3));
  mesh.instanceMatrix.array.set(matrices);
  lo.instanceMatrix = mesh.instanceMatrix;
  createCellLod({ square: 500, compact: true }).batch([{ mesh, lo, cx: 200, cz: 0, r: 200 }], land);
  const there = createSightSet({ scene: land, camera: new THREE.PerspectiveCamera(), leftOut: () => false });
  for (const _ of there.look([box], new Map()));
  assert.equal(there.near(box).length, 1);
});

test('copies written anew from frame to frame are told apart from those that stand', () => {
  const scene = new THREE.Scene();
  for (const usage of [THREE.StaticDrawUsage, THREE.DynamicDrawUsage]) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial(), 1);
    mesh.setMatrixAt(0, new THREE.Matrix4());
    mesh.instanceMatrix.setUsage(usage);
    scene.add(mesh);
  }
  const set = createSightSet({ scene, camera: new THREE.PerspectiveCamera(), leftOut: () => false }),
    box = [-5, -5, -5, 5, 5, 5];
  for (const _ of set.look([box], new Map()));
  assert.deepEqual(
    set.near(box).map(o => o.moves),
    [false, true],
  );
});

test('a film is foretold where it was set as it began, though the ground there is another by now', () => {
  const [plan, lifted] = [film(), film({ resolveAnchor: (_film, _key, at) => (at.y = 30) })].map(f => {
    f.play(6.1);
    return f.d.sight.summary().shots[1];
  });
  assert.equal(plan.status, 'cleared');
  assert.deepEqual(lifted, plan);
});

test('who or what stands by the very edge of a face for a good while is stepped past, and a little further off is not', () => {
  const rope = (id, x) => boxed(id, x - 0.02, 0, 2.48, x + 0.02, 1.8, 2.52);
  for (const make of [(id, x) => body(id, x, 2.5), rope]) {
    // aimed over their heads, so that the face alone counts
    const statusAt = (x, { bounds, step = 0.25 } = {}) => {
      const { moments, ...rest } = shot([make('other', x)]);
      return solveShotSight({ ...rest, moments: moments.map(m => ({ ...m, aim: [0, 2.3, 0] })), step }, bounds).status;
    };
    const clear = Array.from({ length: 80 }, (_, i) => i / 200).find(x => x > 0.03 && statusAt(x, { bounds: { grazes: 0 } }) === 'clear');
    assert.equal(statusAt(clear), 'cleared', 'by the edge');
    assert.equal(statusAt(clear + 0.05), 'clear', 'with room between');
    assert.equal(statusAt(clear, { step: 0.15 }), 'cleared', 'for more than a second');
    assert.equal(statusAt(clear, { step: 0.1 }), 'clear', 'for less than a second');
    assert.equal(statusAt(clear, { bounds: { turn: 0, lift: 0, nearest: 1 } }), 'clear', 'as written where no move clears it');
  }
});

test('a move takes others out of the picture only for more than it takes', () => {
  // a wide post before the speaker, and friends far behind at either edge: a turn takes those of one side out of the picture
  const post = boxed('post', -0.5, 0, 2.2, 0.5, 4, 2.5),
    friendsAt = xs => xs.map((x, i) => head(`friend ${i}`, x, -6, { speaking: false, primary: false }));
  const played = (friends, bounds) => {
    const company = shot([post], { heads: [head('speaker', 0, 0), ...friends] }),
      { aim } = company.moments[0],
      plan = solveShotSight(company, bounds),
      eye = { x: 0, y: 1.6, z: 5 },
      at = { x: aim[0], y: aim[1], z: aim[2] };
    applyShotAdjustment(eye, at, plan);
    const from = [eye.x, eye.y, eye.z],
      look = lookFrom(from, [at.x, at.y, at.z], 40, 16 / 9);
    const lost = friends.filter(({ point }) => {
      const [x, y] = inPicture(from, look, point, [0, 0, 0]);
      return Math.abs(x) > SHOT_SIGHT_BOUNDS.edge || Math.abs(y) > SHOT_SIGHT_BOUNDS.edge;
    }).length;
    return { status: plan.status, lost };
  };
  const two = friendsAt([-6.1, -5.8, 5.8, 6.1]),
    many = friendsAt(Array.from({ length: 40 }, (_, i) => (i % 2 ? 1 : -1) * (5.65 + 0.03 * Math.floor(i / 2))));
  assert.equal(played(two).status, 'cleared', 'a speaker is freed though a friend at the edge goes');
  assert.ok(played(many, { others: 0 }).lost > 10, 'where it does not count, half of them go');
  assert.ok(played(many).lost <= 10, 'a picture is not emptied for one face');
});

test('somebody who stands large in the picture is not taken out of it to free another, though the shot is not about them', () => {
  // a wide post before the speaker that can be passed on one side alone, from which one near the lens would be out of the picture
  const post = boxed('post', -0.25, 0, 2.2, 3, 4, 2.3),
    near = head('near', 0.75, 3.2, { speaking: false, primary: false });
  const heldBy = heads => {
    const plan = solveShotSight(shot([post], { heads })),
      eye = { x: 0, y: 1.6, z: 5 },
      aim = { x: 0, y: 1.5, z: 0 };
    applyShotAdjustment(eye, aim, plan);
    const from = [eye.x, eye.y, eye.z],
      [x] = inPicture(from, lookFrom(from, [aim.x, aim.y, aim.z], 40, 16 / 9), near.point, [0, 0, 0]);
    return Math.abs(x) < 1;
  };
  assert.equal(heldBy([head('speaker', 0, 0)]), false, 'the only way past the post');
  assert.equal(heldBy([head('speaker', 0, 0), near]), true);
});

/** Whether each of `others` is in the picture once a shot from (0, 1.6, 5) has been moved by its plan. */
function heldIn(plan, others) {
  const eye = { x: 0, y: 1.6, z: 5 },
    aim = { x: 0, y: 1.5, z: 0 };
  applyShotAdjustment(eye, aim, plan);
  const from = [eye.x, eye.y, eye.z],
    look = lookFrom(from, [aim.x, aim.y, aim.z], 40, 16 / 9);
  return others.map(({ point }) => {
    const [x, y, ahead] = inPicture(from, look, point, [0, 0, 0]);
    return ahead > 0 && Math.abs(x) < 1 && Math.abs(y) < 1;
  });
}

test('a move that frees one of a picture for a part of the shot does not take another who stands large out of it', () => {
  // a post before the speaker all along, and at the end a wall before everybody that no move passes
  const post = boxed('post', -0.125, 0, 2, 0.725, 4, 2.2),
    wall = boxed('wall', -3.4, 0, 3.75, 3.4, 4, 4.1),
    others = [head('left', 0.25, 1.5, { speaking: false, primary: false }), head('right', 0.55, 2.9, { speaking: false, primary: false })],
    { moments, ...rest } = shot([post], { heads: [head('speaker', 0, 0), ...others] });
  const plan = solveShotSight({
    ...rest,
    step: 1,
    moments: moments.map((m, i) => ({ ...m, t: i, obstacles: i < 6 ? [post] : [post, wall] })),
  });
  assert.equal(plan.status, 'cleared');
  assert.deepEqual(heldIn(plan, others), [true, true]);
});

test('others who stand large in the picture count no more than the one it is about: a move that keeps them all is made', () => {
  const others = [
      head('left', -1.1, 2.75, { speaking: false, primary: false }),
      head('right', 1.35, 2.25, { speaking: false, primary: false }),
    ],
    plan = solveShotSight(shot([boxed('post', -0.575, 0, 2.05, 0.275, 4, 2.25)], { heads: [head('speaker', 0, 0), ...others] }));
  assert.equal(plan.status, 'cleared');
  assert.deepEqual(heldIn(plan, others), [true, true]);
});
