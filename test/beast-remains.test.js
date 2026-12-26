// What a beast wears and bears, what is left of one, and the many of one kind: each made from a few numbers.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { canineWork } from '../geometry/animals/canine-body.js';
import { GEAR_COLOURS, bearTwinAxe, hangBlades, strapTrunk } from '../geometry/animals/beast-gear.js';
import { PROWLER } from '../geometry/animals/limbed-builds.js';
import { limbedAtOnce } from '../geometry/animals/limbed-body.js';
import { PELT, peltGeometry } from '../geometry/animals/pelt.js';
import { saurianAtOnce } from '../geometry/animals/saurian-body.js';
import { SAURIAN_MANNERS, THEROPOD } from '../geometry/animals/saurian-builds.js';
import { meldBlade } from '../geometry/animals/saurian-gear.js';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { geometryOf } from '../geometry/meshes/geometry-view.js';
import { severHead } from '../geometry/people/severed-head.js';
import { chainRound, chainTo, nailingTimber } from '../geometry/props/nailed-cross.js';
import { TWIG_DOLL, buildTwigDoll } from '../geometry/props/twig-doll.js';
import { createLimbedActing, createSaurianActing } from '../motion/acting/index.js';
import { bindRoost } from '../motion/animals/flier-flight-roost.js';
import { saurianMoment } from '../motion/animals/saurian-pose.js';
import { settleActing } from '../rendering/animals/acting-still.js';
import { createBeastSkin, createBeastTrophy } from '../rendering/animals/beast-remains.js';
import { createBoundFigure } from '../rendering/animals/bound-figure.js';
import { layFish, layStill } from '../rendering/animals/laid-beasts.js';
import { primateFlierWork } from '../rendering/animals/primate-flier.js';
import { createPrimateTroop } from '../rendering/animals/primate-troop.js';
import { createSaurianFigure } from '../rendering/animals/saurian-figure.js';
import { createStrideHerd } from '../rendering/animals/stride-herd.js';
import { createPlainFigure } from '../rendering/bodies/plain-figure.js';
import { addSocket } from '../rendering/bodies/sockets.js';
import { mulberry32 } from '../math/numbers/random.js';
import { atOnce } from '../runtime/frames/in-steps.js';
import { createOnceEach } from '../runtime/workers/once-each.js';

const material = new THREE.MeshBasicMaterial(),
  boxOf = object => new THREE.Box3().setFromObject(object),
  sizeOf = geometry => (geometry.computeBoundingBox(), geometry.boundingBox.getSize(new THREE.Vector3())),
  built = make => {
    const into = new GeometryBuilder();
    make(into);
    return into.build(true);
  };

test('straps and hung blades lie on the hide and go with it', () => {
  const plain = limbedAtOnce(PROWLER, { level: 1 }),
    strap = { along: 0, lean: 0.1 },
    dressed = dress => limbedAtOnce(PROWLER, { level: 1, dress }).position.length - plain.position.length,
    straps = dressed((builder, body) => strapTrunk(builder, body, [strap])),
    blades = dressed((builder, body) => hangBlades(builder, body, [{ strap, round: 1, long: 0.3 }]));
  assert.ok(straps > 0 && blades > 0);
  assert.equal(
    dressed((builder, body) => strapTrunk(builder, body, [strap, { ...strap, off: 0.03 }])),
    2 * straps,
  );
  assert.ok(Object.isFrozen(GEAR_COLOURS));
});

test('an axe lies in the hand of the limb that is told, as long as it is told', () => {
  const reach = ahead => {
    const { position } = limbedAtOnce(PROWLER, {
      level: 1,
      dress: (builder, body) => bearTwinAxe(builder, body, { ahead, head: ahead - 0.1 }),
    });
    return Math.max(...position.filter((_, i) => i % 3 === 2));
  };
  assert.ok(reach(2.4) > reach(1.8) + 0.3 * PROWLER.hip);
});

test('a sword grown to a forearm reaches as far as it is told', () => {
  const low = long => {
    const { position } = saurianAtOnce(THEROPOD, { level: 1, dress: (builder, body) => meldBlade(builder, body, 'L', { long }) });
    return Math.min(...position.filter((_, i) => i % 3 === 0));
  };
  assert.ok(Number.isFinite(low(0.5)));
  const count = saurianAtOnce(THEROPOD, { level: 1 }).position.length;
  assert.ok(saurianAtOnce(THEROPOD, { level: 1, dress: (builder, body) => meldBlade(builder, body, 'R') }).position.length > count);
});

test('a pelt hangs over the edge of what it lies on, and humps over who sleeps under it', () => {
  const flat = peltGeometry(),
    humped = peltGeometry({ sleepers: [0.2] });
  flat.computeBoundingBox();
  humped.computeBoundingBox();
  assert.ok(flat.boundingBox.min.y < -0.2 && flat.boundingBox.max.x < PELT.edge + 0.2);
  assert.ok(humped.boundingBox.max.y > flat.boundingBox.max.y + 0.1);
  assert.deepEqual(peltGeometry().attributes.position.array, flat.attributes.position.array, 'the same each time');
});

test('a trophy is held over its jaw, and a skin keeps its head', () => {
  const head = new THREE.BoxGeometry(0.4, 0.5, 0.7),
    trophy = createBeastTrophy(head, { under: 0.3 })();
  assert.ok(Math.abs(boxOf(trophy).min.y + 0.3) < 1e-6);
  assert.equal(trophy.userData.carryGrips.length, 2);
  assert.equal(createBeastSkin(new THREE.BoxGeometry(0.2, 0.2, 0.3)).children.length, 2);
});

test('a doll of twigs is as high as it is told', () => {
  const high = size => sizeOf(built(into => buildTwigDoll(into, { high: size }))).y;
  assert.ok(Math.abs(high(1) / high(0.5) - 2) < 0.02 && high(TWIG_DOLL.high) < TWIG_DOLL.high);
  const figure = createPlainFigure(new THREE.BoxGeometry(), { material, height: 1, kind: 'doll', size: 2 });
  assert.deepEqual([figure.height, figure.kind, boxOf(figure.group).max.y], [2, 'doll', 1]);
});

test('a timber is nailed, and chains run round and to', () => {
  const plain = built(into =>
      nailingTimber(into, [
        [0, 0, 0],
        [0, 8, 0],
      ]),
    ),
    nailed = built(into =>
      nailingTimber(
        into,
        [
          [0, 0, 0],
          [0, 8, 0],
        ],
        {
          spikes: [
            [
              [0, 4, 2],
              [0, 4, -1],
            ],
          ],
        },
      ),
    );
  assert.ok(sizeOf(plain).y >= 7.9);
  assert.ok(sizeOf(nailed).z > 2.6);
  const wound = sizeOf(built(into => chainRound(into, [0, 0, 0], 0.6)));
  assert.ok(wound.x > 1.2 && wound.x < 1.8 && wound.z < 0.6);
  assert.ok(sizeOf(built(into => chainTo(into, [0, 0, 0], [4, 0, 0], { slack: 0.5 }))).y > 0.5);
});

test('a severed head has the colours and the face of whose it is', () => {
  const head = built(into => severHead(into, { skin: 0x6b4e35, hair: 0x7a5a3c }, { name: 'test-one', fine: 4 })),
    { x, y } = sizeOf(head);
  assert.ok(x > 0.1 && x < 0.4 && y > 0.15 && y < 0.5);
});

test('a beast settles into a pose, and is bound to a frame alive', () => {
  const low = saurianAtOnce(THEROPOD, { level: 1 }),
    figure = () => createSaurianFigure({ build: THEROPOD, manner: Object.values(SAURIAN_MANNERS)[0], prepared: [low, low], material }),
    acting = createSaurianActing({ ground: () => 0 }),
    dead = settleActing(figure(), acting),
    stands = settleActing(figure(), acting, { pose: 'idle', x: 3 });
  assert.equal(stands.x, 3);
  const high = ({ rig }) => rig.bones.head.getWorldPosition(new THREE.Vector3()).y;
  assert.ok(high(dead) < 0.7 * high(stands));
  const bound = createBoundFigure(figure(), {
    frame: new THREE.BoxGeometry(),
    height: 9,
    kind: 'captive',
    ribs: 'chest',
    gives: ['head'],
    lift: 2,
    size: 2,
  });
  assert.equal(bound.height, 18);
  assert.equal(bound.group.children[0].children.length, 2);
  assert.equal(typeof createLimbedActing({ ground: () => 0 }).bearing, 'function');
});

test('a herd is baked once and refuses to be made before', async () => {
  const low = saurianAtOnce(THEROPOD, { level: 1 });
  let asked = 0;
  const herd = createStrideHerd({
    skins: async () => (asked++, [low, low]),
    figureOf: (far, near) =>
      createSaurianFigure({ build: THEROPOD, manner: Object.values(SAURIAN_MANNERS)[0], prepared: [far, near], material }),
    momentOf: ({ rig }, phase, moving) => saurianMoment(rig, phase, moving),
    stride: 2,
    from: [0, 65],
    moments: 2,
    camera: new THREE.PerspectiveCamera(),
    warmShaders: () => Promise.resolve(),
    material: () => material,
  });
  assert.throws(() => herd.make(new THREE.Group(), 3), /ready/);
  await Promise.all([herd.ready(), herd.ready()]);
  assert.equal(asked, 1);
  assert.equal(typeof herd.make(new THREE.Group(), 3).beast, 'function');
});

test('fish and small beasts lie where they are put', async () => {
  const fish = layFish(
    [
      [1, 0, 0, 0, 0.3],
      [2, 0, 0, 1, 0.3],
    ],
    { material },
  ).children[0];
  assert.equal(fish.count, 2);
  const skin = Promise.resolve(saurianAtOnce(THEROPOD, { level: 0 })),
    group = layStill(skin, { material, size: 0.1 });
  assert.equal(group.children.length, 0);
  await skin;
  await null;
  assert.equal(group.children[0].count, 1);
});

test('a troop sits where it is put, each as fine as it is near', async () => {
  const look = { breed: 'ape', h: 0.4 },
    [far, near] = atOnce(canineWork(look, 1)).map(arrays => geometryOf(arrays)),
    skins = Promise.resolve([near, near, far]),
    troop = createPrimateTroop(
      [
        [0, 2, 0, 0],
        [30, 2, 0, 0],
        [90, 2, 0, 0],
      ],
      { look, skins, material, random: mulberry32(3) },
    );
  await skins;
  troop.shift({ x: 0, z: 1 }, 1, { x: 0, y: 2, z: 0 });
  assert.deepEqual(
    troop.mesh.children.map(({ children }) => children.findIndex(({ visible }) => visible)),
    [0, 1, 2],
  );
  assert.deepEqual(troop.mesh.children[1].position.toArray(), [30, 2, 1]);
});

test('an ape on the wing spans what it is told, its wings alone beating', () => {
  const { position, aW } = atOnce(primateFlierWork({ breed: 'ape', h: 0.4 }, { span: 0.9 })),
    out = Math.max(...position.filter((_, i) => i % 3 === 0));
  assert.ok(Math.abs(out - 0.9) < 0.01);
  assert.equal(aW[0], 0);
  assert.ok(Math.max(...aW) > 0.8);
});

test('a roost wheels over the middle of its perches', () => {
  const seen = [],
    flock = { mesh: {}, update: (...at) => seen.push(at), clear() {} },
    lens = { position: { x: 0, y: 0, z: 0 } };
  bindRoost(
    flock,
    [
      { x: 0, y: 4, z: 0 },
      { x: 10, y: 6, z: 2 },
    ],
    { elapsed: () => 1, frame: () => 1, lens, up: 5 },
  ).onBeforeRender();
  assert.deepEqual(seen[0].slice(0, 4), [5, 10, 1, 16]);
});

test('a socket goes with its bone, and what is slow to make is made once', () => {
  const bone = new THREE.Bone(),
    socket = addSocket(bone, { at: [0, 1, 0], size: 0.5 });
  bone.position.x = 2;
  assert.deepEqual(socket.getWorldPosition(new THREE.Vector3()).toArray(), [2, 1, 0]);
  let made = 0;
  const of = createOnceEach(() => ({ number: made++ }));
  assert.equal(of({ a: 1 }), of({ a: 1 }));
  assert.notEqual(of('b'), of({ a: 1 }));
  assert.equal(made, 2);
});
