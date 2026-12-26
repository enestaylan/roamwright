import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { geometryOf } from '../geometry/meshes/geometry-view.js';
import { farCrowdFigure } from '../geometry/people/crowd-far.js';
import { createCrowdLookBuilder } from '../geometry/people/crowd-look.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { crowdPose } from '../motion/crowds/crowd-pose.js';
import { createCrowdBatches } from '../rendering/people/crowd-batches.js';
import { createCrowdLifecycle } from '../rendering/people/crowd-lifecycle.js';
import { registerCrowd } from '../rendering/people/crowd-register.js';
import { createFigureAssembler } from '../rendering/people/figure-skeleton.js';
import { atOnce } from '../runtime/frames/in-steps.js';
import { createBreather, RAISE_SLICE_MS } from '../runtime/loading/lazy-sets.js';

const { buildBody } = createFigureBuilder();
const { assembleFigure } = createFigureAssembler({
  material: () => new THREE.MeshStandardMaterial({ vertexColors: true }),
});
const buildFigure = (look, seed, _near, bodies) => {
  const far = bodies?.[0] || buildBody(look, seed, 1);
  return assembleFigure(look, 'human', { ...far, geo: geometryOf(far.parts) }, null);
};
const people = (n, offset = 0) =>
  Array.from({ length: n }, (_, i) => ({ ax: offset + i, az: 0, bx: offset + i + 1, bz: 0, sp: 1.1, ph: i / n, s: 1 }));
const fars = () => [farCrowdFigure('distant'), farCrowdFigure('remote'), farCrowdFigure('press')];

// A town of `townSize` standing, and a set of `setSize` pressed troopers (a look of their own) joining it: enough to outgrow
// every far batch, bake the press form's walk and make its pair.
function townAndSet(townSize, setSize) {
  const scene = new THREE.Scene(),
    crowds = [],
    added = [];
  const add = scene.add.bind(scene);
  scene.add = (...objects) => {
    added.push(...objects);
    return add(...objects);
  };
  const manager = createCrowdBatches({
    scene,
    buildFigure,
    buildCrowdLook: createCrowdLookBuilder({ buildBody }),
    crowdPose,
    pickLook: c => (c.kind === 'trooper' ? 9 : 0),
  });
  registerCrowd(crowds, people(townSize), { tones: [0x667788], x: 0, z: 0, range: 120, kind: 'city', groundAt: () => 0 });
  manager.setBatches(manager.buildCrowdBatches(fars().slice(0, 2), crowds));
  registerCrowd(crowds, people(setSize, 1e5), { tones: [0x884433], x: 0, z: 0, range: 120, kind: 'trooper', groundAt: () => 0, press: 2 });
  added.length = 0;
  return { scene, crowds, manager, added };
}

test('appendCrowdSteps commits a step at a time: the crowd stands as it was until the last step, which matches the one-shot append', () => {
  const once = townAndSet(3000, 2500),
    stepped = townAndSet(3000, 2500);
  const planOnce = atOnce(once.manager.crowdRowsAppend(once.crowds.slice(1)));
  once.manager.appendCrowdBatches(fars(), once.crowds, planOnce);

  const { manager, crowds, added } = stepped,
    active = manager.batches,
    joining = crowds[1].list,
    rowBefore = joining[0].row,
    labels = [];
  const steps = manager.appendCrowdSteps(fars(), crowds, atOnce(manager.crowdRowsAppend(crowds.slice(1))));
  let r = steps.next();
  for (; !r.done; r = steps.next()) {
    labels.push(r.value);
    // a frame drawn here walks the groups committed and draws their members only
    assert.equal(active.groupCount, 1, `after ${r.value}: the set's crowd is not walked yet`);
    assert.equal(active.people, 3000, `after ${r.value}: its people are not counted yet`);
    assert.equal(joining[0].row, rowBefore, `after ${r.value}: no member has its row yet`);
    // and each step made room for one far batch (its colour, depth-first and shadow meshes), or one far form's pair
    assert.ok(added.length <= 3, `${r.value} added ${added.length} meshes in one step`);
    added.length = 0;
  }
  assert.deepEqual(labels, ['distant', 'unshadowed', 'remote', 'remoteUnshadowed', 'press walk', 'press']);
  assert.equal(r.value, active, 'the active batches are appended to in place');

  const a = once.manager.batches;
  for (const key of ['groupCount', 'people', 'pressCount', 'poseCapacity', 'poseFold', 'hasPress']) assert.equal(active[key], a[key], key);
  for (const name of ['distant', 'unshadowed', 'remote', 'remoteUnshadowed', 'press', 'pressUnshadowed'])
    assert.equal(active[name].capacity, a[name].capacity, name + ' capacity');
  assert.deepEqual([...active.sizes], [...a.sizes]);
  assert.deepEqual(
    joining.map(g => [g.row, g.look, g.pace, g.stride]),
    once.crowds[1].list.map(g => [g.row, g.look, g.pace, g.stride]),
  );
  assert.deepEqual(manager.poseTexture.image.data, once.manager.poseTexture.image.data, 'the same pose rows');
  once.manager.dropCrowdBatches();
  manager.dropCrowdBatches();
});

test('appendCrowdSteps gives up, touching nothing more, when the batches are rebuilt between two steps', () => {
  const { manager, crowds, added } = townAndSet(600, 400),
    plan = atOnce(manager.crowdRowsAppend(crowds.slice(1))),
    steps = manager.appendCrowdSteps(fars(), crowds, plan),
    old = manager.batches,
    rowBefore = crowds[1].list[0].row;
  assert.equal(steps.next().value, 'distant');
  manager.setBatches(manager.buildCrowdBatches(fars().slice(0, 2), crowds.slice(0, 1)));
  added.length = 0;
  const r = steps.next();
  assert.deepEqual(r, { done: true, value: null });
  assert.equal(added.length, 0, 'no batch grown after the rebuild');
  assert.equal(old.unshadowed.capacity, 600, 'the abandoned batches were not grown further');
  assert.equal(crowds[1].list[0].row, rowBefore, 'no member joined');
  manager.dropCrowdBatches();
});

test('batchCrowdsPaced keeps every stretch between two frames within a frame while a set joins a town', async () => {
  const BUDGET_MS = 16; // a frame at 60 Hz: no step of the plan, the upload or the commit may take it whole
  // The thread's own time (process.threadCpuUsage): what a stretch of work costs the thread that holds the frame. The
  // breather's clock and the measure of each stretch read it, as a free core would, so a Mac busy with other work (which only
  // lengthens a stretch's wall-clock time) never decides it.
  const NONE = { user: 0, system: 0 };
  const spentMs = (from, to) => (to.user - from.user + to.system - from.system) / 1000;
  const threadMs = () => spentMs(NONE, process.threadCpuUsage());
  async function join() {
    const { manager, crowds } = townAndSet(20000, 12000);
    let last = process.threadCpuUsage(),
      frames = 0,
      longest = 0;
    // a phone's breather: the stretch of work since the last frame given back is measured at each
    const breathe = createBreather({
      budgetMs: RAISE_SLICE_MS.performance,
      clock: threadMs,
      yieldFrame: async () => {
        const now = process.threadCpuUsage();
        longest = Math.max(longest, spentMs(last, now));
        last = now;
        frames++;
      },
    });
    const lifecycle = createCrowdLifecycle({ batchManager: manager, crowds });
    lifecycle.prepareCrowds(); // the far figures and their walks, made when the land was shaped, before any set rises
    const people = manager.batches.people;
    last = process.threadCpuUsage();
    await lifecycle.batchCrowdsPaced(breathe, 1000);
    longest = Math.max(longest, spentMs(last, process.threadCpuUsage()));
    assert.equal(manager.batches.people, people + 12000);
    assert.equal(manager.batches.groupCount, 2);
    manager.dropCrowdBatches();
    return { frames, longest };
  }
  // The same join three times: the shortest of the three longest stretches is the work's own, as a collection on the thread
  // lengthens one stretch of one run, never all three.
  const runs = [await join(), await join(), await join()],
    longest = Math.min(...runs.map(r => r.longest));
  assert.ok(runs[0].frames >= 6, `${runs[0].frames} frames given back: one after each step of the commit, and the grown pose rows' copy`);
  assert.ok(longest < BUDGET_MS, `the longest stretch without a frame given back took ${longest.toFixed(1)} ms of the thread's own time`);
});
