// scripts/unjudged.mjs: a formatter or linter judges a content once for all worktrees of a repository.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCRIPT = path.join(__dirname, '../scripts/unjudged.mjs');

test('a worktree judges only the contents that no worktree of its repository has passed', t => {
  const box = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'unjudged-')));
  t.after(() => fs.rmSync(box, { recursive: true, force: true }));
  const [main, tree] = ['main', 'tree'].map(name => path.join(box, name));
  const put = (root, file, text) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  };
  fs.mkdirSync(path.join(main, '.git/worktrees/tree'), { recursive: true });
  put(tree, '.git', `gitdir: ${main}/.git/worktrees/tree\n`);
  // the judge tells what it was given, refuses a file that holds "bad" and mends one that holds "loose"
  const told = path.join(box, 'told');
  const judge = path.join(box, 'judge.cjs');
  fs.writeFileSync(
    judge,
    `const fs = require('fs'), files = process.argv.slice(2);
    fs.appendFileSync(${JSON.stringify(told)}, files.join(' ') + '\\n');
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf8');
      if (text === 'loose') fs.writeFileSync(file, 'neat');
      if (text === 'odd') console.log('warning');
      if (text === 'bad') process.exitCode = 1;
    }`,
  );
  const run = (root, { as = 'judge@1', in: places = [] } = {}) => {
    fs.writeFileSync(told, '');
    const args = [
      '--passed',
      '.cache/passed',
      '--as',
      as,
      '--only',
      'js,.',
      '--with',
      'rules',
      ...places.flatMap(place => ['--in', place]),
    ];
    const { status, stderr } = spawnSync(process.execPath, [SCRIPT, ...args, '--', process.execPath, judge], {
      cwd: root,
      encoding: 'utf8',
    });
    assert.equal(stderr, '');
    return [status, fs.readFileSync(told, 'utf8').trim()];
  };
  for (const root of [main, tree]) {
    put(root, '.gitignore', '/build/\n/.cache/\n*.tmp\n');
    put(root, 'src/one.js', 'one');
    put(root, 'src/two.js', 'two');
    put(root, 'build/made.js', 'made');
    put(root, 'src/node_modules/far.js', 'far');
    put(root, 'src/picture.png', 'png');
  }
  assert.deepEqual(run(main), [0, '.gitignore src/one.js src/two.js']);
  assert.deepEqual(run(main), [0, ''], 'nothing is left to judge, so the judge does not even start');
  assert.deepEqual(run(tree), [0, ''], 'nor in a worktree with the same contents');
  put(tree, 'src/two.js', 'bad');
  assert.deepEqual(run(tree), [1, 'src/two.js']);
  assert.deepEqual(run(tree), [1, 'src/two.js'], 'what failed is judged again');
  assert.deepEqual(run(main), [0, ''], 'and main keeps its own verdict');
  put(tree, 'src/two.js', 'odd');
  run(tree);
  assert.deepEqual(run(tree), [0, 'src/two.js'], 'what gave a warning gives it every time');
  put(tree, 'src/two.js', 'loose');
  assert.deepEqual(run(tree), [0, 'src/two.js']);
  assert.deepEqual(run(tree), [0, 'src/two.js'], 'what the judge changed is judged as it now stands');
  assert.deepEqual(run(tree), [0, '']);
  assert.deepEqual(run(tree, { in: ['src/one.js', 'src'], as: 'judge@2' }), [0, 'src/one.js src/two.js'], 'another judge');
  put(tree, 'rules', 'stricter');
  assert.deepEqual(run(tree), [0, '.gitignore rules src/one.js src/two.js'], 'other rules');
});
