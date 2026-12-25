import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { catalogueHints } from './check-world.mjs';
import { layWorld } from './roamwright.mjs';

const COMMAND = fileURLToPath(new URL('./roamwright.mjs', import.meta.url));
// a bench of bare boxes, as somebody writes it who has not looked
const BENCH = `import * as THREE from 'three';

export function makeBench(length, height) {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x884422 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(length, 0.05, 0.4), wood);
  seat.position.y = height;
  group.add(seat);
  for (const x of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, height, 0.4), wood);
    leg.position.set((x * length) / 2, height / 2, 0);
    group.add(leg);
  }
  return group;
}
`;

function world(t) {
  const root = mkdtempSync(join(tmpdir(), 'check-world-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  layWorld(join(root, 'world'));
  return join(root, 'world');
}
const check = (root, ...args) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [COMMAND, 'check', ...args], { cwd: root, encoding: 'utf8' });
  return { status, said: stdout + stderr };
};

test('a world passes on its first day, without a list or a setting', t => {
  const { status, said } = check(world(t));
  assert.equal(status, 0, said);
  for (const name of ['layers', 'levels', 'world code', 'world shape', 'readable']) assert.match(said, new RegExp(`^${name}: `, 'm'));
});

test('what is made by hand is told from the first, with what the engine has in its place', t => {
  const root = world(t);
  writeFileSync(join(root, 'garden.js'), BENCH);
  const { status, said } = check(root);
  assert.equal(status, 1);
  for (const told of [
    /garden\.js: whole: 13 lines/,
    /garden\.js: shapes: 2/,
    /garden\.js: meshes: 2/,
    /garden\.js: materials: 1/,
    /garden\.js: purpose/,
  ])
    assert.match(said, told);
  assert.match(said, /is it this\? .*bench/i);
  assert.match(said, /code, shape, readable: to be mended/);
  assert.match(check(root, 'garden.js').said, /garden\.js:3: whole: makeBench/);
});

test('one check by its name, and the table of the shape', t => {
  const root = world(t),
    { status, said } = check(root, 'levels');
  assert.equal(status, 0);
  assert.equal(said.trim().split('\n').length, 1);
  assert.match(check(root, '--table').said, /^folder +modules +lines/);
});

test('a world that was there before the check keeps what is to mend in lists that only shrink', t => {
  const root = world(t);
  writeFileSync(join(root, 'garden.js'), BENCH);
  assert.equal(check(root, 'shape', '--start').status, 0);
  assert.equal(check(root, 'shape').status, 0);
  writeFileSync(
    join(root, 'garden.js'),
    BENCH.replace('  return group;', '  group.add(new THREE.Mesh(seat.geometry, wood));\n  return group;'),
  );
  assert.match(check(root, 'shape').said, /meshes: 3 made by hand, where 2 are kept/);
  rmSync(join(root, 'garden.js'));
  check(root, 'shape', '--lower');
  assert.ok(!readFileSync(join(root, 'checks/shape.yaml'), 'utf8').includes('garden'));
});

test('a name finds what the catalogue has like it, and one that says nothing finds nothing', () => {
  assert.ok(catalogueHints('makeWindmill').some(hint => /mill/i.test(hint) && hint.includes('roamwright/geometry/')));
  assert.deepEqual(catalogueHints('makeThatQzx'), []);
});
