// Two worlds on one page, each with a list of kinds of its own: what one was told, the other's crowds, streets and search do not find.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { mulberry32 } from '../math/numbers/random.js';
import { DEFAULT_CROWD_LOOKS } from '../geometry/people/crowd-looks.js';
import { CAST_KINDS } from '../motion/bodies/cast-kinds.js';
import { STREET_BEAST_KINDS } from '../motion/herds/crowd-beasts.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { createCrowdSystem } from '../rendering/people/crowd-system.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';
import { createWorldSearchIndex, kindEntries } from '../runtime/search/world-search.js';

const walker = () => ({ ph: 1, s: 1, ax: -4, az: 0, bx: 4, bz: 0, dx: 8, dz: 0, len: 8, sp: 1 }),
  worn = DEFAULT_CROWD_LOOKS.filter(([name]) => ['cap', 'hood', 'basket'].includes(name)); // (fewer to build)

function openWorld(kinds) {
  const camera = new THREE.PerspectiveCamera(45, 1.5, 0.5, 500),
    way = new THREE.Vector3(0.4, 0.8, 0.4).normalize();
  let time = 0;
  camera.position.set(0, 3, 12);
  camera.updateMatrixWorld(true);
  const system = createCrowdSystem({
      scene: new THREE.Group(),
      camera,
      spaceKit: createSpaces({ id: 'world', ground: () => 0 }),
      groundAt: () => 0,
      getTime: () => time,
      getFrame: () => Math.round(time * 60),
      getLightDir: () => way,
      looks: worn,
      kinds,
    }),
    spotsOf = () => [{ x: 0, z: 0 }],
    search = createWorldSearchIndex([
      ...kindEntries('people', { kinds, spotsOf }),
      ...kindEntries('creature', { kinds, builtIn: CAST_KINDS, spotsOf }),
    ]);
  return {
    system,
    found: query => search.search(query).matches.map(({ name }) => name),
    run(steps) {
      for (let i = 0; i < steps; i++) {
        time += 1 / 60;
        system.updateCrowds();
      }
    },
  };
}

test('two worlds on one page do not leak into the crowds, the streets and the search of each other', () => {
  const [salt, moss] = [createKindList(), createKindList()];
  defineKind('people', 'divers', { title: 'Pearl divers', also: ['swimmers'], looks: ['cap'], pace: 2 }, { list: salt });
  defineKind('people', 'keepers', { title: 'Keepers', looks: ['hood'] }, { list: salt });
  defineKind('people', 'keepers', { title: 'Bog keepers', looks: ['basket'], pace: 0.5, apart: 1.1 }, { list: moss });
  defineKind(
    'creature',
    'fox',
    { title: 'Marsh fox', street: { ...STREET_BEAST_KINDS.dog, heel: undefined, tints: [0xc8703a] } },
    { list: moss },
  );
  const shore = openWorld(salt),
    bog = openWorld(moss),
    add = ({ system }, kind) => system.addCrowd([walker()], { tones: [0x7a5540], x: 0, z: 0, range: 200, kind });
  add(shore, 'divers');
  add(shore, 'keepers');
  add(bog, 'keepers');
  assert.throws(() => add(bog, 'divers'), /no people "divers"/);
  const paces = ({ system }) => system.crowds.map(({ list }) => [list[0].sp, list[0].apart]);
  assert.deepEqual(paces(shore), [
    [2, 0],
    [1, 0],
  ]);
  assert.deepEqual(paces(bog), [[0.5, 1.1]]);
  for (const world of [shore, bog]) {
    world.system.build();
    world.run(3);
  }

  assert.throws(() => shore.system.streetBeasts([walker()], mulberry32(3), { fox: 3 }, 0, 0, 100, 'world'), /No creature "fox"/i);

  assert.deepEqual(shore.found('swimmers'), ['Pearl divers']);
  assert.deepEqual(bog.found('pearl divers'), []);
  assert.deepEqual(shore.found('keepers'), ['Keepers']);
  assert.deepEqual(bog.found('keepers'), ['Bog keepers']);
  assert.deepEqual(bog.found('marsh fox'), ['Marsh fox']);
  assert.deepEqual(shore.found('marsh fox'), []);
  for (const { system } of [shore, bog]) system.dispose();
});
