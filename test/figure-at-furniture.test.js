// People at a table: their arms lie on it or stay clear of it, whatever its height, the seat's and their own size; the trunk
// stands off its edge; nothing jumps on the way in or out; and an act goes over it.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createSceneProps, furnitureTop, offTop } from '../index.js';
import { cupTaken } from '../motion/people/cup-in-hand.js';
import { DT, LOOK, people, pipeline, play, world } from './figure-stage.js';

const person = people(),
  THICK = { fore: 0.03, hand: 0.02, tips: 0.004 },
  _off = {};
// Repeatable draws, so that a failure can be made again.
const draws = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const tips = hand => (hand.updateWorldMatrix(true, false), new THREE.Vector3(0, -0.15, 0).applyMatrix4(hand.matrixWorld));

/** How deep an arm is in a top, metres: along the forearm and the hand. */
function depth(a, top) {
  let most = 0;
  for (const side of ['L', 'R']) {
    const elbow = world(a[`fore${side}`]),
      wrist = world(a[`hand${side}`]),
      end = tips(a[`hand${side}`]);
    for (let i = 0; i <= 12; i++) {
      const onHand = i > 8,
        at = onHand ? wrist.clone().lerp(end, (i - 8) / 4) : elbow.clone().lerp(wrist, i / 8),
        thick = a.group.scale.y * (onHand ? (i === 12 ? THICK.tips : THICK.hand) : THICK.fore);
      if (offTop(top, at.x, at.z, _off).far > 0) continue;
      most = Math.max(most, Math.min(top.top + thick - at.y, at.y + thick - top.under, thick - _off.far));
    }
  }
  return most;
}
const trunkOff = (a, top) => {
  const at = world(a.pelvis);
  return offTop(top, at.x, at.z, _off).far / a.group.scale.y;
};

function sitter({ h = 1, seat = 0.46, high = 0.76, edge = 0.34, seed = 0.5, pose = 'sit' }) {
  const top = furnitureTop({ x: 0, z: edge + 0.5, hx: 1, hz: 0.5, top: high, under: high - 0.15 }),
    { clock, motion } = pipeline({ tops: () => [top] }),
    a = person({ ...LOOK, h, ...(h < 0.8 ? { child: 1, age: 0 } : {}) }, { x: 0, z: 0, seed });
  a.pose = pose;
  a.seat = { y: seat, table: 0 };
  return { a, top, clock, motion };
}

test('whoever sits at a table is nowhere in it, and has the forearms on it where they can', () => {
  const draw = draws(4211);
  let lay = 0;
  for (let n = 0; n < 12; n++) {
    const h = 0.62 + 0.45 * draw(),
      at = { h, seat: 0.42 + 0.1 * draw(), high: 0.6 + 0.35 * draw(), edge: (0.2 + 0.35 * draw()) * h, seed: draw() },
      { a, top, clock, motion } = sitter(at);
    play(motion, [a], 3, clock);
    assert.ok(depth(a, top) < 0.01, `${JSON.stringify(at)}: ${depth(a, top).toFixed(3)} m into the wood`);
    if (!a.near.lies) continue;
    lay++;
    const wrists = ['L', 'R'].map(side => world(a[`hand${side}`])).filter(p => offTop(top, p.x, p.z, _off).far < 0);
    assert.ok(wrists.length > 0, `${JSON.stringify(at)}: a hand on the table`);
    for (const p of wrists) assert.ok(p.y - top.top < 0.08, `${JSON.stringify(at)}: it lies on it (${(p.y - top.top).toFixed(3)} m over)`);
  }
  assert.ok(lay > 2, `${lay} of 12 have their arms on it`);
});

test('at a table that stands as high as the shoulders a child keeps the hands in the lap', () => {
  const { a, top, clock, motion } = sitter({ h: 0.68, high: 0.86 });
  play(motion, [a], 3, clock);
  assert.ok(!a.near.lies);
  for (const side of ['L', 'R']) assert.ok(world(a[`hand${side}`]).y < top.under, 'under the top');
  assert.ok(depth(a, top) < 0.01);
});

test('a seat too near the edge is sat on further back, and a person on their feet stands off it', () => {
  const near = sitter({ edge: 0.08 });
  play(near.motion, [near.a], 2, near.clock);
  assert.ok(trunkOff(near.a, near.top) > 0.12);
  const stands = sitter({ edge: 0.02, pose: 'idle' });
  stands.a.seat = null;
  play(stands.motion, [stands.a], 2, stands.clock);
  assert.ok(trunkOff(stands.a, stands.top) > 0.12);
});

// Plays a body frame by frame: how deep its arms go into the top from a frame on, and how far a hand goes in a frame at the most.
function watch({ a, top, clock, motion }, frames, change, from = 0) {
  let deep = 0,
    quick = 0,
    was = null;
  for (let f = 0; f < frames; f++) {
    change?.(f);
    play(motion, [a], 1 / 60, clock);
    if (f >= from) deep = Math.max(deep, depth(a, top));
    const now = ['handL', 'handR'].map(k => world(a[k]));
    if (was) quick = Math.max(quick, ...now.map((p, i) => p.distanceTo(was[i])));
    was = now;
  }
  return { deep, quick };
}

test('a gesture, a grab and one pulled over the edge go over the top, no more suddenly than with no table there', () => {
  // (a child's elbows that hang under the edge are over it a tenth of a second later, a third at a table breast-high)
  for (const [name, h, high, from] of [
    ['seize', 1.05, 0.76, 0],
    ['seized', 0.68, 0.76, 6],
    ['seized', 0.68, 0.86, 20],
    ['point', 1, 0.95, 0],
  ]) {
    const played = edge => {
      const body = sitter({ h, high, edge, pose: 'idle' });
      body.a.seat = null;
      play(body.motion, [body.a], 1, body.clock);
      if (name === 'point') body.a.pose = 'point';
      else body.motion.startAct(body.a, name);
      return watch(body, 240, null, from);
    };
    const { deep, quick } = played(0.14 * h),
      free = played(20).quick;
    assert.ok(deep < 0.02, `${name} at ${high} m: ${deep.toFixed(3)} m into the wood`);
    assert.ok(
      quick < free + 0.05,
      `${name} at ${high} m: a hand goes ${quick.toFixed(3)} m in a frame, ${free.toFixed(3)} without a table`,
    );
  }
});

test('whatever the table, an arm that an act sends over it is not in it for longer than a glance', () => {
  // (fifteen in all, by seed: none is deep in the wood for a tenth of a second, whichever way its arm goes over)
  const draw = draws(5113);
  for (const name of ['seized', 'seize', 'give', 'reachDown', 'take'])
    for (let n = 0; n < 3; n++) {
      const h = 0.66 + 0.4 * draw(),
        at = { h, high: 0.62 + 0.16 * h * draw(), edge: (0.13 + 0.12 * draw()) * h, seed: draw(), pose: 'idle' },
        { a, top, clock, motion } = sitter(at);
      a.seat = null;
      play(motion, [a], 1, clock);
      motion.startAct(a, name);
      let frames = 0;
      for (let f = 0; f < 240; f++) {
        play(motion, [a], DT, clock);
        frames = depth(a, top) > 0.015 ? frames + 1 : 0;
        assert.ok(frames * DT < 0.1, `${name} ${JSON.stringify(at)}: in the wood until frame ${f}`);
      }
    }
});

test('one who holds a thing in a hand is kept clear as anybody is', () => {
  const { a, top, clock, motion } = sitter({ high: 0.78, edge: 0.14, pose: 'idle' });
  a.seat = null;
  a.carryingProp = true;
  play(motion, [a], 1, clock);
  motion.startAct(a, 'seize');
  assert.ok(watch({ a, top, clock, motion }, 60).deep < 0.02);
});

test('a hand that takes a cup off a table, drinks and sets it down again goes over the edge, and meets the cup', () => {
  const draw = draws(2417);
  for (let n = 0; n < 8; n++) {
    const h = 0.92 + 0.15 * draw(),
      at = { h, high: 0.74 + 0.05 * draw(), edge: 0.18 + 0.2 * draw(), seed: draw(), pose: n % 2 ? 'sittalk' : 'sit' },
      { a, top, clock, motion } = sitter(at),
      { closeHand, inHand, openHand, reachArm } = motion,
      props = createSceneProps({ makers: { cup: () => new THREE.Group() }, closeHand, inHand, openHand, reachArm }),
      cup = new THREE.Vector3(0.24 - 0.4 * draw(), top.top + 0.06, at.edge + 0.1 + 0.12 * draw());
    let frames = 0,
      nearest = 1;
    const go = seconds => {
      for (let f = 0; f < seconds * 60; f++) {
        play(motion, [a], DT, clock, DT, props.guideHands);
        props.update(DT);
        frames = depth(a, top) > 0.015 ? frames + 1 : 0;
        assert.ok(frames * DT < 0.1, `${JSON.stringify(at)}: ${depth(a, top).toFixed(3)} m in the wood`);
        nearest = Math.min(nearest, inHand(a, 0.03, new THREE.Vector3()).distanceTo(cup));
      }
    };
    play(motion, [a], 1, clock);
    props.show('cup', cup.x, cup.y, cup.z);
    props.inHand('cup', a, 1, 0.8);
    go(0.9);
    motion.startAct(a, 'drink');
    go(2.4);
    assert.ok(nearest < 0.05, `the hand comes to the cup (${nearest.toFixed(3)} m)`);
    props.lay('cup', cup.x, cup.y, cup.z, 0, 0.8);
    go(1.6);
  }
});

test('a table that is put before somebody who sits still is seen by them, and is gone for them once it is hidden', () => {
  const host = { visible: false },
    top = furnitureTop({ x: 0, z: 0.84, hx: 1, hz: 0.5, top: 0.76, under: 0.61, host }),
    { clock, motion } = pipeline({ tops: () => [top] }),
    a = person(LOOK, { x: 0, z: 0, seed: 0.5 });
  a.pose = 'sit';
  a.seat = { y: 0.46, table: 0 };
  play(motion, [a], 2, clock);
  assert.ok(!a.near?.table);
  host.visible = true;
  play(motion, [a], 2, clock);
  assert.ok(a.near.lies, 'the arms lie on it');
  host.visible = false;
  play(motion, [a], 2, clock);
  assert.ok(!a.near?.table);
});

test('sitting down to a table and rising from it, the hands go smoothly and never through it', () => {
  const body = sitter({ h: 1, pose: 'idle' }),
    { deep, quick } = watch(body, 600, f => {
      if (f === 60) body.a.pose = 'sit';
      if (f === 330) body.a.pose = 'idle';
    });
  assert.ok(deep < 0.03, `${deep.toFixed(3)} m into the wood`);
  assert.ok(quick < 0.085, `a hand goes ${quick.toFixed(3)} m in a frame`);
});

test('where nothing stands near, a body is posed as it was', () => {
  const far = furnitureTop({ x: 30, z: 0, hx: 1, hz: 0.5, top: 0.76, under: 0.6 }),
    posed = tops => {
      const { clock, motion } = pipeline(tops),
        a = person(LOOK, { x: 0, z: 0, seed: 0.5 });
      a.pose = 'sit';
      a.seat = { y: 0.46, table: 0.76 };
      play(motion, [a], 2, clock);
      return [a.armL, a.foreL, a.handL, a.armR].flatMap(b => b.quaternion.toArray());
    };
  assert.deepEqual(posed({ tops: () => [far] }), posed({}));
});

test('a child who gets up from a table as high as their breast, and is pulled to it, keeps their head out of it', () => {
  const top = furnitureTop({ x: 0, z: 0, hx: 1.4, hz: 0.48, top: 0.86, under: 0.69 }),
    { clock, motion } = pipeline({ tops: () => [top], ground: (_x, z) => 0.16 * Math.max(0, z) }),
    child = person({ ...LOOK, h: 0.68, child: 1, age: 0 }, { x: 0, z: 0.8, seed: 0.8257 }),
    crown = new THREE.Vector3(),
    was = new THREE.Vector3(),
    at = new THREE.Vector3(),
    off = {};
  child.yaw = Math.PI;
  child.pose = 'sit';
  child.seat = { y: 0.47, table: 0 };
  play(motion, [child], 1.5, clock);
  child.pose = 'idle';
  for (let frame = 0; frame < 180; frame++) {
    if (frame === 36) motion.startAct(child, 'seized');
    if (frame > 36 && child.z > 0.6) child.z -= 0.008;
    play(motion, [child], DT, clock);
    const neck = world(child.head).clone();
    crown.set(0, 0.24, 0).applyMatrix4(child.head.matrixWorld);
    for (let share = 0; share <= 1; share += 0.1) {
      at.lerpVectors(neck, crown, share);
      assert.ok(offTop(top, at.x, at.z, off).far >= 0 || at.y > top.top || at.y < top.under, `the head is in the wood, frame ${frame}`);
    }
    if (frame) assert.ok(crown.distanceTo(was) < 0.07, `the head jumps ${crown.distanceTo(was).toFixed(3)} m, frame ${frame}`);
    was.copy(crown);
  }
});

test('one who is pulled over a table or bends down beside it leans on its edge and not into it', () => {
  for (const [act, h, high] of [
    ['seized', 0.68, 0.72],
    ['seized', 0.9, 0.8],
    ['reachDown', 0.68, 0.8],
    ['reachDown', 1.05, 0.95],
  ]) {
    const { a, top, clock, motion } = sitter({ h, high, edge: 0.16 * h, pose: 'idle' }),
      breast = new THREE.Vector3();
    a.seat = null;
    play(motion, [a], 1, clock);
    motion.startAct(a, act);
    let long = 0;
    for (let frame = 0; frame < 200; frame++) {
      play(motion, [a], DT, clock);
      const hips = world(a.pelvis).clone(),
        neck = world(a.armL).clone().add(world(a.armR)).multiplyScalar(0.5),
        ahead = new THREE.Vector3(0, 0, 1)
          .transformDirection(a.chest.matrixWorld)
          .setY(0)
          .setLength(0.09 * h);
      let deep = 0;
      for (const share of [0.35, 0.5, 0.6, 0.7, 0.85]) {
        breast.lerpVectors(hips, neck, share).add(ahead);
        const past = -offTop(top, breast.x, breast.z, _off).far;
        if (past > 0 && breast.y < top.top && breast.y > top.under) deep = Math.max(deep, Math.min(past, top.top - breast.y));
      }
      long = deep > 0.01 ? long + 1 : 0;
      assert.ok(long < 6, `${act}, ${h} at ${high} m: the breast is ${deep.toFixed(3)} m in the wood, frame ${frame}`);
    }
  }
});

test('an arm kept over an edge never turns over in a frame', () => {
  const draw = draws(977),
    turned = new THREE.Quaternion();
  for (let n = 0; n < 6; n++) {
    const top = furnitureTop({ x: 0, z: 0, hx: 1.4, hz: 0.48, top: 0.78 + 0.1 * draw(), under: 0.69 }),
      { clock, motion } = pipeline({ tops: () => [top] }),
      h = 0.66 + 0.4 * draw(),
      a = person({ ...LOOK, h, ...(h < 0.8 ? { child: 1, age: 0 } : {}) }, { x: 0, z: 0.8, seed: draw() }),
      was = {};
    a.yaw = Math.PI;
    a.pose = 'idle';
    play(motion, [a], 1, clock);
    motion.startAct(a, 'seized');
    for (let frame = 0; frame < 240; frame++) {
      if (a.z > 0.6) a.z -= 0.008;
      play(motion, [a], DT, clock);
      for (const bone of ['foreL', 'foreR']) {
        a[bone].getWorldQuaternion(turned);
        const turn = was[bone] ? turned.angleTo(was[bone]) : 0;
        assert.ok(turn < 0.6, `person ${n}: ${bone} turns ${turn.toFixed(2)} rad, frame ${frame}`);
        (was[bone] ??= new THREE.Quaternion()).copy(turned);
      }
    }
  }
});

test('one who hurries past a table and its chairs, cowering or upright, has no arm thrown over', () => {
  const draw = draws(77),
    turned = new THREE.Quaternion();
  for (let n = 0; n < 10; n++) {
    const h = 0.65 + 0.45 * draw(),
      high = 0.6 + 0.35 * draw(),
      edge = 0.22 + 0.2 * draw(),
      seed = draw(),
      pace = 1.2 + 2.5 * draw(),
      tops = [furnitureTop({ x: 0, z: edge + 0.85, hx: 3, hz: 0.85, top: high, under: high - 0.1 })];
    for (let i = 0; i < 5; i++) tops.push(furnitureTop({ x: -2.6 + i * 1.3, z: edge - 0.05, hx: 0.24, hz: 0.24, top: 0.45, under: 0.4 }));
    const { clock, motion } = pipeline({ tops: () => tops }),
      a = person({ ...LOOK, h, ...(h < 0.8 ? { child: 1, age: 0 } : {}) }, { x: 2.4, z: 0, seed }),
      was = {};
    a.pose = n % 3 ? 'idle' : 'cower';
    play(motion, [a], 1.5, clock);
    for (let frame = 0; frame < 200; frame++) {
      a.x -= a.x > -4 ? pace * DT : 0;
      a.yaw = Math.max(-Math.PI / 2, a.yaw - 6 * DT);
      play(motion, [a], DT, clock);
      for (const bone of ['foreL', 'foreR']) {
        a[bone].getWorldQuaternion(turned);
        const turn = was[bone] ? turned.angleTo(was[bone]) : 0;
        assert.ok(turn < 1, `person ${n}: ${bone} turns ${turn.toFixed(2)} rad, frame ${frame}`);
        (was[bone] ??= new THREE.Quaternion()).copy(turned);
      }
    }
  }
});

test('the hands of one who stands listening beside a table never start at once', () => {
  const top = furnitureTop({ x: 0, z: 0, hx: 1.4, hz: 0.48, top: 0.86, under: 0.69 });
  for (const seed of [0.24, 0.47, 0.71]) {
    const { clock, motion } = pipeline({ tops: () => [top] }),
      a = person({ ...LOOK, h: 1.02 }, { x: -0.9, z: -0.75, seed }),
      was = {},
      pace = { handL: 9, handR: 9 };
    a.pose = 'idle';
    play(motion, [a], 1, clock);
    for (let frame = 0; frame < 600; frame++) {
      play(motion, [a], DT, clock);
      for (const hand of ['handL', 'handR']) {
        const at = world(a[hand]),
          speed = was[hand] ? at.distanceTo(was[hand]) / DT : 0;
        assert.ok(pace[hand] > 0.15 || speed < 1, `seed ${seed}: ${hand} goes from rest to ${speed.toFixed(1)} m/s, frame ${frame}`);
        pace[hand] = speed;
        was[hand] = at;
      }
    }
  }
});

test('hands at rest by a rail and a post under it gather their speed as a flinch lifts them over', () => {
  // a rail over the head of a post, breast-high, and one who leans there at an angle to both
  const tops = [
    { x: 0.626, z: -1.44, hx: 1.05, hz: 0.084, c: 0, s: -1, top: 1.2417, under: 1.0737, thin: false },
    { x: 0.537, z: -1.084, hx: 0.2366, hz: 0.0656, c: 0.2097, s: -0.9778, top: 1.198, under: 0.077, thin: false },
  ];
  for (const seed of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    const { clock, motion } = pipeline({ tops: () => tops }),
      a = person({ ...LOOK, h: 1.056 }, { x: 0, z: 0, yaw: 2.70185, seed }),
      was = {},
      pace = { handL: 9, handR: 9 };
    a.pose = 'lean';
    play(motion, [a], 3, clock);
    motion.startAct(a, 'flinch');
    for (let frame = 0; frame < 40; frame++) {
      for (const hand of ['handL', 'handR']) {
        const at = world(a[hand]),
          speed = was[hand] ? at.distanceTo(was[hand]) / DT : 0;
        assert.ok(pace[hand] > 0.15 || speed < 1.6, `seed ${seed}: ${hand} goes from rest to ${speed.toFixed(1)} m/s, frame ${frame}`);
        if (was[hand]) pace[hand] = speed;
        was[hand] = at;
      }
      play(motion, [a], DT, clock);
    }
  }
});

test('who walks up to a chair and sits down on it is not pushed away from its seat', () => {
  for (const h of [0.75, 1, 1.1]) {
    const seat = furnitureTop({ x: 0, z: 0, hx: 0.23, hz: 0.22, top: 0.47, under: 0.42 }),
      { clock, motion } = pipeline({ tops: () => [seat] }),
      a = person({ ...LOOK, h, ...(h < 0.8 ? { child: 1, age: 0 } : {}) }, { x: 0.9, z: 0.5, seed: 0.3 });
    a.pose = 'idle';
    a.move = motion.newMove(a, 0, 0.05, 1.6);
    for (let frame = 0; frame < 150; frame++) {
      play(motion, [a], DT, clock);
      const aside = Math.hypot(a.group.position.x - a.x, a.group.position.z - a.z);
      assert.ok(aside < 0.01, `size ${h}: ${(aside * 100).toFixed(0)} cm aside, frame ${frame}`);
    }
  }
});

test('one who sits on a bench that stands higher over their own ground than their seat says is not pushed off it', () => {
  for (const above of [0, 0.06, 0.12, 0.17]) {
    const table = furnitureTop({ x: 0, z: 0.75, hx: 0.95, hz: 0.425, top: 0.8 + above, under: 0.74 + above }),
      bench = furnitureTop({ x: 0, z: 0, hx: 0.9, hz: 0.14, top: 0.47 + above, under: 0.42 + above }),
      { clock, motion } = pipeline({ tops: () => [table, bench] }),
      a = person({ ...LOOK, h: 1 }, { x: 0.3, z: 0, seed: 0.3 });
    a.pose = 'sit';
    a.seat = { y: 0.47, table: 0 };
    play(motion, [a], 2, clock);
    assert.ok(Math.abs(a.group.position.z) < 0.02, `${above} m higher: ${a.group.position.z.toFixed(2)} m forward`);
    assert.ok(depth(a, table) < 0.01);
  }
});

test('a cup in a hand at a table stands on it with its foot, and no arm is in the wood for longer than a glance', () => {
  for (const seed of [0.2, 0.5, 0.8])
    for (const left of [true, false]) {
      const foot = 0.07,
        { a, top, clock, motion } = sitter({ high: 0.74, edge: 0.3, seed });
      let deep = 0;
      cupTaken(a, left, foot);
      play(motion, [a], 2, clock);
      for (let frame = 0; frame < 240; frame++) {
        a.pose = frame > 60 && frame < 180 ? 'sittalk' : 'sit';
        play(motion, [a], DT, clock);
        const wrist = world(a[left ? 'handL' : 'handR']);
        if (offTop(top, wrist.x, wrist.z, _off).far < 0)
          assert.ok(wrist.y - top.top > foot - 0.01, `seed ${seed}: the cup's foot ${(top.top + foot - wrist.y).toFixed(3)} m in the wood`);
        if (depth(a, top) > 0.012) deep++;
      }
      assert.ok(deep <= 3, `seed ${seed}: an arm in the wood for ${deep} frames, more than a glance`);
      const other = world(a[left ? 'handR' : 'handL']);
      if (offTop(top, other.x, other.z, _off).far < 0) assert.ok(other.y - top.top < foot, 'the empty hand lies on the table as ever');
    }
});

test('one who walks through where a table stands is neither held back by it nor thrown on past it', () => {
  const top = furnitureTop({ x: 0.1, z: 2, hx: 0.6, hz: 0.3, top: 0.8, under: 0.7 }),
    { clock, motion } = pipeline({ tops: () => [top] }),
    a = person(LOOK, { x: 0, z: 0, seed: 0.3 }),
    frame = 1 / 30;
  a.move = motion.newMove(a, 0, 4, 2.6);
  let was = null,
    furthest = 0;
  while (clock.t < 2.6) {
    play(motion, [a], frame, clock, frame);
    const off = [a.group.position.x - a.x, a.group.position.z - a.z];
    if (was) furthest = Math.max(furthest, Math.hypot(off[0] - was[0], off[1] - was[1]));
    was = off;
    assert.ok(off[1] > -0.05, `held back ${(-off[1]).toFixed(2)} m at ${a.z.toFixed(2)}`);
  }
  assert.ok(furthest < 0.031, `${furthest.toFixed(3)} m aside in a frame`);
});

test('an empty hand that is lifted to speak, or sinks again, does not go through the edge of the table it was under', () => {
  for (const [high, edge] of [
    [0.72, 0.4],
    [0.76, 0.34],
  ])
    for (const seed of [0.01, 0.23, 0.82, 0.98]) {
      const { a, top, clock, motion } = sitter({ high, edge, seed });
      play(motion, [a], 2, clock);
      let deep = 0;
      for (let frame = 0; frame < 420; frame++) {
        a.pose = frame < 210 ? 'sittalk' : 'sit';
        play(motion, [a], DT, clock);
        if (depth(a, top) > 0.02) deep++;
      }
      assert.ok(deep <= 1, `a table ${high} m high, seed ${seed}: a hand in the wood for ${deep} frames`);
    }
});

test('the floor at the head of a stair is no table to whoever climbs to it, and a wall as high is', () => {
  const landing = furnitureTop({ x: 0, z: 3.2, hx: 1.2, hz: 0.2, top: 1.2, under: 1.14 }),
    counted = ground => {
      const { clock, motion } = pipeline({ tops: () => [landing], ground }),
        a = person(LOOK, { x: 0, z: 2.2, seed: 0.5 });
      a.y = ground(0, 2.2);
      play(motion, [a], 0.1, clock);
      return a.near?.tops.length ?? 0;
    };
  assert.equal(
    counted((x, z) => Math.min(1.2, Math.max(0, z * 0.4))),
    0,
  );
  assert.equal(
    counted((x, z) => (z < 3 ? 0.2 : 1.2)),
    1,
  );
});
