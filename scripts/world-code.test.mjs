import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { parse } from 'acorn';
import { countLines, judgeWorldCode, MEND_LINES, properNames, readWorldModules, runWorldCode } from './world-code.mjs';

const DATA = { 'src/data/places.js': "export const PLACES = [{ id: 'oldport', name: 'Oldport, by the Quillan water' }];\n" };

// A function of `lines` lines of code, its body so many sums, each on its own line.
const maker = (name, lines = 10, add = '1') =>
  `export function ${name}(parts, height) {\n${'  height += parts.length * 3;\n'.repeat(lines - 3)}  return height + ${add};\n}\n`;

function worldOf(t, files) {
  const root = mkdtempSync(join(tmpdir(), 'world-code-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [file, code] of Object.entries({ ...DATA, ...files })) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), code);
  }
  return {
    root,
    parse,
    entries: ['src/world'],
    data: ['src/data'],
    names: properNames(join(root, 'src/data'), { more: ['Fell'] }),
    source: /\bbook \d+\b/,
  };
}
const toldIn = (t, files) =>
  [...judgeWorldCode(worldOf(t, files))].flatMap(([file, places]) => places.map(({ rule, name }) => `${file} ${rule} ${name}`)).sort();

test('the names of a world are the words of its data that no dictionary holds', t => {
  const { names } = worldOf(t, {});
  assert.ok(names.has('quillan'));
  assert.ok(names.has('fell'), 'a word given beside them');
  assert.ok(!names.has('water'));
});

test('a module that names nothing of the world and takes nothing of it is told', t => {
  assert.deepEqual(toldIn(t, { 'src/world/gates.js': maker('gate') }), ['src/world/gates.js whole gate']);
});

test('a name, a datum or what it was made after makes a module the world’s own', t => {
  const named = `${maker('gate')}export const title = 'the Quillan gate';\n`,
    fed = `import { PLACES } from '../data/places.js';\n${maker('gate', 10, 'PLACES.length')}`,
    sourced = `// The gate of book 3.\n${maker('gate')}`,
    called = maker('gate').replaceAll('parts', 'quillanParts');
  for (const code of [named, fed, sourced, called]) assert.deepEqual(toldIn(t, { 'src/world/gates.js': code }), []);
  assert.deepEqual(
    toldIn(t, { 'src/world/gates.js': `// The Quillan’s.\n${maker('gate')}` }),
    ['src/world/gates.js whole gate'],
    'not a remark',
  );
});

test('what is taken out of a datum piece by piece is the world’s, and so is what is made of it', t => {
  const taking = `import { PLACES } from '../data/places.js';\nconst [{ id: ID, ...rest }, second = 2] = PLACES;\n`,
    modules = readWorldModules(worldOf(t, { 'src/world/gates.js': taking + maker('gate', 10, 'rest.length') + maker('fence') })),
    own = modules.get('src/world/gates.js').parts.map(({ names, own }) => [...names, own]);
  assert.deepEqual(own, [
    ['ID', 'rest', 'second', true],
    ['gate', true],
    ['fence', false],
  ]);
});

test('what a function is made after is said of that one alone, unless it stands at the head', t => {
  const code = `${maker('gate')}// Its porch is that of book 3.\n${maker('porch', 11)}`;
  assert.deepEqual(toldIn(t, { 'src/world/gates.js': code }), ['src/world/gates.js whole gate']);
});

test('a function that only passes values on is not told', t => {
  assert.deepEqual(toldIn(t, { 'src/world/gates.js': maker('gate', 7) }), []);
});

test('an adapter, which only gives one of the engine’s functions this world’s values, is not told', t => {
  const values = Array.from({ length: 9 }, (_, i) => `    size${i}: height + ${i},\n`).join(''),
    adapter = (from, more = '') =>
      `import { buildGate } from '${from}';\nexport function gate(parts, height) {\n${more}  return buildGate(parts, {\n${values}  });\n}\n`;
  assert.deepEqual(toldIn(t, { 'src/world/gates.js': adapter('engine/gates.js') }), []);
  const told = ['src/world/gates.js whole gate'];
  assert.deepEqual(toldIn(t, { 'src/world/gates.js': adapter('./kit.js') }), told, 'the world’s own kit is not the engine');
  assert.deepEqual(toldIn(t, { 'src/world/gates.js': adapter('engine/gates.js', '  height *= parts.length;\n') }), told, 'it does more');
});

test('a function two modules take is told though its module is the world’s, and one that takes data is not', t => {
  const kit = `import { PLACES } from '../data/places.js';\n${maker('gate')}${maker('oldGate', 11, 'PLACES.length')}`,
    user = "import { gate, oldGate } from './kit.js';\nexport const quillan = [gate, oldGate];\n";
  assert.deepEqual(toldIn(t, { 'src/world/kit.js': kit, 'src/world/one.js': user, 'src/world/two.js': user }), [
    'src/world/kit.js shared gate',
  ]);
  assert.deepEqual(toldIn(t, { 'src/world/kit.js': kit, 'src/world/one.js': user }), [], 'one user is no kit');
});

test('a function that stands in two modules is told in both, whatever its names', t => {
  const own = "export const title = 'Quillan';\n",
    other = maker('porch').replaceAll('height', 'level');
  assert.deepEqual(toldIn(t, { 'src/world/one.js': own + maker('gate'), 'src/world/two.js': own + other }), [
    'src/world/one.js copied gate',
    'src/world/two.js copied porch',
  ]);
});

test('the kept list lets nothing in but a mend, and only falls', t => {
  const said = [],
    out = { log: line => said.push(line), error: line => said.push(line) },
    world = { ...worldOf(t, { 'src/world/gates.js': maker('gate', 20) }), counts: 'counts.yaml', out },
    write = lines => writeFileSync(join(world.root, 'src/world/gates.js'), maker('gate', lines)),
    kept = () => readFileSync(join(world.root, 'counts.yaml'), 'utf8').split('\n').at(-2),
    run = (...args) => runWorldCode({ ...world, args });
  assert.equal(run('--start'), 0);
  assert.equal(kept(), 'src/world/gates.js: whole 20');
  write(20 + MEND_LINES);
  assert.equal(run(), 0, 'a mend');
  write(21 + MEND_LINES);
  assert.equal(run('--lower'), 1);
  assert.match(said.join('\n'), /gates\.js: whole: 33 lines any world could use, where 20 are kept/);
  assert.equal(kept(), 'src/world/gates.js: whole 20', 'the list is not raised');
  write(12);
  assert.equal(run('--lower'), 0);
  assert.equal(kept(), 'src/world/gates.js: whole 12');
  assert.deepEqual(countLines(judgeWorldCode(world)), { 'src/world/gates.js': { whole: 12 } });
  assert.throws(() => run('--start'), /may only fall/);
});
