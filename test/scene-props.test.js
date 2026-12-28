import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Scene, Vector3 } from 'three';
import { createSceneProps } from '../rendering/films/scene-props.js';
import { furnitureTop } from '../geometry/props/furniture-tops.js';
import { horseBit, looseSaddle } from '../geometry/props/hand-props.js';
import { severedHand } from '../geometry/people/severed-hand.js';
import { GB } from '../geometry/builder/builder.js';
import { TOOLS } from '../geometry/props/tool-kinds.js';
import { buildTool } from '../geometry/props/build-tool.js';
import { createCrawlFlight } from '../motion/animals/flier-swarm-flight.js';
import { createFlockCloud } from '../motion/animals/flier-flight-roost.js';
import { createArmReach } from '../motion/bodies/arm-reach.js';
import { DT, people, pipeline, play, world } from './figure-stage.js';

test('a prop light follows the posed object and releases with the scene', () => {
  const obj = new Group(),
    actor = { x: 3, y: 1, z: 4, yaw: 0, def: { look: {} } },
    positions = [];
  let releases = 0;
  obj.userData.light = { offset: [0, -0.15, 0], power: 7 };
  const registry = createSceneProps({
    makers: { lamp: () => obj },
    inHand: (a, _radius, out) => out.set(a.x, a.y, a.z),
    makeLight: () => ({
      move: (position, power) => positions.push([position.x, position.y, position.z, power]),
      release: () => releases++,
    }),
  });
  registry.inHand('lamp', actor, 2);
  registry.update(0.1);
  actor.z = 6;
  registry.update(0.1);
  registry.clear();
  registry.update(0.1);
  assert.deepEqual(positions, [
    [3, 0.7, 4, 7],
    [3, 0.7, 6, 7],
  ]);
  assert.equal(releases, 1);
  assert.equal(actor.carryingProp, false);
});

test('a space removes only its own registered prop', () => {
  const scene = new Scene(),
    own = new Group(),
    another = new Group(),
    registry = createSceneProps({ scene });
  registry.add('deck', own);
  registry.add('other', another);
  assert.equal(registry.remove('deck', another), false);
  assert.equal(registry.remove('deck', own), true);
  assert.equal(registry.remove('deck', own), false);
  assert.equal(own.parent, null);
  assert.equal(another.parent, scene);
  assert.equal(registry.props.deck, undefined);
  assert.ok(registry.props.other);
});

test('a translating platform moves once per frame and its light follows the settled pose', () => {
  const platform = new Group(),
    lights = [];
  platform.userData.light = { offset: [0, 1, 0], power: 2 };
  const registry = createSceneProps({
    makers: { platform: () => platform },
    makeLight: () => ({ move: position => lights.push(position.toArray()), release() {} }),
  });
  registry.show('platform', 0, 0, 0);
  const position = registry.carrierPosition('platform');
  registry.moveTo('platform', 8, 0, 0, 1, 2);
  registry.advanceCarriers(1);
  assert.equal(position.x, 4);
  registry.update(1);
  assert.equal(position.x, 4);
  registry.advanceCarriers(1);
  registry.update(1);
  assert.deepEqual(lights, [
    [4, 1, 0],
    [8, 1, 0],
  ]);
});

test('warming a prop does not activate its light before the scene shows it', async () => {
  const lamp = new Group();
  lamp.userData.light = { offset: [0, 0, 0], power: 7 };
  let mounts = 0;
  const registry = createSceneProps({
    makers: { lamp: () => lamp },
    anyFrameDrawn: () => true,
    async handToCard() {
      assert.equal(lamp.visible, true);
      registry.update(0.1);
      assert.equal(mounts, 0);
    },
    makeLight() {
      mounts++;
      return { move() {}, release() {} };
    },
  });
  await registry.prepare({ steps: [[0, 'prop', 'lamp', 'show']] });
  assert.equal(lamp.visible, false);
  registry.show('lamp', 1, 2, 3);
  registry.update(0.1);
  assert.equal(mounts, 1);
});

test('a dropped prop lands, rolls along the surface, then settles at its mark', () => {
  const obj = new Group(),
    radius = 0.12,
    groundAt = (x, z) => x * 0.01 - z * 0.02;
  obj.userData.rollRadius = radius;
  const registry = createSceneProps({ groundAt, makers: { head: () => obj } });
  registry.show('head', 0, 0.32, 0);
  registry.roll('head', 1, -1, 1);
  registry.update(0.1);
  assert.ok(obj.position.y < 0.32 && obj.position.y > 0.25);
  registry.update(0.55);
  assert.equal(obj.position.y, groundAt(obj.position.x, obj.position.z) + radius);
  assert.ok(obj.position.x > 0 && obj.position.x < 1);
  registry.update(1);
  assert.deepEqual(obj.position.toArray(), [1, 0.15, -1]);
  assert.ok(obj.quaternion.angleTo(new Group().quaternion) > 0.1);
  registry.update(1);
  assert.equal(registry.props.head.roll, null);
  registry.show('head', 0, 0.32, 0);
  assert.deepEqual(obj.quaternion.toArray(), [0, 0, 0, 1]);
});

test('transferring a loose prop preserves the original owner of the matching built-in gear', () => {
  const obj = new Group(),
    look = { item: 'spear' },
    first = { x: 0, y: 0, z: 0, yaw: 0, def: { look } },
    second = { x: 1, y: 0, z: 0, yaw: 0, def: { look } };
  obj.userData.replaces = 'spear';
  const registry = createSceneProps({ makers: { lance: () => obj } });
  registry.inHand('lance', first);
  assert.equal(first.sceneItemStored, true);
  registry.inHand('lance', second);
  assert.equal(first.sceneItemStored, true);
  assert.ok(!second.sceneItemStored);
  registry.clear();
  assert.equal(first.sceneItemStored, false);
});

test('a timed handoff releases a prop from its original forearm mount', () => {
  const obj = new Group(),
    first = { x: 0, y: 0, z: 0, yaw: 0, def: { look: {} } },
    second = { x: 1, y: 0, z: 0, yaw: 0, def: { look: {} } };
  const registry = createSceneProps({ makers: { lantern: () => obj } });
  registry.inHand('lantern', first, 1, 0, 'forearm');
  registry.inHand('lantern', second, 1, 1, 'left');
  registry.update(1);
  const prop = registry.props.lantern;
  assert.equal(prop.hand, second);
  assert.equal(prop.left, true);
  assert.equal(prop.onForearm, false);

  registry.inHand('lantern', first, 1, 0, 'forearm');
  registry.inHand('lantern', first, 1, 1, 'left');
  registry.update(1);
  assert.equal(prop.hand, first);
  assert.equal(prop.left, true);
  assert.equal(prop.onForearm, false);
});

test('a scene begun again finds a prop turned as it was made, whatever was done with it before', () => {
  const obj = new Group();
  obj.rotation.y = 0.3;
  const made = obj.quaternion.toArray(),
    registry = createSceneProps({ makers: { helm: () => obj }, groundAt: () => 0 });
  registry.show('helm', 0, 0, 0);
  registry.throwProp('helm', 2, 0, 1, 0.5);
  for (let n = 0; n < 20; n++) registry.update(0.1);
  assert.notDeepEqual(obj.quaternion.toArray(), made);
  registry.clear();
  registry.show('helm', 0, 0, 0);
  assert.deepEqual(obj.quaternion.toArray(), made);
});

test('a two-handed load frees its support for a handoff and rolls from its held position', () => {
  const load = new Group(),
    closed = [],
    opened = [],
    carrier = x => ({ x, yaw: 0, pose: 'carry', def: { look: {} }, handL: new Group(), handR: new Group() }),
    giver = carrier(1),
    receiver = carrier(2);
  Object.assign(load.userData, { twoHanded: true, rollRadius: 0.14, carryOffset: [0, 0.12, 0] });
  const registry = createSceneProps({
    makers: { load: () => load },
    closeHand(a, _radius, _snap, left) {
      closed.push([a.x, !!left]);
      return true;
    },
    openHand: (a, left) => opened.push([a.x, !!left]),
    inHand: (a, _radius, out, left) => out.set(a.x + (left ? -0.2 : 0.2), 1, 0),
  });
  registry.inHand('load', giver);
  registry.update(0.1);
  assert.deepEqual(closed, [
    [1, false],
    [1, true],
  ]);
  assert.deepEqual(load.position.toArray(), [1, 1.12, 0]);
  registry.inHand('load', receiver, 1, 1, 'left');
  registry.update(0.55);
  assert.deepEqual(opened, [
    [1, true],
    [1, false],
  ]);
  assert.deepEqual(closed.at(-1), [2, true]);
  assert.equal(registry.props.load.takenOther, false);
  registry.update(0.45);
  assert.deepEqual(closed.at(-1), [2, false]);
  assert.equal(registry.props.load.takenOther, true);
  registry.roll('load', 3, 0, 1);
  assert.deepEqual(opened.slice(2), [
    [2, true],
    [2, false],
  ]);
  assert.deepEqual(load.position.toArray(), [2, 1.12, 0]);
  registry.update(2);
  assert.deepEqual(load.position.toArray(), [3, 0.14, 0]);
});

test('two-handed carries close both palms around the scaled and turned load contacts', () => {
  const load = new Group();
  const root = new Group();
  const actor = { yaw: Math.PI / 3, pose: 'carry', def: { look: {} } };
  root.position.set(4.2, 0.3, -2.6);
  root.rotation.y = actor.yaw;
  for (const [side, sign] of [
    ['L', -1],
    ['R', 1],
  ]) {
    const arm = (actor['arm' + side] = new Group());
    const fore = (actor['fore' + side] = new Group());
    const wrist = (actor['hand' + side] = new Group());
    root.add(arm);
    arm.add(fore);
    fore.add(wrist);
    arm.position.set(sign * 0.23, 1.45, 0);
    fore.position.y = -0.29;
    wrist.position.y = -0.25;
    arm.rotation.x = -0.7;
    fore.rotation.x = -0.8;
  }
  const carryGrips = [
    [-0.19, -0.04, 0.045],
    [0.22, 0.03, -0.02],
  ];
  const grip = 0.024;
  const scale = 0.8;
  Object.assign(load.userData, { twoHanded: true, grip, carryGrips, carryOffset: [0.04, 0.12, -0.07], carryYaw: 0.45 });
  const inHand = (a, radius, out, left) => (left ? a.handL : a.handR).localToWorld(out.set(left ? radius : -radius, -0.07, 0.01));
  const reachArm = createArmReach({ elbowDirection: [0.54, -0.8, -0.34], minBend: -2.65, maxBend: 0 });
  const registry = createSceneProps({ makers: { load: () => load }, inHand, reachArm });
  registry.inHand('load', actor, scale, 0, 'left');
  registry.update(1 / 60);
  for (let side = 0; side < carryGrips.length; side++) {
    const contact = load.localToWorld(new Vector3().fromArray(carryGrips[side]));
    const palm = inHand(actor, grip * scale, new Vector3(), side === 0);
    assert.ok(palm.distanceTo(contact) < 1e-7, 'each palm reaches its own load contact');
  }
});

test('loose hand props produce finite full-size meshes around their grip', () => {
  const parts = { horseBit, looseSaddle, severedHand };
  for (const kind of [...Object.keys(TOOLS), ...Object.keys(parts)]) {
    const builder = new GB();
    if (parts[kind]) parts[kind](builder);
    else buildTool(builder, kind);
    const { position, index } = builder.parts(), // triangles that share a corner name it by its place
      corners = index ? index.length : position.length / 3;
    assert.ok(position.length > 120 && corners % 3 === 0, kind);
    assert.ok(position.every(Number.isFinite), kind);
    assert.ok(position.some(value => Math.abs(value) > 0.04) && position.some(value => Math.abs(value) < 0.025), kind);
  }
});

test('a climbing swarm reuses its matrices and leaves a ground swarm around the target', () => {
  const count = 48,
    matrices = new Float32Array(count * 16),
    flight = createCrawlFlight({ count }),
    ground = () => 2;
  flight.place(1.5, 0, 0, 2, ground, matrices, { x: 0, y: 2, z: 0, radius: 0.25, height: 1.2, share: 1 });
  const heights = Array.from({ length: count }, (_, i) => matrices[i * 16 + 13]);
  assert.ok(heights.some(y => y > 3));
  assert.ok(heights.some(y => y === 2));
  assert.ok(heights.every(y => y >= 2 && y < 3.2));
  flight.place(1.5, 0, 0, 2, ground, matrices);
  assert.ok(heights.every((_y, i) => matrices[i * 16 + 13] === 2));
});

test('a horizon flock starts low, gathers smoothly, and resets to its horizon height', () => {
  let height = -1;
  const flock = {
    mesh: {},
    update: (_x, y) => {
      height = y;
    },
    reach: radius => radius,
  };
  const cloud = createFlockCloud(flock, { start: 22, startHeight: 9, ring: 16, midHeight: 13, gathered: 8, floor: 2, low: 6, wheel: 11 });
  cloud.show();
  cloud.tick(0.5, 0, 3, 0, 0);
  assert.equal(height, 12);
  cloud.gather();
  cloud.tick(0.5, 0, 3, 0, 0.5);
  assert.ok(height > 12 && height < 16);
  cloud.hide();
  cloud.show();
  cloud.tick(0.5, 0, 3, 0, 1);
  assert.equal(height, 12);
});

test('a worn prop follows a turned joint until thrown, settles and can be worn again', () => {
  const obj = new Group(),
    actor = { group: new Group(), head: new Group(), x: 1, y: 0, z: 2 };
  actor.group.add(actor.head);
  actor.group.position.set(1, 0, 2);
  actor.head.position.y = 1.55;
  obj.userData.wearOffset = [0, 0.18, 0.05];
  obj.userData.foldOnLanding = true;
  const props = createSceneProps({ makers: { garment: () => obj }, groundAt: () => 0 });
  props.wear('garment', actor);
  actor.group.rotation.y = Math.PI / 2;
  props.update(0.1);
  assert.ok(Math.abs(obj.position.x - 1.05) < 0.001 && Math.abs(obj.position.y - 1.73) < 0.001);
  props.throwProp('garment', 2, 0.1, 2, 0.5);
  for (let i = 0; i < 60; i++) props.update(1 / 60);
  assert.ok(obj.scale.y < 0.1 && obj.position.x > 2);
  props.clear();
  props.wear('garment', actor);
  assert.equal(obj.scale.y, 1);
  assert.equal(obj.visible, true);
  props.clear();
  assert.equal(props.props.garment.bone, null);
});

test('a worn prop handed over or laid down across a duration leaves its joint once it is taken', () => {
  const helm = new Group(),
    wearer = { group: new Group(), head: new Group(), x: 0, y: 0, z: 0, yaw: 0, def: { look: {} } },
    taker = { x: 1, y: 0, z: 0, yaw: 0, def: { look: {} } };
  wearer.group.add(wearer.head);
  wearer.head.position.y = 1.6;
  const props = createSceneProps({
    makers: { helm: () => helm },
    inHand: (a, _radius, out) => out.set(a.x, a.y + 1.1, a.z),
  });
  props.wear('helm', wearer);
  props.inHand('helm', taker, 1, 1);
  props.update(0.2);
  wearer.head.position.y = 1.5;
  wearer.head.updateWorldMatrix(true, false);
  props.update(0.1);
  assert.deepEqual(helm.position.toArray(), [0, 1.5, 0], 'it stays on the head while the hand is on its way');
  for (let i = 0; i < 10; i++) props.update(0.1);
  assert.equal(props.props.helm.bone, null);
  assert.equal(props.props.helm.hand, taker);
  assert.deepEqual(helm.position.toArray(), [1, 1.1, 0], 'and goes with the hand that took it');

  props.clear();
  props.wear('helm', wearer);
  props.lay('helm', 2, 0.1, 3, 0, 0.5);
  for (let i = 0; i < 6; i++) props.update(0.1);
  assert.equal(props.props.helm.bone, null);
  assert.deepEqual(helm.position.toArray(), [2, 0.1, 3]);
});

test('laying a hidden prop shows it at its resting pose while laying a held prop transfers from hand to ground', () => {
  const bowl = new Group(),
    flask = new Group(),
    actor = { x: 1, y: 0, z: 2, yaw: 0, def: { look: {} } };
  let bowlTicks = 0,
    opened = 0;
  bowl.userData.tick = () => bowlTicks++;
  const registry = createSceneProps({
    makers: { bowl: () => bowl, flask: () => flask },
    inHand: (a, _radius, out) => out.set(a.x, a.y + 1.1, a.z),
    openHand: () => opened++,
  });

  // Hidden prop placed directly by lay() draws at its resting mark without a prior show/hold.
  registry.lay('bowl', 3, 0.2, -4, 0.8, 1);
  assert.equal(bowl.visible, true);
  assert.deepEqual(bowl.position.toArray(), [3, 0.2, -4]);
  const expectedBowl = new Group();
  expectedBowl.rotation.y = 0.8;
  assert.ok(bowl.quaternion.angleTo(expectedBowl.quaternion) < 1e-6);
  registry.update(0.1);
  assert.equal(bowlTicks, 1);
  assert.equal(bowl.visible, true);
  assert.deepEqual(bowl.position.toArray(), [3, 0.2, -4]);

  // Held prop laid down still moves through hand contact and releases at transfer.
  registry.inHand('flask', actor);
  registry.update(0.1);
  assert.deepEqual(flask.position.toArray(), [1, 1.1, 2]);
  registry.lay('flask', 5, 0.05, -2, 1.2, 1);
  registry.update(0.2);
  assert.equal(opened, 0);
  assert.equal(registry.props.flask.hand, actor);
  assert.deepEqual(flask.position.toArray(), [1, 1.1, 2]);
  registry.update(0.4);
  assert.equal(opened, 1);
  assert.equal(registry.props.flask.hand, null);
  assert.equal(flask.visible, true);
  assert.deepEqual(flask.position.toArray(), [5, 0.05, -2]);
  const expectedFlask = new Group();
  expectedFlask.rotation.y = 1.2;
  assert.ok(flask.quaternion.angleTo(expectedFlask.quaternion) < 1e-6);
  registry.update(0.5);
  assert.equal(registry.props.flask.contact, null);
  assert.equal(flask.visible, true);
});

test("a prop that is a table tells the place's furniture of its top while it stands, wherever it is set", () => {
  const table = new Group(),
    tops = [furnitureTop({ x: 9, z: 9, hx: 1, hz: 1, top: 0.7 })],
    registry = createSceneProps({ makers: { table: () => table }, getTops: () => tops });
  table.userData.tops = [furnitureTop({ x: 1, z: 0, hx: 0.6, hz: 2, top: 0.76, under: 0.6 })];
  registry.show('table', 2, 1, 5, 0.5);
  assert.equal(tops.length, 2);
  const { x, z, hx, hz, top, under, host } = tops[1];
  assert.deepEqual([x, z, hx, hz, top, under], [2.5, 5, 0.3, 1, 1.38, 1.3]);
  assert.equal(host, table);
  registry.show('table', 4, 0, 5);
  assert.equal(tops.length, 2);
  assert.equal(tops[1].x, 5);
  registry.clear();
  assert.equal(tops.length, 1);
});

test('a load goes from one hand into both and back with no arm and no load elsewhere from one frame to the next', () => {
  const load = new Group(),
    { clock, motion } = pipeline(),
    actor = people()(undefined, { x: 0, z: 0, seed: 0.4 }),
    { inHand, closeHand, openHand, reachArm } = motion,
    registry = createSceneProps({ makers: { load: () => load }, inHand, closeHand, openHand, reachArm });
  Object.assign(load.userData, { twoHanded: true, grip: 0.03, carrySpan: 0.13, carryOffset: [0, 0.05, 0.05], carryYaw: 0.4 });
  const forearms = () =>
    ['L', 'R'].map(side =>
      world(actor[`hand${side}`], new Vector3())
        .sub(world(actor[`fore${side}`], new Vector3()))
        .normalize(),
    );
  function most(pose, seconds) {
    let turned = 0,
      went = 0;
    actor.pose = pose;
    for (let t = 0; t < seconds; t += DT) {
      const before = forearms(),
        at = load.position.clone();
      play(motion, [actor], DT, clock);
      registry.update(DT);
      forearms().forEach((way, side) => (turned = Math.max(turned, way.angleTo(before[side]))));
      went = Math.max(went, load.position.distanceTo(at));
    }
    return { turned, went };
  }
  most('crouch', 2);
  registry.inHand('load', actor, 1);
  registry.update(DT);
  most('crouch', 0.5);
  const one = load.position.clone();
  for (const pose of ['carry', 'crouch']) {
    const { turned, went } = most(pose, 1);
    assert.ok(turned < 0.25, `into ${pose}: a forearm turned ${turned.toFixed(2)} radians in one frame`);
    assert.ok(went < 0.06, `into ${pose}: the load went ${went.toFixed(3)} m in one frame`);
    if (pose === 'carry') assert.ok(load.position.distanceTo(one) > 0.1, 'it is between both hands now');
  }
});
