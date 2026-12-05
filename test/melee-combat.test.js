import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createHash } from '../math/random.js';
import {
  DEFAULT_CUTS,
  DEFAULT_CUT_STYLES,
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
} from '../motion/melee-cuts.js';
import { DEFAULT_WEAPON_LENGTHS, duelMeasure, horseGap, strikeReach } from '../motion/melee-reach.js';
import { addBattleWear, createSceneCombat, resetBattleWear } from '../motion/melee-combat.js';
import { fightFx } from '../motion/melee-state.js';
import { fellMount, raiseFallenMount, updateFallenMount } from '../motion/fallen-mount.js';
import { createBladeTrailPool } from '../rendering/blade-trails.js';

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
    hold: null,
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
  const cut = pickCut(fighter, 2, hash, DEFAULT_CUT_STYLES);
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
    const attacker = makeFighter('a', 0, 0);
    const defender = makeFighter('b', 1.1, 0);
    const combat = createSceneCombat({
      actors: { a: attacker, b: defender },
      actorList: [attacker, defender],
      getElapsed: () => 0,
      hash,
      cutStyles: { sword: [cut] },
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

  assert.ok(strikeReach(b, a, 'parry', DEFAULT_WEAPON_LENGTHS) > strikeReach(a, b, 'parry', DEFAULT_WEAPON_LENGTHS));
  assert.ok(duelMeasure(a, b) > 1.2);
  assert.equal(horseGap(a, b), 0);

  const mgr = createSceneCombat({
    scene,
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

  const horseMesh = new THREE.Group();
  const horseH = { mesh: horseMesh, down: 0 };
  const fx = fightFx(b);
  fellMount(fx, { H: horseH }, 1);
  for (let i = 0; i < 20; i++) updateFallenMount(b, fx, 0.06);
  assert.equal(horseH.down, 1);
  assert.ok(Math.abs(horseMesh.quaternion.z) > 0.2);
  raiseFallenMount(fx);
  assert.equal(horseH.down, 0);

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
