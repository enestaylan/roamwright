// Someone who flinches from a blow beside them sets out from the pose they stood in: the hands gather speed and never start in one frame.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFigureAssembler, createFigureBuilder, createFigurePose, figureActor, geometryOf } from '../index.js';
import { createMeleeReactions } from '../motion/fights/melee-reactions.js';
import { fightFx } from '../motion/fights/melee-state.js';

const DT = 1 / 60,
  MOST = 1.3; // metres a second a hand may gain from one frame to the next: a flinch at its quickest, and nothing thrown away at its start
const LOOK = {
  ...{ garb: 'tunic', h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, hairStyle: 'short' },
  ...{ item: 'scimitars', shield: 'round' },
};
const { buildBody } = createFigureBuilder();
const { assembleFigure } = createFigureAssembler({ material: new THREE.MeshStandardMaterial() });
const geo = body => ({ ...body, geo: geometryOf(body.parts) });
const [far, near] = [geo(buildBody(LOOK, 7, 1)), geo(buildBody(LOOK, 7, 0))];

for (const [pose, lookAt] of [
  ['idle', null],
  ['idle', { x: 3, y: 1.6, z: 1 }],
  ['talk', { x: -3, y: 1.6, z: 1 }],
  ['point', null],
])
  test(`${pose}${lookAt ? ', looking aside' : ''}: a flinch grows out of the pose, and goes back into it`, () => {
    const a = figureActor(assembleFigure(LOOK, 'human', far, near), { look: LOOK, x: 0, z: 0 });
    Object.assign(a, { active: true, space: 'yard', kind: 'human', pose, lookAt, inScene: true });
    const clock = { t: 0 },
      motion = createFigurePose({ clock: () => clock.t, random: () => 0.5 }),
      reactions = createMeleeReactions({ actorList: [a], getSpaceId: () => 'yard', getElapsed: () => clock.t, fightFx }),
      hand = new THREE.Vector3(),
      was = new THREE.Vector3();
    let pace = 0,
      gained = 0;
    const play = seconds => {
      gained = 0;
      for (let s = 0; s < Math.round(seconds / DT); s++) {
        clock.t += DT;
        reactions.updateReactions(DT);
        motion.poseActor(a, 0, DT, clock.t);
        a.group.updateMatrixWorld(true);
        a.handR.getWorldPosition(hand);
        a.group.worldToLocal(hand);
        const now = hand.distanceTo(was) / DT;
        if (s > 0) gained = Math.max(gained, now - pace);
        pace = now;
        was.copy(hand);
      }
    };
    play(4);
    const other = { y: 0 };
    reactions.combatFlinch(2, 0, other, other);
    play(1.2);
    assert.ok(gained < MOST, `the hand gains ${gained.toFixed(2)} m/s in one frame`);
  });
