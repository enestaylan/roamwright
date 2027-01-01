import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { addHouses } from '../motion/solids/house-solids.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { nameLines } from '../rendering/marks/place-names.js';
import { createWorldNames } from '../rendering/world/world-names.js';

// A square with a tower of 40 m behind a long wall, as `createWorld` hands them over.
function square({ wall = false, roof = false, high = 60, places, far = 4000, ...more } = {}) {
  const context = new Proxy(
      { measureText: text => ({ width: text.length * 18 }) },
      { get: (own, key) => own[key] ?? (() => {}), set: () => true },
    ),
    host = { document: { createElement: () => ({ getContext: () => context }) } },
    canvas = { clientWidth: 1200, clientHeight: 700, getBoundingClientRect: () => ({ left: 0, top: 0 }) },
    camera = new THREE.PerspectiveCamera(60, 1200 / 700, 0.1, far),
    spaces = createSpaces({ id: 'square', flyable: true, ground: () => 0, bound: 2000 });
  const block = (z, halfWide, halfDeep, y1) => ({
    points: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, d]) => [x * halfWide, z + d * halfDeep]), // prettier-ignore
    ...{ y0: 0, y1 },
  });
  addHouses(spaces, [
    block(-200, 5, 5, 40),
    ...(wall ? [block(-40, 60, 1, high)] : []),
    ...(roof
      ? [
          { ...block(0, 6, 6, 5), y0: 4 },
          { ...block(-7, 6, 0.2, 5), y0: 0 },
        ]
      : []),
  ]);
  camera.position.set(0, 1.7, 0);
  camera.lookAt(0, 30, -200);
  camera.updateMatrixWorld();
  const names = createWorldNames({
    ...{ camera, canvas, spaces, host, renderer: { initTexture() {} } },
    places: places ?? [{ name: 'The tower', x: 0, z: -200 }],
    ...more,
  });
  return { names, after: seconds => (Array.from({ length: Math.ceil(seconds * 30) }, () => names.update(1 / 30)), names.shown()) };
}

test('a place is named over its own roof, and from as far as it is tall', () => {
  const { names, after } = square();
  assert.deepEqual(after(2), ['The tower']);
  const [{ T, y }] = names.names.tags;
  assert.ok(y > 40 && y < 45, `its name stands at ${y} m`);
  assert.ok(T[0] > 1000);
  assert.deepEqual(square({ places: [{ name: 'The far tower', x: 0, z: -200, far: 90 }] }).after(2), [], 'its row says from how far');
});

test('who stands on a place does not read its name before his eyes', () => {
  const at = reach => square({ places: [{ name: 'The steps', x: 0, z: -8, h: 6, reach }] }).after(2);
  assert.deepEqual(at(14), []);
  assert.deepEqual(at(5), ['The steps'], 'he stands beside it');
});

test('a wall between hides the name, and what stands higher than the wall does not', () => {
  assert.deepEqual(square({ wall: true }).after(2), []);
  assert.deepEqual(
    square({ wall: true, places: [{ name: 'The peak', x: 0, z: -200, h: 330 }] }).after(2).length,
    0,
    'too high for the lens',
  );
});

test('a name that stands higher than all roofs is not read over the wall that hides its place', () => {
  const places = [{ name: 'The square', x: 60, z: -200, h: 90 }];
  assert.deepEqual(square({ places }).after(2), ['The square']);
  assert.deepEqual(square({ places, wall: true, high: 20 }).after(2), []);
  assert.deepEqual(square({ wall: true, high: 5 }).after(2), ['The tower'], 'its head stands over the wall');
});

test('within a house a name does not show through the wall, however far the place it names reaches', () => {
  const places = [{ name: 'The great house', x: 0, z: -200, reach: 190 }];
  assert.deepEqual(square({ places, wall: true }).after(2), ['The great house'], 'out of doors the wall is taken for its own');
  assert.deepEqual(square({ places, roof: true }).after(2), []);
});

test('names keep off the corners of the page, and go under a map', () => {
  const everywhere = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1200, height: 700 }) };
  assert.deepEqual(square({ keepClear: () => [null, everywhere] }).after(2), []);
  let open = false;
  const { after } = square({ mayShow: () => !open });
  assert.deepEqual(after(2), ['The tower']);
  open = true;
  assert.deepEqual(after(3), []);
});

test('a long name stands in two lines of about one length, parted between words, and a short one or a single word in one', () => {
  const widthOf = part => part.length;
  assert.deepEqual(nameLines('Bell Tower', widthOf, 20), ['Bell Tower']);
  assert.deepEqual(nameLines('Unpronounceableness', widthOf, 8), ['Unpronounceableness']);
  for (const name of ['Faculty of Economics and Social Sciences', 'A Hall Whoseverylongname', 'Extraordinarily old mill']) {
    const lines = nameLines(name, widthOf, 20),
      longest = Math.max(...lines.map(widthOf)),
      words = name.split(' ');
    assert.equal(lines.length, 2);
    assert.equal(lines.join(' '), name);
    for (let i = 1; i < words.length; i++)
      assert.ok(longest <= Math.max(widthOf(words.slice(0, i).join(' ')), widthOf(words.slice(i).join(' '))), `${name} parts better`);
  }
});

test('a distant summit has a small name at its own height and a wall before the lookout hides it', () => {
  const places = [{ name: 'The ridge', x: 0, z: 0, sight: [300, 200, -3000] }],
    { names, after } = square({ places });
  assert.deepEqual(after(2), ['The ridge']);
  const [tag] = names.names.tags;
  assert.deepEqual([tag.x, tag.z], [300, -3000]);
  assert.ok(tag.y > 200 && tag.y < 210 && tag.T[3] < 0.9);
  assert.deepEqual(square({ wall: true, places }).after(2), []);
});

test('a summit below the local plateau is seen over a valley but not through the next ridge', () => {
  const places = [{ name: 'The summit', x: 0, z: 0, sight: [600, -40, -6000] }],
    valley = (_, z) => (z < -180 ? -100 : null),
    ridge = (x, z) => (z < -5100 && z > -5700 ? 100 : valley(x, z)),
    look = farGround => square({ places, far: 8000, farGround }).after(2);
  assert.deepEqual(look(valley), ['The summit']);
  assert.deepEqual(look(ridge), []);
  assert.deepEqual(
    look((x, z) => (z < -6100 ? 100 : valley(x, z))),
    ['The summit'],
  );
});

test('a distant summit has no name before the land it stands in is drawn', () => {
  let stands = false;
  const { after } = square({ places: [{ name: 'The summit', x: 0, z: 0, sight: [300, 200, -3000] }], farStands: () => stands });
  assert.deepEqual(after(3), []);
  stands = true;
  assert.deepEqual(after(3), ['The summit']);
});

test('many names that come into view at once are looked for over several frames, and all are read in the end', () => {
  const places = Array.from({ length: 5 }, (_, i) => ({ name: `Tower ${i}`, x: (i - 2) * 90, z: -200, h: 40 }));
  let asked = 0;
  const { names, after } = square({
    places,
    groundAt() {
      asked++;
      for (const until = performance.now() + 0.01; performance.now() < until; );
      return 0;
    },
  });
  names.update(1 / 30);
  const first = asked;
  after(1);
  assert.ok(asked > first * 2, `${first} of ${asked} at once`);
  assert.equal(names.shown().length, 5);
});
