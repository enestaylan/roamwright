// A blade put away stays away while its owner flinches from a fight beside them; a blow they strike or meet brings it out.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFigureAssembler, createFigureBuilder, createFigurePose, figureActor, geometryOf } from '../index.js';
import { createMeleeReactions } from '../motion/melee-reactions.js';
import { fightFx } from '../motion/melee-state.js';

const DT = 1 / 60;
const LOOK = { garb: 'tunic', h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, hairStyle: 'short', item: 'sword' };
const { kit, buildBody } = createFigureBuilder();
const { assembleFigure } = createFigureAssembler({ material: new THREE.MeshStandardMaterial(), holds: kit.holds });
const geo = body => ({ ...body, geo: geometryOf(body.parts) });
const [far, near] = [geo(buildBody(LOOK, 7, 1)), geo(buildBody(LOOK, 7, 0))];

test('a figure that has put its blade away flinches from a blow beside it with empty hands, and a blow it meets draws the blade', () => {
  const a = figureActor(assembleFigure(LOOK, 'human', far, near), { look: LOOK, x: 0, z: 0 });
  Object.assign(a, { active: true, space: 'yard', kind: 'human', pose: 'idle' });
  const clock = { t: 0 },
    motion = createFigurePose({ clock: () => clock.t, random: () => 0.5 }),
    reactions = createMeleeReactions({ actorList: [a], getSpaceId: () => 'yard', getElapsed: () => clock.t, fightFx }),
    play = (seconds, each = () => {}) => {
      for (let s = 0; s < Math.round(seconds / DT); s++) {
        clock.t += DT;
        reactions.updateReactions(DT);
        motion.poseActor(a, 0, DT, clock.t);
        each();
      }
    };
  play(1);
  assert.ok(motion.startAct(a, 'draw'));
  play(2);
  assert.equal(a.armed, true, 'drawn, the blade is in the hand');
  assert.ok(motion.startAct(a, 'sheathe'));
  play(2);
  assert.equal(a.drawn, false);
  assert.equal(a.armed, false, 'sheathed, the blade is put away');
  // a fight two metres off: the figure shrinks from each blow, over and over, and never takes the blade back up
  const other = { y: 0 };
  let shown = 0,
    felt = 0;
  for (let blow = 0; blow < 6; blow++) {
    reactions.combatFlinch(2, 0, other, other);
    play(0.9, () => {
      felt = Math.max(felt, a.fx_.w);
      if (a.armed) shown++;
    });
  }
  assert.ok(felt > 0.5, `the flinches shape the body (${felt.toFixed(2)})`);
  assert.equal(shown, 0, 'no frame of the flinching shows the blade');
  // a blow it meets is a blade's work: the exchange marks its fight state so, and the blade comes out
  const X = fightFx(a);
  X.w = 0.8;
  X.shy = false;
  motion.poseActor(a, 0, DT, (clock.t += DT));
  assert.equal(a.armed, true, 'a blow met brings the blade out');
});
