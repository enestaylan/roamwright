// A look over a branch: its words, its browsers side by side and how they end, what was seen put together, the count over all films, and the faces.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { setTimeout as rest } from 'node:timers/promises';
import { facesMissing } from './faces-missing.mjs';
import { parseLookArgs } from './lane-look.mjs';
import { mergeSeen, partSlot } from './look-parts.mjs';
import { movementReport, sampled, sharesOf } from './movement-all.mjs';

test('the command takes ids, --again with one or more ids, and refuses what it does not know', () => {
  const args = parseLookArgs(['lane', 'mill', '--again', 'hounds', '--again=duel,ford', '--most=2', '--as-phone']);
  assert.deepEqual([args.tree, args.ids, args.again, args.most, args.phone], ['lane', ['mill'], ['hounds', 'duel', 'ford'], 2, true]);
  assert.throws(() => parseLookArgs([]), /usage/);
  assert.throws(() => parseLookArgs(['lane', '--agian=mill']), /unknown option/);
  assert.throws(() => parseLookArgs(['lane', '--again']), /usage/);
});

test('the browsers of a look keep off each other and off the lane and its gate', () => {
  const taken = [8903, 9303, 9603, 9703, 9803]; // the lane's, and its gate's runs beside it
  const mine = [1, 2, 3].map(part => partSlot('3', 8903, part));
  assert.equal(new Set([...mine.map(part => part.port), ...taken]).size, 8);
  assert.equal(new Set(mine.map(part => part.slot)).size, 3);
});

test('a look that ends takes its runs with it, by a signal or by a fault', async t => {
  const tree = fs.mkdtempSync(path.join(os.tmpdir(), 'look-ends-'));
  t.after(() => fs.rmSync(tree, { recursive: true, force: true }));
  // a run that says it began, and that it was told to end; left alone it is over in two minutes
  fs.writeFileSync(
    path.join(tree, 'look.sh'),
    `trap 'echo ended >>"$OUT/said"; exit 143' TERM
echo began >"$OUT/said"
i=0; while [ $i -lt 1200 ]; do sleep 0.1; i=$((i + 1)); done
`,
  );
  const until = async (what, done) => {
    for (let i = 0; i < 600 && !done(); i++) await rest(100);
    assert.ok(done(), what);
  };
  for (const [run, end] of ['SIGHUP', 'SIGINT', 'SIGTERM', 'fault'].entries()) {
    const said = [1, 2].map(part => path.join(tree, `run-${run}-${part}`, 'said')),
      all = word => () => said.every(file => fs.existsSync(file) && fs.readFileSync(file, 'utf8').includes(word));
    const look = spawn(process.execPath, [
      '--input-type=module',
      '-e',
      `import { runPart } from ${JSON.stringify(new URL('./look-parts.mjs', import.meta.url).href)};
      const start = (words, { out }) => ({ command: 'sh', words: [${JSON.stringify(path.join(tree, 'look.sh'))}], env: { OUT: out } });
      for (const part of [1, 2]) runPart([], part, { start, slot: 'x', port: 1, out: ${JSON.stringify(tree)}, run: ${run} });
      process.stdin.on('data', () => { throw new Error('a fault'); });`,
    ]);
    await until(`the runs begin (${end})`, all('began'));
    if (end === 'fault') look.stdin.write('now');
    else look.kill(end);
    await until(`the runs end (${end})`, all('ended'));
  }
});

test('the sheet keeps what was seen before, and a second look at a thing takes the first one’s place', () => {
  const before = [{ name: 'duel', faults: [1] }, { name: 'location/harbour' }]; // prettier-ignore
  assert.deepEqual(mergeSeen(before, [{ name: 'duel', faults: [] }]), [{ name: 'location/harbour' }, { name: 'duel', faults: [] }]);
});

test('the count over all films names each fault under its kind, the commonest kind first', () => {
  const slide = (body, t) => ({ kind: 'SLIDE', t, body, measure: '0.5 m' }),
    text = movementReport([
      {
        name: 'duel',
        faults: [{ kind: 'JUMP', t: 3, body: 'guard', measure: '1.4 rad' }],
      },
      { name: 'ford', faults: [slide('guard', 2), slide('squire', 9)] },
      { name: 'camp', faults: [] },
    ]);
  assert.match(
    text,
    /^2 of 3 films with a fault, 3 faults\n\nSLIDE: 2 in 1 films\n {2}ford 2\.0 s {2}guard: 0\.5 m\n[^]*JUMP: 1 in 1 films/,
  );
});

test('films are judged in shares of a quarter of an hour, or a few by seed of those in which anybody sits', () => {
  const films = Array.from({ length: 40 }, (_, i) => ({ name: `film${i}`, route: `location/${i % 4}`, cost: 90, sits: i % 2 === 0 })),
    shares = sharesOf(films);
  assert.equal(shares.flat().length, 40);
  assert.ok(shares.length > 1 && shares.every(share => share.reduce((sum, { cost }) => sum + cost, 0) < 1500));
  assert.equal(sampled(films, 0, 1), films);
  const few = sampled(films, 5, 1);
  assert.ok(few.length === 5 && few.every(({ sits }) => sits));
  assert.deepEqual(sampled(films, 5, 1), few);
});

test('a guise without a portrait is told whose it may take, by its name or its id', () => {
  const { cast, missing, takes } = facesMissing({
    films: [
      { id: 'duel', who: ['mara', 'mara_rider', 'guard'] },
      { id: 'ford', who: ['guard', 'bram_old'] },
    ],
    listed: ['stranger', 'mara'],
    characters: { mara: { name: 'Mara' }, stranger: { name: 'Mara' }, veiled: { name: 'Mara' }, guard: { name: 'A guard' } },
    faces: { mara: {}, bram: {} },
    faceOf: { bram_old: 'bram' },
  });
  assert.equal(cast, 6);
  assert.deepEqual(
    [...missing],
    [
      ['mara_rider', ['duel']],
      ['guard', ['duel', 'ford']],
      ['stranger', ['listed']],
      ['veiled', ['characters']],
    ],
  );
  assert.deepEqual(
    [...takes],
    [
      ['mara_rider', 'mara'],
      ['stranger', 'mara'],
      ['veiled', 'mara'],
    ],
  );
});
