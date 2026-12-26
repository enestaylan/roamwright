// Which sets a change reaches, by what builds them (set-reach.cjs), and which are its own (set-own.mjs), on a small world of files.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createRequire } from 'node:module';
import { analyzeOwnSets, ownSets } from './set-own.mjs';

const require = createRequire(import.meta.url);
const WORLD = { front: 'src/world/lands.js' };
const reachOfWorld = require('./set-reach.cjs').setReachOf(WORLD),
  { setReach, readSets, reachedBuilders } = reachOfWorld;
const { blank } = require('./source-scan.cjs');
const TOOL = `process.exitCode = require(${JSON.stringify(new URL('./set-reach.cjs', import.meta.url).pathname)}).setReachOf(${JSON.stringify(WORLD)}).run(process.argv.slice(1))`;
// A build machine may have no git: the cases that measure a change against a ref wait for a Mac that has it.
const hasGit = spawnSync('git', ['--version'], { encoding: 'utf8' }).status === 0;

const FILES = {
  'src/world/sets.js': 'export function addSet() {}\nexport function sceneOnlyHost() {}\n',
  'src/world/land.js': `import { addSet, sceneOnlyHost } from './sets.js';
import { buildDirect } from './direct.js';
// addSet('never', 'p', 1, () => import('./nowhere.js')); a declaration in a comment
const helper = () => import('./helper.js');
const url = 'http://example.test/not-an-import';
const slashes = /['"/]\\//;
addSet('direct', 'p', 1, () => import('./a.js').then(m => m.buildA)); // chapter 1
addSet('viaHelper', 'p', 1, () => helper().then(m => m.buildH));
addSet('static', 'p', 1, async () => (land, breathe) => buildDirect(land, breathe));
addSet('inline', 'p', 1, () => buildInline(land), [], sceneOnlyHost(land, 'x'));
addSet(
  'multi', // (a paren in a comment, "and a string")
  'p', /* ( */
  1,
  () => import('./multi.js'), // (this too)
  [],
);
for (const at of ['loopA', 'loopB']) addSet(at, at, 1, () => import('./loop.js').then(m => m.buildLoop));
export function buildInline() {}
`,
  'src/world/a.js': "import { kit } from './kit.js';\nexport function buildA() {\n  return kit();\n}\n",
  'src/world/kit.js': 'export function kit() {}\n',
  'src/world/helper.js': "import './helper-dep.js';\nexport function buildH() {}\n",
  'src/world/helper-dep.js': 'export const DEP = 1;\n',
  'src/world/direct.js': 'export function buildDirect() {}\n',
  'src/world/multi.js': 'export default function buildMulti() {}\n',
  'src/world/loop.js': 'export function buildLoop() {}\n',
  'src/world/other.js': "import { kit } from './kit.js';\nexport const other = 1;\n",
  'src/ui/panel.js': 'export const panel = 1;\n',
  'src/markup/panel.html': '<div id="panel"></div>\n',
  'src/styles/panel.css': '#panel { color: teal; }\n',
  'src/workers/kit-worker.js': "import { kit } from '../world/kit.js';\nconsole.log(kit());\n",
  'tools/notes.cjs': '// a tool: never part of the page\n',
  'README.md': '# A world\n',
  'package.json': '{ "name": "world" }\n',
  '.gitignore': 'roamwright/\n',
};
const COMPARE = [{ address: 'location/x', only: ['direct', 'viaHelper', 'static', 'inline', 'multi', 'loopA'] }];

function tree(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'set-reach-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const [file, text] of Object.entries(FILES)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  }
  return root;
}

/** Writes `file` afresh, runs `run`, and puts the file back as it was. */
function withChange(root, file, text, run) {
  const full = path.join(root, file),
    was = fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : null;
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, text);
  try {
    return run();
  } finally {
    if (was === null) fs.rmSync(full);
    else fs.writeFileSync(full, was);
  }
}

/** Commits a folder's files on its `main` branch, as a checkout with nothing changed. */
function committed(dir) {
  const git = (...args) => spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8' });
  for (const args of [
    ['init', '-q', '-b', 'main'],
    ['config', 'user.name', 'Owner'],
    ['config', 'user.email', 'owner@example.com'],
    ['config', 'commit.gpgsign', 'false'],
    ['add', '.'],
    ['commit', '-q', '-m', 'init'],
  ])
    assert.equal(git(...args).status, 0, `git ${args.join(' ')} in ${dir}`);
  return git;
}

test("blank keeps a module's text at its indexes and leaves no comment, pattern or literal to mislead a reader", () => {
  const code = [
    "import a from './a.js'; // import('./commented.js') and a (paren",
    "const url = 'http://two-slashes', pattern = /[()'\"/]/, text = `a ${literal (paren)}`;",
    "/* ( */ export * from './b.js';",
    'const divided = width / 2;',
  ].join('\n');
  const kept = blank(code, false),
    bare = blank(code, true);
  assert.equal(kept.length, code.length, 'kept: the same length, so indexes match');
  assert.equal(bare.length, code.length, 'bare: the same length, so indexes match');
  assert.deepEqual(
    [...kept.matchAll(/from\s+'(\.[^']+)'/g)].map(m => m[1]),
    ['./a.js', './b.js'],
  );
  assert.doesNotMatch(kept, /commented|a paren/, 'kept: its comments gone, its literals kept');
  assert.doesNotMatch(bare, /example\.test|two-slashes|literal|\/\/|\$\{/, 'bare: no literal, pattern or comment left');
});

test('a set is built by the module its declaration fetches, the module a builder it names was imported from, or its own file', () => {
  const sets = readSets(tree({ after() {} }));
  const modules = id => [...(sets.entries.get(id) ?? [])].map(file => path.basename(file)).sort();
  assert.deepEqual(modules('direct'), ['a.js']);
  assert.deepEqual(modules('viaHelper'), ['helper.js']);
  assert.deepEqual(modules('static'), ['direct.js']);
  assert.deepEqual(modules('inline'), ['land.js'], 'built where it is declared');
  assert.deepEqual(modules('multi'), ['multi.js'], 'a declaration across lines, with comments');
  assert.equal(sets.declared.has('never'), false, 'a declaration in a comment is none');
  assert.deepEqual(
    [...sets.rest].map(file => path.basename(file)).sort(),
    ['loop.js'],
    'only the declarations written in a loop leave their builder without a literal id',
  );
  assert.ok(sets.importers.get('src/world/kit.js').has('src/world/a.js'), 'a module is imported by what imports it');
  assert.ok(sets.importers.get('src/world/kit.js').has('src/workers/kit-worker.js'), 'by a worker script too');
});

test('a changed file reaches the sets whose builders import it, and only those', { skip: !hasGit }, t => {
  const root = tree(t);
  committed(root);
  const reach = compare => setReach({ tree: root, base: 'main', compare });
  assert.deepEqual(reach(COMPARE).changed, [], 'nothing changed: nothing reached');
  const changed = (file, text) => withChange(root, file, text, () => reach(COMPARE));
  assert.deepEqual(changed('src/world/kit.js', 'export function kit() {\n  return 2;\n}\n').changed, ['direct']);
  assert.deepEqual(changed('src/world/helper-dep.js', 'export const DEP = 2;\n').changed, ['viaHelper']);
  assert.deepEqual(
    changed('src/world/direct.js', 'export function buildDirect() {}\nmore();\n').changed,
    ['static', 'inline'],
    'the declaring file imports that builder, so the set it builds itself follows the change',
  );
  assert.deepEqual(
    changed('src/world/land.js', FILES['src/world/land.js'] + 'edited();\n').changed,
    ['inline'],
    'only the set built in the file that declares it',
  );
  assert.deepEqual(changed('src/world/other.js', 'export const other = 2;\n').changed, [], 'a module no builder imports reaches none');
  assert.deepEqual(changed('src/ui/panel.js', 'export const panel = 2;\n').changed, []);
  assert.deepEqual(changed('src/markup/panel.html', '<div id="panel2"></div>\n').changed, []);
  assert.deepEqual(changed('README.md', '# A world\n\nmore\n').changed, [], 'a document reaches none');
  assert.deepEqual(changed('tools/notes.cjs', 'edited();\n').changed, [], 'a tool reaches none');
  assert.deepEqual(
    changed('src/world/loop.js', 'export function buildLoop() {}\nmore();\n').changed,
    ['loopA'],
    'a set whose id is data follows its builder',
  );
  assert.deepEqual(
    changed('package.json', '{ "name": "world", "dependencies": { "roamwright": "2" } }\n').changed,
    COMPARE[0].only,
    'the engine pin reaches every set',
  );
  assert.deepEqual(changed('src/world/new.js', 'export const added = 1;\n').changed, [], 'a file nothing imports yet');
});

test('an engine change reaches every story set, a document of the engine none', { skip: !hasGit }, t => {
  const root = tree(t);
  committed(root);
  const engine = path.join(root, 'roamwright');
  fs.mkdirSync(path.join(engine, 'rendering/sky'), { recursive: true });
  fs.writeFileSync(path.join(engine, 'rendering/sky/sky.js'), 'export const SKY = 1;\n');
  fs.mkdirSync(path.join(engine, 'test'), { recursive: true });
  fs.writeFileSync(path.join(engine, 'test', 'sky.test.js'), 'export const SKY = 1;\n');
  committed(engine);
  const reach = () => setReach({ tree: root, base: 'main', engine, compare: COMPARE });
  assert.deepEqual(reach().changed, [], 'the tree and its engine as main has them');
  assert.deepEqual(withChange(engine, 'rendering/sky/sky.js', 'export const SKY = 2;\n', reach).changed, COMPARE[0].only);
  assert.deepEqual(
    withChange(engine, 'test/sky.test.js', 'export const SKY = 2;\n', reach).changed,
    [],
    'a test of the engine reaches none',
  );
});

test('the builders that use what a change touched come with their points, through the engine’s own imports', { skip: !hasGit }, t => {
  const root = tree(t),
    engine = fs.mkdtempSync(path.join(os.tmpdir(), 'set-reach-engine-'));
  t.after(() => fs.rmSync(engine, { recursive: true, force: true }));
  // a.js and helper.js stage the figure, whose coat is made of hair; every set uses the common scalar
  fs.writeFileSync(
    path.join(root, 'src/world/a.js'),
    "import 'roamwright/rendering/figure.js';\nimport 'roamwright';\nexport function buildA() {}\n",
  );
  fs.writeFileSync(path.join(root, 'src/world/helper.js'), "import 'roamwright/rendering/figure.js';\nexport function buildH() {}\n");
  for (const file of ['direct', 'multi'])
    fs.writeFileSync(path.join(root, `src/world/${file}.js`), "import 'roamwright/math/numbers/scalar.js';\n");
  committed(root);
  const files = {
    'rendering/figure.js': "import '../rendering/people/hair.js';\n",
    'rendering/people/hair.js': 'export {};\n',
    'geometry/index.js': "export * from './hair.js';\n",
    'index.js': "export * from './geometry/index.js';\n",
    'math/numbers/scalar.js': 'export {};\n',
  };
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(engine, file)), { recursive: true });
    fs.writeFileSync(path.join(engine, file), text);
  }
  committed(engine);
  const builders = () => reachedBuilders({ tree: root, engine });
  assert.deepEqual(builders(), [], 'nothing touched, nothing named');
  const said = '/** The coat. */\nexport {\n}; // no hair yet\n';
  fs.writeFileSync(path.join(engine, 'rendering/people/hair.js'), said);
  assert.deepEqual(builders(), [], 'a comment and spacing draw nothing');
  fs.writeFileSync(path.join(engine, 'rendering/people/hair.js'), said + 'export const hair = /* glsl */ `a`;\n');
  assert.equal(builders().length, 2);
  fs.writeFileSync(path.join(engine, 'rendering/people/hair.js'), 'export const hair = 1;\n');
  assert.deepEqual(builders(), [
    ['src/world/a.js', 0.5],
    ['src/world/helper.js', 0.5],
  ]);
  fs.writeFileSync(path.join(root, 'src/world/a.js'), "import 'roamwright/rendering/figure.js';\nexport function buildA() {}\n");
  assert.deepEqual(
    builders(),
    [
      ['src/world/a.js', 1.5],
      ['src/world/helper.js', 0.5],
    ],
    'its own change is a point of its own',
  );
});

test('a change’s own sets are those few that use it, on the lands they stand on', { skip: !hasGit }, t => {
  const root = tree(t);
  const stands = { p: 'plain', loopA: 'hills', loopB: 'isle', room: null },
    world = {
      reach: reachOfWorld,
      landOf: name => stands[name],
      isLand: word => ['hills', 'isle'].includes(word),
      raisesLand: /^src\/world\/lands\.js$/,
    };
  fs.appendFileSync(
    path.join(root, 'src/world/land.js'),
    "addSet('far', 'loopB', 1, () => import('./kit.js'));\naddSet('hall', 'room', 1, () => import('./hall.js'));\n",
  );
  fs.writeFileSync(path.join(root, 'src/world/hall.js'), 'export {};\n');
  // a room of a film's own, whose door leads back to every land
  fs.writeFileSync(path.join(root, 'src/world/cellar.js'), 'export {};\n');
  fs.writeFileSync(path.join(root, 'src/world/lands.js'), "import './cellar.js';\n");
  fs.appendFileSync(path.join(root, 'src/world/multi.js'), "import './lands.js';\n");
  committed(root);
  const own = file =>
    withChange(root, file, `${fs.readFileSync(path.join(root, file), 'utf8')}more();\n`, () => analyzeOwnSets(world, [root, 'main']));
  const kit = own('src/world/kit.js');
  assert.deepEqual([kit.own, kit.wide, kit.lands], [{ plain: ['direct'], isle: ['far'] }, [], { 'src/world/kit.js': ['plain', 'isle'] }]);
  assert.deepEqual(kit.points, { isle: 1 }, 'the land whose set it builds itself');
  assert.deepEqual(
    own('src/world/loop.js').own,
    { hills: ['loopA', 'loopB'], isle: ['loopA', 'loopB'] },
    'the sets of the loop that uses it, on the lands its list names',
  );
  const hall = own('src/world/hall.js');
  assert.deepEqual([hall.own, hall.rooms], [{}, ['hall']], 'it stands on no land');
  assert.deepEqual(own('src/world/cellar.js').own, {}, 'what is behind the front door is not built with a set');
  // more sets than a few use the kit: only what it builds itself is its own
  const wide = ownSets(readSets(root), ['src/world/kit.js'], { few: 1 });
  assert.deepEqual([wide.own.get('src/world/kit.js').ids, wide.wide], [['far'], ['src/world/kit.js']]);
});

test('a loop’s set is told by the list it goes through, and by the one id its builder fetches a module for', { skip: !hasGit }, t => {
  const root = tree(t);
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  };
  write('src/data/visits.js', "export const visits = [{ id: 'keep', at: 'p' }, { id: 'camp', at: 'p' }];\n");
  write(
    'src/world/visits.js',
    "import { visits } from '../data/visits.js';\nimport { addSet } from './sets.js';\nfor (const visit of visits) {\n  if (visit.id === 'x') continue;\n  addSet(visit.id, visit.at, 1, () => import('./visit.js').then(m => m.build));\n}\nfor (const id of ['raid']) addSet(id, 'p', 1, () => import('./visit.js').then(m => m.build));\n",
  );
  write(
    'src/world/visit.js',
    "import './wall.js';\nexport async function build(visit) {\n  if (visit.id === 'keep') {\n    await import('./keep.js');\n  }\n}\n",
  );
  write('src/world/keep.js', 'export {};\n');
  write('src/world/wall.js', 'export {};\n');
  committed(root);
  const reach = file =>
    withChange(root, file, 'more();\n', () =>
      setReach({ tree: root, compare: [{ address: 'location/x', only: ['keep', 'camp', 'raid', 'loopA'] }] }),
    ).changed;
  assert.deepEqual(
    readSets(root)
      .loops.map(loop => loop.ids)
      .sort(),
    [['keep', 'camp'], ['loopA', 'loopB'], ['raid']],
  );
  assert.deepEqual(reach('src/world/wall.js'), ['keep', 'camp', 'raid']);
  assert.deepEqual(reach('src/world/keep.js'), ['keep', 'raid'], 'a list without the id is not told by it');
  // the game's own loops all name their sets
  for (const { file, words } of readSets(new URL('../..', import.meta.url).pathname).loops) assert.ok(words.length, file);
});

test('a registry a change only joins its new modules to reaches no set, nor do they through it', { skip: !hasGit }, t => {
  const root = tree(t);
  const registry = (more = '', spread = '') => `import { old } from './old.js';\n${more}export const all = {\n  ...old,\n${spread}};\n`;
  fs.writeFileSync(path.join(root, 'src/world/registry.js'), registry());
  fs.writeFileSync(path.join(root, 'src/world/old.js'), 'export const old = {};\n');
  const many = Array.from({ length: 14 }, (_, i) => `addSet('many${i}', 'p', 1, () => import('./many.js'));\n`).join('');
  fs.writeFileSync(path.join(root, 'src/world/many-sets.js'), `import { addSet } from './sets.js';\n${many}`);
  fs.writeFileSync(path.join(root, 'src/world/many.js'), "import './registry.js';\n");
  committed(root);
  fs.writeFileSync(path.join(root, 'src/world/new.js'), 'export const added = {};\nexport const list = () => added;\n');
  const reach = text => {
    fs.writeFileSync(path.join(root, 'src/world/registry.js'), text);
    return setReach({ tree: root, compare: [{ address: 'location/x', only: ['many0', 'direct'] }] }).changed;
  };
  const joined = "import { added, list } from './new.js'; // chapter 2\n";
  assert.deepEqual(reach(registry(joined, '  ...added,\n  ...list(old),\n')), []);
  assert.deepEqual(reach(`${registry(joined)}Object.assign(all, list(all));\n`), []);
  assert.deepEqual(reach(`${registry(joined, '  ...added,\n')}all.old = 1;\n`), ['many0'], 'a line of its own besides');
  assert.deepEqual(reach(registry(joined, '  ...added,\n').replace('  ...old,\n', '')), ['many0'], 'a line taken out');
  assert.deepEqual(reach(registry('', '  ...old,\n')), ['many0'], 'nothing new joined');
});

test('the command prints the list to compare and the list it excuses', { skip: !hasGit }, t => {
  const root = tree(t);
  committed(root);
  fs.writeFileSync(path.join(root, 'src/world/kit.js'), 'export function kit() {\n  return 2;\n}\n');
  const run = spawnSync(process.execPath, ['-e', TOOL, root, 'main', '--compare=location/x:direct,inline;location/y:viaHelper'], {
    encoding: 'utf8',
  });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.equal(run.stdout, 'compare: location/x:direct\nexcused: location/x:inline;location/y:viaHelper\n');
  const none = spawnSync(process.execPath, ['-e', TOOL, root, 'main', '--compare=location/x:direct,inline'], { encoding: 'utf8' });
  assert.equal(none.status, 0, none.stdout + none.stderr);
  assert.equal(none.stdout, 'compare: location/x:direct\nexcused: location/x:inline\n');
  const missing = spawnSync(process.execPath, ['-e', TOOL, path.join(root, 'nowhere'), 'main', '--compare=location/x:direct'], {
    encoding: 'utf8',
  });
  assert.equal(missing.status, 2, 'a tree without sources is a usage error');
  assert.match(missing.stderr, /usage: <tree>/);
});

test('a world that declares its sets by another call has them read by its own words', { skip: !hasGit }, t => {
  const root = tree(t);
  fs.writeFileSync(
    path.join(root, 'src/world/land.js'),
    "stage('barn', () => import('./a.js'), 'p');\naddSet('no', 'p', 1, () => import('./kit.js'));\n",
  );
  const { entries, places } = require('./set-reach.cjs').setReachOf({ call: 'stage', place: 2, load: 1 }).readSets(root);
  assert.deepEqual([[...entries.keys()], [...entries.get('barn')], places.get('barn').place], [['barn'], ['src/world/a.js'], 'p']);
});
