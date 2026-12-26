/**
 * Bones by the heap: a mound of ash and bone, one that still glows, and charred bones strewn over the ground.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
 * import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
 * import { ashBoneMound } from 'roamwright/geometry/props/bone-heaps.js';
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 *
 * const builder = new GeometryBuilder();
 * ashBoneMound(builder, createUnitShapes(), mulberry32(4), { x: 0, z: 0, radius: 2, heightAt: () => 0 }); // metres
 * ```
 *
 * @level part
 * @need a heap of bones and ash
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { C, TRS, stick } from '../builder/primitives.js';

/**
 * A small scatter of charred and pale bones lying on a dark smear of char (a street or yard after fire).
 * @param {{ add: Function, box: Function }} sink Geometry builder or remains sink.
 * @param {{ rock: THREE.BufferGeometry }} shapes Unit shapes.
 * @param {() => number} random Seeded random stream.
 * @param {object} o
 * @param {number} o.x The centre's X in sink space, metres.
 * @param {number} o.z The centre's Z in sink space, metres.
 * @param {(x: number, z: number) => number} o.heightAt Ground height sampler in sink space `(x, z) => y`.
 * @param {number} [o.charTone=0x34312d] Char smear sRGB hex.
 * @param {number} [o.boneTone=0xcfc6b0] Pale bone sRGB hex.
 * @param {number} [o.scorchedTone=0x5a5248] Scorched bone sRGB hex.
 * @param {number} [o.zSign=1] Sign applied to Z offsets (`-1` when the caller's frame negates V into Z).
 */
export function charredBoneScatter(
  sink,
  shapes,
  random,
  { x, z, heightAt, charTone = 0x34312d, boneTone = 0xcfc6b0, scorchedTone = 0x5a5248, zSign = 1 },
) {
  const y = heightAt(x, z);
  sink.add(shapes.rock, C(charTone, 0.08, random), TRS(x, y - 0.12, z, 2.4 + random() * 1.5, 0.16, 1.8 + random(), random() * TAU));
  for (let i = 0, n = 4 + ((random() * 4) | 0); i < n; i++) {
    const bx = x + (random() - 0.5) * 2.6,
      bz = z + zSign * (random() - 0.5) * 2;
    sink.box(
      bx,
      heightAt(bx, bz) + 0.03,
      bz,
      0.11,
      0.09,
      0.4 + random() * 0.5,
      C(i % 2 ? boneTone : scorchedTone, 0.1, random),
      random() * TAU,
    );
  }
}

/**
 * A low mound of grey ash over a charred heart with burnt bones lying on and around its slopes.
 * @param {{ add: Function, box: Function }} sink Geometry builder or remains sink.
 * @param {{ rock: THREE.BufferGeometry }} shapes Unit shapes.
 * @param {() => number} random Seeded random stream.
 * @param {object} o
 * @param {number} o.x The centre's X in sink space, metres.
 * @param {number} o.z The centre's Z in sink space, metres.
 * @param {number} o.radius Mound radius, metres.
 * @param {(x: number, z: number) => number} o.heightAt Ground height sampler in sink space `(x, z) => y`.
 * @param {number} [o.ashTone=0x58554f] Ash mound sRGB hex.
 * @param {number} [o.charTone=0x34312d] Charred core sRGB hex.
 * @param {number} [o.boneTone=0xcfc6b0] Burnt bone sRGB hex.
 * @param {number} [o.bones=14] Number of bones strewn over the mound.
 * @param {number} [o.zSign=1] Sign applied to Z offsets (`-1` when the caller's frame negates V into Z).
 */
export function ashBoneMound(
  sink,
  shapes,
  random,
  { x, z, radius, heightAt, ashTone = 0x58554f, charTone = 0x34312d, boneTone = 0xcfc6b0, bones = 14, zSign = 1 },
) {
  const y = heightAt(x, z);
  sink.add(
    shapes.rock,
    C(ashTone, 0.06, random),
    TRS(x, y - 0.5, z, radius * 2, radius * 0.5 + random() * 0.5, radius * 1.7, random() * TAU),
  );
  sink.add(
    shapes.rock,
    C(charTone, 0.08, random),
    TRS(x + (random() - 0.5) * radius * 0.4, y + radius * 0.2, z, radius * 0.9, radius * 0.25, radius * 0.8, random() * TAU),
  );
  for (let i = 0; i < bones; i++) {
    const a = random() * TAU,
      d = radius * (0.2 + random() * 0.9),
      bx = x + Math.cos(a) * d,
      bz = z + zSign * Math.sin(a) * d;
    sink.box(
      bx,
      heightAt(bx, bz) + 0.05 + (1 - d / radius) * radius * 0.22,
      bz,
      0.14,
      0.12,
      0.7 + random() * 0.6,
      C(boneTone, 0.08, random),
      random() * TAU,
    );
  }
}

/**
 * A dark smouldering heap of ash and char domes with pale bones sticking out around its skirts.
 * @param {{ add: Function }} sink Geometry builder or remains sink.
 * @param {{ dome: THREE.BufferGeometry }} shapes Unit shapes.
 * @param {() => number} random Seeded random stream.
 * @param {object} o
 * @param {number} o.x The centre's X, metres.
 * @param {number} o.y Ground Y, metres.
 * @param {number} o.z The centre's Z, metres.
 * @param {number} [o.size=1.4] Scale factor.
 * @param {number} [o.charTone=0x231d19] Outer char dome sRGB hex.
 * @param {number} [o.emberTone=0x3a2c24] Inner ash/ember dome sRGB hex.
 * @param {number} [o.boneTone=0xb3a98f] Pale bone sRGB hex.
 * @param {number} [o.bones=6] Number of bones around the heap.
 */
export function emberBoneHeap(
  sink,
  shapes,
  random,
  { x, y, z, size = 1.4, charTone = 0x231d19, emberTone = 0x3a2c24, boneTone = 0xb3a98f, bones = 6 },
) {
  sink.add(shapes.dome, C(charTone, 0.1, random), TRS(x, y - 0.05, z, 1.5 * size, 0.42 * size, 1.3 * size, random() * TAU));
  sink.add(shapes.dome, C(emberTone, 0.1, random), TRS(x + 0.3, y, z - 0.2, 0.9 * size, 0.3 * size, 0.8 * size, random() * TAU));
  for (let k = 0; k < bones; k++) {
    const a = random() * TAU,
      r = (0.4 + random() * 0.9) * size;
    stick(
      sink,
      [x + Math.cos(a) * r, y + 0.05, z + Math.sin(a) * r],
      [x + Math.cos(a) * r + (random() - 0.5) * 0.5, y + 0.12, z + Math.sin(a) * r + (random() - 0.5) * 0.5],
      0.035,
      C(boneTone, 0.1, random),
    );
  }
}
