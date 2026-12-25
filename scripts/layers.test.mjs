import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkImportCycles, checkLayers, familiesInOrder } from './layers.mjs';

// Lightweight ESM line parser for testing the checks without external parser dependencies: one import, re-export, export
// list, exported or private constant a line, and a lazy `import(...)` inside a function body.
function miniParse(source) {
  const body = [];
  source.split('\n').forEach((line, index) => {
    const loc = { start: { line: index + 1 } };
    const specifiersOf = (list, as) =>
      list.split(',').map(part => {
        const [left, right] = part.trim().split(/\s+as\s+/);
        const [local, exported] = as === 'imported' ? [right ?? left, left] : [left, right ?? left];
        return { type: 'ExportSpecifier', local: { name: local }, imported: { name: local }, exported: { name: exported } };
      });
    let m = line.match(/^import\s+\{\s*([^}]+)\s*\}\s+from\s+['"]([^'"]+)['"];?$/);
    if (m) {
      const specifiers = m[1].split(',').map(part => {
        const [imported, local] = part.trim().split(/\s+as\s+/);
        return { type: 'ImportSpecifier', imported: { name: imported }, local: { name: local ?? imported } };
      });
      body.push({ type: 'ImportDeclaration', loc, specifiers, source: { type: 'Literal', value: m[2] } });
      return;
    }
    m = line.match(/^import\s+['"]([^'"]+)['"];?$/);
    if (m) {
      body.push({ type: 'ImportDeclaration', loc, specifiers: [], source: { type: 'Literal', value: m[1] } });
      return;
    }
    m = line.match(/^export\s+\*\s+from\s+['"]([^'"]+)['"];?$/);
    if (m) {
      body.push({ type: 'ExportAllDeclaration', loc, specifiers: [], source: { type: 'Literal', value: m[1] } });
      return;
    }
    m = line.match(/^export\s+\{\s*([^}]+)\s*\}\s+from\s+['"]([^'"]+)['"];?$/);
    if (m) {
      body.push({
        type: 'ExportNamedDeclaration',
        loc,
        specifiers: specifiersOf(m[1], 'imported'),
        source: { type: 'Literal', value: m[2] },
      });
      return;
    }
    m = line.match(/^export\s+\{\s*([^}]+)\s*\};?$/);
    if (m) {
      body.push({ type: 'ExportNamedDeclaration', loc, specifiers: specifiersOf(m[1], 'exported'), source: null });
      return;
    }
    if (/^export\s+const\s/.test(line)) {
      body.push({ type: 'ExportNamedDeclaration', loc, specifiers: [], source: null, declaration: {} });
      return;
    }
    if (/^const\s/.test(line)) {
      body.push({ type: 'VariableDeclaration', loc });
      return;
    }
    m = line.match(/return import\(['"]([^'"]+)['"]\);/);
    if (m) body.push({ type: 'ImportExpression', loc, source: { type: 'Literal', value: m[1] } });
  });
  return { type: 'Program', body };
}

// Writes a small repository tree under the system's temporary folder and removes it with the test.
function fixture(t, files) {
  const root = mkdtempSync(join(tmpdir(), 'rw-layers-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [rel, code] of Object.entries(files)) {
    const full = join(root, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, code);
  }
  return root;
}

const layersOf = (t, files, options = {}) =>
  checkLayers(fixture(t, files), { layers: ['core', 'world', 'app'], parse: miniParse, extraConsumerDirs: [], ...options });

test('checkLayers enforces downward-only layer imports, private names, duplicates, and unused exports', t => {
  const { count, problems, cycles } = layersOf(t, {
    'src/core/a.js': 'const _p = 1, unused = 2, ok = 3;\nexport { _p, unused, ok };',
    'src/core/cross.js': 'import "../world/w.js";',
    'src/world/w.js': 'import { ok } from "../core/a.js";',
    'src/main.js': 'import "./core/a.js";\nimport { _p as p } from "./core/a.js";',
  });
  assert.equal(count, 4);
  assert.deepEqual(cycles, []);
  assert.deepEqual(problems.sort(), [
    'core/a.js:2: exports unused, which no module imports',
    'core/cross.js:1: ../world/w.js crosses from core to world',
    'main.js:2: imports ./core/a.js twice',
    'main.js:2: imports private name _p from ./core/a.js',
  ]);
});

test('an import cycle is named with the imports that make it, and an allowance holds exactly its modules', t => {
  const files = {
    'src/core/a.js': "import './b.js';\nexport { c as kept } from './c.js';\nconst own = 1;",
    'src/core/b.js': "import './c.js';\nexport * from './a.js';\nconst own = 2;",
    'src/core/c.js': "import './a.js';\nimport './b.js';",
    'src/main.js': "import { kept } from './core/a.js';",
  };
  const found = layersOf(t, files);
  assert.deepEqual(found.cycles, [['core/a.js', 'core/b.js', 'core/c.js']]);
  assert.deepEqual(found.problems, [
    'import cycle of 3 modules: core/a.js, core/b.js, core/c.js',
    '  core/a.js:1: imports core/b.js',
    '  core/a.js:2: imports core/c.js',
    '  core/b.js:1: imports core/c.js',
    '  core/b.js:2: imports core/a.js',
    '  core/c.js:1: imports core/a.js',
    '  core/c.js:2: imports core/b.js',
  ]);
  const allowed = layersOf(t, files, { allowCycles: [['core/c.js', 'core/a.js', 'core/b.js']] });
  assert.deepEqual(allowed.problems, []);
  assert.deepEqual(allowed.cycles, [['core/a.js', 'core/b.js', 'core/c.js']], 'an allowed cycle is still returned');
});

test('an allowance is reported once no cycle has exactly its modules, and a lazy import makes no cycle', t => {
  const { problems, cycles } = layersOf(
    t,
    {
      'src/core/a.js': "import './b.js';",
      'src/core/b.js': "function later() { return import('./a.js'); }",
      'src/core/kept.js': "import './a.js';",
    },
    { allowCycles: [['core/a.js', 'core/b.js', 'core/kept.js']] },
  );
  assert.deepEqual(cycles, []);
  assert.deepEqual(problems, ['allowCycles allows a cycle that is not there any more: core/a.js, core/b.js, core/kept.js']);
});

test('checkLayers reports a module that only passes others on', t => {
  const { problems } = layersOf(t, {
    'src/core/a.js': 'export const a = 1;',
    'src/core/old.js': "export { a } from './a.js';",
    'src/main.js': "import { a } from './core/old.js';",
  });
  assert.deepEqual(problems, ['core/old.js: only passes on what other modules hold; import those, and delete it']);
});

test('checkImportCycles reads the given files and folders, and reports a cycle through them', t => {
  const root = fixture(t, {
    'index.js': "import './motion/x.js';",
    'motion/x.js': "import { y } from './y.js';",
    'motion/y.js': "import '../index.js';\nimport '../docs/page.js';",
    'docs/page.js': "import '../index.js';",
  });
  const check = options => checkImportCycles(root, { parse: miniParse, entries: ['index.js', 'motion'], ...options });
  assert.deepEqual(check({}).cycles, [['index.js', 'motion/x.js', 'motion/y.js']]);
  assert.deepEqual(check({}).problems, [
    'import cycle of 3 modules: index.js, motion/x.js, motion/y.js',
    '  index.js:1: imports motion/x.js',
    '  motion/x.js:1: imports motion/y.js',
    '  motion/y.js:1: imports index.js',
  ]);
  assert.deepEqual(check({ allowCycles: [['motion/y.js', 'index.js', 'motion/x.js']] }).problems, []);
  assert.deepEqual(
    checkImportCycles(root, { parse: miniParse, entries: ['docs'] }).problems,
    [],
    'a folder outside the entries is not read',
  );
});

test('checkImportCycles reports an import from a floor above, but for what is allowed', t => {
  const root = fixture(t, {
    'low/a.js': "import '../high/b.js';",
    'high/b.js': "import '../low/c.js';",
    'low/c.js': '',
  });
  const problems = options =>
    checkImportCycles(root, { parse: miniParse, entries: ['low', 'high'], floors: { low: 0, high: 1 }, ...options }).problems;
  assert.deepEqual(problems({}), ['low/a.js:1: imports high/b.js, which stands on a floor above it']);
  assert.deepEqual(problems({ allowUp: ['low/a.js > high/b.js'] }), []);
  assert.deepEqual(problems({ floors: {}, allowUp: ['low/a.js > high/b.js'] }), [
    'allowUp allows an import that is not there any more: low/a.js > high/b.js',
  ]);
});

test('checkImportCycles reports a family that takes from one beside it, but for what it may and the index', t => {
  const root = fixture(t, {
    'shapes/index.js': "export * from './land/a.js';",
    'shapes/tool.js': "import './land/a.js';",
    'shapes/land/a.js': "import '../towns/b.js';",
    'shapes/towns/b.js': '',
    'shapes/towns/c.js': "import '../land/d.js';",
    'shapes/land/d.js': "import '../plain.js';",
    'shapes/plain.js': '',
  });
  const families = { 'shapes/land': [], 'shapes/towns': ['shapes/land'] };
  assert.deepEqual(checkImportCycles(root, { parse: miniParse, entries: ['shapes'], families }).problems, [
    'shapes/land/a.js:1: imports shapes/towns/b.js, and shapes/land/ may not take from shapes/towns/',
    'shapes/tool.js:1: imports shapes/land/a.js, and shapes/ may not take from shapes/land/',
  ]);
});

test('folders in their order may each take from those before, and no module stands loose where all have a folder', t => {
  const root = fixture(t, {
    'shapes/index.js': "export * from './land/a.js';",
    'shapes/tool.js': '',
    'shapes/land/a.js': "import '../towns/b.js';",
    'shapes/towns/b.js': '',
    'shapes/towns/c.js': "import '../land/d.js';",
    'shapes/land/d.js': '',
  });
  const families = familiesInOrder('shapes', ['land', 'towns']);
  assert.deepEqual(families, { 'shapes/land': [], 'shapes/towns': ['shapes/land'] });
  assert.deepEqual(checkImportCycles(root, { parse: miniParse, entries: ['shapes'], families, foldered: ['shapes'] }).problems, [
    'shapes/land/a.js:1: imports shapes/towns/b.js, and shapes/land/ may not take from shapes/towns/',
    'shapes/tool.js: stands loose in shapes/; put it in the folder of its subject',
  ]);
});

test('a name that two modules give to one index is told, since neither gives it then', t => {
  const root = fixture(t, {
    'shapes/index.js': "export * from './land/index.js';\nexport * from './towns/index.js';",
    'shapes/land/index.js': "export { rise, wall } from './hill.js';",
    'shapes/land/hill.js': 'export const rise = 1;\nexport function wall() {}',
    'shapes/towns/index.js': "export { wall } from './house.js';\nexport { rise } from '../land/hill.js';",
    'shapes/towns/house.js': 'export const wall = 2;',
  });
  assert.deepEqual(checkImportCycles(root, { parse: miniParse, entries: ['shapes'] }).problems, [
    'shapes/index.js: wall is given by shapes/land/hill.js and by shapes/towns/house.js, so by neither; name one anew',
  ]);
});

test('run on Roamwright itself, scripts/layers.mjs finds nothing to report', () => {
  const script = fileURLToPath(new URL('./layers.mjs', import.meta.url));
  const run = spawnSync(process.execPath, [script], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /^layers: \d+ modules, no import cycle, none from a floor above and none that only passes others on$/m);
});

test('checkImportCycles reports a module that only passes others on, but not an index', t => {
  const root = fixture(t, {
    'shapes/index.js': "export * from './a.js';",
    'shapes/a.js': 'export const a = 1;',
    'shapes/old.js': "export * from './a.js';",
    'shapes/named.js': "import { a } from './a.js';\nexport { a };",
    'shapes/more.js': "export * from './a.js';\nexport const b = 2;",
    'shapes/start.js': "import './a.js';",
  });
  assert.deepEqual(checkImportCycles(root, { parse: miniParse, entries: ['shapes'] }).problems, [
    'shapes/named.js: only passes on what other modules hold; import those, and delete it',
    'shapes/old.js: only passes on what other modules hold; import those, and delete it',
  ]);
});
