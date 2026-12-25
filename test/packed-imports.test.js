import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { builtinModules } from 'node:module';

const ROOT = new URL('../', import.meta.url);
const { name, dependencies, peerDependencies } = JSON.parse(readFileSync(new URL('package.json', ROOT)));
// the lines that run: `import … from 'x'`, `import 'x'`, `await import('x')` and `require('x')`, none of them in a comment
const LOADS = /^(?!\s*(?:\/\/|\*|\/\*)).*?(?:^import\s*|\bfrom\s+|\bimport\(\s*|\brequire\(\s*)(['"])([a-z@][\w@/.-]*)\1/gm;
const packageOf = module => module.split('/', module.startsWith('@') ? 2 : 1).join('/');

test('whoever installs the package gets with it every package its files load', () => {
  const [{ files }] = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: ROOT, encoding: 'utf8' }));
  const comes = new Set([name, ...Object.keys({ ...dependencies, ...peerDependencies }), ...builtinModules]);
  const missing = files
    .map(file => file.path)
    .filter(file => /\.[cm]?js$/.test(file) && !/\.test\./.test(file))
    .flatMap(file => [...readFileSync(new URL(file, ROOT), 'utf8').matchAll(LOADS)].map(([, , module]) => [file, module]))
    .filter(([, module]) => !module.startsWith('node:') && !comes.has(packageOf(module)));
  assert.deepEqual(missing, []);
});
