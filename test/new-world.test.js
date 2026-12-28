/** `npx roamwright new <folder>`: the files it lays, the rules among them, that they make a world, and what it says where it cannot. */
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, normalize } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createWorld } from '../rendering/world/world.js';
import { fakePage } from '../tools/fake-page.mjs';
import { contextOf, crowdsOf } from './world-around.js';

const engine = fileURLToPath(new URL('../', import.meta.url)),
  command = join(engine, 'scripts/roamwright.mjs'),
  home = mkdtempSync(join(tmpdir(), 'new-world-')),
  folder = join(home, 'My Valley'),
  read = name => readFileSync(join(folder, name), 'utf8');
execFileSync(process.execPath, [command, 'new', folder], { stdio: 'pipe' });
after(() => rmSync(home, { recursive: true, force: true }));

test('a small world is a few short files, data included', () => {
  const files = readdirSync(folder).sort(),
    rules = ['.gitignore', 'AGENTS.md', 'CLAUDE.md'],
    own = files.filter(name => !rules.includes(name)),
    lines = own.flatMap(name => read(name).split('\n')).filter(line => /\S/.test(line));
  assert.deepEqual(files, [...rules, 'index.html', 'package.json', 'place.js', 'title.js', 'world.js']);
  assert.ok(lines.length <= 150, `${lines.length} lines in ${own.length} files`);
});

test('the rules for whoever works on it are laid too, short, and every command and file they name is there', () => {
  const rules = read('AGENTS.md'),
    { scripts } = JSON.parse(read('package.json'));
  assert.ok(rules.split('\n').filter(line => /\S/.test(line)).length <= 40);
  assert.match(read('CLAUDE.md'), /\[AGENTS\.md\]\(AGENTS\.md\)/);
  for (const said of [
    /engine is generic/,
    /catalogue first/,
    /thing whole/,
    /by its options/,
    /one part swapped/,
    /new kind/,
    /belongs in the engine/,
    /[Tt]hin adapters/,
  ])
    assert.match(rules, said);
  for (const command of ['check', 'build']) {
    assert.ok(rules.includes(`npx roamwright ${command}`), command);
    assert.equal(scripts[command], `roamwright ${command}`);
  }
  const named = [...rules.matchAll(/node_modules\/roamwright\/([\w./-]+\w)/g)].map(([, file]) => file);
  assert.ok(named.length);
  for (const file of [...named, 'docs/make-a-world.md']) assert.ok(existsSync(join(engine, file)), file);
});

test('it asks for this engine, and its page finds the packages', () => {
  const own = JSON.parse(readFileSync(join(engine, 'package.json'), 'utf8')),
    { name, dependencies, devDependencies } = JSON.parse(read('package.json')),
    { imports } = JSON.parse(read('index.html').match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
  assert.equal(name, 'my-valley');
  assert.deepEqual(dependencies, { roamwright: `^${own.version}`, three: own.peerDependencies.three });
  assert.equal(devDependencies, undefined); // what `build` makes the page with comes with the engine
  mkdirSync(join(folder, 'node_modules'));
  symlinkSync(engine, join(folder, 'node_modules/roamwright'));
  symlinkSync(join(engine, 'node_modules/three'), join(folder, 'node_modules/three'));
  for (const path of Object.values(imports)) assert.ok(existsSync(normalize(join(folder, path))), path);
});

test('it is served at an address that is told, and whoever stops the command stops the server', async () => {
  const served = spawn(process.execPath, [command, 'serve', '0', folder], { stdio: ['ignore', 'pipe', 'inherit'] });
  let said = '';
  for await (const text of served.stdout) if (/^Open \S+/m.test((said += text))) break;
  const [address] = /http:\S+/.exec(said);
  assert.match(await (await fetch(address)).text(), /<title>/);
  served.kill();
  await once(served, 'exit');
  await assert.rejects(fetch(address));
});

test('its data makes a world: ten houses, twenty people, a map and a search', async () => {
  const frames = [];
  Object.assign(globalThis, fakePage(), {
    devicePixelRatio: 1,
    requestAnimationFrame: work => frames.push(work),
    cancelAnimationFrame() {},
  });
  const place = await import(join(folder, 'place.js')),
    { people: count, ...rest } = place,
    world = await createWorld({
      ...rest,
      people: { count, createCrowds: crowdsOf() },
      ...{ context: () => contextOf(), sky: false, warm: false, workers: false, trees: 0, title: false },
    });
  assert.equal(world.homes.length, 10);
  assert.equal(world.people.people.length, 20);
  assert.ok(world.map && world.search.entries.some(entry => entry.name === place.places[0].name));
  assert.ok(world.search.entries.some(entry => entry.name === place.roads[0].name));
  world.dispose();
});

test('it says in one line what it cannot do', () => {
  const say = (...given) => {
    const { status, stderr } = spawnSync(process.execPath, [command, ...given], { encoding: 'utf8' });
    assert.equal(status, 1);
    assert.equal(stderr.trim().split('\n').length, 1);
    return stderr;
  };
  assert.match(say('new', folder), /is not empty/);
  assert.match(say('new'), /name the folder/);
  assert.match(say('make', 'x'), /the commands are new, serve, check, build/);
});
