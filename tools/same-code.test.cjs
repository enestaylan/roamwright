// Comments, spacing and a module's own names say nothing to the machine; an export, a key, a number and a shader do.
'use strict';
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { changedCode, isSameCode } = require('./same-code.cjs');

const BEFORE = `import { wall as W } from './wall.js';
const R = 4;
export function build(S, { B }) {
  const g = S.at(R);
  return { g, w: W(B, g) };
}
`;
const AFTER = {
  'comments.js': `// Builds the wall.\n${BEFORE}`,
  'names.js': `import { wall } from './wall.js';
const RADIUS = 4;
export function build(set, { B: kit }) {
  const ground = set.at(RADIUS);
  return { g: ground, w: wall(kit, ground) };
}
`,
  'export.js': BEFORE.replace('function build', 'function raise'),
  'key.js': BEFORE.replace('{ g, w:', '{ ground: g, w:'),
  'number.js': BEFORE.replace('R = 4', 'R = 5'),
  'broken.js': 'const = 1;\n',
};

const SAYS_MORE = ['export.js', 'key.js', 'number.js', 'broken.js'];
const hasGit = spawnSync('git', ['--version']).status === 0; // a copy sent to another machine is made without it

test('only a change the machine can read counts', async () => {
  for (const [file, text] of Object.entries(AFTER)) assert.equal(await isSameCode(file, BEFORE, text), !SAYS_MORE.includes(file), file);
});

test('the files of a change are read beside their commit', { skip: !hasGit && 'no git here' }, t => {
  const tree = fs.mkdtempSync(path.join(os.tmpdir(), 'same-code-'));
  t.after(() => fs.rmSync(tree, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-C', tree, '-c', 'user.name=t', '-c', 'user.email=t@localhost', ...args]);
  git('init', '-q');
  for (const file of Object.keys(AFTER)) fs.writeFileSync(path.join(tree, file), BEFORE);
  git('add', '.');
  git('-c', 'core.hooksPath=/dev/null', 'commit', '-q', '-m', 'before');
  for (const [file, text] of Object.entries(AFTER)) fs.writeFileSync(path.join(tree, file), text);
  fs.writeFileSync(path.join(tree, 'new.js'), BEFORE);
  assert.deepEqual(changedCode(tree, 'HEAD', [...Object.keys(AFTER), 'new.js']), [...SAYS_MORE, 'new.js']);
});
