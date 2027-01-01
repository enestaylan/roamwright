import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

// An invalid bump stops even a valid list before any release action.
function check(tests, half) {
  return spawnSync('sh', ['scripts/release.sh', ...half, 'invalid-bump'], {
    env: { ...process.env, TESTS: tests },
    encoding: 'utf8',
  });
}

test('a release checks every named test before it can reuse a passed check', () => {
  for (const half of [[], ['commit'], ['push']]) {
    for (const bad of ['test/no-such-file.test.js', 'scripts', 'scripts/*.test.mjs']) {
      const result = check('scripts/release-kind.test.mjs ' + bad, half);
      assert.equal(result.status, 2);
      assert.ok(result.stderr.includes('missing test file: ' + bad), result.stderr);
    }
    for (const valid of ['', 'scripts/release-kind.test.mjs scripts/release.test.mjs']) {
      const result = check(valid, half);
      assert.equal(result.status, 2);
      assert.match(result.stderr, /BUMP is/);
    }
  }
});
