import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  PLOUGHMAN_STANCE,
  atOnce,
  createBreather,
  createCrowdDresser,
  createCrowdLifecycle,
  createFarCrowdMaterial,
  createFootShadows,
  createPloughTeam,
  mulberry32,
  peopleOf,
  planCrowdRows,
  posePloughman,
} from '../index.js';

// A set's breather whose every breath gives a frame back (its clock runs past the slice between any two looks), counting the
// frames it gives back after a breath (`breaths`), before a step (`steps`) and after a step that leaves buffers (`uploads`).
function countingBreather(onFrame = () => {}) {
  let t = 0;
  const count = { breaths: 0, steps: 0, uploads: 0 };
  const frames = createBreather({ budgetMs: 1, clock: () => (t += 2), yieldFrame: async () => onFrame(count) });
  const breathe = Object.assign(
    async () => {
      count.breaths++;
      await frames();
    },
    {
      step: (kind, run) => {
        count.steps++;
        return frames.step(kind, run);
      },
      uploaded: () => {
        count.uploads++;
        return frames.uploaded();
      },
    },
  );
  return { breathe, count };
}

test('createFootShadows culls past reach and fades smoothly with distance', () => {
  const scene = new THREE.Scene();
  const foot = createFootShadows({ scene, capacity: 16, reach: 40, fadeFrom: 0.7 });
  assert.equal(scene.children.length, 1);
  assert.equal(foot.mesh.name, 'Foot shade');
  assert.equal(foot.mesh.renderOrder, 2);

  foot.begin();
  foot.add(1, 0, 2, 1.2, 0, 1);
  foot.add(3, 0, 4, 1.0, 34 * 34, 1);
  foot.add(5, 0, 6, 1.0, 40 * 40, 1); // omitted
  foot.end();

  assert.equal(foot.mesh.geometry.instanceCount, 2);
  const intensities = foot.mesh.geometry.attributes.intensity.array;
  assert.equal(intensities[0], 1);
  assert.ok(intensities[1] > 0.1 && intensities[1] < 0.9, 'mid-fade intensity');
  assert.equal(foot.mesh.geometry.attributes.contact.array[3], Math.fround(0.6), 'half size radius');
  foot.dispose();
  assert.equal(scene.children.length, 0);
});

test('createPloughTeam and posePloughman build yoked oxen, plough gear and lazy ploughman', () => {
  const camera = new THREE.PerspectiveCamera();
  const oxen = new THREE.BoxGeometry(0.6, 1.2, 1.8);
  const built = [];
  const makePart = () => new THREE.Group();
  const buildFigure = (look, seed) => {
    built.push({ look, seed });
    return {
      group: new THREE.Group(),
      root: makePart(),
      armL: makePart(),
      armR: makePart(),
      foreL: makePart(),
      foreR: makePart(),
      legL: makePart(),
      legR: makePart(),
      shinR: makePart(),
      head: makePart(),
    };
  };
  const team = createPloughTeam({ oxen, random: mulberry32(42), camera, buildFigure, seenDistance: 100 });
  team.position.set(10, 0, 10);
  const [gear, pair] = team.children;
  assert.equal(pair.count, 2);

  // Too far: ploughman stays unbuilt.
  camera.position.set(200, 5, 10);
  gear.onBeforeRender();
  assert.equal(built.length, 0);

  // Within range: builds once and poses cleanly.
  camera.position.set(15, 2, 10);
  gear.onBeforeRender();
  gear.onBeforeRender();
  assert.equal(built.length, 1);
  assert.equal(team.children.length, 3);
  assert.equal(team.children[2].position.z, PLOUGHMAN_STANCE.z);

  // Direct posePloughman check.
  const direct = buildFigure({}, 9);
  posePloughman(direct);
  assert.equal(direct.armL.rotation.x, PLOUGHMAN_STANCE.armX);
  assert.equal(direct.legL.rotation.x, PLOUGHMAN_STANCE.legLX);

  // Baking with ploughmanMaterial builds a static Mesh (no SkinnedMesh) at seenDistance 0.
  const makeSkinnedFigure = () => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0, 1, 0, 0.2, 0, 0]), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array([1, 1, 1, 1, 1, 1, 1, 1, 1]), 3));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(12), 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), 4));
    const bone = new THREE.Bone(),
      group = new THREE.Group(),
      lo = new THREE.SkinnedMesh(geo, new THREE.MeshBasicMaterial());
    lo.add(bone);
    lo.bind(new THREE.Skeleton([bone]));
    group.add(lo);
    return {
      group,
      lo,
      root: makePart(),
      armL: makePart(),
      armR: makePart(),
      foreL: makePart(),
      foreR: makePart(),
      legL: makePart(),
      legR: makePart(),
      shinL: makePart(),
      shinR: makePart(),
      footL: makePart(),
      footR: makePart(),
      head: makePart(),
      jaw: makePart(),
    };
  };
  const rigidMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const bakedTeam = createPloughTeam({
    oxen,
    random: mulberry32(42),
    buildFigure: makeSkinnedFigure,
    ploughmanMaterial: rigidMat,
    seenDistance: 0,
  });
  const ploughman = bakedTeam.children[2];
  assert.equal(ploughman.isMesh, true, 'baked ploughman is a static Mesh');
  assert.equal(ploughman.isSkinnedMesh, undefined, 'baked ploughman is not a SkinnedMesh');
  assert.equal(ploughman.material, rigidMat);
  assert.equal(ploughman.position.z, PLOUGHMAN_STANCE.z);
  ploughman.geometry.dispose();
  rigidMat.dispose();
  oxen.dispose();
});

test('createCrowdLifecycle prepares far figures, bakes walks and batches crowds idempotently', async () => {
  const crowds = [];
  const events = [];
  let active = null;
  let resolveWalker;
  const walkerDone = new Promise(resolve => {
    resolveWalker = resolve;
  });
  const batchManager = {
    peopleOf,
    get batches() {
      return active;
    },
    setBatches(b) {
      active = b;
      events.push(['set', b.groupCount]);
    },
    bakeWalksOnce(fars) {
      events.push(['bake', fars.length]);
    },
    buildCrowdBatches(fars, all) {
      events.push(['build', fars.length, all.length]);
      return { groupCount: all.length };
    },
    walkerOrdered: () => walkerDone,
  };
  const lifecycle = createCrowdLifecycle({ batchManager, crowds, groundAt: () => 2 });
  const pending = lifecycle.prepareWhenReady();
  resolveWalker();
  await pending;
  assert.deepEqual(events, [['bake', 2]]);

  lifecycle.addCrowd([{ ax: 0, az: 0, bx: 4, bz: 0, sp: 1.1, ph: 0, s: 1 }], { tones: [0xaa5533], x: 0, z: 0, range: 90, kind: 'city' });
  lifecycle.batchCrowds();
  lifecycle.batchCrowds(); // idempotent when count matches
  assert.deepEqual(events, [
    ['bake', 2],
    ['bake', 2],
    ['build', 2, 1],
    ['set', 1],
  ]);
  lifecycle.addCrowd([{ ax: 1, az: 1, bx: 2, bz: 1, sp: 1, ph: 0, s: 1 }], {
    tones: [0xaa5533],
    x: 0,
    z: 0,
    range: 90,
    kind: 'city',
    space: 'room',
  });
  lifecycle.batchCrowds();
  assert.equal(lifecycle.releaseSpace('room'), 1);
  assert.equal(lifecycle.releaseSpace('room'), 0);
  assert.equal(crowds.length, 1);
  assert.deepEqual(events.slice(-4), [
    ['set', 2],
    ['bake', 2],
    ['build', 2, 1],
    ['set', 1],
  ]);
  lifecycle.clearFarFigures();
});

test('crowd rows planned a slice at a time are the rows planned at once, and leave the members as they were', () => {
  const member = (k, extra = {}) => ({ c1: new THREE.Color(0x336699), s: 1, sp: 1 + k / 10, yaw: k, ...extra });
  const groups = [
    { kind: 'city', list: [0, 1, 2, 3, 4].map(k => member(k)) },
    { kind: 'herd', beasts: {}, list: [member(9)] },
    { kind: 'mob', list: [5, 6, 7].map(k => member(k, { distance: 12 })) },
  ];
  const options = {
    dresser: createCrowdDresser({
      looks: [
        ['plain', { h: 1 }],
        ['tall', { h: 1.1 }],
      ],
      pickLook: (c, g, i) => (c.kind === 'mob' ? 1 : i % 2),
    }),
    hash: (x, y, salt) => ((x * 7 + y * 13 + salt) % 10) / 10,
    pickSkinHair: null,
    skins: [0xc89070, 0x8a5a3c],
    hair: [0x201810],
  };
  const whole = atOnce(planCrowdRows(groups, options)),
    steps = planCrowdRows(groups, options, 3),
    yields = [];
  let r = steps.next();
  for (; !r.done; r = steps.next()) yields.push(r.value);
  assert.deepEqual(yields, [3, 6]);
  assert.deepEqual(r.value, whole);
  assert.equal(whole.people, 8, 'the herd is left out');
  assert.deepEqual([...whole.lookOf], [0, 1, 0, 1, 0, 1, 1, 1]);
  assert.ok(Math.abs(12 / whole.strides[5] - Math.round(12 / whole.strides[5])) < 1e-9, 'a set walk is a whole number of strides');
  for (const c of groups) for (const g of c.list) assert.equal(g.row, undefined, 'no member is given its row until the swap');
});

test('createCrowdLifecycle batches crowds paced: planned over breaths, planned again when a crowd joins meanwhile', async () => {
  const crowds = [],
    events = [];
  let active = null;
  const batchManager = {
    peopleOf,
    get batches() {
      return active;
    },
    setBatches(b) {
      active = b;
      events.push(['set', b.groupCount]);
    },
    bakeWalksOnce() {},
    *crowdRows(groups, slice) {
      for (let k = 1; k <= groups.length; k++) if (k % slice === 0) yield k;
      return { planned: groups.length };
    },
    buildCrowdBatches(fars, all, rows) {
      events.push(['build', all.length, rows.planned]);
      return { groupCount: all.length };
    },
  };
  const lifecycle = createCrowdLifecycle({ batchManager, crowds });
  const walker = () => [{ ax: 0, az: 0, bx: 4, bz: 0, sp: 1, ph: 0, s: 1 }];
  for (let k = 0; k < 4; k++) lifecycle.addCrowd(walker(), { tones: [0xaa5533], x: 0, z: 0, range: 90, kind: 'city' });
  let frames = 0;
  const { breathe, count } = countingBreather(() => {
    frames++;
    if (frames === 1) lifecycle.addCrowd(walker(), { tones: [0xaa5533], x: 0, z: 0, range: 90, kind: 'city' }); // a set's crowd joins mid-plan
  });
  const built = await lifecycle.batchCrowdsPaced(breathe, 2);
  assert.deepEqual(events, [
    ['build', 5, 5],
    ['set', 5],
  ]);
  assert.equal(built.groupCount, 5);
  assert.ok(count.steps >= 4, `${count.steps} steps of the plan, each after a frame given back`);
  await lifecycle.batchCrowdsPaced(breathe);
  assert.equal(events.length, 2, 'nothing to do when every crowd is batched');
});

test('createCrowdLifecycle appends incrementally in batchCrowds and batchCrowdsPaced, and falls back to full rebuild on releaseSpace', async () => {
  const crowds = [],
    events = [];
  let active = null;
  const batchManager = {
    peopleOf,
    get batches() {
      return active;
    },
    setBatches(b) {
      active = b;
      events.push(['set', b.groupCount]);
    },
    bakeWalksOnce() {},
    canAppend(all) {
      return !!active && all.length > active.groupCount && active.groups.every((c, i) => c === all[i]);
    },
    *crowdRows(groups) {
      yield groups.length;
      return { planned: groups.length };
    },
    *crowdRowsAppend(added) {
      yield added.length;
      return { added: added.length };
    },
    *sendPoseAppend(plan) {
      yield plan.added;
    },
    buildCrowdBatches(_fars, all) {
      events.push(['build', all.length]);
      return { groupCount: all.length, groups: all.slice() };
    },
    appendCrowdBatches(_fars, all, plan) {
      events.push(['append', all.length, plan?.added ?? all.length - active.groupCount]);
      active.groupCount = all.length;
      active.groups = all.slice();
      return active;
    },
    *appendCrowdSteps(_fars, all, plan) {
      yield 'distant';
      yield 'look 0';
      events.push(['steps', all.length, plan.added]);
      active.groupCount = all.length;
      active.groups = all.slice();
      return active;
    },
    dropCrowdBatches() {
      active = null;
      events.push(['drop']);
    },
  };
  const lifecycle = createCrowdLifecycle({ batchManager, crowds });
  const walker = () => [{ ax: 0, az: 0, bx: 4, bz: 0, sp: 1, ph: 0, s: 1 }];
  lifecycle.addCrowd(walker(), { tones: [0xaa5533], x: 0, z: 0, range: 90, kind: 'city', space: 'a' });
  lifecycle.batchCrowds();
  lifecycle.addCrowd(walker(), { tones: [0xaa5533], x: 0, z: 0, range: 90, kind: 'city', space: 'b' });
  lifecycle.batchCrowds();
  lifecycle.addCrowd(walker(), { tones: [0xaa5533], x: 0, z: 0, range: 90, kind: 'city', space: 'b' });
  const { breathe, count } = countingBreather();
  await lifecycle.batchCrowdsPaced(breathe, 2);
  assert.equal(count.uploads, 3, 'a frame given back after the pose append band and after each of the two steps of the commit');
  assert.equal(count.steps, 1, 'the plan a step at a time');
  assert.equal(count.breaths, 3, 'a breath after the plan, after its pose rows, either side of the press form, none in the commit');
  assert.equal(lifecycle.releaseSpace('b'), 2);
  assert.deepEqual(events, [
    ['build', 1],
    ['set', 1],
    ['append', 2, 1],
    ['set', 2],
    ['steps', 3, 1],
    ['set', 3],
    ['build', 1],
    ['set', 1],
  ]);
});

test('createCrowdLifecycle.addCrowdPaced yields across slices and matches addCrowd output', async () => {
  const syncCrowds = [];
  const pacedCrowds = [];
  const batchManager = {
    peopleOf,
    batches: null,
    bakeWalksOnce() {},
    setBatches() {},
    buildCrowdBatches() {
      return { groupCount: 0 };
    },
    dropCrowdBatches() {},
  };
  const syncLifecycle = createCrowdLifecycle({ batchManager, crowds: syncCrowds, groundAt: (_s, x, z) => x * 0.1 + z * 0.2 });
  const pacedLifecycle = createCrowdLifecycle({ batchManager, crowds: pacedCrowds, groundAt: (_s, x, z) => x * 0.1 + z * 0.2 });
  const make = () => Array.from({ length: 10 }, (_, i) => ({ ax: i, az: i * 2, bx: i, bz: i * 2, sp: 0, ph: 0, s: 1 }));
  syncLifecycle.addCrowd(make(), { tones: [0xaa5533, 0x3355aa], x: 0, z: 0, range: 90, kind: 'city', space: 'a' });
  let breaths = 0;
  await pacedLifecycle.addCrowdPaced(make(), {
    tones: [0xaa5533, 0x3355aa],
    x: 0,
    z: 0,
    range: 90,
    kind: 'city',
    space: 'a',
    slice: 3,
    breathe: async () => {
      breaths++;
    },
  });
  assert.equal(breaths, 3);
  assert.equal(pacedCrowds.length, 1);
  assert.equal(pacedCrowds[0].list.length, syncCrowds[0].list.length);
  for (let i = 0; i < 10; i++) {
    assert.equal(pacedCrowds[0].list[i].ground, syncCrowds[0].list[i].ground);
    assert.deepEqual(pacedCrowds[0].list[i].c1.toArray(), syncCrowds[0].list[i].c1.toArray());
  }
});

test('the crowds of a space that is left are handed over to be let go, and nobody else', () => {
  const gone = [],
    crowds = [],
    batchManager = {
      batches: { groupCount: 0 },
      peopleOf: () => null,
      buildCrowdBatches: () => ({}),
      setBatches() {},
      dropCrowdBatches() {},
    },
    lifecycle = createCrowdLifecycle({ batchManager, crowds, letGo: crowd => gone.push(crowd) }),
    herd = space => lifecycle.addCrowd([], { tones: [0xaa5533], x: 0, z: 0, range: 90, kind: 'herd', beasts: {}, space });
  const [kept, left] = [herd('yard'), herd('barn')];
  assert.equal(lifecycle.releaseSpace('barn'), 1);
  assert.deepEqual(gone, [left]);
  assert.deepEqual(crowds, [kept]);
});

test('a far crowd darkens by as much as the world is wet, and by nothing where it tells of no rain', () => {
  const damp = { value: 0.5 },
    shader = { uniforms: {}, fragmentShader: '#include <common>\n#include <color_fragment>' },
    material = createFarCrowdMaterial({ damp, darkens: 0.3 });
  material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.uDamp, damp);
  assert.match(shader.fragmentShader, /uniform float uDamp;[^]*1\.0 - uDamp \* 0\.30/);
  assert.notEqual(material.customProgramCacheKey(), createFarCrowdMaterial({ damp }).customProgramCacheKey());
  const dry = { uniforms: {}, fragmentShader: shader.fragmentShader };
  createFarCrowdMaterial().onBeforeCompile(dry);
  assert.deepEqual(dry.uniforms, {});
});
