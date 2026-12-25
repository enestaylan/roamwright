import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { movedTo, pathsOfToday, readMoves, withMovedPaths } from './moved-paths.mjs';

const modules = new Set([
  'geometry/index.js',
  'geometry/land/test-mound.js',
  'geometry/land/index.js',
  'geometry/people/test-joints.js',
  'geometry/towns/test-lantern.js',
  'motion/test-gait.js',
  'rendering/test-lantern.js',
  'runtime/test-helper.js',
]);
const moved = path => movedTo(path, modules);
const folders = new Set(['geometry', 'geometry/land', 'geometry/people', 'geometry/towns', 'motion', 'rendering', 'runtime']);

test('a module is found by its name: where it stands, then in its own area, then in the only other', () => {
  assert.equal(moved('motion/test-gait.js'), 'motion/test-gait.js');
  assert.equal(moved('geometry/test-mound.js'), 'geometry/land/test-mound.js');
  assert.equal(moved('geometry/test-lantern.js'), 'geometry/towns/test-lantern.js');
  assert.equal(moved('motion/test-joints.js'), 'geometry/people/test-joints.js');
  assert.equal(moved('motion/test-lantern.js'), null, 'two modules of that name in other areas');
  assert.equal(moved('geometry/sea/index.js'), null, "an index is its folder's own");
});

test('the table of moves comes before the name, through more than one move', () => {
  const moves = readMoves(
    '# old, new\ngeometry/wall.js geometry/test-old.js\ngeometry/test-old.js runtime/test-helper.js\nmotion/a.js motion/b.js\n',
  );
  assert.equal(movedTo('geometry/wall.js', modules, moves), 'runtime/test-helper.js');
  assert.equal(movedTo('motion/a.js', modules, moves), null, 'where it went is gone too');
  assert.equal(movedTo('geometry/test-mound.js', modules, moves), 'geometry/land/test-mound.js');
});

test('a folder and a module of one name: a link with a mark names the module, and a page of docs/ links by a way up', () => {
  const there = new Set(['runtime/test-key/test-key.js', 'runtime/test-key/test-lock.js']),
    renew = text =>
      withMovedPaths(text, { moved: path => movedTo(path, there), folders: new Set(['runtime/test-key']), at: 'docs/a.md' }).text;
  assert.equal(
    renew('{@link runtime/test-key!turn turn} of runtime/test-key'),
    '{@link runtime/test-key/test-key!turn turn} of runtime/test-key',
  );
  assert.equal(renew('[`lock`](../runtime/test-lock.js)'), '[`lock`](../runtime/test-key/test-lock.js)');
});

test('imports, types and links of an engine file take the new place, written from where the file stands', () => {
  const text = [
    "import { mound } from './test-mound.js';",
    "import { bones } from '../motion/test-joints.js';",
    "const later = () => import('./land/test-mound.js');",
    ' * {@link geometry/test-mound! | geometry/test-mound}, geometry/test-mound.js and the plants of geometry/land',
    " * new Worker(new URL('./test-helper.js', import.meta.url))",
    "import { gone } from './gone.js';",
  ].join('\n');
  const { text: out, lost } = withMovedPaths(text, { moved, folders, at: 'geometry/house.js' });
  assert.deepEqual(out.split('\n'), [
    "import { mound } from './land/test-mound.js';",
    "import { bones } from './people/test-joints.js';",
    "const later = () => import('./land/test-mound.js');",
    ' * {@link geometry/land/test-mound! | geometry/land/test-mound}, geometry/land/test-mound.js and the plants of geometry/land',
    " * new Worker(new URL('./test-helper.js', import.meta.url))",
    "import { gone } from './gone.js';",
  ]);
  assert.deepEqual(lost, ['geometry/gone.js']);
});

test('a line written while the file stood straight in its area is read from there', () => {
  const text = "import { gait } from '../motion/test-gait.js';\nimport { mound } from './test-mound.js';";
  assert.equal(
    withMovedPaths(text, { moved, folders, at: 'geometry/people/test-joints.js' }).text,
    "import { gait } from '../../motion/test-gait.js';\nimport { mound } from '../land/test-mound.js';",
  );
});

test("a world's file is read for the engine's paths alone", () => {
  const text =
    "import { mound } from 'roamwright/geometry/test-mound.js';\nimport { hill } from './geometry/test-mound.js';\nimport 'roamwright/geometry/gone.js';";
  const { text: out, lost } = withMovedPaths(text, { moved, folders });
  assert.equal(out, text.replace('roamwright/geometry/test-mound.js', 'roamwright/geometry/land/test-mound.js'));
  assert.deepEqual(lost, ['geometry/gone.js']);
  const own = "const made = { 'geometry/test-helper.js': '' }; // roamwright/geometry/test-helper.js";
  assert.equal(
    withMovedPaths(own, { moved, folders }).text,
    own.replace('roamwright/geometry', 'roamwright/runtime'),
    "a bare path to another area may be the world's own file",
  );
});

test('one command rewrites the engine and the world whose checkout holds it; --check writes nothing', t => {
  const world = mkdtempSync(join(tmpdir(), 'moved-paths-')),
    engine = join(world, 'roamwright'),
    put = (path, text) => {
      mkdirSync(dirname(join(world, path)), { recursive: true });
      writeFileSync(join(world, path), text);
    };
  t.after(() => rmSync(world, { recursive: true, force: true }));
  put('.gitignore', 'roamwright\n');
  put('src/a.js', "import 'roamwright/geometry/test-mound.js';\n");
  put('roamwright/geometry/index.js', "export * from './test-mound.js';\n");
  put('roamwright/geometry/land/test-mound.js', '');
  put('roamwright/scripts/moved-paths.mjs', '');
  copyFileSync(fileURLToPath(new URL('./moved-paths.mjs', import.meta.url)), join(engine, 'scripts/moved-paths.mjs'));
  for (const tree of [world, engine]) if (spawnSync('git', ['init', '-q', tree]).status !== 0) return t.skip('git does not run here');
  const run = (...args) => spawnSync(process.execPath, [join(engine, 'scripts/moved-paths.mjs'), ...args], { encoding: 'utf8' }).status,
    texts = () => ['src/a.js', 'roamwright/geometry/index.js'].map(path => readFileSync(join(world, path), 'utf8'));
  const before = texts();
  assert.equal(run('--check'), 1);
  assert.deepEqual(texts(), before);
  assert.equal(run(), 0);
  assert.deepEqual(texts(), ["import 'roamwright/geometry/land/test-mound.js';\n", "export * from './land/test-mound.js';\n"]);
  assert.equal(run('--check'), 0);
});

test('--move takes the modules of a table to their new places with git, keeps the table and rewrites', t => {
  const engine = mkdtempSync(join(tmpdir(), 'moved-paths-')),
    put = (path, text) => {
      mkdirSync(dirname(join(engine, path)), { recursive: true });
      writeFileSync(join(engine, path), text);
    },
    git = (...args) => spawnSync('git', ['-C', engine, ...args], { encoding: 'utf8' });
  t.after(() => rmSync(engine, { recursive: true, force: true }));
  put('geometry/index.js', "export * from './test-old.js';\n");
  put('geometry/test-old.js', '// a stone\n');
  put('table.txt', 'geometry/test-old.js geometry/land/test-new.js\ngeometry/test-gone.js geometry/land/test-gone.js\n');
  mkdirSync(join(engine, 'scripts'));
  copyFileSync(fileURLToPath(new URL('./moved-paths.mjs', import.meta.url)), join(engine, 'scripts/moved-paths.mjs'));
  if (git('init', '-q').status !== 0) return t.skip('git does not run here');
  git('add', '-A');
  const run = spawnSync(process.execPath, [join(engine, 'scripts/moved-paths.mjs'), '--move', join(engine, 'table.txt')], {
    encoding: 'utf8',
  });
  assert.equal(run.status, 0, run.stderr);
  const read = path => readFileSync(join(engine, path), 'utf8');
  assert.equal(read('geometry/index.js'), "export * from './land/test-new.js';\n");
  assert.equal(read('geometry/land/test-new.js'), '// a stone\n');
  assert.equal(read('scripts/moved-modules.txt'), 'geometry/test-old.js geometry/land/test-new.js\n');
});

test('an older source read beside this engine takes its paths of today', () => {
  assert.equal(
    pathsOfToday()("import 'roamwright" + "/math/scalar.js';\nimport './own.js';"),
    "import 'roamwright/math/numbers/scalar.js';\nimport './own.js';",
  );
});

test('a plain folder with an older source in it is rewritten too', t => {
  const folder = mkdtempSync(join(tmpdir(), 'moved-paths-')),
    file = join(folder, 'src/deep/town.js');
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, "import 'roamwright/runtime/workers/pool.js';\n");
  const run = spawnSync(process.execPath, [fileURLToPath(new URL('./moved-paths.mjs', import.meta.url)), folder], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.equal(readFileSync(file, 'utf8'), "import 'roamwright/runtime/workers/pool.js';\n");
});

test('after a merge, a file both sides changed keeps the edits of both, and a true conflict stays', t => {
  const engine = mkdtempSync(join(tmpdir(), 'moved-paths-')),
    git = (...args) => spawnSync('git', ['-C', engine, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { encoding: 'utf8' }),
    put = (path, text) => {
      mkdirSync(dirname(join(engine, path)), { recursive: true });
      writeFileSync(join(engine, path), text);
    },
    commit = name => (git('add', '-A'), git('commit', '-qm', name)),
    body = Array.from({ length: 12 }, (_, i) => `// line ${i}\n`).join('');
  t.after(() => rmSync(engine, { recursive: true, force: true }));
  mkdirSync(join(engine, 'scripts'));
  copyFileSync(fileURLToPath(new URL('./moved-paths.mjs', import.meta.url)), join(engine, 'scripts/moved-paths.mjs'));
  if (git('init', '-q', '-b', 'main').status !== 0) return t.skip('git does not run here');
  put('geometry/index.js', '');
  put('geometry/shapes/rod.js', '// a rod\n');
  put('geometry/mound.js', '// a mound\n');
  put('geometry/house.js', `import './mound.js';\n${body}// high\n`);
  put('geometry/shed.js', `import './mound.js';\n${body}// high\n`);
  commit('before');
  git('switch', '-qc', 'lane');
  put('geometry/house.js', `import './mound.js';\nimport './rod.js';\n${body}// high\n`);
  put('geometry/shed.js', `import './mound.js';\nimport './rod.js';\n${body}// low\n`);
  commit('the lane');
  git('switch', '-q', 'main');
  for (const [name, end] of [
    ['house', 'high'],
    ['shed', 'higher'],
  ]) {
    git('rm', '-q', `geometry/${name}.js`);
    put(`geometry/towns/${name}.js`, `import '../land/mound.js';\n${body}// ${end}\n`);
  }
  mkdirSync(join(engine, 'geometry/land'));
  git('mv', 'geometry/mound.js', 'geometry/land/mound.js');
  commit('moved');
  git('switch', '-q', 'lane');
  assert.notEqual(git('merge', 'main').status, 0);
  spawnSync(process.execPath, [join(engine, 'scripts/moved-paths.mjs'), engine]);
  const read = name => readFileSync(join(engine, `geometry/towns/${name}.js`), 'utf8'),
    imports = "import '../land/mound.js';\nimport '../rod.js';\n";
  assert.equal(read('house'), `${imports}${body}// high\n`);
  assert.equal(read('shed'), `${imports}${body}<<<<<<< this branch\n// low\n=======\n// higher\n>>>>>>> merged in\n`);
});
