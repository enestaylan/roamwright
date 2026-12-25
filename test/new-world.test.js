/** `npx roamwright new <folder>`: the files it lays, that they make a world, and what it says where it cannot. */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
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
  const files = readdirSync(folder),
    lines = files.flatMap(name => read(name).split('\n')).filter(line => /\S/.test(line));
  assert.deepEqual(files.sort(), ['index.html', 'package.json', 'place.js', 'world.js']);
  assert.ok(files.length <= 5 && lines.length <= 150, `${lines.length} lines in ${files.length} files`);
});

test('it asks for this engine, and its page finds the packages', () => {
  const own = JSON.parse(readFileSync(join(engine, 'package.json'), 'utf8')),
    { name, dependencies } = JSON.parse(read('package.json')),
    { imports } = JSON.parse(read('index.html').match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
  assert.equal(name, 'my-valley');
  assert.deepEqual(dependencies, { roamwright: `^${own.version}`, three: own.peerDependencies.three });
  mkdirSync(join(folder, 'node_modules'));
  symlinkSync(engine, join(folder, 'node_modules/roamwright'));
  symlinkSync(join(engine, 'node_modules/three'), join(folder, 'node_modules/three'));
  for (const path of Object.values(imports)) assert.ok(existsSync(normalize(join(folder, path))), path);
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
  assert.match(say('make', 'x'), /one command, new/);
});
