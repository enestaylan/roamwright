import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createHash } from '../math/numbers/random.js';
import {
  DEFAULT_CUTS,
  DEFAULT_DODGE_STEP,
  MELEE_MEET,
  MELEE_THRU,
  deathOf,
  dodgeBody,
  dodgeOf,
  parryBody,
  pickCut,
  swingBody,
  swingRow,
  woundBody,
  woundDrive,
} from '../motion/fights/melee-cuts.js';
import { TOOLS } from '../geometry/props/tool-kinds.js';
import { Leap } from '../motion/people/figure-leap.js';
import { duelMeasure, horseGap, strikeReach, strikesHeavily } from '../motion/fights/melee-reach.js';
import { addBattleWear, createSceneCombat, resetBattleWear } from '../motion/fights/melee-combat.js';
import { fightFx } from '../motion/fights/melee-state.js';
import { createBladeTrailPool } from '../rendering/effects/blade-trails.js';

const hash = createHash(42);

function makeFighter(id, x, z, item = 'sword', extra = {}) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  const chest = new THREE.Object3D();
  const armR = new THREE.Object3D();
  const foreR = new THREE.Object3D();
  const handR = new THREE.Object3D();
  const itemR = new THREE.Object3D();
  group.add(chest);
  chest.add(armR);
  armR.add(foreR);
  foreR.add(handR);
  handR.add(itemR);
  const armL = new THREE.Object3D();
  const foreL = new THREE.Object3D();
  const handL = new THREE.Object3D();
  chest.add(armL);
  armL.add(foreL);
  foreL.add(handL);
  group.updateMatrixWorld(true);
  return {
    id,
    kind: 'human',
    x,
    y: 0,
    z,
    yaw: 0,
    turn: NaN,
    speed: 0,
    height: 1.8,
    active: true,
    inScene: true,
    built: true,
    space: 'world',
    pose: 'idle',
    seed: 0.3,
    mount: null,
    hold: TOOLS[item].hold,
    move: null,
    wear: new THREE.Vector4(),
    cur: new Float32Array(32),
    def: { look: { item } },
    group,
    chest,
    armR,
    foreR,
    handR,
    itemR,
    armL,
    foreL,
    handL,
    ...extra,
  };
}

test('melee cuts pick valid styles and populate strike, parry, dodge and wound channels', () => {
  const fighter = makeFighter('a', 0, 0, 'spear');
  const cut = pickCut(fighter, 2, hash);
  assert.ok(DEFAULT_CUTS[cut]);
  assert.ok(['lunge', 'low', 'butt'].includes(cut));

  const X = fightFx(fighter);
  swingBody(X, cut, MELEE_MEET, false, false, false);
  assert.ok(X.w > 0.5 && X.lw === 1);
  parryBody(X, 'diagonal', 0.5, 0.8, false, true);
  assert.equal(X.cover, 1);
  dodgeBody(X, 'flat', 0.5, 1, false);
  assert.equal(dodgeOf('flat'), 'duck');
  assert.ok(DEFAULT_DODGE_STEP.duck[1] > 0 && X.sink < -0.2);
  woundBody(X, 'overhead', MELEE_MEET + 0.08, 1);
  assert.equal(X.cover, -1);
  assert.equal(deathOf('overhead')[0], false);
  assert.ok(woundDrive('overhead')[9] > 0);
});

test('every cut reaches its own follow-through row at the through phase', () => {
  for (const [name, cut] of Object.entries(DEFAULT_CUTS))
    assert.deepEqual(swingRow(name, MELEE_THRU, false, false).slice(0, cut.thru.length), cut.thru, name);
});

test('a grounded fighter buckles immediately after a head blow and pauses after a body blow', () => {
  for (const [cut, firstPose] of [
    ['overhead', 'dead'],
    ['thrust', 'kneel'],
  ]) {
    const attacker = makeFighter('a', 0, 0, 'sword', { hold: { ...TOOLS.sword.hold, cuts: [cut] } });
    const defender = makeFighter('b', 1.1, 0);
    const combat = createSceneCombat({
      actors: { a: attacker, b: defender },
      actorList: [attacker, defender],
      getElapsed: () => 0,
      hash,
    });
    const strike = combat.startAttack(attacker, defender, 'kill');
    for (let frame = 0; frame < 60 && !strike.hit; frame++) combat.updateCombat(1 / 60);
    assert.ok(strike.hit);
    assert.equal(defender.pose, firstPose);
    for (let frame = 0; frame < 60; frame++) combat.updateCombat(1 / 60);
    assert.equal(defender.pose, 'dead');
    assert.equal(defender.fx_.landing, true);
    combat.dispose();
  }
});

test('combat coordinator runs duels, exchanges, wear, reactions, trails and fallen mounts', () => {
  const scene = new THREE.Scene();
  const a = makeFighter('a', 0, 0, 'sword');
  const b = makeFighter('b', 1.7, 0, 'spear');
  const bystander = makeFighter('c', 2.8, 1.2, 'sword');
  const actors = { a, b, c: bystander };
  const actorList = [a, b, bystander];
  const parries = [];
  const hits = [];
  const impulses = [];
  let elapsed = 0;

  assert.ok(strikeReach(b, a, 'parry') > strikeReach(a, b, 'parry'));
  assert.ok(duelMeasure(a, b) > 1.2);
  assert.equal(horseGap(a, b), 0);
  // two great bodies meet breast to breast; one of them comes as near a person as ever
  const beast = front => ({ ...a, front, group: { scale: { y: 1.2 } } });
  assert.ok(Math.abs(strikeReach(beast(3), beast(2), 'hit') - 6) < 1e-9);
  assert.equal(strikeReach(beast(3), b, 'hit'), strikeReach(beast(undefined), b, 'hit'));

  const mgr = createSceneCombat({
    trails: createBladeTrailPool({ scene }),
    actors,
    actorList,
    getElapsed: () => elapsed,
    hash,
    onImpulse: imp => impulses.push(imp.strength),
    onParry: (mx, my, mz) => parries.push([mx, my, mz]),
    onHit: () => hits.push(true),
  });

  mgr.startDuel(a, b, 3.0, 'kill', 'a', 9);
  for (let i = 0; i < 80; i++) {
    elapsed += 0.05;
    mgr.updateCombat(0.05);
    mgr.applyMeleeContactIK();
  }
  assert.ok(parries.length + hits.length > 0, 'duel should resolve impacts');
  assert.ok(b.pose === 'dead' || b.pose === 'kneel', 'killing duel finisher drops defender');
  assert.ok(a.wear.x > 0 && b.wear.z > 0, 'battle wear accumulates');

  mgr.sceneImpulse(0, 1, 0, 0.5);
  assert.deepEqual(impulses, [0.5]);

  addBattleWear(a, 0.2, 0.2, 0.2, 0.2);
  resetBattleWear(a);
  assert.deepEqual(a.wear.toArray(), [0, 0, 0, 0]);

  const pool = createBladeTrailPool({ scene, capacity: 2 });
  const t = pool.acquire();
  t.life = 0.22;
  t.mesh.visible = true;
  pool.push(t, new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 2, 0));
  pool.update(0.05);
  assert.ok(t.col[5] > 0);
  pool.dispose();
  mgr.dispose();
});

test('each scene begins the same cuts, whatever fight was played before it', () => {
  const a = makeFighter('a', 0, 0),
    b = makeFighter('b', 1, 0);
  const combat = createSceneCombat({ actors: { a, b }, actorList: [a, b], getElapsed: () => 0, hash });
  const swing = () => combat.startAttack(a, b).cut;
  const played = Array.from({ length: 7 }, swing);
  for (let n = 0; n < 2; n++) {
    if (n) swing();
    combat.clearCombat();
    assert.deepEqual(Array.from({ length: 7 }, swing), played);
  }
  combat.dispose();
});

test('a beast sent at its prey while it still leaps down stands afterwards where it lands, not at the height it was at', () => {
  const dog = makeFighter('dog', 0, 0, undefined, { kind: 'dog', y: 1.2, fixY: 1.2 }),
    prey = makeFighter('prey', 0, 1.5),
    leap = new Leap(dog);
  leap.begin({ to: [0, 0.6], y: 0.4, ground: () => 0.4, outcome: 'guard' });
  dog.falls = leap;
  const combat = createSceneCombat({ actors: { dog, prey }, actorList: [dog, prey], getElapsed: () => 0, hash });
  combat.startAttack(dog, prey, 'hit');
  combat.clearCombat();
  assert.equal(dog.fixY, 0.4);
  combat.dispose();
});

test('how a weapon of your own is fought with stands in its row: how far, in which cuts, how hard', () => {
  const whip = { hold: { reach: 2.2, cuts: ['flat', 'low'] } },
    club = { hold: { reach: 0.7, cuts: strike => (strike % 3 ? 'diagonal' : 'overhead'), heavy: true } },
    picks = who => Array.from({ length: 6 }, (_, i) => pickCut(who, i, hash));
  assert.deepEqual([...new Set(picks(whip))].sort(), ['flat', 'low']);
  assert.deepEqual(picks(club), ['overhead', 'diagonal', 'diagonal', 'overhead', 'diagonal', 'diagonal']);
  assert.deepEqual([whip, club, { hold: TOOLS.sword.hold }, {}].map(strikesHeavily), [true, true, false, false]);
  const [a, b] = [makeFighter('a', 0, 0, 'sword', whip), makeFighter('b', 1, 0)];
  assert.ok(strikeReach(a, b) - strikeReach(b, a) > 0.7);
});
