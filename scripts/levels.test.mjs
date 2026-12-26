import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { parse } from 'acorn';
import { levelsPassed, runLevels } from './levels.mjs';

const says = (level, need = '') => `/**\n * A module.\n * @level ${level}\n${need && ` * @need ${need}\n`} */\n`;

function fixture(t, files) {
  const root = mkdtempSync(join(tmpdir(), 'levels-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

const FILES = {
  'engine/wall.js': `${says('part', 'a wall')}import './street.js';\nexport const wall = 1;`,
  'engine/street.js': `${says('place', 'a street')}import './plain.js';\nimport './mortar.js';`,
  'engine/mortar.js': says('matter'),
  'engine/plain.js': "import './street.js';",
  'engine/math/sum.js': 'export const sum = 1;',
  'world/town.js':
    "import 'roamwright/wall.js';\nimport 'roamwright/mortar.js';\nimport 'roamwright/math/sum.js';\nconst late = () => import('roamwright/plain.js');",
};
const asked = root => ({ root, engine: 'engine', parse, modules: ['engine'], worlds: ['world'] });

test('an import from a level above is told, and one of a world that reaches past what says a need, lazily or not', t => {
  const { upward, inside } = levelsPassed(asked(fixture(t, FILES)));
  assert.deepEqual([...upward], [['engine/wall.js > engine/street.js', 'engine/wall.js:6']]);
  assert.deepEqual(
    [...inside],
    [
      ['mortar.js', 'world/town.js:2'],
      ['plain.js', 'world/town.js:4'],
    ],
  );
});

test("a module that takes from another folder what is no part of its face is told; the folder's own, its index and the shared ones are not", t => {
  const { past } = levelsPassed({
    ...asked(
      fixture(t, {
        'engine/walls/index.js': "export { wall } from './wall.js';",
        'engine/walls/wall.js': "import './joint.js';\nexport const wall = 1;",
        'engine/walls/joint.js': '',
        'engine/walls/gate.js': says('part', 'a gate'),
        'engine/bare/kerb.js': '',
        'engine/math/sums/index.js': '',
        'engine/math/sums/sum.js': '',
        'engine/tool.js': '',
        'engine/index.js': "export * from './walls/joint.js';",
        'engine/roads/road.js': ['walls/wall', 'walls/gate', 'walls/joint', 'bare/kerb', 'math/sums/sum', 'tool']
          .map(path => `import '../${path}.js';`)
          .join('\n'),
      }),
    ),
    worlds: [],
  });
  assert.deepEqual([...past], [['engine/walls/joint.js', 'engine/roads/road.js:3']]);
});

test("a world may take what a folder's face names, as well as what says a need; what neither names is told", t => {
  const { inside } = levelsPassed(
    asked(
      fixture(t, {
        'engine/walls/index.js': "export { wall } from './wall.js';",
        'engine/walls/wall.js': 'export const wall = 1;',
        'engine/walls/gate.js': says('part', 'a gate'),
        'engine/walls/joint.js': says('part'),
        'engine/bare/kerb.js': '',
        'world/town.js': ['walls/wall', 'walls/gate', 'walls/joint', 'bare/kerb', 'walls/index']
          .map(path => `import 'roamwright/${path}.js';`)
          .join('\n'),
      }),
    ),
  );
  assert.deepEqual([...inside.keys()], ['walls/joint.js', 'bare/kerb.js']);
});

test('a module that gives on what another makes is told, by either way of writing it; an index is not, nor a name of its own', t => {
  const { relayed } = levelsPassed({
    ...asked(
      fixture(t, {
        'engine/walls/index.js': "export { wall } from './wall.js';\nexport * from './joint.js';",
        'engine/walls/joint.js': 'export const joint = 1;',
        'engine/walls/wall.js':
          "import { joint } from './joint.js';\nconst wall = joint;\nexport { wall, joint as seam };\nexport { joint } from './joint.js';\nexport * from './joint.js';",
      }),
    ),
    worlds: [],
  });
  assert.deepEqual(
    [...relayed],
    [
      ['engine/walls/wall.js!seam', 'engine/walls/wall.js:3'],
      ['engine/walls/wall.js!joint', 'engine/walls/wall.js:4'],
      ['engine/walls/wall.js!*', 'engine/walls/wall.js:5'],
    ],
  );
});

test('the list of what was there before is written once, refuses what is new and only shrinks', t => {
  const root = fixture(t, FILES),
    lines = [],
    out = { log: line => lines.push(line), error: line => lines.push(line) },
    run = (...args) => runLevels({ ...asked(root), list: 'levels.yaml', args, out }),
    list = () => readFileSync(join(root, 'levels.yaml'), 'utf8');
  assert.equal(run(), 1);
  assert.match(lines[0], /^levels: engine\/wall\.js:6: upward: engine\/wall\.js > engine\/street\.js\. To do: /);
  assert.equal(run('--start'), 0);
  assert.throws(() => run('--start'), /only shrink/);
  assert.equal(run(), 0);

  writeFileSync(join(root, 'world/town.js'), "import 'roamwright/mortar.js';");
  assert.equal(run(), 0);
  assert.match(lines.at(-1), /2 from before are left \(1 fewer than kept/);
  assert.equal(run('--lower'), 0);
  assert.doesNotMatch(list(), /plain/);

  const before = list();
  writeFileSync(join(root, 'world/town.js'), "import 'roamwright/plain.js';");
  assert.equal(run('--lower'), 1);
  assert.equal(list(), before, 'nothing puts anything in');
});

test('a list is not lowered beside an engine that lacks what the world names: the rows of what moved would be lost', t => {
  const root = fixture(t, FILES),
    lines = [],
    out = { log: line => lines.push(line), error: line => lines.push(line) },
    run = (...args) => runLevels({ ...asked(root), list: 'levels.yaml', args, out }),
    list = () => readFileSync(join(root, 'levels.yaml'), 'utf8');
  run('--start');
  const before = list();
  writeFileSync(join(root, 'world/town.js'), "import 'roamwright/elsewhere/plain.js';");
  assert.equal(run('--lower'), 1);
  assert.match(lines.at(-1), /elsewhere\/plain\.js is not in the engine/);
  assert.equal(list(), before);
});
