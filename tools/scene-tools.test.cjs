// What the tools that look at films decide without a browser: which seconds and views are asked for, what of two states differs, which films a change touches,
// whether an arrival faces its marker, and how the source of an older commit is laid out.
'use strict';
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createAuditPlanner } = require('./scene-audit-plan.cjs');
const { phoneScript } = require('./scene-held.cjs');
const { parseSceneViews } = require('./scene-look.cjs');
const { diff, parseSceneSeekArgs } = require('./scene-seek.cjs');

const hasGit = spawnSync('git', ['--version']).status === 0; // a copy sent to another machine is made without it

function folderWith(t, files) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'scene-tools-')));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  }
  return root;
}

test('a seek is asked for by its films, and two states differ by more than a hair', () => {
  assert.deepEqual(parseSceneSeekArgs(['jug', '--phone', '--play=3']), { ids: ['jug'], phone: true, stills: '', play: 3 });
  assert.throws(() => parseSceneSeekArgs(['--phone']), /usage/);
  const state = { t: 4, pose: ['idle', 1], 'bones.ann': 900, 'env.elapsed': 3 };
  assert.deepEqual(diff(state, { ...state, t: 4.001, 'bones.ann': 901, 'env.elapsed': 90 }), []);
  assert.deepEqual(diff(state, { ...state, pose: ['sit', 1], 'bones.ann': 910 }), [
    'pose: ["idle",1] vs ["sit",1]',
    'bones.ann: 900 vs 910',
  ]);
});

test('views go with the second before them, and a second with the film before it', () => {
  assert.deepEqual(parseSceneViews(['jug', '4', 'a=own', 'b=@ann:1,2,3,4', '9', 'c=own', 'mill', '2']), [
    { id: 'jug', seconds: 4, views: ['a=own', 'b=@ann:1,2,3,4'] },
    { id: 'jug', seconds: 9, views: ['c=own'] },
    { id: 'mill', seconds: 2, views: [] },
  ]);
});

test('the phone is given a script of its own that reads the page by the name it is told', () => {
  const script = phoneScript({ watch: 5, over: 30, debug: 'VALE' });
  assert.doesNotThrow(() => new Function(script));
  assert.match(script, /"debug":"VALE"/);
  assert.match(script, /"debugName":"VALE"/);
});

test('a change is looked at in the films of its space, else of its lands, else in all', async t => {
  const repoDir = folderWith(t, {
      'src/world/inn.js': "import { beam } from './beam.js';\n",
      'src/world/beam.js': "import { post } from 'roamwright/geometry/test-post.js';\n",
      'src/world/vale/mill.js': '',
      'src/world/odd.js': '',
      'src/figures/walk.js': '',
    }),
    { changedScope, planAudit, parsePlanArgs } = createAuditPlanner({
      world: async () => ({
        films: [
          { id: 'jug', space: 'inn', land: 'vale', sets: [] },
          { id: 'flood', space: 'vale', land: 'vale', sets: [] },
          { id: 'snow', space: 'peaks', land: 'peaks', sets: [] },
        ],
        flyable: new Set(['vale', 'peaks']),
        stopFiles: [],
        inert: { game: /^docs\//, engine: /^test\// },
        declares: file => (file === 'world/inn.js' ? { spaces: [[file, 'inn']], sets: [] } : null),
        landsOf: file => (file.startsWith('world/vale/') ? ['vale'] : null),
        isWorld: file => file.startsWith('world/'),
        isShared: file => file.startsWith('figures/'),
        kitOf: file => file.split('/')[1],
        filmsOf: file => (file.startsWith('src/figures/') ? 'all' : null),
      }),
    }),
    filmsOf = async (changed, engineChanged) =>
      Object.fromEntries((await changedScope({ repoDir, changed, engineChanged })).kitGroups.map(({ kit, ids }) => [kit, ids]));
  assert.deepEqual(await filmsOf(['src/world/beam.js']), { world: ['jug'] });
  assert.deepEqual(await filmsOf(['src/world/vale/mill.js', 'docs/a.md']), { world: ['jug', 'flood'] });
  assert.deepEqual(await filmsOf(['src/world/odd.js']), { world: ['jug', 'flood', 'snow'] });
  assert.deepEqual(await filmsOf(['src/figures/walk.js']), { figures: ['jug', 'flood', 'snow'] });
  assert.deepEqual(await filmsOf([], ['geometry/test-post.js', 'test/a.js']), { 'engine/geometry/test-post': ['jug'] });
  const { grounds } = await changedScope({ repoDir, changed: ['src/world/vale/mill.js', 'src/world/inn.js'] });
  assert.deepEqual(
    grounds.map(({ spaces, lands }) => [spaces, lands]),
    [[[], ['vale']], [['inn'], []]], // prettier-ignore
  );
  const plan = await planAudit(
    parsePlanArgs([`--repo=${repoDir}`, '--changed=src/world/beam.js', '--engine-changed=', '--again=snow,gone']),
  );
  assert.deepEqual(plan.ids, ['jug', 'snow']);
});

test('an arrival is kept as it is judged: framed, turned away, or before no marker at all', async () => {
  const { arrivalPatches, arrivalReport, arrivalsHold, formatArrivalReport } = await import('./arrival-facing.mjs'),
    report = arrivalReport(),
    flat = () => 0,
    told = { built: {}, groundAt: flat },
    place = { space: 'vale', id: 'mill', kind: 'land', path: 'location/mill' },
    marker = { x: 0, y: 0, z: 0, ev: { id: 'jug' } },
    pose = { x: 0, y: 1.8, z: 20, yaw: 0, pitch: 0, dist: 20, changed: true, solidClear: true, marker };
  assert.ok(report.arrived(place, pose, told).ok);
  report.arrived({ ...place, id: 'jug', kind: 'event-pick' }, pose, { ...told, marker, picked: true });
  assert.ok(report.untouched({ ...place, id: 'ford' }, 3));
  assert.deepEqual([report.checked, report.changed, report.eventPicks, report.untouchedChecked, report.failed].map(({ length }) => length), [1, 1, 1, 1, 0]); // prettier-ignore
  arrivalsHold(report, [{ id: 'jug' }], { checked: 1, untouched: 1 });
  assert.throws(() => arrivalsHold(report, [{ id: 'jug' }, { id: 'flood' }], { checked: 1, untouched: 1 }), /accounted for/);
  report.arrived({ ...place, id: 'barn' }, { ...pose, yaw: Math.PI }, told);
  assert.match(formatArrivalReport(report).failed, /place=barn .*behind-camera/);
  assert.match(formatArrivalReport(report, { listChanged: true }).said, /mill +location\/mill +-> jug/);
  const { boxes } = arrivalPatches([[0, 0]], [{ at: [100, 0], arrive: [110, 0] }, { at: [900, 0], arrive: [910, 0] }]); // prettier-ignore
  assert.deepEqual(boxes.map(([from, to]) => to - from), [100, 100, 100, 30]); // prettier-ignore
});

test('the source of an older commit has what was there then, and nothing that came since', { skip: !hasGit && 'no git here' }, async t => {
  const { changedSince, keptSourceAt, sinceCommit, sourceAt, virtualSourceAt } = await import('./tree-at-commit.mjs'),
    tree = folderWith(t, { 'src/kept.js': 'kept', 'src/told.js': 'before', 'src/gone.js': 'gone' }),
    git = (...args) => execFileSync('git', ['-C', tree, '-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args], { encoding: 'utf8' }).trim(); // prettier-ignore
  git('init', '-q');
  git('add', '.');
  git('commit', '-qm', 'then');
  const then = git('rev-parse', 'HEAD');
  fs.writeFileSync(path.join(tree, 'src/told.js'), 'after');
  fs.rmSync(path.join(tree, 'src/gone.js'));
  git('commit', '-qam', 'now');
  fs.writeFileSync(path.join(tree, 'src/new.js'), 'new');
  assert.deepEqual(sinceCommit(tree, then), { added: ['src/new.js'], older: ['src/gone.js', 'src/told.js'] });
  const cleanups = [],
    folder = sourceAt(tree, then, { cleanups });
  assert.deepEqual(
    fs.readdirSync(folder).map(file => [file, fs.readFileSync(path.join(folder, file), 'utf8')]),
    [['gone.js', 'gone'], ['kept.js', 'kept'], ['told.js', 'before']], // prettier-ignore
  );
  assert.equal(fs.readFileSync(path.join(tree, 'src/told.js'), 'utf8'), 'after', "the checkout's own file is left as it is");
  cleanups.forEach(run => run());
  assert.ok(!fs.existsSync(folder));
  virtualSourceAt(tree, then, (root, src, overrides) => {
    assert.equal(src, path.join(tree, 'src'));
    assert.deepEqual([...overrides].map(([file, text]) => [file, text && String(text)]), [['new.js', null], ['gone.js', 'gone'], ['told.js', 'before']]); // prettier-ignore
    return root;
  });
  const kept = keptSourceAt(tree, then);
  assert.deepEqual(fs.readdirSync(path.join(kept, 'src')), ['gone.js', 'kept.js', 'told.js']);
  assert.equal(keptSourceAt(tree, then), kept, 'and is there for the next question');
  fs.rmSync(path.join(tree, 'node_modules'), { recursive: true });
  assert.deepEqual(changedSince(tree, then), { base: then, files: ['src/gone.js', 'src/told.js', 'src/new.js'] });
});

test('what a module reaches is followed through its importers, and jobs run no more at once than they are allowed', async () => {
  const { reachesAny, sideBySide } = await import('./tree-at-commit.mjs'),
    importers = new Map([['a', ['b']], ['b', ['c', 'a']]]); // prettier-ignore
  assert.deepEqual([reachesAny(['a'], importers, new Set(['c'])), reachesAny(['c'], importers, new Set(['a']))], [true, false]);
  let running = 0,
    most = 0;
  await sideBySide([1, 2, 3, 4, 5], 2, async () => {
    most = Math.max(most, ++running);
    await new Promise(setImmediate);
    running--;
  });
  assert.equal(most, 2);
});
