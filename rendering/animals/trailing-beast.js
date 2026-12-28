/**
 * A great beast of many segments that follows its own head: wherever the head is moved, each segment lies where the head was when it had come that much
 * less far, so it winds after it through the water, over the ground or in the air, and slides under after it; where the head has not yet been, the body
 * lies straight behind. Over that its back rises and falls in humps that run down its length, it winds from side to side, its limbs row in waves, and
 * its head does what its mood has it do: it tosses, rears, gapes and snaps.
 *
 * ```js
 * import { BoxGeometry, Float32BufferAttribute, Group, MeshStandardMaterial, Uint16BufferAttribute } from 'three';
 * import { createTrailingBeast } from 'roamwright/rendering/animals/trailing-beast.js';
 *
 * // a skin whose corners hang on the bones: 0 the head, 1 the jaw, then a bone for each segment, then each limb's two
 * const skin = new BoxGeometry(2, 1, 12).translate(0, 0, -6),
 *   { count } = skin.attributes.position;
 * skin.setAttribute('skinIndex', new Uint16BufferAttribute(new Uint16Array(count * 4).fill(2), 4));
 * skin.setAttribute('skinWeight', new Float32BufferAttribute(Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
 * const worm = new Group(),
 *   { update } = createTrailingBeast(worm, skin, new MeshStandardMaterial(), { head: 4, hinge: 1, middles: [-3, -5, -7], rides: [0, 0, 0] });
 * worm.position.set(10, 0, 40);
 * update(1 / 60, 0);
 * ```
 *
 * @level part
 * @need a sea serpent, a giant worm or a centipede as long as a ship, whose body follows the way its head has gone
 * @module
 */
import * as THREE from 'three';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { skinAboutMesh } from '../../motion/bodies/skin-about-mesh.js';

const _at = new THREE.Vector3(),
  _ahead = new THREE.Vector3(),
  _behind = new THREE.Vector3(),
  _look = new THREE.Matrix4(),
  _tilt = new THREE.Euler(0, 0, 0, 'YXZ'),
  UP = new THREE.Vector3(0, 1, 0),
  ORIGIN = new THREE.Vector3();

/** How it goes: metres, seconds and radians. */
export const TRAILING_WAYS = Object.freeze({
  /** How many places of the head are remembered, and how far apart. */
  trail: 420,
  step: 0.6,
  /** The humps of its back: how high, from crest to crest, and from one to the next at one place. */
  hump: Object.freeze({ tall: 1.5, long: 26, every: 5.2 }),
  /** Its winding from side to side, the same way. */
  wind: Object.freeze({ wide: 1.6, long: 47, every: 7 }),
  /** Its limbs' stroke: at the root and at the knee, the seconds of a stroke, and how far each pair is behind the one before. */
  row: Object.freeze({ sweep: 0.5, bend: 0.42, every: 2.1, lag: 0.5 }),
  /** What its head does, by mood; the first is how it goes at first. */
  moods: Object.freeze({ cruise: Object.freeze({ thrash: 0.07, rear: 0.03, gape: 0.1, snap: 0 }) }),
});

/**
 * Hangs the skin on its bones and puts it into `group`, whose place is the head's and whose scale is the beast's.
 *
 * @param {THREE.Group} group
 * @param {THREE.BufferGeometry} geometry Its skin, its head at the origin and its body along -z, metres; `skinIndex` counts the head, the jaw, the segments
 *   from the first, the limbs' upper bones in pairs, and their lower ones.
 * @param {THREE.Material} material
 * @param {object} plan
 * @param {number} plan.head How long the head is.
 * @param {number} plan.hinge How far before the head's back edge its jaw hangs.
 * @param {number[]} plan.middles Where each segment's middle lies along it, falling.
 * @param {number[]} plan.rides How high each rides.
 * @param {{ root: number[], knee: number[] }[]} [plan.limbs] A pair for each of the foremost segments, the one at -x first.
 * @param {Partial<typeof TRAILING_WAYS>} [plan.ways]
 * @returns {{ mesh: THREE.SkinnedMesh, update: (dt: number, time: number) => void, hide: () => void, mood: (name: string) => void, behead: (gone?: boolean) => void }}
 *   `update` is called each frame while it is shown, `hide` once when it is not: it forgets the way it came.
 */
export function createTrailingBeast(group, geometry, material, { head: headLong, hinge, middles, rides, limbs: joints = [], ways = {} }) {
  const { trail: TRAIL, step, hump, wind, row, moods } = { ...TRAILING_WAYS, ...ways },
    apart = middles[0] - middles[1],
    limbed = joints.length / 2,
    trail = new Float32Array(TRAIL * 3), // the head's places, newest first: x, y, z
    bones = [],
    bone = (parent, x, y, z) => {
      const one = new THREE.Bone();
      one.position.set(x, y, z);
      parent.add(one);
      bones.push(one);
      return one;
    },
    skin = new THREE.SkinnedMesh(geometry, material),
    head = bone(skin, 0, 0, -headLong / 2),
    jaw = bone(head, 0, 0.2, hinge),
    body = middles.map((z, i) => bone(skin, 0, rides[i], z)),
    limbs = joints.map(({ root: [x, y, z] }, k) => bone(body[k >> 1], x, y - rides[k >> 1], z - middles[k >> 1])),
    shins = joints.map(({ root, knee }, k) => bone(limbs[k], ...knee.map((v, c) => v - root[c])));
  let laid = 0, // how many places of the trail are laid
    lead = 0, // metres from the head to the newest place it has left behind
    shown = false,
    mood = Object.keys(moods)[0],
    headless = false;
  const now = { ...moods[mood], heading: 0 };
  skin.updateMatrixWorld(true);
  skin.bind(new THREE.Skeleton(bones));
  skinAboutMesh(skin.skeleton, skin); // exact in a space far from the origin
  skin.castShadow = true;
  skin.frustumCulled = false;
  group.add(skin);

  // The humps of its back and its winding, `far` metres behind the head at time `when`: each between -1 and 1.
  const lift = (far, when) => Math.sin((far / hump.long - when / hump.every) * Math.PI * 2),
    swing = (far, when) => Math.sin((far / wind.long - when / wind.every) * Math.PI * 2) * clamp(far / 30, 0, 1);

  // The head's place `far` metres back along the way it came, into `out` (the beast's own frame: metres from the head as it
  // is now, at the beast's own size). The head itself is the trail's first place; the second lies `lead` metres behind it.
  function placeBack(far, size, out) {
    const back = Math.max(0, far * size),
      at = back < lead ? back / lead : Math.min(laid - 1.001, 1 + (back - lead) / step),
      k = Math.floor(at) * 3,
      t = at - Math.floor(at);
    return out
      .set(
        lerp(trail[k], trail[k + 3], t) - trail[0],
        lerp(trail[k + 1], trail[k + 4], t) - trail[1],
        lerp(trail[k + 2], trail[k + 5], t) - trail[2],
      )
      .divideScalar(size);
  }

  // Remembers where the head is. False until it has moved for the first time: until then there is no way it came to lay the body along.
  function remember(point) {
    if (!shown) {
      shown = true;
      laid = 0;
      trail[3] = point.x;
      trail[4] = point.y;
      trail[5] = point.z;
    }
    const dx = point.x - trail[3],
      dz = point.z - trail[5];
    lead = Math.hypot(dx, dz);
    if (!laid) {
      if (lead < 0.02) return false;
      // its first heading: the body is laid out straight behind the head
      for (let k = 1; k < TRAIL; k++) {
        trail[k * 3] = point.x - (dx / lead) * k * step;
        trail[k * 3 + 1] = point.y;
        trail[k * 3 + 2] = point.z - (dz / lead) * k * step;
      }
      laid = TRAIL;
      lead = step;
    } else
      while (lead >= step) {
        // the head has come a step further: every remembered place is one older, and the newest is a step along the way to where it is
        const share = step / lead;
        trail.copyWithin(6, 3, (TRAIL - 1) * 3);
        trail[3] = lerp(trail[6], point.x, share);
        trail[4] = lerp(trail[7], point.y, share);
        trail[5] = lerp(trail[8], point.z, share);
        lead = Math.hypot(point.x - trail[3], point.z - trail[5]);
      }
    trail[0] = point.x;
    trail[1] = point.y;
    trail[2] = point.z;
    if (lead > 0.05) now.heading = Math.atan2(point.x - trail[3], point.z - trail[5]);
    return true;
  }

  function update(dt, t) {
    const size = group.scale.x;
    skin.visible = remember(group.position);
    if (!skin.visible) return;
    // the head: turned the way it goes, thrashed, reared and gaping as its mood has it
    const { thrash, rear, gape, snap } = moods[mood],
      ease = Math.min(1, dt * 2.5);
    now.thrash = lerp(now.thrash, thrash, ease);
    now.rear = lerp(now.rear, rear, ease);
    now.gape = lerp(now.gape, gape, ease);
    now.snap = lerp(now.snap, snap, ease);
    const toss = now.thrash * Math.sin(t * 3.1) * (0.7 + 0.3 * Math.sin(t * 1.3));
    head.position.set(-Math.sin(now.heading) * (headLong / 2), 0.9 * now.rear * headLong, -Math.cos(now.heading) * (headLong / 2));
    head.rotation.set(-now.rear, now.heading + toss, toss * 0.3, 'YXZ');
    head.scale.setScalar(headless ? 0.001 : 1);
    jaw.rotation.x = now.gape * (1 - now.snap * (0.5 + 0.5 * Math.sin(t * 7.3)));
    // the body: each segment at its place along the way come, lifted by the hump passing under it and swung by its winding
    for (let i = 0; i < middles.length; i++) {
      const far = -middles[i],
        segment = body[i];
      placeBack(far, size, _at);
      placeBack(far - apart, size, _ahead);
      placeBack(far + apart, size, _behind);
      _ahead.sub(_behind);
      const along = Math.hypot(_ahead.x, _ahead.z) || 1,
        sx = _ahead.z / along, // to its right hand, level
        sz = -_ahead.x / along,
        side = swing(far, t) * wind.wide,
        sway = (swing(far - apart, t) - swing(far + apart, t)) * wind.wide;
      segment.position.set(_at.x + sx * side, _at.y + rides[i] + lift(far, t) * hump.tall, _at.z + sz * side);
      // it looks along its own length: the place before it against the place behind, each with its own lift and swing
      _ahead.x += sx * sway;
      _ahead.y += (lift(far - apart, t) - lift(far + apart, t)) * hump.tall;
      _ahead.z += sz * sway;
      segment.quaternion.setFromRotationMatrix(_look.lookAt(_ahead, ORIGIN, UP));
      if (i >= limbed) continue;
      const stroke = (t / row.every) * Math.PI * 2 - i * row.lag;
      for (let s = 0; s < 2; s++) {
        const hand = s ? 1 : -1;
        // back through the water with the shin reaching down, and lifted and folded in on its way forward
        const forward = Math.max(0, Math.cos(stroke)),
          beat = hand * (0.2 + row.sweep * Math.sin(stroke));
        _tilt.set(0, beat, hand * 0.22 * forward);
        limbs[i * 2 + s].quaternion.setFromEuler(_tilt);
        _tilt.set(0.25 * Math.sin(stroke - 0.7), 0.3 * hand * Math.sin(stroke - 0.9), hand * row.bend * (0.45 - forward));
        shins[i * 2 + s].quaternion.setFromEuler(_tilt);
      }
    }
  }

  return {
    mesh: skin,
    update,
    hide: () => void (shown = false),
    mood: name => void (mood = name),
    behead: (gone = true) => void (headless = gone),
  };
}
