import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from '../math/numbers/random.js';
import { createSceneCombat } from '../motion/fights/melee-combat.js';
import { fightFx } from '../motion/fights/melee-state.js';
import { DT, LOOK, people, pipeline, play, stage, world } from './figure-stage.js';

const person = people();

/** The furthest a bone of one who is struck goes in a frame, metres: of one who has just flinched, if `flinched`. */
function furthest(kind, seed, striker = 'human', { bone = 'pelvis', flinched = false } = {}) {
  const { clock, motion } = pipeline(),
    fighter = (id, at) =>
      Object.assign(person({ ...LOOK, item: 'sword' }, at), { id, kind: 'human', active: true, inScene: true, space: 'here' }),
    a = fighter('a', { x: 0, z: 0 }),
    b = fighter('b', { x: 0, z: 1.5, yaw: Math.PI });
  a.kind = striker;
  const combat = createSceneCombat({
      scene: stage,
      actors: { a, b },
      actorList: [a, b],
      getSpaceId: () => 'here',
      getElapsed: () => clock.t,
      hash: createHash(seed),
      reachArm: motion.reachArm,
      fall: motion.fall,
    }),
    cast = striker === 'human' ? [a, b] : [b];
  play(motion, cast, 1, clock);
  if (flinched) {
    Object.assign(fightFx(b), { fl: 0.75, bx: 1, bz: 0 });
    for (let i = 0; i * DT < 0.35; i++) {
      combat.updateCombat(DT);
      play(motion, cast, DT, clock, DT);
    }
  }
  combat.startAttack(a, b, kind);
  let was = world(b[bone]),
    most = 0;
  for (let i = 0; i < 150; i++) {
    combat.updateCombat(DT);
    play(motion, cast, DT, clock, DT, () => combat.applyMeleeContactIK(DT));
    const now = world(b[bone]);
    most = Math.max(most, now.distanceTo(was));
    was = now;
  }
  return most;
}

test('the body of one who parries or is hit goes with the blow, and is not somewhere else a frame later', () => {
  for (const kind of ['parry', 'hit'])
    for (const seed of [1, 2, 3])
      for (const striker of kind === 'hit' ? ['human', 'beast'] : ['human']) {
        const most = furthest(kind, seed, striker);
        assert.ok(most < 0.12, `${kind} by a ${striker}: ${most.toFixed(2)} m in a frame`);
      }
});

test('who is killed with the arms up falls with the arms from there', () => {
  for (const seed of [1, 2, 3]) {
    const most = furthest('kill', seed, 'beast', { bone: 'handL', flinched: true });
    assert.ok(most < 0.32, `${most.toFixed(2)} m in a frame`);
  }
});
