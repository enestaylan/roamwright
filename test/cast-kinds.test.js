import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { FIGURE_HEIGHT, RIDER } from '../geometry/bodies/figure-bones.js';
import { createHash } from '../math/numbers/random.js';
import { createCastKinds, statureOf } from '../motion/bodies/cast-kinds.js';
import { createCastManager } from '../motion/films/cast-manager.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';

const told = creatures => {
  const kinds = createKindList();
  for (const [name, row] of Object.entries(creatures)) defineKind('creature', name, row, { list: kinds });
  return kinds;
};

/** A cast with no scene and no bodies, of one of each kind at `[x, z]`, and how wide a shade each throws, by its x. */
function castOf(kinds, at, options = {}) {
  const shades = [],
    cast = createCastManager({
      kinds,
      camera: new THREE.PerspectiveCamera(),
      getElapsed: () => 0,
      resolvePlace: () => ({ x: 0, z: 0 }),
      hash: createHash(3),
      motion: {
        applyActorLinks() {},
        clearActorLinks() {},
        faceTo() {},
        newMove: () => null,
        poseActor() {},
        setAfoot() {},
        takePose() {},
        travel() {},
      },
      limbs: null, // there are no bodies whose limbs could be eased
      onFootShade: (x, _y, _z, size) => shades.push([x, size]),
      ...options,
    });
  cast.buildActors(Object.fromEntries(Object.entries(at).map(([kind, d]) => [kind, { look: { kind }, home: { at: 'yard', d } }])));
  return { cast, shades };
}

test('a creature told in one row stands, rests, is seen and is shaded by it', () => {
  const kinds = told({
      heron: { title: 'Heron', high: 0.95, sight: 400, rest: 'perch', footShade: 'none' },
      ox: { title: 'Ox', high: 1.6, scale: 1.1, footShade: 'wide' },
      courier: { title: 'Delivery robot', high: 0.6 },
    }),
    { cast, shades } = castOf(kinds, { heron: [1, 5], ox: [2, 5], courier: [3, 5], human: [4, 5] }),
    { heron, ox, courier, human } = cast.actors;
  assert.deepEqual(
    [heron, ox, courier, human].map(a => a.height),
    [0.95, 1.6, 0.6, FIGURE_HEIGHT],
  );
  assert.ok(Math.abs(ox.group.scale.x - 1.1) < 1e-9);
  assert.deepEqual([heron.pose, ox.pose], ['perch', 'idle']);

  cast.updateActors(1 / 60);
  const shadeOf = Object.fromEntries(shades.map(([x, size]) => [Math.round(x), size]));
  assert.equal(shadeOf[1], undefined);
  assert.ok(shadeOf[2] > shadeOf[3]);
  assert.equal(shadeOf[3], shadeOf[4]);

  const far = castOf(kinds, { heron: [0, 300], ox: [0, 300] }).cast;
  far.updateActors(1 / 60);
  assert.deepEqual([far.actors.heron.group.visible, far.actors.ox.group.visible], [true, false]);
});

test("a row's height and scale may follow the look, and a rider sits higher", () => {
  const castKind = createCastKinds(told({ golem: { high: look => 2 * look.parts, scale: look => look.parts } }));
  assert.deepEqual(statureOf({ kind: 'golem', parts: 2, h: 0.5 }, castKind), { kind: 'golem', height: 2, scale: 1 });
  assert.deepEqual(statureOf({ horse: true }, castKind), { kind: 'human', height: FIGURE_HEIGHT + RIDER, scale: 1 });
});

test('one name is two creatures in two worlds on a page, and a kind nobody told says nothing', () => {
  const farm = createCastKinds(told({ dragon: { high: 0.3 } })),
    legend = createCastKinds(told({ dragon: { high: 6 } }));
  assert.deepEqual([farm('dragon').high, legend('dragon').high], [0.3, 6]);
  assert.deepEqual(farm('toString'), {});
  assert.deepEqual(createCastKinds()('yeti'), {});
  assert.deepEqual(createCastKinds()('dragon'), { legged: true }); // the engine's own
});
