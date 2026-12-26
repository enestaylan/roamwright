// A mane lies on the neck it grows from, however low the head: the way from the hair to the hide under it, over the skin as it is drawn.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { HORSE_BUILDS } from '../geometry/animals/horse-breeds.js';
import { horsePose } from '../motion/animals/animal-bearing.js';
import { BONE, MANE_BONES } from '../motion/animals/quadruped-rig.js';
import { rigHorseAtOnce } from '../rendering/animals/animal-horse-figure.js';

const GRAZE = 5, // the channel of the bearing that lowers the head
  NECK = [BONE.chest, BONE.neck, BONE.neck2, BONE.neck3, BONE.head],
  ofMane = bone => bone >= BONE.mane && bone < BONE.mane + MANE_BONES;

// How far the hair stands off the hide beside it, in leg lengths, in order; below 0 it is in the hide.
function standsOff(H, hair, hide) {
  const { position } = H.near.attributes,
    v = new Vector3(),
    place = i => H.mesh.applyBoneTransform(i, v.fromBufferAttribute(position, i)).divideScalar(H.rig.leg).toArray(),
    faces = hide.map(i => [place(i), place(i + 1), place(i + 2)]);
  return hair
    .map(i => {
      const [x, y, z] = place(i),
        side = Math.sign(x);
      let far = 0;
      for (const [a, b, c] of faces) {
        const d = (b[1] - a[1]) * (c[2] - a[2]) - (c[1] - a[1]) * (b[2] - a[2]),
          u = ((y - a[1]) * (c[2] - a[2]) - (c[1] - a[1]) * (z - a[2])) / d,
          w = ((b[1] - a[1]) * (z - a[2]) - (y - a[1]) * (b[2] - a[2])) / d;
        if (u >= 0 && w >= 0 && u + w <= 1) far = Math.max(far, side * (a[0] + u * (b[0] - a[0]) + w * (c[0] - a[0])));
      }
      return far ? Math.abs(x) - far : NaN; // past the throat there is no hide beside it
    })
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
}

const LONG_MANED = {
  heavy: { mane: 1.4, neck: [1, 1.14, 0.56] },
  wasted: { mane: 1.75, neck: [1.06, 0.8, 0.6], girth: 0.84, bone: 0.86, withered: 1 },
};
for (const [name, own] of Object.entries(LONG_MANED))
  test(`a long mane lies as close to a grazing neck as to a raised one: ${name}`, () => {
    const H = rigHorseAtOnce(null, {
        hex: 0x654321,
        cloth: 0,
        tack: false,
        build: { ...HORSE_BUILDS.horse, ...own },
        marked: false,
        detail: [1, 1],
      }),
      { skinIndex, skinWeight } = H.near.attributes,
      bonesOf = i => [0, 1, 2, 3].filter(j => skinWeight.getComponent(i, j) > 0.001).map(j => skinIndex.getComponent(i, j)),
      hair = [],
      hide = [];
    for (let i = 0; i < skinIndex.count; i += 3) {
      const corners = [bonesOf(i), bonesOf(i + 1), bonesOf(i + 2)];
      if (corners.some(bones => bones.some(ofMane))) hair.push(i);
      else if (corners.every(bones => bones.some(bone => NECK.includes(bone)) && !bones.includes(BONE.forelock))) hide.push(i);
    }
    H.rig.seed = 0;
    let t = 0;
    for (const low of [0, 0.25, 0.5, 0.75, 1]) {
      H.graze = low;
      for (let i = 0; i < 240; i++) {
        H.s[GRAZE] = low;
        horsePose(H, 1 / 60, (t += 1 / 60), 0);
      }
      H.mesh.updateMatrixWorld(true);
      const off = standsOff(H, hair, hide),
        at = share => off[Math.floor(share * (off.length - 1))];
      assert.ok(at(0.5) < 0.035, `head ${low} of the way down: half the mane stands ${at(0.5).toFixed(3)} legs off the neck`);
      assert.ok(
        at(0.75) < 0.06 && at(0.95) < 0.1,
        `head ${low} of the way down: ${at(0.75).toFixed(3)} and ${at(0.95).toFixed(3)} legs off`,
      );
      assert.ok(at(0.1) > -0.045, `head ${low} of the way down: it is ${-at(0.1).toFixed(3)} legs inside the neck`);
    }
  });
