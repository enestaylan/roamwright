import assert from 'node:assert/strict';
import test from 'node:test';
import { createMeleeReactions } from '../motion/fights/melee-reactions.js';

test('bystanders near a blow flinch away from it, one thrown down kneels and gives way by degrees, a brace holds, and a cower ends by its clock', () => {
  let elapsed = 0;
  // each one's fight state starts at rest
  const person = (x, z, pose = 'idle') => ({
    x,
    y: 0,
    z,
    yaw: 0,
    seed: 3,
    active: true,
    kind: 'human',
    space: 'field',
    pose,
    fx_: { fl: 0, w: 0, cw: 0, thrown: 0, br: 0 },
  });
  const near = person(2, 0),
    far = person(20, 0),
    elsewhere = person(1, 0),
    walking = person(1, 1, 'walk'),
    fighter = person(0, 0),
    foe = person(0.6, 0),
    thrown = person(-3, 2),
    braced = person(5, 5),
    cowering = person(4, 1, 'cower');
  elsewhere.space = 'yard';
  braced.fx_.br = 0.5;
  braced.fx_.w = 0.2;
  cowering.fx_.cw = 0.2;
  const actorList = [near, far, elsewhere, walking, fighter, foe, thrown, braced, cowering];
  const reactions = createMeleeReactions({
    actorList,
    getSpaceId: () => 'field',
    collide: () => false,
    getElapsed: () => elapsed,
    fightFx: actor => actor.fx_,
  });
  reactions.combatFlinch(0, 0, fighter, foe);
  assert.deepEqual([near.fx_.fl, near.fx_.bx, near.fx_.bz], [0.75, 1, 0], 'one standing near flinches straight away from the blow');
  for (const other of [far, elsewhere, walking, fighter, foe]) assert.equal(other.fx_.fl, 0, 'nobody else does');

  const frames = count => {
    for (let frame = 0; frame < count; frame++) {
      elapsed += 0.05;
      reactions.updateReactions(0.05);
    }
  };
  frames(1);
  assert.ok(near.fx_.w > 0 && near.fx_.w < 0.1, `the hands gather speed: ${near.fx_.w} of the flinch after a twentieth of a second`);
  frames(4);
  assert.ok(near.x > 2, 'the flinch steps its bystander back');
  assert.ok(near.fx_.w > 0.5 && near.fx_.w < 1 && near.fx_.fl < 0.75, 'eased in, and on its way out');
  assert.equal(cowering.pose, 'idle', 'a cower ends when its clock runs down');
  assert.ok(braced.fx_.w > 0.6 && braced.fx_.br < 0.5, 'a brace takes its weight and lasts as long as it is held');

  reactions.throwDown(thrown);
  assert.deepEqual(
    [thrown.pose, thrown.fx_.down, thrown.fx_.thrown],
    ['kneel', true, 0.55],
    'thrown down: on their knees, a moment from giving way',
  );
  frames(12);
  assert.ok(Number.isFinite(thrown.z), 'the collapse staggers where its seed sends it');
  assert.ok(thrown.fx_.thrown <= 0 && thrown.fx_.lw === 1, 'and ends');
  assert.ok(
    ['ra', 'la', 'foreR', 'nod', 'lean', 'tw', 'sink', 'w'].every(key => Number.isFinite(thrown.fx_[key])),
    'with every part of the body placed',
  );
});
