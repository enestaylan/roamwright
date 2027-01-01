// Beasts of every build as the cast of a film: what a scene asks by a pose is done in each one's own way.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { cattleSkinsWork } from '../geometry/animals/cattle-body.js';
import { canineWork } from '../geometry/animals/canine-body.js';
import { fishWork } from '../geometry/animals/fish-body.js';
import { fishKind } from '../geometry/animals/fish-kinds.js';
import { LIMBED_MANNERS, PROWLER } from '../geometry/animals/limbed-builds.js';
import { SAURIAN_MANNERS, THEROPOD, WINGED_SAURIAN } from '../geometry/animals/saurian-builds.js';
import { limbedSkins } from '../geometry/animals/limbed-body.js';
import { saurianSkins } from '../geometry/animals/saurian-body.js';
import {
  breatheBound,
  createBoundActing,
  createCanineActing,
  createCattleActing,
  createClawHold,
  createDollActing,
  createLimbedActing,
  createPoseWords,
  createPrimateActing,
  createSaurianActing,
  createScorpionActing,
  createSwarmActing,
  createSwimmerActing,
  createWingedActing,
} from '../motion/acting/index.js';
import { BONE } from '../motion/animals/quadruped-rig.js';
import { createFigureLinks } from '../motion/people/figure-links.js';
import { createFigurePose, figureActor } from '../motion/people/figure-pose.js';
import { createFigureLocomotion } from '../motion/walking/figure-locomotion.js';
import { buildCanine } from '../rendering/animals/animal-canine-figure.js';
import { buildCattleFigure } from '../rendering/animals/animal-cattle-figure.js';
import { createFishActor } from '../rendering/animals/fish-figure.js';
import { createLimbedFigure } from '../rendering/animals/limbed-figure.js';
import { createPrimateFigure } from '../rendering/animals/primate-figure.js';
import { createSaurianFigure } from '../rendering/animals/saurian-figure.js';
import { createScorpionActor } from '../rendering/animals/scorpion-figure.js';
import { createSwarmActor } from '../rendering/animals/swarm-actor.js';
import { withRemoteSkin } from '../rendering/animals/remote-skin.js';
import { atOnce } from '../runtime/frames/in-steps.js';

const material = new THREE.MeshBasicMaterial(),
  ground = () => 0,
  kept = make => {
    let made = null;
    return () => (made ??= make());
  },
  limbedArrays = kept(() => atOnce(limbedSkins(PROWLER, {}))),
  limbed = () => createLimbedFigure({ build: PROWLER, manner: LIMBED_MANNERS.prowler, prepared: limbedArrays(), material });

// Puts a figure on the stage as one of the cast: `held` holds a pose for some seconds.
function staged(figure, acting, own = {}) {
  const { poseActor } = createFigurePose({ ground, creatures: { [figure.kind]: acting } }),
    actor = Object.assign(
      figureActor(figure, { id: 'one', look: own.look ?? {} }),
      { seed: 0.4, active: true, inScene: true, space: 'world', fixY: null },
      own,
    );
  let t = 1;
  return {
    actor,
    held(pose, seconds = 2, change = {}) {
      Object.assign(actor, change, { pose });
      for (let i = 0; i < seconds * 30; i++) poseActor(actor, 0, 1 / 30, (t += 1 / 30));
      actor.group.updateMatrixWorld(true);
      return actor;
    },
  };
}
const heightOf = object => object.getWorldPosition(new THREE.Vector3()).y;

test('a pose means the words a beast is told it means, and no others', () => {
  const tell = createPoseWords({ strike: ['strike', 'bite'], dead: ['dead', 'lie'] }),
    act = { watch: 1 };
  assert.deepEqual({ ...tell(act, 'bite') }, { watch: 1, strike: true, dead: false });
  assert.deepEqual({ ...tell(act, 'lie') }, { watch: 1, strike: false, dead: true });
});

test('a limbed beast lies down dead', () => {
  const lies = staged({ ...limbed(), kind: 'beast' }, createLimbedActing({ ground })),
    stood = heightOf(lies.held('idle').rig.bones.chest),
    fell = heightOf(lies.held('dead', 3).rig.bones.chest);
  assert.ok(fell < 0.8 * stood, `its chest at ${stood}, then at ${fell} m`);
});

test('a claw holds whoever hangs in it before its beast, and lets him go in any other pose', () => {
  const { actor: beast, held } = staged({ ...limbed(), kind: 'beast' }, createLimbedActing({ ground }));
  held('idle', 0.5);
  const one = { inScene: true, active: true, space: 'world', pose: 'suspended', group: new THREE.Group(), x: 9, z: 9 },
    [name] = Object.keys(beast.rig.bones).filter(bone => /Palm/.test(bone)),
    holds = createClawHold({ whom: () => one, palm: ({ rig }) => rig.bones[name] });
  assert.equal(holds(beast), true);
  assert.ok(Math.hypot(one.x - beast.x, one.z - beast.z) < 2 && Math.abs(one.yaw - beast.yaw - Math.PI) < 1e-9);
  one.pose = 'idle';
  assert.equal(holds(beast), false);
});

for (const rate of [30, 60])
  test(`a jaw holds a turning creature and releases it from its last place at ${rate} Hz`, () => {
    const carrier = new THREE.Group(),
      jaw = new THREE.Object3D(),
      beast = limbed(),
      subject = Object.assign(figureActor(beast), { active: true, built: true, space: 'world', carryPoint: beast.bones.spine }),
      host = { group: carrier, carrySocket: jaw, active: true, built: true, space: 'world', yaw: 0 },
      links = createFigureLinks({ hands: {} }),
      { newMove, travel } = createFigureLocomotion({ ground });
    carrier.add(jaw);
    jaw.position.set(0, 1.6, 1.4);
    links.linkActors(subject, host, 'jaw', 0);
    const dt = 1 / rate;
    for (let i = 0; i < rate; i++) {
      carrier.rotation.y = host.yaw = 0.4 * i * dt;
      carrier.position.set(0.75 * i * dt, 0.08 * i * dt, 0.32 * i * dt);
      links.applyActorLinks(dt);
      assert.ok(jaw.getWorldPosition(new THREE.Vector3()).distanceTo(subject.carryPoint.getWorldPosition(new THREE.Vector3())) < 1e-7);
    }
    const last = subject.group.position.clone();
    links.unlinkActor(subject);
    const velocity = subject.jawRelease.clone();
    assert.equal(subject.link, null);
    assert.equal(host.hosting, null);
    assert.deepEqual([subject.x, subject.y, subject.z], last.toArray());
    assert.ok(velocity.length() > 0.25, 'the moving and turning jaw hands over its velocity');
    carrier.position.x += 10;
    links.applyActorLinks(dt);
    assert.deepEqual(subject.group.position.toArray(), last.toArray());
    subject.move = newMove(subject, last.x + 1, last.z, 1, last.y - 0.2, { ride: true });
    travel(subject, dt);
    assert.ok(Math.abs((subject.x - last.x) / dt - velocity.x) < 0.2);
    assert.equal(subject.jawRelease, null);
    for (let i = 1; i <= rate; i++) travel(subject, dt);
    assert.ok(Math.abs(subject.x - (last.x + 1)) < 1e-9 && Math.abs(subject.y - (last.y - 0.2)) < 1e-9);
    links.linkActors(subject, host, 'jaw', 0);
    links.applyActorLinks(dt);
    links.clearActorLinks();
    assert.equal(subject.link, null);
    assert.equal(host.hosting, null);
  });

test('a great flier stands on the ground, takes to its wings over it, and wears its lightest skin from afar', async () => {
  const light = new THREE.BufferGeometry(),
    { actor, held } = staged(
      { ...limbed(), kind: 'drake' },
      withRemoteSkin(createWingedActing({ ground }), () => Promise.resolve(light)),
    );
  held('idle', 0.5);
  const { hip } = actor.rig;
  assert.ok(actor.group.position.y <= 0.01, `it stands at ${actor.group.position.y} m`);
  held('idle', 1, { y: 12, fixY: 12 });
  assert.ok(Math.abs(actor.group.position.y - (12 - 1.1 * hip * actor.group.scale.y)) < 0.6 * hip, 'its middle is where the scene put it');
  held('idle', 0.1, { dist: 5000 });
  await null;
  actor.dist = 5000;
  held('idle', 0.1);
  assert.equal(actor.lo.geometry, light);
});

test('a saurian goes down when it is thrown, and one with wings banks in the air', () => {
  const skins = atOnce(saurianSkins(THEROPOD, {})),
    raptor = staged(
      {
        ...createSaurianFigure({
          build: THEROPOD,
          manner: SAURIAN_MANNERS.runner ?? Object.values(SAURIAN_MANNERS)[0],
          prepared: skins,
          material,
        }),
        kind: 'raptor',
      },
      createSaurianActing({ ground }),
    ),
    stood = heightOf(raptor.held('idle').rig.bones.head),
    fell = heightOf(raptor.held('dead', 3).rig.bones.head);
  assert.ok(fell < 0.7 * stood, `its head at ${stood}, then at ${fell} m`);
  const manner = Object.values(SAURIAN_MANNERS).find(({ arms }) => arms === 'wings'),
    wyvern = staged(
      {
        ...createSaurianFigure({ build: WINGED_SAURIAN, manner, prepared: atOnce(saurianSkins(WINGED_SAURIAN, {})), material }),
        kind: 'wyvern',
      },
      { ...createSaurianActing({ ground }), flier: true },
    );
  wyvern.held('idle', 0.3);
  for (let i = 0; i < 40; i++) wyvern.held('idle', 1 / 30, { x: i * 0.3, z: 0.004 * i * i, y: 9, fixY: 9, yaw: 1.5 - 0.04 * i, speed: 9 });
  assert.ok(Math.abs(wyvern.actor.group.rotation.z) + Math.abs(wyvern.actor.group.rotation.x) > 0.01);
});

test('an ape beckons, roars and lies on its belly; a small one squats when it is left alone', () => {
  const look = { kind: 'ape', breed: 'ape', h: 1 },
    figure = createPrimateFigure(look, { material, bodies: atOnce(canineWork(look, 1)) }),
    { actor, held } = staged(figure, createPrimateActing({ ground }), { look });
  assert.equal(figure.handR.parent.isBone, true);
  assert.ok(held('reach').gesture.beckon > 0.9);
  assert.ok(held('roar').gesture.roar > 0.9 && actor.gesture.beckon < 0.1);
  assert.equal(actor.pose, 'roar', 'its own pose is given back');
  // told only of its body: a small one left alone is posed as sitting, a great one as standing
  const told = [];
  for (const squats of [true, false]) {
    const small = staged(
      createPrimateFigure(look, { material, bodies: atOnce(canineWork(look, 1)) }),
      createPrimateActing({ ground, squats: () => squats }),
      { look },
    );
    told.push(heightOf(small.held('idle', 1).rig.bones[BONE.chest]));
  }
  assert.notEqual(told[0], told[1]);
});

test('a dog lies on its side when it is dead, and only one at ease with people runs', () => {
  const look = { kind: 'dog', breed: 'streetDog', h: 1 },
    { group, hi, lo, rig } = buildCanine(look, material, {}, atOnce(canineWork(look, 1))),
    acting = createCanineActing({ ground, flees: 5 }),
    { actor, held } = staged({ group, hi, lo, rig, armL: null, armR: null, height: 0.7, kind: 'dog' }, acting);
  held('dead', 4);
  assert.ok(Math.abs(Math.abs(actor.group.rotation.z) - 1.47) < 0.05);
  assert.equal(acting.flees({ rig: { breed: { ease: 1 } } }), 5);
  assert.equal(acting.flees({ rig: { breed: {} } }), 0);
});

test('an ox grazes, goes down behind and then before, and dies on its side', () => {
  const figure = buildCattleFigure({ build: 'ox' }, { material, skins: atOnce(cattleSkinsWork('ox', [1, 0])) }),
    { actor, held } = staged(figure, createCattleActing({ ground }));
  held('search');
  assert.equal(actor.rig.H.graze, 1);
  held('crawl');
  assert.ok(actor.rig.hind > 0.9 && actor.rig.fore < 0.05);
  held('kneel');
  assert.ok(actor.rig.fore > 0.9);
  held('strike', 0.4);
  assert.ok(actor.rig.fling > 0.3);
  held('dead', 4);
  assert.ok(Math.abs(Math.abs(actor.group.rotation.z) - 1.5) < 0.05 && actor.group.position.y > 0);
});

test('a fish tips up to feed as far as its kind does, and carries what is put in its socket', () => {
  const { form, colours } = fishKind({ like: 'shark', long: 6 }),
    figure = createFishActor(
      { form, colours, long: 6, height: 1.2 },
      { material, prepared: atOnce(fishWork(form, colours)), kind: 'shark', size: 2, sockets: { backSeat: { at: [0, 0.09, 0.2] } } },
    ),
    { actor, held } = staged(figure, createSwimmerActing({ kinds: { shark: { tips: 1 } } }));
  assert.equal(figure.height, 2.4);
  assert.equal(figure.backSeat.parent, figure.rig.spine[0]);
  held('strike', 4);
  assert.ok(Math.abs(actor.rig.pitch + 1) < 0.01, `it tips up ${-actor.rig.pitch}`);
  held('idle', 4);
  assert.ok(Math.abs(actor.rig.pitch) < 0.01);
});

test('two scorpions locked together step as one, and what is put down elsewhere does not run', () => {
  const steps = [],
    scuttles = createScorpionActing(),
    rig = {
      x: null,
      z: 0,
      length: 0.1,
      step: (dt, gone, strike, lifted) => steps.push([gone, strike, lifted]),
      upper: () => steps.push('upper'),
    },
    actor = { rig, x: 0, z: 0, pose: 'strike' };
  scuttles.motion(actor, {}, 1 / 30);
  actor.x = 0.05;
  scuttles.motion(actor, {}, 1 / 30);
  actor.x = 40;
  scuttles.motion(actor, {}, 1 / 30);
  assert.deepEqual(steps, [[0, 1, 1], 'upper', [0.5, 1, 1], 'upper', [0, 1, 1], 'upper']);
});

test('a scorpion is one figure at each distance, alone or in a pair', () => {
  const form = { length: 0.1, height: 0.05, shell: 0x715336, plate: 0x866941, legs: 0x9f7844, seam: 0x55432c },
    pair = createScorpionActor(form, { material, paired: true }),
    alone = createScorpionActor(form, { material });
  assert.ok(pair.height > alone.height && pair.rig.upper && !alone.rig.upper);
  assert.equal(pair.hi.visible, true);
  assert.equal(pair.lo.visible, false);
});

test('a swarm settles where it is left, rises when it is sent, and shows once it is made', async () => {
  const seen = [],
    swarm = { mesh: new THREE.Group(), update: (t, settled) => seen.push(settled) },
    figure = createSwarmActor(() => Promise.resolve(swarm), { kind: 'wasps', height: 0.5, settled: 0.93 });
  assert.equal(figure.group.children.length, 0);
  await null;
  assert.equal(figure.group.children[0], swarm.mesh);
  const { actor, held } = staged(figure, createSwarmActing({ settles: () => true }));
  held('idle', 3);
  assert.ok(actor.rig.settled > 0.9);
  held('fly', 2);
  assert.ok(actor.rig.settled < 0.01 && seen.length > 60);
});

test('what hangs bound breathes and gives about how it hangs; a doll only shifts its weight', () => {
  const ribs = new THREE.Object3D(),
    head = new THREE.Object3D(),
    group = new THREE.Group(),
    hangs = createBoundActing({ breath: 4 }),
    work = {};
  head.rotation.x = 0.5;
  breatheBound(group, { ribs, gives: [head] });
  hangs.motion({ group }, work, 0, 0);
  assert.equal(ribs.scale.x, 1);
  hangs.motion({ group }, work, 0, 2);
  assert.ok(Math.abs(ribs.scale.x - 1.045) < 1e-9 && Math.abs(head.rotation.x - 0.5) < 0.05);
  createDollActing({ lifts: 0.01 }).motion({ group, seed: 0 }, work, 0, 0.6);
  assert.ok(Math.abs(work.bob) <= 0.01 && work.bob !== 0);
});
