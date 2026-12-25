import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { LOOK, DT, people, pipeline, play } from './figure-stage.js';
import { createSceneProps } from '../rendering/films/scene-props.js';
import { createPropStances } from '../rendering/camera/shot-sight-props.js';
import { createPropForecast } from '../motion/films/prop-forecast.js';
import { ACT_PARTS, momentParts } from '../motion/people/figure-act-moments.js';
import { startAct } from '../motion/people/figure-acts.js';
import { SWAY_PARTS, keepSway, swayAt } from '../motion/films/sway-forecast.js';
import { poseShapeAt } from '../motion/people/pose-shapes.js';
import { setFigurePose } from '../motion/bodies/figure-support.js';

const ORIGIN = { x: 0, y: 0, z: 0 },
  heightAt = (h, _x, _z, y) => y + h;

/** A figure in a pose with the real props of a scene about it, and the same foretold. */
function stageOf({ pose = 'idle', look = LOOK, made = {} } = {}) {
  const { clock, motion } = pipeline(),
    a = people()(look, { x: 1, z: 2, yaw: 0.7 }),
    object = new THREE.Group(),
    props = createSceneProps({
      makers: { thing: () => object },
      closeHand: motion.closeHand,
      openHand: motion.openHand,
      inHand: motion.inHand,
      reachArm: motion.reachArm,
    });
  Object.assign(object.userData, made);
  setFigurePose(a, pose);
  const cast = {
      a: {
        id: 'a',
        kind: 'human',
        active: true,
        x: 1,
        y: 0,
        z: 2,
        yaw: 0.7,
        size: 1,
        height: 1.75,
        pose,
        item: look.item ?? null,
        couched: !!a.hold?.couched,
      },
    },
    legs = createPropForecast(heightAt),
    stance = createPropStances({
      legsOf: legs.legsOf,
      bodyAt: id => ({ who: cast[id], shape: { ...poseShapeAt(cast[id], pose), stand: [1, 0, 2] } }),
      ground: () => 0,
      makes: { thing: object.userData },
    });
  return {
    a,
    cast,
    object,
    props,
    tell: step => legs.tell(step, ORIGIN, cast),
    foretold: t => stance('thing', t),
    go(seconds) {
      for (let s = 0; s < Math.round(seconds / DT); s++) {
        play(motion, [a], DT, clock);
        a.group.updateWorldMatrix(true, true);
        props.update(DT);
      }
    },
  };
}

/** How far a foretold thing is from the real one, metres, and how far it is turned from it, radians. */
const offOf = (told, { position, quaternion }) => [told.at.distanceTo(position), told.turn.angleTo(quaternion)];

test('what is held is foretold in the hand, turned as the hand turns it', () => {
  for (const [pose, made] of [
    ['idle', {}],
    ['kneel', {}],
    ['guard', { blade: true }],
    ['sit', { blade: true }],
    ['carry', { twoHanded: true, carryOffset: [0, 0.17, -0.14] }],
  ]) {
    const { a, object, props, tell, foretold, go } = stageOf({ pose, made });
    props.inHand('thing', a);
    tell([0, 'prop', 'thing', 'hand', 'a']);
    go(3);
    const [apart, turned] = offOf(foretold(3), object);
    assert.ok(apart < 0.12, `${pose}: ${apart.toFixed(2)} m off`);
    assert.ok(turned < 0.4, `${pose}: turned ${turned.toFixed(2)} from it`);
  }
});

test('a lance in the place of its bearer’s own spear stands upright beside them', () => {
  const { a, object, props, tell, foretold, go } = stageOf({ look: { ...LOOK, item: 'spear' }, made: { blade: true, replaces: 'spear' } });
  props.inHand('thing', a);
  tell([0, 'prop', 'thing', 'hand', 'a']);
  go(3);
  const [apart, turned] = offOf(foretold(3), object);
  assert.ok(apart < 0.12 && turned < 0.3, `${apart.toFixed(2)} m off, turned ${turned.toFixed(2)}`);
  assert.ok(new THREE.Vector3(0, 0, 1).applyQuaternion(foretold(3).turn).y > 0.95);
});

test('a pack on the back leans with the trunk', () => {
  for (const pose of ['idle', 'kneel', 'crouch']) {
    const { a, object, props, tell, foretold, go } = stageOf({ pose, made: { wearOffset: [0, 0.1, -0.24] } });
    props.wear('thing', a, 'chest');
    tell([0, 'prop', 'thing', 'wear', 'a', 'chest']);
    go(3);
    const [apart, turned] = offOf(foretold(3), object);
    assert.ok(apart < 0.16 && turned < 0.3, `${pose}: ${apart.toFixed(2)} m off, turned ${turned.toFixed(2)}`);
  }
});

test('what is thrown flies from the hand, and what is laid down lies as it is turned once the hand is there', () => {
  const { a, object, props, tell, foretold, go } = stageOf();
  props.inHand('thing', a);
  tell([0, 'prop', 'thing', 'hand', 'a']);
  go(2);
  props.throwProp('thing', 4, 0.5, 6, 0.8);
  tell([2, 'prop', 'thing', 'throw', [4, 0.5, 6], 0.8]);
  go(0.4);
  assert.ok(offOf(foretold(2.4), object)[0] < 0.15, 'on its way');
  go(1.6);
  assert.ok(
    offOf(foretold(4), object).every(off => off < 0.05),
    'where it came down',
  );

  props.inHand('thing', a);
  tell([4, 'prop', 'thing', 'hand', 'a']);
  props.lay('thing', 2, 0.1, 3, 1.2, 1);
  tell([4, 'prop', 'thing', 'lay', 2, 0.1, 3, 1.2, 1]);
  assert.ok(foretold(4.4).at.y > 0.6, 'still in the hand');
  go(1);
  assert.ok(
    offOf(foretold(5), object).every(off => off < 1e-6),
    'laid down',
  );
});

test('a prop that was let go stays, one that is hidden is gone, and one no step has touched is not known', () => {
  const { tell, foretold } = stageOf();
  tell([1, 'prop', 'thing', 'hand', 'a']);
  assert.equal(foretold(0.5), undefined);
  tell([2, 'prop', 'thing', 'leave']);
  assert.deepEqual(foretold(9), foretold(2));
  tell([10, 'prop', 'thing', 'hide']);
  assert.equal(foretold(11), null);
});

test('a cup goes to the mouth with the hand that drinks, and a thing that is given out to the other', () => {
  const parts = new Float32Array(ACT_PARTS),
    kept = new Float32Array(SWAY_PARTS);
  for (const act of ['drink', 'give', 'raise']) {
    const { a, cast, object, props, tell, foretold, go } = stageOf();
    props.inHand('thing', a);
    tell([0, 'prop', 'thing', 'hand', 'a']);
    go(2);
    startAct(a, act);
    go(a.act.A.seconds * 0.5);
    momentParts(parts, a.act.A, a.act.t / a.act.A.seconds);
    keepSway(parts, null, kept);
    cast.a.sway = null;
    assert.ok(offOf(foretold(3), object)[0] > 0.4, `${act}: far from where the pose has the hand`);
    cast.a.sway = swayAt(kept, 0, 0, 0);
    const [apart] = offOf(foretold(3), object);
    assert.ok(apart < 0.15, `${act}: ${apart.toFixed(2)} m off`);
  }
});
