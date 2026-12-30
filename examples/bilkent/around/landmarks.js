/**
 * What one knows Ankara's skyline by, in its true place and size: the tower Atakule and the mosques of Kocatepe and Ahmet Hamdi Akseki. Metres from the main square; x runs east, z south.
 * @module
 */
import { domeOf, mosqueParts } from 'roamwright/geometry/towns/far-bodies.js';

const CONCRETE = 0xdcd8cc,
  GLASS = 0x4d5f68,
  LEAD = 0x737d85,
  STONE = 0xd9d2c2,
  // Kocatepe and its forecourt stand on a high terrace, shops and a car park within it
  TERRACE = 7;

/** As `buildFarHouses` takes its `marks`. */
export const LANDMARKS = [
  {
    ...{ x: 9143, z: -1903, turn: 0 },
    parts: [
      { turned: [[5.4, -6], [4.3, 30], [3.9, 84]], sides: 12, wall: CONCRETE, isLit: true },
      // the head: a bowl, the glass of the two restaurants, the terrace round it, and the dome
      { turned: [[3.9, 82], [12.5, 91], [13.4, 92]], sides: 20, wall: CONCRETE, isLit: true },
      { turned: [[12.9, 92], [12.9, 99]], sides: 20, wall: CONCRETE, windows: { kind: 2, bay: 3, storey: 3.5 } },
      { turned: [[13.8, 99], [13.8, 100.4], [10.6, 100.4]], sides: 20, wall: CONCRETE, isLit: true },
      { turned: domeOf(10.6, 100.4, 10.2), sides: 20, wall: GLASS, isLit: true },
      { turned: [[0.9, 109], [0.6, 117], [0, 125]], sides: 6, wall: 0xc4c2bb },
    ],
  },
  {
    // toward Mecca, some twenty degrees east of south
    ...{ x: 9322, z: -5650, turn: -0.35, clear: 62 },
    parts: [
      { block: [104, 118], from: -8, to: TERRACE, wall: STONE, roof: 0xb9b3a6, windows: { kind: 3, bay: 6, storey: 5 } },
      ...mosqueParts({ long: 64, deep: 67, high: 25, radius: 12.75, top: 48.5, tall: 88, balconies: 3, isGreat: true, foot: 0, wall: STONE, lead: LEAD, windows: { kind: 5, bay: 5, storey: 6 } }),
    ],
  },
  {
    ...{ x: 1182, z: -4152, turn: 1.18, clear: 48 },
    parts: mosqueParts({ long: 70, deep: 62, high: 14, radius: 16.5, top: 37, tall: 66, isGreat: true, foot: -5, wall: 0xdcd6ca, lead: 0x7d8a94, windows: { kind: 5, bay: 5, storey: 7 } }),
  },
]; // prettier-ignore
