import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { assemble, definePart, jointAt } from '../geometry/builder/assemble.js';
import { GB } from '../geometry/builder/builder.js';
import { TOOLS } from '../geometry/props/tool-kinds.js';
import { buildTool } from '../geometry/props/build-tool.js';
import { crossHead, haft } from '../geometry/props/tool-parts.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';

const HAMMER = TOOLS.hammer.recipe;

function madeBy(build) {
  const into = new GB(),
    joints = build(into);
  return { ...into.parts(false), joints };
}
const furthest = array => array.reduce((far, value) => Math.max(far, Math.abs(value)), 0);

test('every tool is made of parts at any detail, no heavier from afar, and the same wherever it is made', () => {
  for (const name of Object.keys(TOOLS)) {
    const [near, mid, far] = [0, 1, 2].map(detail => madeBy(into => buildTool(into, name, { detail })).position.length);
    assert.ok(far > 0 && mid <= near && far <= mid, `${name}: ${near} ${mid} ${far}`);
  }
  const before = madeBy(into => buildTool(into, 'axe'));
  madeBy(into => buildTool(into, 'staff', { detail: 2 }));
  assert.deepEqual(madeBy(into => buildTool(into, 'axe')).position, before.position, 'nothing made before it shows');
});

test('one word changes one part, or every part that takes it', () => {
  const plain = madeBy(into => buildTool(into, 'hammer')),
    painted = madeBy(into => buildTool(into, 'hammer', { wood: 0x3f6fae })),
    long = madeBy(into => buildTool(into, 'hammer', { haft: { ahead: 0.9 } }));
  assert.deepEqual(painted.position, plain.position); // a colour is no shape
  assert.notDeepEqual(painted.color, plain.color);
  assert.ok(Math.abs(long.joints.haft.top.at.elements[14] - 0.875) < 1e-9, 'the head goes with the haft');
  assert.ok(furthest(long.position) > 0.89);
});

test('another part in the place of one takes its joint and none of its numbers', () => {
  const ball = definePart('ball', { wide: [0.05, 0.01, 0.2, 'm'] }, (into, own) => ({ end: jointAt(own, own.wide) }));
  const { joints } = madeBy(into => buildTool(into, 'hammer', { head: { part: ball } }));
  assert.ok(Math.abs(joints.head.end.at.elements[14] - (0.29 + 0.05)) < 1e-9);
  const bare = madeBy(into => buildTool(into, 'hammer', { head: null }));
  assert.deepEqual(Object.keys(bare.joints), ['haft']);
});

test('a part that gives a list of joints carries one part on each, each with its own chance', () => {
  const seen = [],
    axle = definePart('axle', {}, (into, own) => ({ ends: [jointAt(own, -1), jointAt(own, 1)] })),
    wheel = definePart('wheel', {}, (into, { at, seed }) => (seen.push([at.elements[14], seed]), {}));
  const recipe = { axle: { part: axle }, wheels: { part: wheel, on: 'axle.ends' } };
  assert.equal(assemble(new GB(), recipe, { seed: 4 }).wheels.length, 2);
  assert.deepEqual(
    seen.map(([z]) => z),
    [-1, 1],
  );
  assert.notEqual(seen[0][1], seen[1][1]);
  const once = [...seen];
  seen.length = 0;
  assemble(new GB(), recipe, { seed: 4 });
  assert.deepEqual(seen, once, 'the same seed gives the same');
});

test('what is wrong is said in one line with the nearest right name, before anything is built', () => {
  const into = new GB(),
    refused = (options, said, recipe = 'hammer') => assert.throws(() => buildTool(into, recipe, options), said);
  refused({ wod: 1 }, /^Error: This whole has no "wod"\. Did you mean "wood"\?/);
  refused({ head: { sise: 2 } }, /crossHead has no "sise"\. Did you mean "size"\?/);
  refused({ head: { size: 40 } }, /^RangeError: crossHead: size is 40, and may be 0\.2 to 5 times$/);
  refused({ head: { size: NaN } }, /size is NaN/);
  refused({}, /There is no tool "hamer"\. Did you mean "hammer"\?/, 'hamer');
  refused({ haft: null }, /"head" stands on "haft\.top", which is not built before it/);
  assert.equal(into.count, 0);
  refused({}, /"head" stands on "haft\.tip", which is not there/, { recipe: { ...HAMMER, head: { ...HAMMER.head, on: 'haft.tip' } } });
});

test("a world's own tool is built by its name, and one in another world's list is not known here", () => {
  const list = createKindList();
  defineKind(
    'tool',
    'maul',
    { recipe: { ...HAMMER, head: { part: crossHead, on: 'haft.top', out: -0.1, size: 2, rings: HAMMER.head.rings } } },
    { list },
  );
  assert.ok(madeBy(into => buildTool(into, 'maul', {}, { list })).position.length > 0);
  assert.throws(() => buildTool(new GB(), 'maul'), /There is no tool "maul"/);
});

test('each level is used by itself, and asks for none above it', () => {
  // the modules one loads, itself among them
  const reach = (url, all = new Set()) => {
    if (all.has(url.href)) return all;
    all.add(url.href);
    for (const [, path] of readFileSync(url, 'utf8').matchAll(/^(?:import|export)\b[^;]*?from '(\.[^']+)';/gm))
      reach(new URL(path, url), all);
    return all;
  };
  const loads = (module, other) =>
    reach(new URL(`../geometry/${module}`, import.meta.url)).has(new URL(`../${other}`, import.meta.url).href);
  assert.ok(loads('props/tool-kinds.js', 'geometry/props/tool-parts.js'), 'a tool is made of parts');
  for (const above of ['geometry/props/tool-kinds.js', 'geometry/builder/assemble.js', 'runtime/kinds/kinds.js'])
    assert.ok(!loads('builder/builder.js', above), `a builder does not load ${above}`);
  for (const above of ['geometry/props/tool-kinds.js', 'runtime/kinds/kinds.js']) {
    assert.ok(!loads('props/tool-parts.js', above), `a part does not load ${above}`);
    assert.ok(!loads('builder/assemble.js', above), `a recipe does not load ${above}`);
  }
  assert.ok(madeBy(into => haft(into)).position.length > 0, 'a part by itself');
  assert.ok(madeBy(into => assemble(into, HAMMER)).position.length > 0, 'a whole that no one was told of');
});
