'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { listTools, runNamed, toolKind, toolLine, toolOptions } = require('./run-tool.cjs');
const { TOOLS } = require('./tool-table.cjs');

const driver = { env: 'TABLEWORLD', BASE: 'http://localhost:1/', longRun() {} };
const optionsOf = (name, words, values) => toolOptions(TOOLS[name], words, driver, values);

test('every line of the table names a function there is, says what it is for and what kind it is', () => {
  for (const [name, line] of Object.entries(TOOLS)) {
    assert.equal(typeof require(path.join(__dirname, line.from))[line.run], 'function', name);
    assert.ok(line.about.length > 10 && typeof line.use === 'string', name);
    assert.ok(['look', 'counts', 'measure', 'files'].includes(line.kind), name);
  }
  assert.equal(listTools().length, Object.keys(TOOLS).length);
});

test('the words go before what the world says, and that before the defaults of the tool', async () => {
  assert.deepEqual(await optionsOf('scene-cpu', ['duel']), { at: 20, quality: 'high', id: 'duel' });
  assert.deepEqual(await optionsOf('scene-cpu', ['duel'], { quality: 'low' }), { at: 20, quality: 'low', id: 'duel' });
  assert.deepEqual(await optionsOf('scene-cpu', ['duel', '7', 'medium'], () => ({ quality: 'low' })), {
    at: 7,
    quality: 'medium',
    id: 'duel',
  });
  assert.deepEqual(await optionsOf('set-cost', ['place/a', '--order=reverse'], { defaultAddress: 'place/b' }), {
    defaultAddress: 'place/b',
    argv: ['place/a', '--order=reverse'],
  });
  assert.deepEqual(await optionsOf('load-twice', ['a', 'b']), ['a', 'b'], 'a list goes to the tool as it is');
});

test('a second build and the quality are read from the environment under the prefix of the world', async t => {
  Object.assign(process.env, { TABLEWORLD_BASE2: 'http://localhost:2/', TABLEWORLD_QUALITY: 'low' });
  t.after(() => ['BASE2', 'QUALITY'].forEach(name => delete process.env['TABLEWORLD_' + name]));
  assert.deepEqual((await optionsOf('builds-ab', [])).bases, ['http://localhost:1/', 'http://localhost:2/']);
  assert.equal((await optionsOf('ab', ['n', 'v', 'c'])).quality, 'low');
  assert.equal((await optionsOf('ab', ['n', 'v', 'c', '--quality=high'])).quality, 'high');
});

test('a sweep stands over a point the world finds, and says so when the world names no way to', async () => {
  await assert.rejects(optionsOf('sweep', ['--sample=coast']), /names no samplePoint/);
  await assert.rejects(optionsOf('sweep', ['--stands=moon']), /names none of ground/);
  const samplePoint = async (page, asked) => (asked.sample === 'coast' ? { x: 3, z: 4 } : null),
    swept = await optionsOf('sweep', ['place/a', '--sample=coast', '--stands=low'], { samplePoint });
  assert.deepEqual(await swept.at({}), [3, 4]);
  assert.deepEqual(
    swept.stands.map(({ name }) => name),
    ['low'],
  );
  await assert.rejects((await optionsOf('sweep', ['--sample=road'], { samplePoint })).at({}), /no road point/);
});

test('a runner asks for the kind of a tool; what is none of the table has none', () => {
  assert.equal(toolKind('shot'), 'look');
  assert.equal(toolKind('places-ab.cjs'), 'measure second');
  assert.equal(toolKind('nothing'), '');
  assert.throws(() => toolLine('hash'), /beast-hash or crowd-hash/);
});

test('a tool that reads files needs no driver, prints its verdict and passes it on', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'run-tool-')),
    [measured, baseline] = ['now', 'kept'].map(name => path.join(folder, `${name}.yaml`)),
    say = ms => `frame:\n  noon: ${ms}\n`;
  fs.writeFileSync(measured, say(30));
  fs.writeFileSync(baseline, say(10));
  const run = spawnSync(process.execPath, [path.join(__dirname, 'run-tool.cjs'), 'speed-verdict', measured, baseline], {
    encoding: 'utf8',
  });
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout, /noon/);
  assert.equal(await runNamed({}, ['speed-verdict', '--help']), 0);
});
