import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { filesAtOnce } from './files-at-once.mjs';

const RUN = path.join(import.meta.dirname, 'run-tests.mjs');

test('a file that failed beside others runs once more, alone: one that passes then is a warning, a real failure fails', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-run-tests-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const put = (name, body) =>
    fs.writeFileSync(path.join(dir, name), `import fs from 'node:fs';\nimport test from 'node:test';\ntest('${name}', () => {${body}});\n`);
  put('fine.test.mjs', '');
  put('clock.test.mjs', "fs.appendFileSync('ran', 'x'); if (fs.readFileSync('ran', 'utf8') === 'x') throw new Error('too slow');");
  put('broken.test.mjs', "throw new Error('no hair');");
  const run = (...files) => {
    fs.rmSync(path.join(dir, 'ran'), { force: true });
    return spawnSync(process.execPath, [RUN, ...files], { cwd: dir, encoding: 'utf8', env: { ...process.env, ONCE_PASSED_DIR: dir } });
  };
  const slow = run('fine.test.mjs', 'clock.test.mjs');
  assert.equal(slow.status, 0, slow.stdout + slow.stderr);
  assert.match(slow.stdout, /^test: passed alone, after it failed beside the others: clock\.test\.mjs: clock\.test\.mjs$/m);

  const real = run('fine.test.mjs', 'broken.test.mjs');
  assert.equal(real.status, 1, real.stdout);
  assert.equal(real.stdout.match(/Error: no hair/g).length, 2, 'it ran twice');
  assert.doesNotMatch(real.stdout, /passed alone/);

  // of a suite, the test that failed is named
  const whole = fs.readFileSync(path.join(dir, 'clock.test.mjs'), 'utf8');
  fs.writeFileSync(
    path.join(dir, 'suite.test.mjs'),
    whole.replace('import test', 'import test, { suite }').replace(/^test\(.*$/m, line => `suite('around it', () => { ${line} });`),
  );
  assert.match(
    run('fine.test.mjs', 'suite.test.mjs').stdout,
    /^test: passed alone, after it failed beside the others: suite\.test\.mjs: clock\.test\.mjs$/m,
  );

  const alone = run('clock.test.mjs');
  assert.equal(alone.status, 1, 'a file run by itself was alone already');
  assert.equal(run('fine.test.mjs').status, 0);

  // a file that skipped its tests says nothing of how long it takes
  fs.writeFileSync(path.join(dir, 'skips.test.mjs'), "import test from 'node:test';\ntest('left out', { skip: true }, () => {});\n");
  fs.writeFileSync(path.join(dir, 'test-times.json'), JSON.stringify({ 'skips.test.mjs': 50 }));
  assert.equal(run('fine.test.mjs', 'skips.test.mjs').status, 0);
  const times = JSON.parse(fs.readFileSync(path.join(dir, 'test-times.json'), 'utf8'));
  assert.equal(times['skips.test.mjs'], 50);
  assert.ok(times['fine.test.mjs'] < 50);
});

test('a world that holds the checkout may name the files that run in place of the whole suite', t => {
  const world = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-run-world-')),
    dir = path.join(world, 'engine');
  t.after(() => fs.rmSync(world, { recursive: true, force: true }));
  for (const folder of [dir, path.join(world, 'scripts')]) fs.mkdirSync(folder);
  for (const name of ['a', 'b', 'c'])
    fs.writeFileSync(path.join(dir, `${name}.test.mjs`), `import fs from 'node:fs';\nfs.appendFileSync('ran', '${name}');\n`);
  fs.writeFileSync(path.join(dir, 'left.txt'), 'c.test.mjs\n');
  const ran = (pick, env = {}, args = ['--without=left.txt', 'a.test.mjs', 'b.test.mjs', 'c.test.mjs']) => {
    fs.writeFileSync(path.join(dir, 'ran'), '');
    fs.writeFileSync(path.join(world, 'scripts', 'engine-tests.sh'), pick);
    const run = spawnSync(process.execPath, [RUN, ...args], {
      cwd: dir,
      encoding: 'utf8',
      env: { ...process.env, WHOLE_TESTS: '', ONCE_PASSED_DIR: dir, ...env },
    });
    assert.equal(run.status, 0, run.stdout + run.stderr);
    return [[...fs.readFileSync(path.join(dir, 'ran'), 'utf8')].sort().join(''), /^test: \d of 2 files/m.test(run.stdout)];
  };
  assert.deepEqual(ran('echo a.test.mjs'), ['a', true]);
  assert.deepEqual(ran('exit 0'), ['', true]);
  assert.deepEqual(ran('echo a.test.mjs; exit 1'), ['ab', false]);
  assert.deepEqual(ran('echo a.test.mjs', { WHOLE_TESTS: '1' }), ['ab', false]);
  assert.deepEqual(ran('echo a.test.mjs', {}, ['b.test.mjs']), ['b', false], 'files asked for by name');
});

test('a world may send a run to another computer, and is told its files after the suite was narrowed', t => {
  const world = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'rw-run-elsewhere-'))),
    dir = path.join(world, 'engine');
  t.after(() => fs.rmSync(world, { recursive: true, force: true }));
  for (const folder of [dir, path.join(world, 'scripts')]) fs.mkdirSync(folder);
  for (const name of ['a', 'b'])
    fs.writeFileSync(path.join(dir, `${name}.test.mjs`), `import fs from 'node:fs';\nfs.appendFileSync('ran', '${name}');\n`);
  fs.writeFileSync(path.join(dir, 'left.txt'), 'b.test.mjs\n');
  const run = (code, cwd, ...args) => {
    fs.writeFileSync(path.join(world, 'scripts', 'run-elsewhere.sh'), `echo "sent: $*"\nexit ${code}\n`);
    fs.writeFileSync(path.join(dir, 'ran'), '');
    const env = { ...process.env, WHOLE_TESTS: '', ONCE_PASSED_DIR: dir };
    const { status, stdout } = spawnSync(process.execPath, [RUN, ...args], { cwd, encoding: 'utf8', env });
    return [status, stdout.match(/^sent: \S+ node \S+ (.*)$/m)?.[1], fs.readFileSync(path.join(dir, 'ran'), 'utf8')];
  };
  const suite = ['--mocks', '--without=left.txt', path.join(dir, 'a.test.mjs'), 'b.test.mjs'];
  assert.deepEqual(run(0, dir, ...suite), [0, '--mocks a.test.mjs', '']);
  assert.deepEqual(run(3, dir, 'a.test.mjs'), [3, 'a.test.mjs', '']);
  assert.deepEqual(run(0, world, 'engine/a.test.mjs'), [0, 'engine/a.test.mjs', ''], 'started in the world itself');
  const [status, , ran] = run(75, dir, 'a.test.mjs');
  assert.deepEqual([status, ran], [0, 'a'], 'it has no other computer for it now');
});

test('a file that hangs is ended with what it started, named, and run once more alone', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-run-hang-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const put = (name, body) =>
    fs.writeFileSync(
      path.join(dir, name),
      `import fs from 'node:fs';\nimport test from 'node:test';\ntest('${name}', async () => {${body}});\n`,
    );
  const hang =
    "const { spawn } = await import('node:child_process'); fs.writeFileSync('pid', String(spawn('sleep', ['600']).pid)); await new Promise(() => {});";
  put('fine.test.mjs', '');
  put('works.test.mjs', 'for (const from = Date.now(); Date.now() - from < 3000; ) await new Promise(r => setTimeout(r, 1));');
  put('once.test.mjs', `if (fs.existsSync('ran')) return; fs.writeFileSync('ran', ''); ${hang}`);
  put('always.test.mjs', hang);
  const env = { ...process.env, ONCE_PASSED_DIR: dir, TEST_STILL: '2' };
  const run = (...files) => spawnSync(process.execPath, [RUN, ...files], { cwd: dir, encoding: 'utf8', timeout: 60_000, env });
  // one that was ended is there until the system has cleared it away, which a busy Mac does later
  const gone = () => {
    const pid = Number(fs.readFileSync(path.join(dir, 'pid'), 'utf8'));
    for (const until = Date.now() + 20_000; Date.now() < until; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50)) {
      try {
        process.kill(pid, 0);
      } catch {
        return;
      }
    }
    assert.fail('what it started stands');
  };

  const once = run('fine.test.mjs', 'works.test.mjs', 'once.test.mjs');
  assert.equal(once.status, 0, once.stdout + once.stderr);
  assert.match(once.stdout, /^test: once\.test\.mjs used no processor for 2 s: ended$/m);
  assert.match(once.stdout, /^test: passed alone, after it failed beside the others: once\.test\.mjs/m);
  assert.doesNotMatch(once.stdout, /works\.test\.mjs used no/, 'one at work is left alone');
  gone();

  const always = run('fine.test.mjs', 'always.test.mjs');
  assert.equal(always.status, 1, always.stdout);
  assert.equal(always.stdout.match(/always\.test\.mjs used no processor/g).length, 2, 'ended twice');
  gone();
});

test('a list’s tests are left out of a run, and every test of the package is in one of the two runs', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'run-tests-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const name of ['a', 'b'])
    fs.writeFileSync(path.join(dir, `${name}.test.mjs`), `import test from 'node:test';\ntest('${name}', () => {});\n`);
  fs.writeFileSync(path.join(dir, 'left.txt'), 'b.test.mjs\n');
  const run = spawnSync(process.execPath, [RUN, '--without=left.txt', 'a.test.mjs', 'b.test.mjs'], {
    cwd: dir,
    encoding: 'utf8',
    env: { ...process.env, ONCE_PASSED_DIR: path.join(dir, 'passed'), NODE_TEST_CONTEXT: undefined },
  });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /the longest of 1 files: a\.test\.mjs/);
  const root = path.join(import.meta.dirname, '..');
  for (const file of fs.readFileSync(path.join(root, 'scripts/runner-tests.txt'), 'utf8').trim().split('\n'))
    assert.ok(fs.existsSync(path.join(root, file)), `${file} is gone`);
});

test('the runner tests run once for what they read: a new version, package or page writer asks for no run, a changed tool does', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-runner-tests-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const write = (name, text) => {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  };
  for (const name of ['runner-tests.sh', 'once.sh', 'run-tests.mjs', 'files-at-once.mjs'])
    write(`scripts/${name}`, fs.readFileSync(path.join(import.meta.dirname, name)));
  for (const name of ['test/turn-waits.cjs', 'tools/a.py', 'tools/remote-yield.cjs', 'scripts/serve.py']) write(name, '');
  write('tools/a.sh', 'one');
  write('Makefile', 'one');
  write('scripts/runner-tests.txt', 'tools/a.test.cjs\n');
  write('tools/a.test.cjs', "require('node:test')('a', () => {});\n");
  const lock = (version, three) => write('package-lock.json', JSON.stringify({ version, packages: { '': { version }, three } }));
  lock('0.1.0', '1');
  const again = () => {
    const run = spawnSync('sh', ['scripts/runner-tests.sh'], {
      cwd: dir,
      encoding: 'utf8',
      env: { ...process.env, ONCE_PASSED_DIR: path.join(dir, 'passed'), NODE_TEST_CONTEXT: undefined },
    });
    assert.equal(run.status, 0, run.stdout + run.stderr);
    return !run.stdout.includes('passed already');
  };
  assert.deepEqual([again(), again()], [true, false]);
  lock('0.2.0', '1');
  assert.equal(again(), false);
  lock('0.2.0', '2');
  write('scripts/site.mjs', 'two');
  assert.equal(again(), false);
  for (const name of ['tools/a.sh', 'Makefile']) {
    write(name, 'two');
    assert.deepEqual([again(), again()], [true, false], name);
  }
});

test('a run that was stopped goes on with the files that had not passed, and a failure is never kept', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-run-passes-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const ran = name => `import fs from 'node:fs';\nimport test from 'node:test';\nfs.appendFileSync('ran', '${name}');\n`;
  fs.writeFileSync(path.join(dir, 'a.test.mjs'), `${ran('a')}test('a', () => {});\n`);
  fs.writeFileSync(
    path.join(dir, 'b.test.mjs'),
    `${ran('b')}test('b', () => {\n  if (!fs.existsSync('mended')) throw new Error('b');\n});\n`,
  );
  const run = () => {
    fs.writeFileSync(path.join(dir, 'ran'), '');
    const { status } = spawnSync(process.execPath, [RUN, 'a.test.mjs', 'b.test.mjs'], {
      cwd: dir,
      encoding: 'utf8',
      env: {
        ...process.env,
        ONCE_PASSED_DIR: path.join(dir, 'passed'),
        TEST_PASSES: path.join(dir, 'passed', 'files'),
        NODE_TEST_CONTEXT: undefined,
      },
    });
    return [status, [...new Set(fs.readFileSync(path.join(dir, 'ran'), 'utf8'))].sort().join('')];
  };
  assert.deepEqual(run(), [1, 'ab']);
  fs.writeFileSync(path.join(dir, 'mended'), '');
  assert.deepEqual(run(), [0, 'b'], 'a passed before');
  assert.deepEqual(run(), [0, ''], 'and now both have');
});

test('a run takes the cores the host’s load leaves, and never all or nearly none of them', () => {
  assert.equal(filesAtOnce(10, 0), 9);
  assert.equal(filesAtOnce(10, 3.6), 6);
  assert.equal(filesAtOnce(10, 40), 4, 'a full host: a third of its cores');
  assert.equal(filesAtOnce(10, 40, true), 7, 'and two thirds for a run somebody waits for');
  assert.equal(filesAtOnce(1, 0), 1);
});
