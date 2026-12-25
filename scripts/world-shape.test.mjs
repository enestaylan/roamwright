import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { parse } from 'acorn';
import { properNames } from './world-code.mjs';
import { countHand, handOver, judgeWorldShape, runWorldShape, shapeTable } from './world-shape.mjs';

const DATA = { 'src/data/places.js': "export const PLACES = [{ id: 'oldport', name: 'Oldport, by the Quillan water' }];\n" };

function worldOf(t, files) {
  const root = mkdtempSync(join(tmpdir(), 'world-shape-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (file, code) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), code);
  };
  for (const [file, code] of Object.entries({ ...DATA, ...files })) write(file, code);
  return {
    write,
    reading: {
      root,
      parse,
      entries: ['src'],
      data: ['src/data'],
      names: properNames(join(root, 'src/data')),
      source: /\bbook \d+\b/,
      shapeCalls: ['stick'],
    },
  };
}
const judge = (t, code, file = 'src/world/quay.js') => judgeWorldShape(worldOf(t, { [file]: code }).reading).get(file);
const rulesOf = ({ places }) => places.map(({ rule }) => rule);

test('values alone are data, wherever they stand', t => {
  assert.equal(judge(t, 'export const HOUSES = [{ x: 1 }];\n', 'src/data/houses.js').form, 'data');
  assert.equal(judge(t, 'export const HOUSES = [{ x: 1 }];\n').form, 'data');
});

test('a module that takes the world’s data and calls for parts is a recipe', t => {
  const code = `import { addTower } from 'engine/towers.js';
import { PLACES } from '../data/places.js';
export function towers(kit) {
  for (const { x, z } of PLACES) {
    addTower(kit.stone, { x, z });
    kit.solid(x, z);
  }
}
`;
  assert.deepEqual(judge(t, code), { form: 'recipe', lines: 8, places: [] });
});

test('a module that only hands on is an adapter', t => {
  assert.equal(judge(t, "export { addTower } from 'engine/towers.js';\n").form, 'adapter');
  assert.equal(
    judge(t, "import { makeSky } from 'engine/sky.js';\nexport const sky = at => makeSky({ at, haze: 0.4 });\n").form,
    'adapter',
  );
});

test('each thing made by hand is told by its place', t => {
  const by = line => rulesOf(judge(t, `export function quay(kit, THREE, x, t) {\n  ${line}\n}\n`));
  assert.deepEqual(by('kit.wood.box(0, 0, x, 1, 2, 1, 0x553311);'), ['shapes']);
  assert.deepEqual(by('kit.stone.add(kit.ball, 0x888888, kit.at);'), ['shapes']);
  assert.deepEqual(by('for (const row of x) kit.wood.box(...row);'), ['shapes'], 'a row of numbers makes it no less a box');
  assert.deepEqual(by('stick(kit.wood, [0, 0, 0], [0, 1, 0], 0.1);'), ['shapes']);
  assert.deepEqual(by('return new THREE.BoxGeometry(1, 1, 1);'), ['shapes']);
  assert.deepEqual(by('return new THREE.Mesh(kit.shape, kit.wood);'), ['meshes']);
  assert.deepEqual(by('return new THREE.MeshLambertMaterial();'), ['materials']);
  assert.deepEqual(by('return `void main() { gl_FragColor = vec4(1.0); }`;'), ['shaders']);
  assert.deepEqual(by('kit.boat.position.y = Math.sin(t);'), ['movements']);
  assert.deepEqual(by('kit.boat.rotation.set(0, Math.sin(t * 2), 0);'), ['movements']);
});

test('what only looks like it is left alone', t => {
  const by = line => rulesOf(judge(t, `export function quay(kit, x) {\n  ${line}\n}\n`));
  assert.deepEqual(by('kit.scene.add(x);'), []);
  assert.deepEqual(by("kit.list.add('one', 2, 3);"), []);
  assert.deepEqual(by('kit.boat.position.y = x;'), []);
  assert.deepEqual(by("return { dust: 'vec3(0.5, 0.4, 0.3)' };"), [], 'a colour for a shader is a value');
});

test('a long function that says nothing of the world is told, with its lines', t => {
  const body = '  height += parts.length * 3;\n'.repeat(9),
    code = `export function quay(parts, height) {\n${body}  return height;\n}\n`;
  assert.deepEqual(judge(t, code).places, [{ rule: 'code', line: 1, lines: 12, name: 'quay' }]);
  assert.deepEqual(judge(t, `// The quay of book 3.\n${code}`).places, []);
  const part = `export const quay = definePart('quay', {}, (parts, height) => {\n${body}  return height;\n});\n`;
  assert.deepEqual(rulesOf(judge(t, part)), ['code'], 'a part made by a call is a function as well');
});

test('a module’s counts go along to those it became, and no further', () => {
  const allowed = { 'a.js': { shapes: 5, meshes: 1 }, 'c.js': { shapes: 1 } };
  assert.deepEqual(handOver(allowed, { 'b.js': { shapes: 2 }, 'c.js': { shapes: 6 } }, 'a.js', ['b.js', 'c.js']), {
    'b.js': { shapes: 2 },
    'c.js': { shapes: 4 },
  });
  assert.deepEqual(
    handOver(allowed, { 'a.js': { shapes: 4 }, 'b.js': { shapes: 2 } }, 'a.js', ['b.js']),
    { 'a.js': { shapes: 4 }, 'b.js': { shapes: 1 }, 'c.js': { shapes: 1 } },
    'what is still in the old one stays its own',
  );
});

test('the list only falls, and a module that was renamed takes its counts along', t => {
  const box = 'export const post = (kit, x) => kit.wood.box(0, 0, x, 1, 2, 1, 0x553311);\n',
    { reading, write } = worldOf(t, { 'src/world/quay.js': box.repeat(2).replace('post', 'pile') }),
    said = [],
    out = { log: line => said.push(line), error: line => said.push(line) },
    run = (...args) => runWorldShape({ ...reading, counts: 'counts.yaml', args, out }),
    kept = () => readFileSync(join(reading.root, 'counts.yaml'), 'utf8').split('\n').at(-2);
  assert.equal(run('--start'), 0);
  assert.equal(kept(), 'src/world/quay.js: shapes 2');
  assert.equal(run(), 0);

  write('src/world/pier.js', box);
  assert.equal(run(), 1, 'a new module makes nothing by hand');
  assert.match(said.join('\n'), /pier\.js: shapes: 1 made by hand, where 0 are kept/);

  write('src/world/pier.js', box);
  unlinkSync(join(reading.root, 'src/world/quay.js'));
  assert.equal(run('--moved', 'src/world/quay.js', 'src/world/pier.js'), 0);
  assert.equal(kept(), 'src/world/pier.js: shapes 1');

  write('src/world/pier.js', 'export const post = 1;\n');
  assert.equal(run('--lower'), 0);
  assert.ok(!kept().startsWith('src/'));
});

test('the table has a row a folder and one for all', t => {
  const { reading } = worldOf(t, {
      'src/world/north/quay.js': 'export const post = (kit, x) => kit.wood.box(0, 0, x, 1, 2, 1, 0x553311);\n',
    }),
    judged = judgeWorldShape(reading),
    rows = shapeTable(judged, ['src/world']).split('\n');
  assert.deepEqual(
    rows.map(row => row.split(' ')[0]),
    ['folder', 'src/data', 'src/world/north', 'all'],
  );
  assert.deepEqual(countHand(judged), { 'src/world/north/quay.js': { shapes: 1 } });
});
