'use strict';
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { withInput } = require('./with-input.cjs');

test('a long input is read to its end, and no tool hands one over by a socket, whose end can be lost', () => {
  const long = 'src/a-file.js\n'.repeat(300_000);
  let kept;
  const got = withInput(long, stdin => {
    kept = fs.fstatSync(stdin).isFile();
    return execFileSync('wc', ['-c'], { stdio: [stdin, 'pipe', 'inherit'], encoding: 'utf8' });
  });
  assert.deepEqual([kept, Number(got)], [true, long.length]);
  const tools = fs.readdirSync(__dirname).filter(file => /\.[cm]?js$/.test(file) && !file.includes('.test.'));
  const sockets = tools.filter(file =>
    /(spawn|execFile|exec)Sync\([^;]*[{,]\s*input\s*[:,}]/.test(fs.readFileSync(path.join(__dirname, file), 'utf8')),
  );
  assert.deepEqual(sockets, [], 'these use `input`: hand it over with withInput');
});

test(
  'git is asked once, and its answers serve a copy that has no git',
  { skip: spawnSync('git', ['--version']).status !== 0 && 'no git here' },
  t => {
    const tree = fs.mkdtempSync(path.join(os.tmpdir(), 'git-answers-'));
    t.after(() => fs.rmSync(tree, { recursive: true, force: true }));
    execFileSync('git', ['init', '-q', tree]);
    const asked = (question, env) =>
      spawnSync(
        process.execPath,
        [
          '-e',
          `process.stdout.write(require(process.argv[1]).askGit('.', ${JSON.stringify(question)}))`,
          require.resolve('./git-answers.cjs'),
        ],
        {
          cwd: tree,
          encoding: 'utf8',
          env: { ...process.env, ...env },
        },
      );
    const question = ['rev-parse', '--is-inside-work-tree'];
    assert.equal(asked(question, { GIT_ANSWERS_TO: 'answers' }).stdout, 'true\n');
    fs.rmSync(path.join(tree, '.git'), { recursive: true });
    assert.equal(asked(question, { GIT_ANSWERS_FROM: 'answers' }).stdout, 'true\n');
    assert.match(asked(['status'], { GIT_ANSWERS_FROM: 'answers' }).stderr, /git status in \.: not asked before this copy was sent/);
  },
);
