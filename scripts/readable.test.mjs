import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'acorn';
import { RULES, judgeModule } from './readable-rules.mjs';
import { listText, lowered, readList, risen } from './readable.mjs';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'readable.mjs');

const OPENING = `/**
 * Fences of split rails for pastures and yards, laid along a line over uneven ground.
 * @module
 */
`;

const judge = (body, options) => judgeModule(OPENING + body, { parse, name: 'rail-fence', moduleTag: true, ...options });
const rulesOf = (body, options) => judge(body, options).map(({ rule }) => rule);

const GOOD = `
/**
 * Lays a fence of split rails along a line, its posts seated on the ground.
 *
 * @param {number[][]} line Corners as [x, z], metres.
 * @param {object} [options]
 * @param {number} [options.height=1.2] Top rail above the ground, metres.
 * @returns {number[]} The height of each post's foot, metres.
 */
export function railFence(line, { height = 1.2 } = {}) {
  return line.map(([x, z]) => x + z + height);
}
`;

test('a documented module with names in words breaks no rule', () => {
  assert.deepEqual(judge(GOOD), []);
});

test('a module has to open with what it is for, in a comment of its own that comes first', () => {
  const rules = source => judgeModule(source, { parse, name: 'rail-fence', moduleTag: true }).map(({ rule }) => rule);
  assert.deepEqual(rules(GOOD), ['purpose'], 'the comment of the first export is not the module’s');
  assert.deepEqual(rules(`/** Rail fence. @module */\n${GOOD}`), ['purpose'], 'its name in other words says nothing');
  assert.deepEqual(rules(`import './a.js';\n${OPENING}${GOOD}`), ['purpose'], 'after an import it is on no API page');
  const untagged = `// Fences of split rails for pastures and yards on uneven ground.\n\n${GOOD}`;
  assert.deepEqual(rules(untagged), ['purpose'], 'an API page shows a tagged one only');
  assert.deepEqual(judgeModule(untagged, { parse, name: 'rail-fence' }), [], 'elsewhere any comment will do');
});

test('an export has to have a comment above it that says more than its name', () => {
  assert.deepEqual(rulesOf('export const RAILS = 3;\n'), ['comments']);
  assert.deepEqual(rulesOf('/** The rails. */\nexport const RAILS = 3;\n'), ['comments']);
  assert.deepEqual(rulesOf('const RAILS = 3;\nexport { RAILS };\n'), ['comments'], 'exported at the end');
  assert.deepEqual(rulesOf('/** How many rails lie between two posts. */\nconst RAILS = 3;\nexport { RAILS };\n'), []);
  assert.deepEqual(rulesOf('/** Counts the posts of a fence. */\nexport class Posts {\n  drop() {}\n}\n'), ['comments'], 'a public method');
});

test('a comment has to describe each parameter, each option and what comes back', () => {
  const messages = body => judge(body).map(({ message }) => message);
  assert.deepEqual(messages('/** Takes a post out of the ground. */\nexport function pull(post) {\n  post.up = true;\n}\n'), []);
  assert.deepEqual(messages('/** Pulls one out of the ground. */\nexport function pull(post) {\n  post.up = true;\n}\n'), [
    'pull: post is not described',
  ]);
  assert.deepEqual(messages(GOOD.replace(' * @param {number} [options.height=1.2] Top rail above the ground, metres.\n', '')), [
    'railFence: height is not described',
  ]);
  const elsewhere = GOOD.replace(/ \* @param \{object\}.*\n.*\n/, ' * @param {FenceLook} [options]\n');
  assert.deepEqual(messages(elsewhere), [], 'a type of its own describes its options');
  assert.deepEqual(messages(GOOD.replace(/ \* @returns.*\n/, '')), ['railFence: what it returns is not said']);
});

test('a default in a comment has to be the one in the code', () => {
  const [{ rule, message }] = judge(GOOD.replace('height = 1.2 }', 'height = 1.4 }'));
  assert.equal(rule, 'parameters');
  assert.match(message, /default 1\.2, the code 1\.4/);
});

test('a name of one or two letters may not live long, unless it is a coordinate or a counter', () => {
  const lines = 'step();\n'.repeat(12);
  const work = name => `/** Walks the whole fence. */\nexport function walk() {\n  const ${name} = 1;\n${lines}  step(${name});\n}\n`;
  assert.deepEqual(rulesOf(work('g')), ['short-names']);
  assert.deepEqual(rulesOf(work('hw')), ['short-names']);
  for (const name of ['x', 'u', 'dx', 'x0', 'nz', 'i', 'id', 'post']) assert.deepEqual(rulesOf(work(name)), [], name);
  assert.deepEqual(rulesOf(work('g').replace(lines, '')), [], 'a short span is easily read');
});

test('an exported name or option may not hold shorthand its comment leaves unexplained', () => {
  assert.deepEqual(rulesOf('/** Metres between two posts of it. */\nexport const FNC_GAP = 3;\n'), ['shorthand']);
  assert.deepEqual(rulesOf('/** Metres between two posts of a fence. */\nexport const FNC_GAP = 3;\n'), [], 'spelt out');
  const option = GOOD.replaceAll('height', 'hgt').replace('Top rail', 'Top of it');
  assert.deepEqual(rulesOf(option), ['shorthand']);
  assert.deepEqual(rulesOf(option, { knownWords: { hgt: 'height' } }), [], 'a word a world knows');
});

test('an export takes no more than five parameters in a row', () => {
  const call = names => `/** Sets a post down at ${names}. */\nexport function post(${names}) {}\n`;
  assert.deepEqual(rulesOf(call('x, y, z, width, height')), []);
  assert.deepEqual(rulesOf(call('x, y, z, width, height, lean')), ['long-calls']);
});

test('of a script that exports nothing the opening and the names are judged', () => {
  const script = `'use strict';\n// Serves the folder it is started in to a browser on the same computer.\n\nmodule.exports = { serve() {} };\n`;
  assert.deepEqual(judgeModule(script, { parse, name: 'serve', script: true }), []);
});

test('counts only fall: what rose is named, what fell is taken in, and nothing is added', () => {
  const kept = { 'a.js': { comments: 2, purpose: 1 }, 'b.js': { comments: 1 }, 'gone.js': { purpose: 1 } };
  const now = { 'a.js': { comments: 1, purpose: 1 }, 'b.js': { comments: 3 }, 'new.js': { purpose: 1 } };
  assert.deepEqual(risen(now, kept), [
    { file: 'b.js', rule: 'comments', now: 3, most: 1 },
    { file: 'new.js', rule: 'purpose', now: 1, most: 0 },
  ]);
  assert.deepEqual(lowered(now, kept), { 'a.js': { comments: 1, purpose: 1 }, 'b.js': { comments: 1 } });
  assert.deepEqual(readList(listText(kept)), kept);
});

test('another repository keeps its own list over its own folders', t => {
  const root = mkdtempSync(join(tmpdir(), 'readable-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (file, text) => writeFileSync(join(root, file), text);
  const run = (...args) => spawnSync('node', [SCRIPT, '--in', 'src', '--counts', 'counts.yaml', ...args], { cwd: root, encoding: 'utf8' });
  mkdirSync(join(root, 'src'));
  write('src/old.js', 'export const RAILS = 3;\n');

  assert.equal(run().status, 2, 'no list yet');
  assert.equal(run('--start').status, 0);
  assert.equal(run().status, 0);
  assert.equal(run('--start').status, 2, 'a list is started once');

  write('src/new.js', 'export const POSTS = 3;\n');
  const refused = run();
  assert.equal(refused.status, 1);
  assert.ok(refused.stderr.includes(`src/new.js: comments: 1, and at most 0 are allowed. To do: ${RULES.comments}.`));
  assert.match(refused.stderr, /src\/new\.js:1: POSTS has no comment/);
  assert.equal(run('--lower').status, 1, 'lowering takes no new places in');
  rmSync(join(root, 'src/new.js'));

  renameSync(join(root, 'src/old.js'), join(root, 'src/rails.js'));
  assert.equal(run().status, 1);
  assert.equal(run('--moved', 'src/old.js', 'src/rails.js').status, 0);

  write('src/rails.js', '// How a rail fence is laid out.\n\n/** How many lie between two posts. */\nexport const RAILS = 3;\n');
  assert.equal(run('--lower').status, 0);
  assert.deepEqual(readList(readFileSync(join(root, 'counts.yaml'), 'utf8')), {});
});

test('a worktree of the engine hears of its own files at its commit, and commits all the same', t => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'readable-commit-')));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const main = join(root, 'main');
  const tree = join(root, 'tree');
  const git = (at, ...args) =>
    spawnSync('git', ['-C', at, '-c', 'user.name=Owner', '-c', 'user.email=o@example.com', ...args], { encoding: 'utf8' });
  if (git(root, 'init', '-q', '-b', 'main', 'main').status !== 0) return t.skip('git does not run here');
  mkdirSync(join(main, 'scripts'));
  copyFileSync(join(dirname(SCRIPT), 'pre-commit.sh'), join(main, 'scripts', 'pre-commit.sh'));
  writeFileSync(join(main, 'scripts', 'readable.mjs'), '');
  writeFileSync(join(main, 'scripts', 'lint.sh'), 'echo "asked: $*"\ncase $* in *bad*) exit 1 ;; esac\n');
  writeFileSync(join(main, 'Makefile'), 'format:\n\t@true\n');
  git(main, 'add', '-A');
  git(main, 'commit', '-q', '-m', 'main');
  writeFileSync(join(main, '.git', 'hooks', 'pre-commit'), '#!/bin/sh\nexec sh scripts/pre-commit.sh\n', { mode: 0o755 });
  git(main, 'worktree', 'add', '-q', '-b', 'lane', tree);
  const commit = (at, name) => {
    writeFileSync(join(at, name), 'x\n');
    git(at, 'add', '-A');
    return git(at, 'commit', '-q', '-m', name);
  };
  assert.deepEqual([commit(main, 'bad-one.js').stderr, commit(tree, 'good.js').stderr], ['', '']);
  const told = commit(tree, 'bad.js');
  assert.equal(told.status, 0);
  assert.match(told.stderr, /asked: --files bad\.js\n.*committed, but the lint will refuse/);
});
