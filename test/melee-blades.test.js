// Blows and guards on whole figures: the weapons are brought together by arms that swing there, never by a jump.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createLimbEase } from '../index.js';
import { createMeleeDuels } from '../motion/fights/melee-duels.js';
import { createMeleeExchanges } from '../motion/fights/melee-exchange.js';
import { turnFighter } from '../motion/fights/melee-reach.js';
import { LOOK, people, pipeline } from './figure-stage.js';

const FRAME = 1 / 30,
  LIMBS = ['L', 'R'].flatMap(side => [
    ['arm' + side, 'fore' + side],
    ['fore' + side, 'hand' + side],
  ]),
  MOST = 1.15; // radians in a frame: a blade's own swing goes near 1

const at = joint => new THREE.Vector3().setFromMatrixPosition(joint.matrixWorld);

/** The fastest any arm of two fighters turns in a frame over an exchange of `kind`, and how near their blades come. */
function exchange(kind, items, turn) {
  const { motion, clock } = pipeline(),
    limbs = createLimbEase(),
    person = people(),
    [a, d] = items.map((item, i) => person({ ...LOOK, item }, { x: 0, z: 1.5 * i })),
    fight = createMeleeExchanges({ hash: () => turn, reachArm: motion.reachArm });
  a.built = d.built = true;
  a.yaw = a.turn = 0;
  d.yaw = d.turn = Math.PI;
  a.pose = d.pose = 'guard';
  const last = [{}, {}];
  let most = 0;
  function frame() {
    clock.t += FRAME;
    fight.updateExchanges(FRAME);
    limbs.begin(FRAME);
    [a, d].forEach((body, i) => {
      motion.travel(body, FRAME);
      motion.poseActor(body, i, FRAME, clock.t);
      limbs.posed(body);
    });
    fight.applyMeleeContactIK();
    [a, d].forEach((body, i) => {
      limbs.ease(body, FRAME);
      body.group.updateWorldMatrix(true, true);
      for (const [from, to] of LIMBS) {
        const way = at(body[to]).sub(at(body[from]));
        if (last[i][from]) most = Math.max(most, way.angleTo(last[i][from]));
        last[i][from] = way;
      }
    });
  }
  for (let i = 0; i < 30; i++) frame();
  most = 0;
  fight.startAttack(a, d, kind, 1.15);
  for (let i = 0; i < 45; i++) frame();
  return most;
}

for (const kind of ['parry', 'dodge', 'hit'])
  test(`no arm jumps in a ${kind}, whatever is in the hands`, () => {
    for (const attacker of ['sword', 'axe', 'spear', 'knife'])
      for (const defender of ['sword', 'axe', 'spear', 'knife'])
        for (const turn of [0.1, 0.4, 0.7]) {
          const most = exchange(kind, [attacker, defender], turn);
          assert.ok(most < MOST, `${attacker} on ${defender}: an arm turns ${most.toFixed(2)} rad in a frame`);
        }
  });

test('fighters who face elsewhere come round on their feet, and duellists far apart walk into measure', () => {
  const a = { x: 0, z: 0, yaw: 3, turn: 0 },
    frame = 1 / 30;
  let most = 0;
  for (let i = 0; i < 15; i++) {
    const was = a.yaw;
    turnFighter(a, 0, frame);
    most = Math.max(most, Math.abs(a.yaw - was));
  }
  assert.ok(most <= 0.3 + 1e-9, `${most} rad in a frame`);
  assert.ok(Math.abs(a.yaw) < 1e-9);
  const pair = [0, 9].map(z => ({ x: 0, z, yaw: 0, turn: 0, pose: 'guard' })),
    duels = createMeleeDuels({ startAttack: () => null, hash: () => 0.5, duelMeasure: () => 1.5 });
  duels.startDuel(pair[0], pair[1], 6, null, 'a', 1);
  let step = 0;
  for (let i = 0; i < 90; i++) {
    const { z } = pair[0];
    duels.updateDuels(frame);
    step = Math.max(step, Math.abs(pair[0].z - z));
  }
  assert.ok(step < 0.18, `${step} m in a frame`);
  assert.ok(Math.hypot(pair[1].x - pair[0].x, pair[1].z - pair[0].z) < 3);
});
