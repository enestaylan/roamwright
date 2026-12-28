/**
 * What covers somebody's hand to the wrist, blood, mud, flour, gilt, cut to the hand as its fingers lie at that moment and hung on it, a little
 * larger than the skin under it. Its fingertips are told, for what drips from them (`createFallingDrops`, effects/falling-drops.js).
 *
 * ```js
 * import { Object3D, Scene } from 'three';
 * import { coverHand } from 'roamwright/rendering/people/covered-hand.js';
 *
 * const scene = new Scene(), wrist = new Object3D(); // a figure's own: `figure.handR`, with the grip of its fingers, `figure.gripR`
 * scene.add(wrist);
 * const { group, tips } = coverHand({ wrist, color: 0x6e1210 });
 * console.log(tips.length); // 5
 * group.removeFromParent(); // washed off
 * ```
 *
 * @level part
 * @need a hand drawn out of blood, mud, paint or dough
 * @module
 */
import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { FOREARM, UPPER_ARM } from '../../geometry/bodies/figure-bones.js';
import { GB } from '../../geometry/builder/builder.js';
import { C, TRS, plainUnitShapes } from '../../geometry/builder/primitives.js';

import { sweepTube } from '../../geometry/shapes/swept-tube.js';
import { chainOf } from '../../geometry/people/hand-bones.js';
import { handOf } from '../../motion/people/figure-fingers.js';

const WRIST = -(UPPER_ARM + FOREARM),
  // in a figure's own units, that stands 1.8 m: half the breadth of its first finger, of its thumb and of its wrist
  FINGER = 0.0092,
  THUMB = 0.0108,
  WRISTS = 0.0294,
  PALM = [0.071, 0.117, 0.107],
  KNUCKLE = 1.6, // a finger's root is so much wider, so that no skin shows between two
  SIDES = 9;

/**
 * Cuts the cover and hangs it on the hand.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.wrist The bone of the hand, in its scene.
 * @param {object} [options.grip] The grip of its fingers (`newGrip`, motion/people/figure-grip.js); an open hand's, if not said.
 * @param {number} [options.side=1] For an open hand without a grip: 1 the right, -1 the left.
 * @param {number} [options.color=0x6e1210]
 * @param {number} [options.uneven=0.16] How far its tone goes up and down.
 * @param {number} [options.over=0.0016] How far it stands off the skin, in a figure's own units.
 * @param {number} [options.sleeve=0.075] How far up the wrist it goes.
 * @param {THREE.Material} [options.material] One that shows the colours of its corners, in place of a smooth wet one.
 * @param {number} [options.seed=1]
 * @returns {{ group: THREE.Group, tips: number[][] }} What hangs on the wrist, and in its frame where each fingertip is, the thumb's last.
 */
export function coverHand({
  wrist,
  grip,
  side = grip?.s ?? 1,
  color = 0x6e1210,
  uneven = 0.16,
  over = 0.0016,
  sleeve = 0.075,
  material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }),
  seed = 1,
}) {
  const chance = mulberry32(seed),
    hand = grip?.hand ?? handOf(),
    girth = grip?.girth ?? 1,
    builder = new GB(),
    group = new THREE.Group(),
    { sph } = plainUnitShapes(),
    spot = new THREE.Vector3(),
    tone = () => C(color, uneven, chance),
    tips = [];
  wrist.updateWorldMatrix(true, false);
  // the places of a finger's joints, its root first, in the frame of the wrist
  const placesOf = chain => {
    const { first, bones } = chainOf(hand, chain);
    if (!grip) {
      const place = [...hand.root[chain]],
        places = [[...place]];
      for (let i = first; i < first + bones; i++)
        places.push(place.map((v, k) => (place[k] = v + hand.open.way[i * 3 + k] * hand.length[i])));
      return places.map(([u, v, z]) => [-side * u, v - WRIST, z]);
    }
    const at = (bone, y) => {
        bone.updateWorldMatrix(true, false);
        return wrist.worldToLocal(bone.localToWorld(spot.set(0, y, 0))).toArray();
      },
      places = Array.from({ length: bones }, (_, i) => at(grip.bones[first + i], 0));
    return [...places, at(grip.bones[first + bones - 1], -hand.length[first + bones - 1])];
  };
  builder.add(sph, tone(), TRS(0, -0.04, 0.002, ...PALM.map(size => (size + 2 * over) * girth)));
  builder.add(sph, tone(), TRS(0, 0, 0, ...[1, 1.2, 1].map(size => 2 * size * (WRISTS + over) * girth)));
  sweepTube(builder, [[0, -0.012, 0], [0, sleeve, 0]], { sides: SIDES, radius: (WRISTS + over) * girth, color: tone() }); // prettier-ignore
  for (let chain = 0; chain <= hand.fingers; chain++) {
    const wide = ((chain < hand.fingers ? FINGER - 0.0006 * Math.abs(chain - 1) : THUMB) + over) * girth,
      places = placesOf(chain),
      last = places.at(-1),
      before = places.at(-2),
      run = Math.hypot(...last.map((v, i) => v - before[i])) || 1,
      out = by => last.map((v, i) => v + ((v - before[i]) / run) * by);
    // a finger's rounded tip stands past its last bone by near half its own breadth
    const line = [places[0], ...places.slice(1), out(wide * 0.6), out(wide * 0.95)],
      end = line.length - 1,
      girths = line.map((_, i) => (i === 0 ? wide * KNUCKLE : i === end ? 0 : i === end - 1 ? wide * 0.72 : wide));
    sweepTube(builder, line, { sides: SIDES, radius: (_, i) => girths[i], color: tone() });
    builder.add(sph, tone(), TRS(...places[0], ...[0, 1, 2].map(() => 2 * wide * KNUCKLE)));
    tips.push(out(wide * 0.95));
  }
  const mesh = builder.mesh(material, group, false);
  mesh.castShadow = false;
  group.name = 'what covers a hand';
  wrist.add(group);
  return { group, tips };
}
