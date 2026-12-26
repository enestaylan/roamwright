import assert from 'node:assert/strict';
import test from 'node:test';
import { missingParts, nameParts } from './lasting-parts.mjs';

// A page that starts with a shared part, and that part names twelve scenes, each of which imports it back; and a worker with a job.
function world({ shared = 'hall', scene = 'one', job = 'dig' } = {}) {
  const files = new Map();
  const add = (path, code, given = {}) =>
    files.set(path, { code, home: path, folder: 'parts', name: path.match(/(\w+?)(?:-[0-9a-f]{8})?\.\w+$/)[1], ...given });
  const scenes = Array.from({ length: 12 }, (_, i) => `part-0000000${i.toString(16)}.js`);
  add('app/main.js', 'import"./part-aaaaaaaa.js";new Worker(new URL("./worker.js",import.meta.url));');
  add(
    'app/part-aaaaaaaa.js',
    `import{e}from"../vendor/roamwright/esm/engine-dddddddd.js";export const name="${shared}";` +
      scenes.map(file => `(preload(["part-aaaaaaaa.js","${file}"]),import("./${file}"));`).join(''),
  );
  scenes.forEach((file, i) => add(`app/${file}`, `import{name}from"./part-aaaaaaaa.js";export default name+"${i || scene}";`));
  add('app/worker.js', 'const jobs={dig:()=>import("./part-bbbbbbbb.js")};');
  add('app/part-bbbbbbbb.js', `import{e}from"../vendor/roamwright/esm/engine-dddddddd.js";export const job="${job}";`);
  add('vendor/roamwright/esm/engine-dddddddd.js', 'import{Mesh}from"../../three/three-1.js";export const e=1;', {
    folder: 'roamwright/esm',
  });
  add('vendor/three/three-1.js', 'export class Mesh{}', { address: 'three-r1/three-1.js' });
  return nameParts({ files, page: ['app/main.js'], workers: ['app/worker.js'], sharedBy: 10 });
}
const changed = (one, two) => [...two.addresses].filter(([path, address]) => one.addresses.get(path) !== address).map(([path]) => path);

test('a change in one part renames that part and what names its file, not all that import it', () => {
  const before = world();
  assert.deepEqual(changed(before, world()), [], 'the same build has the same names');
  assert.equal(Object.keys(before.words).length, 1, 'one part is asked for by many');
  assert.deepEqual(changed(before, world({ shared: 'court' })), ['app/part-aaaaaaaa.js'], 'the shared part alone');
  assert.deepEqual(
    changed(before, world({ scene: 'two' })),
    ['app/part-aaaaaaaa.js', 'app/part-00000000.js'],
    'a scene, and what fetches it',
  );
  assert.deepEqual(
    changed(before, world({ job: 'fill' })),
    ['app/main.js', 'app/worker.js', 'app/part-bbbbbbbb.js'],
    'a worker names files',
  );
});

test('every file finds the others at their new addresses, and a worker is never given a word', () => {
  const { addresses, code, words, workerParts } = world();
  assert.deepEqual(missingParts(code, words), []);
  const [[word, file]] = Object.entries(words);
  assert.match(word, /^~[0-9a-f]{6}$/);
  assert.equal(file, addresses.get('app/part-aaaaaaaa.js'));
  assert.equal(code.get(addresses.get('app/part-00000001.js')), `import{name}from"${word}";export default name+"1";`);
  assert.ok(code.get(file).includes(`preload(["${word}","${addresses.get('app/part-00000001.js').slice('parts/'.length)}"])`));
  assert.ok(
    code
      .get(addresses.get('app/main.js'))
      .includes(`new URL("./${addresses.get('app/worker.js').slice('parts/'.length)}",import.meta.url)`),
  );
  assert.ok(code.get(addresses.get('vendor/roamwright/esm/engine-dddddddd.js')).includes('from"../../three-r1/three-1.js"'));
  for (const path of ['app/worker.js', 'app/part-bbbbbbbb.js', 'vendor/roamwright/esm/engine-dddddddd.js']) {
    assert.ok(workerParts.has(path), path);
    assert.doesNotMatch(code.get(addresses.get(path)), /"~/);
  }
  assert.ok(!workerParts.has('app/part-00000001.js'));
});

test('a worker may load what a shared part fetches later, but not what needs the page', () => {
  const code = {
    'app/main.js': 'import"./part-aaaaaaaa.js";import"./part-bbbbbbbb.js";',
    'app/part-aaaaaaaa.js': 'document.title="the page";',
    'app/part-bbbbbbbb.js': 'const kinds=[()=>import("./part-cccccccc.js"),()=>import("./part-dddddddd.js")];',
    'app/part-cccccccc.js': 'import"./part-aaaaaaaa.js";',
    'app/part-dddddddd.js': 'export const legs=4;',
    'app/worker.js': 'import"./part-bbbbbbbb.js";',
  };
  const files = new Map(Object.entries(code).map(([path, code]) => [path, { code, home: path, folder: 'parts', name: 'part' }]));
  const { workerParts } = nameParts({ files, page: ['app/main.js'], workers: ['app/worker.js'] });
  assert.deepEqual([...workerParts].sort(), ['app/part-bbbbbbbb.js', 'app/part-dddddddd.js', 'app/worker.js']);
});

test('missingParts tells of a word without a file, a file that is not there, and one that is asked for', () => {
  const code = new Map([
    ['parts/a.js', 'import"~000001";import("./gone.js");import"./b.js"'],
    ['parts/b.js', ''],
  ]);
  assert.deepEqual(missingParts(code, { '~000002': 'parts/c.js' }), [
    '~000002: parts/c.js',
    'parts/a.js: ~000001',
    'parts/a.js: ./gone.js',
  ]);
});
