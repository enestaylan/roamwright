import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { insidePolygon } from '../math/plane/polygon.js';
import { CARRIED_TODAY, carriedToday } from '../geometry/people/carried-today.js';
import { planQuarter } from '../geometry/towns/city-quarter.js';
import { createCrowdDresser } from '../geometry/people/crowd-dresser.js';
import { todaysCrowd } from '../geometry/people/crowd-today.js';
import { TODAY_LOOKS } from '../geometry/people/looks-today.js';
import { wardrobeOf } from '../geometry/people/peoples-today.js';
import { createSignals } from '../motion/towns/signal-phases.js';
import { streetLanes } from '../motion/towns/street-lanes.js';
import { createStreetRiders } from '../motion/towns/street-riders.js';
import { createStreetTraffic } from '../motion/towns/street-traffic.js';
import { createStreetWalkers } from '../motion/towns/street-walkers.js';
import { addPeoples } from '../rendering/towns/street-life.js';
import { createStreetBeastMaterial } from '../rendering/towns/street-people-material.js';
import { ShaderLib } from 'three';

let town, net, signals;
before(() => {
  town = planQuarter({ seed: 7 });
  net = streetLanes(town.plan);
  signals = createSignals(town.plan);
});

const walkersOf = options =>
  createStreetWalkers({ plan: town.plan, heightAt: town.heightAt, signals, items: town.fittings.items, count: 120, seed: 7, ...options });

// Every pavement and rounded corner, as outlines.
function pavements({ nodes, legs }) {
  const found = nodes.flatMap(({ corners }) => corners.map(({ kerb, front }) => [...kerb, ...front.toReversed()]));
  for (const { sections, half, walks } of legs)
    for (const side of [1, -1]) {
      const at = out => sections.map(({ x, z, left }) => [x + left[0] * side * out, z + left[1] * side * out]);
      found.push([...at(half), ...at(half + walks[side > 0 ? 0 : 1]).reverse()]);
    }
  return found;
}

test('people walk on pavements and cross only at crossings, a step at a time', () => {
  const { figures, walkers, update } = walkersOf(),
    outlines = pavements(town.plan),
    before = walkers.map(({ n }) => [figures[n].ax, figures[n].az]);
  let off = 0;
  for (let i = 0; i < 2400; i++) {
    update(0.05, i * 0.05);
    walkers.forEach((walker, k) => {
      const { ax, az, ground } = figures[walker.n];
      assert.ok(Number.isFinite(ax + az + ground));
      assert.ok(Math.hypot(ax - before[k][0], az - before[k][1]) < 0.12, 'someone jumped');
      before[k] = [ax, az];
      if (i % 40 === 0 && walker.then !== 'over' && !outlines.some(outline => insidePolygon(outline, ax, az))) off++;
    });
  }
  assert.equal(off, 0);
});

test('people and traffic keep out of one another', () => {
  let people = null;
  const traffic = createStreetTraffic({ net, signals, count: 50, seed: 7, peopleOn: id => people.on(id) });
  people = walkersOf({ traffic });
  const front = {};
  let struck = 0;
  for (let i = 0; i < 2400; i++) {
    traffic.update(0.05, i * 0.05);
    people.update(0.05, i * 0.05);
    if (i % 10) continue;
    for (const vehicle of traffic.vehicles) {
      if (vehicle.kind.slender) continue;
      traffic.behind(vehicle, vehicle.kind.width / 2, front);
      for (const { n } of people.walkers)
        if (Math.hypot(people.figures[n].ax - front.x, people.figures[n].az - front.z) < vehicle.kind.width / 2 - 0.2) struck++;
    }
  }
  assert.equal(struck, 0);
});

test('some go two by two, side by side, and look up and down a road before they cross it', () => {
  const { figures, walkers, update } = walkersOf(),
    pairs = walkers.filter(({ friend }) => friend);
  assert.ok(pairs.length > 5 && pairs.length < walkers.length / 3, `${pairs.length} pairs`);
  let [beside, all, looked, crossed] = [0, 0, 0, 0];
  const least = new Map();
  for (let i = 0; i < 2400; i++) {
    const before = walkers.map(({ state }) => state);
    update(0.05, i * 0.05);
    walkers.forEach(({ n, then, state }, k) => {
      const { gaze } = figures[n],
        seen = least.get(n) ?? least.set(n, { left: 0, right: 0 }).get(n);
      if (gaze.heed > 0.4 && gaze.yaw > 0.5) seen.left = 1;
      if (gaze.heed > 0.4 && gaze.yaw < -0.5) seen.right = 1;
      if (then === 'over' && before[k] === 1 && state === 0) {
        crossed++;
        looked += seen.left && seen.right;
      }
      if (then === 'kerb' && state === 0) seen.left = seen.right = 0;
    });
    if (i % 20 || i < 200) continue;
    for (const { n, friend } of pairs) {
      const apart = Math.hypot(figures[n].ax - figures[friend.n].ax, figures[n].az - figures[friend.n].az);
      all++;
      beside += apart > 0.45 && apart < 1.6;
    }
  }
  assert.ok(beside / all > 0.8, `beside each other ${beside} times of ${all}`);
  assert.ok(crossed > 10 && looked === crossed, `${looked} of ${crossed} looked`);
});

test('the same seed gives the same people, and another seed others', () => {
  const places = seed => walkersOf({ seed }).figures.map(({ ax, az, role }) => [ax, az, role]);
  assert.deepEqual(places(4), places(4));
  assert.notDeepEqual(places(4), places(5));
});

test('each bicycle has a rider, who is where it was drawn', () => {
  const { vehicles } = createStreetTraffic({ net, signals, count: 40, seed: 2 }),
    { figures, update } = createStreetRiders({ vehicles, poseOf: id => ({ x: id, y: 1, z: -id, yaw: 0.5 }) }),
    ridden = vehicles.filter(({ kind }) => kind.name === 'bicycle');
  update();
  assert.equal(figures.length, ridden.length);
  figures.forEach((figure, i) => assert.deepEqual([figure.ax, figure.az, figure.role], [ridden[i].id, -ridden[i].id, 'cycle']));
});

test('the crowd dresses every part of the street in a look that plays it', () => {
  const worn = wardrobeOf(),
    { looks, byRole } = todaysCrowd({ looks: worn }),
    { lookOf: pickLook } = createCrowdDresser({ looks, byRole }).dress({ kind: 'city' }),
    roles = new Set([...walkersOf().figures.map(({ role }) => role), 'walk', 'wait', 'cycle']);
  for (const role of roles)
    for (const salt of [0, 1, 2]) {
      const look = pickLook({ role }, 0, (index, _salt, list) => list[salt % list.length]);
      assert.ok(worn[look].does.includes(role), `${role} is dressed as ${worn[look].name}`);
    }
  assert.ok(looks[pickLook({ role: 'juggle' }, 0, (index, _salt, list) => list[0])]);
});

test('every look of today has work to do, wears what there is and builds in three forms', () => {
  const crowd = todaysCrowd({ looks: TODAY_LOOKS.filter(({ name }) => name === 'shopper'), persons: 1 });
  for (const { name, does, has = [] } of TODAY_LOOKS) {
    assert.ok(does.length > 0, `${name} does nothing`);
    for (const [thing] of has) assert.ok(CARRIED_TODAY.includes(thing), `${name} carries an unknown ${thing}`);
    const things = has.map(([thing]) => thing);
    if (does.includes('phone'))
      assert.ok(
        things.some(thing => thing.startsWith('phone')),
        `${name} looks at an empty hand`,
      );
    if (does.includes('sit')) assert.ok(!things.includes('shopping') && !things.includes('briefcase'), `${name} sits with a bag held out`);
  }
  for (const role of ['walk', 'phone', 'wait', 'talk', 'sit', 'cycle', 'dog'])
    assert.ok(
      TODAY_LOOKS.some(({ does }) => does.includes(role)),
      `nobody can ${role}`,
    );
  const [, look] = crowd.looks[0],
    { figures } = crowd.buildCrowdLook(look, 5),
    bare = crowd.buildCrowdLook({ ...look, has: undefined }, 5);
  assert.equal(figures.length, 3);
  const corners = ({ figures: [near] }) => Math.max(...Object.values(near).map(array => array?.length ?? 0));
  assert.ok(corners({ figures }) > corners(bare), 'a look comes without what it carries');
  const bends = new Map(todaysCrowd({ looks: TODAY_LOOKS }).looks.map(([name, { carryBend }]) => [name, carryBend]));
  assert.ok(bends.get('shopper') < 0 && bends.get('tee') === 0);
  // a rider's hands are closed on the bar, and those of who walks with nothing hang slack
  const hands = new Map(todaysCrowd({ looks: TODAY_LOOKS }).looks.map(([name, look]) => [name, look.hands.hold]));
  for (const { name, does } of TODAY_LOOKS)
    if (does.includes('cycle')) assert.ok(hands.get(name).every(Number.isFinite), `${name}'s hands are open`);
  assert.deepEqual(hands.get('tee'), ['slack', 'slack']);
  assert.throws(() => carriedToday([['anvil', 0]], 0.2));
});

test('a dog on a lead is painted the coat its instance holds packed', () => {
  const uniforms = Object.fromEntries(['uNight', 'uLampMap', 'uLampRect', 'uLampColour'].map(name => [name, { value: null }])),
    { vertexShader, fragmentShader } = ShaderLib.standard,
    shader = { uniforms: {}, vertexShader, fragmentShader };
  createStreetBeastMaterial(uniforms).onBeforeCompile(shader, null);
  assert.match(shader.vertexShader, /vCoatTint = instanceColor/, 'a packed coat taken for a colour shines');
  assert.match(shader.fragmentShader, /coatPainted\(/);
  assert.match(shader.fragmentShader, /uLampMap/);
});

test('people of several kinds keep their places in the list that moves them, each a record of the crowd', () => {
  const figures = Array.from({ length: 9 }, (_, i) => ({ ax: i })),
    crowds = [],
    addCrowd = (list, { kind }) => {
      crowds.push(kind);
      list.forEach((figure, i) => (list[i] = { ...figure, kind, isCrowds: true }));
    };
  addPeoples(addCrowd, figures, i => (i % 3 ? 'city' : 'weavers'), {});
  assert.deepEqual(crowds, ['weavers', 'city']);
  figures.forEach((figure, i) => assert.deepEqual(figure, { ax: i, kind: i % 3 ? 'city' : 'weavers', isCrowds: true }));
});

test('the half of a crowd that a slower level shows has all who have a place there, and some who walk by', () => {
  const figures = Array.from({ length: 200 }, (_, i) => ({ n: i })),
    stays = i => i >= 150, // as they are planned: who walks, and then who stays
    shown = [];
  const addCrowd = list => {
    shown.push(...list.slice(0, 100).map(({ n }) => n));
    list.forEach((figure, k) => (list[k] = { n: figure.n, isCrowds: true }));
  };
  addPeoples(addCrowd, figures, () => 'city', {}, stays);
  assert.equal(shown.filter(stays).length, 50);
  assert.ok(Math.max(...shown.filter(n => !stays(n))) < 60, 'the others in their order');
  figures.forEach((figure, i) => assert.deepEqual(figure, { n: i, isCrowds: true }));
});
