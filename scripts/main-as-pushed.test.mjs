import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

const SCRIPT = resolve(import.meta.dirname, 'main-as-pushed.sh');

test('a branch in its own worktree takes main in as it is pushed, and no release that is still under test', t => {
  if (!existsSync(resolve(import.meta.dirname, '../.git'))) return t.skip('a copy with no repository of its own: git is not to run here');
  const root = mkdtempSync(join(tmpdir(), 'main-as-pushed-')),
    home = join(root, 'home'),
    side = join(root, 'side'),
    env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'))),
    git = (where, ...words) =>
      execFileSync('git', ['-C', where, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.hooksPath=/dev/null', ...words], { env }),
    add = (where, message) => git(where, 'commit', '-q', '--allow-empty', '-m', message),
    asks = () => spawnSync('sh', [SCRIPT], { cwd: side, env, encoding: 'utf8' });
  t.after(() => rmSync(root, { recursive: true }));
  if (spawnSync('git', ['init', '-q', '-b', 'main', home], { env }).status !== 0) return t.skip('git does not run here');
  add(home, 'one');
  git(home, 'worktree', 'add', '-q', '-b', 'side', side);
  add(side, 'work of its own');
  add(home, 'pushed');
  git(home, 'update-ref', 'refs/remotes/origin/main', 'main');
  add(home, 'under test');

  git(side, 'merge', '-q', '--no-ff', '--no-commit', 'origin/main');
  assert.equal(asks().status, 0);
  git(side, 'merge', '--abort');
  git(side, 'merge', '-q', '--no-ff', '--no-commit', 'main');
  const refused = asks();
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /under test.*git merge origin\/main/);
});
