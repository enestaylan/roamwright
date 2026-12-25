// The animals the engine builds, held to how animals were measured to move (tools/beast-gaits.cjs): every kind at every gait by its bones.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { strideFrames } from '../motion/animals/animal-bearing.js';
import { DT, FEET, KINDS, beast, soleOf, strideOf } from './beast-lab.js';
import { walkOf } from './walk-lab.js';

const { FALLS, MEASURED, SOURCES, dutyBounds, gaitOf, strideBounds } = createRequire(import.meta.url)('../tools/beast-gaits.cjs'),
  GRAVITY = 9.81,
  SMOOTH = 0.78, // of the greatest speed of a leg's joints, the most any of them changes in a sixtieth of a second: a foot that leaves the ground gathers its way in three or four
  LIKE = { horse: 'horse', cow: 'cattle', sheep: 'sheep', goat: 'sheep', camel: 'camel', wolf: 'dog', streetDog: 'dog', mule: 'horse', bison: 'cattle' },
  JOINTS = { elbow: [0, 'middle'], wrist: [0, 'lower'], foreFetlock: [0, 'fetlock'], stifle: [2, 'middle'], hock: [2, 'lower'], hindFetlock: [2, 'fetlock'] }; // prettier-ignore

for (const kind of KINDS)
  test(`${kind}: at every speed its feet fall in a gait's order, stay down as long as measured and never slide`, () => {
    const { leg } = beast(kind).rig;
    for (const u of [0.12, 0.45, 0.9, 1.5, 2.6]) {
      const s = strideOf(kind, u * Math.sqrt(GRAVITY * leg), { seconds: u < 0.2 ? 14 : 6 }),
        [least, most] = dutyBounds(u),
        [short, long] = strideBounds(u),
        { gait, off } = gaitOf(s.order),
        at = `at u ${u}`;
      assert.ok(off < 0.1, `${at}: nearest a ${gait}, ${off.toFixed(2)} of a stride off it`);
      s.duty.forEach((duty, k) => assert.ok(duty > least && duty < most, `${at}: the ${FEET[k]} is down for ${duty.toFixed(2)}`));
      assert.ok(s.stride > short && s.stride < long, `${at}: a stride of ${s.stride.toFixed(2)} legs`);
      assert.ok(s.slip < 0.004, `${at}: a standing foot slides ${s.slip.toFixed(4)} legs`);
      assert.ok(s.gap < 0.012, `${at}: a standing foot is ${s.gap.toFixed(4)} legs off the ground`);
    }
  });

test('the joints of each kind go as far as they were measured to', () => {
  for (const [kind, like] of Object.entries(LIKE))
    for (const [gait, { u, duty, ...joints }] of Object.entries(MEASURED[like])) {
      const s = strideOf(kind, u * Math.sqrt(GRAVITY * beast(kind).rig.leg));
      [0, 2].forEach((k, i) =>
        assert.ok(
          Math.abs(s.duty[k] - duty[i]) < 0.06,
          `${kind}, ${gait}: the ${FEET[k]} is down for ${s.duty[k].toFixed(2)}, measured ${duty[i]}`,
        ),
      );
      for (const [joint, [far, spread]] of Object.entries(joints)) {
        const [k, name] = JOINTS[joint],
          { stand, swing } = s.joints[k][name],
          went = Math.max(stand[1], swing[1]) - Math.min(stand[0], swing[0]);
        assert.ok(
          Math.abs(went - far) <= spread,
          `${kind}, ${gait}: the ${joint} goes ${went.toFixed(0)} degrees, measured ${far} give or take ${spread}`,
        );
      }
    }
});

test('every number names a source that is listed', () => {
  for (const gaits of Object.values(MEASURED))
    for (const { u, ...numbers } of Object.values(gaits)) {
      assert.ok(u > 0);
      for (const row of Object.values(numbers)) for (const name of row.at(-1).split(', ').slice(0, 1)) assert.ok(SOURCES[name], name);
    }
  assert.equal(gaitOf(FALLS.trot).gait, 'trot');
  assert.deepEqual(gaitOf([0.56, 0.28, 0.28, 0]), gaitOf(FALLS.canter), 'the other lead is the same gait');
});

// Up from a stand to a gallop and down again, turning both ways: no foot, joint or head may be somewhere else from one frame to the next.
test('starts, changes of gait, turns and stops go without a jump, a slide or a frozen foot', () => {
  for (const kind of KINDS) {
    const b = beast(kind),
      { rig } = b,
      top = 2.6 * Math.sqrt(GRAVITY * rig.leg),
      was = [],
      seconds = 24;
    let furthest = { by: 0 },
      slid = { by: 0 },
      stood = 0;
    for (let i = 0; i < seconds / DT; i++) {
      const t = i * DT,
        pace = t < 2 ? 0 : t < 11 ? (t - 2) / 9 : t < 19 ? (19 - t) / 8 : 0,
        turn = t > 4 && t < 17 ? 0.7 * Math.sin(t * 0.9) : 0;
      b.step(DT, top * pace, turn);
      const now = rig.legs.map((leg, k) => {
        const sole = soleOf(rig, k),
          turned = [0, 1, 2, 3].map(n => rig.bones[leg.bone + n].quaternion.clone());
        return { sole, turned, down: !leg.air };
      });
      if (was.length)
        now.forEach((one, k) => {
          const before = was[k],
            far = Math.hypot(one.sole.x - before.sole.x, one.sole.z - before.sole.z) / rig.leg;
          if (rig.u > 0.08 && one.down && before.down && far > slid.by) slid = { by: far, t, k };
          if (t > 1)
            one.turned.forEach((joint, n) => {
              const by = joint.angleTo(before.turned[n]);
              if (by > furthest.by) furthest = { by, t, k, n };
            });
        });
      was.splice(0, 4, ...now);
      if (t > 20.5 && !now.every(one => one.down)) stood = t;
    }
    // a joint turns so fast at a gallop and in a change of lead, a small animal's the faster
    const most = 0.52 * Math.max(1, Math.sqrt(1.1 / rig.leg));
    assert.ok(
      furthest.by < most,
      `${kind}: a joint of the ${FEET[furthest.k]} turns ${furthest.by.toFixed(2)} rad in a frame at ${furthest.t?.toFixed(2)} s`,
    );
    assert.ok(slid.by < 0.004, `${kind}: the ${FEET[slid.k]} slides ${slid.by.toFixed(3)} legs in a frame at ${slid.t?.toFixed(2)} s`);
    assert.ok(stood < seconds - 0.5, `${kind}: a foot is still in the air`);
  }
});

test('the moments of a stride that herds and troops are cast from carry them as far as their feet go', () => {
  const moments = 12;
  for (const kind of ['horse', 'cow', 'goat'])
    for (const u of [0.45, 0.9, 2.4]) {
      const { H, rig } = beast(kind),
        cast = () => rig.legs.map((leg, k) => ({ z: soleOf(rig, k).z - H.mesh.position.z, down: !leg.air })),
        steps = strideFrames(H, u * Math.sqrt(GRAVITY * rig.leg), moments, { cast });
      let step = steps.next();
      while (!step.done) step = steps.next();
      const { frames, stride } = step.value;
      const caught = (u * Math.sqrt(GRAVITY / rig.leg)) / 240 + 0.004; // a moment is caught to within a step of the cast, 1 / 240 s
      let stood = 0;
      frames.forEach((feet, i) =>
        feet.forEach((foot, k) => {
          const next = frames[(i + 1) % moments][k];
          if (!foot.down || !next.down || next.z > foot.z) return;
          stood++;
          const slides = Math.abs(foot.z - next.z - stride / moments) / rig.leg;
          assert.ok(
            slides < caught,
            `${kind} at u ${u}: the ${FEET[k]} slides ${slides.toFixed(3)} legs between moments ${i} and ${i + 1}`,
          );
        }),
      );
      assert.ok(stood > 3, `${kind} at u ${u}: ${stood} feet seen standing`);
    }
});

// Measured before this was so: at a walk a hock changed its speed by 0.9 to 1.3 of the leg's fastest joint from one frame to the next as the foot
// left the ground, and no trunk rolled or turned at all.
test('at a walk no joint changes its speed at a corner, and the trunk goes with the legs under a quiet head', () => {
  for (const kind of KINDS) {
    const { joints, trunk } = walkOf(kind);
    joints.forEach((leg, k) => {
      for (const [joint, { corner }] of Object.entries(leg))
        assert.ok(
          corner < SMOOTH,
          `${kind}: the ${FEET[k]}'s ${joint} changes its speed by ${corner.toFixed(2)} of the fastest in a frame`,
        );
    });
    const { chest, hips, head } = trunk;
    for (const way of ['yaw', 'roll']) {
      assert.ok(hips[way].goes > 3 && hips[way].goes < 14, `${kind}: its haunch goes ${hips[way].goes.toFixed(1)} degrees in ${way}`);
      assert.ok(chest[way].goes > 1.5 && chest[way].goes < 10, `${kind}: its chest goes ${chest[way].goes.toFixed(1)} degrees in ${way}`);
    }
    const apart = Math.abs(((chest.roll.at - hips.roll.at + 1.5) % 1) - 0.5);
    assert.ok(apart > 0.08, `${kind}: chest and haunch roll as one`);
    assert.ok(head.roll.goes < 0.6 * chest.roll.goes + 0.5, `${kind}: the head rolls ${head.roll.goes.toFixed(1)} degrees`);
  }
});
