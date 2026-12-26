// Someone who flinches from a blow beside them sets out from the pose they stood in: the hands gather speed and never start in one frame.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFigureAssembler, createFigureBuilder, createFigurePose, figureActor, geometryOf } from '../index.js';
import { createMeleeReactions } from '../motion/fights/melee-reactions.js';
import { fightFx } from '../motion/fights/melee-state.js';
import { createShields } from '../rendering/people/figure-shield.js';

const DT = 1 / 60,
  MOST = 1.3; // metres a second a hand may gain from one frame to the next: a flinch at its quickest, and nothing thrown away at its start
const LOOK = {
  ...{ garb: 'tunic', h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, hairStyle: 'short' },
  ...{ item: 'scimitars', shield: 'round' },
};
const { buildBody } = createFigureBuilder();
const { strapShield } = createShields({ material: () => new THREE.MeshStandardMaterial(), radius: 0.36 });
const { assembleFigure } = createFigureAssembler({ material: new THREE.MeshStandardMaterial() });
const geo = body => ({ ...body, geo: geometryOf(body.parts) });
const [far, near] = [geo(buildBody(LOOK, 7, 1)), geo(buildBody(LOOK, 7, 0))];

// Metres a second either hand gains at most from one frame to the next, through two flinches one after the other.
function mostGained(pose, lookAt, shield) {
  const a = figureActor(assembleFigure(LOOK, 'human', far, near), { look: LOOK, x: 0, z: 0 });
  Object.assign(a, { active: true, space: 'yard', kind: 'human', pose, lookAt, inScene: true });
  if (shield) strapShield(a);
  const clock = { t: 0 },
    motion = createFigurePose({ clock: () => clock.t, random: () => 0.5 }),
    reactions = createMeleeReactions({ actorList: [a], getSpaceId: () => 'yard', getElapsed: () => clock.t, fightFx }),
    hands = [a.handL, a.handR].map(bone => ({ bone, at: new THREE.Vector3(), was: new THREE.Vector3(), pace: 0 }));
  let gained = 0;
  const play = seconds => {
    for (let s = 0; s < Math.round(seconds / DT); s++) {
      clock.t += DT;
      reactions.updateReactions(DT);
      motion.poseActor(a, 0, DT, clock.t);
      a.group.updateMatrixWorld(true);
      for (const hand of hands) {
        a.group.worldToLocal(hand.bone.getWorldPosition(hand.at));
        const now = hand.at.distanceTo(hand.was) / DT;
        gained = Math.max(gained, now - hand.pace);
        hand.pace = now;
        hand.was.copy(hand.at);
      }
    }
  };
  play(4);
  gained = 0;
  const other = { y: 0 };
  for (const x of [2, -2]) {
    reactions.combatFlinch(x, 0, other, other);
    play(1.6);
  }
  return gained;
}

for (const shield of [false, true])
  for (const [pose, lookAt] of [
    ['idle', null],
    ['idle', { x: 3, y: 1.6, z: 1 }],
    ['talk', { x: -3, y: 1.6, z: 1 }],
    ['point', null],
  ])
    test(`${pose}${lookAt ? ', looking aside' : ''}${shield ? ', a shield on the arm' : ''}: a flinch grows out of the pose, and goes back into it`, () => {
      const gained = mostGained(pose, lookAt, shield);
      assert.ok(gained < MOST, `a hand gains ${gained.toFixed(2)} m/s in one frame`);
    });
