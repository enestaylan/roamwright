/**
 * A cave of piled rock that a film or a game goes into: chambers walled and roofed with boulders, open into each other, with one mouth that all its
 * daylight comes in by, on a floor of beaten rock. It is a closed shell and stands on any ground, over the edge of a cliff too, for rock goes down
 * under its walls.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { boulderCave } from 'roamwright/geometry/land/boulder-cave.js';
 *
 * const [rock, floor] = [new GeometryBuilder(), new GeometryBuilder()];
 * boulderCave(rock, floor, {
 *   chambers: [{ x: 0, z: 0, rx: 5.6, rz: 4.6, high: 4.2 }, { x: 0.8, z: -7.4, rx: 3.8, rz: 3.3, high: 3.6 }],
 *   mouth: { half: 1.6, z: -10.7 }, // in the last chamber's wall, towards -z
 *   chips: { count: 520, tones: [0xb8b2a4, 0x9a968e] },
 * });
 * ```
 *
 * @level part
 * @need the inside of a cave, with its mouth, that people walk and sit in
 * @module
 */
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { C, TRS, defaultUnitShapes } from '../builder/primitives.js';

const FOOTING = 3; // metres, how broad and how deep the rock is that goes down under a wall

/**
 * One chamber.
 *
 * @typedef {object} CaveChamber
 * @property {number} x Its middle, metres.
 * @property {number} z
 * @property {number} rx Half its reach along x and z.
 * @property {number} rz
 * @property {number} high Its roof, over its middle.
 */

/**
 * Builds it. Where two chambers' rounds cross, the wall is left out and one goes through.
 *
 * @param {import('../builder/builder.js').GB} rock Takes the walls and the roof.
 * @param {import('../builder/builder.js').GB} floor Takes the floor and what lies on it.
 * @param {object} cave
 * @param {CaveChamber[]} cave.chambers The last has the mouth.
 * @param {{ half: number, z: number }} cave.mouth Half its breadth, metres, and where it opens, towards -z.
 * @param {number[]} [cave.stones] The rock's colours, sRGB. The third is in the shade: footings and what closes the roof.
 * @param {number} [cave.beaten=0x4a3a2c] The floor's.
 * @param {{ count: number, tones: number[], near?: number }} [cave.chips] What is strewn over the floor: `count` chips and slivers, so large a share of
 *   them (0.27) close about the first chamber's middle, where somebody worked.
 * @param {number} [cave.seed=1]
 * @param {{ rock: object, box: object }} [cave.shapes] The unit shapes it is piled up of.
 */
export function boulderCave(
  rock,
  floor,
  { chambers, mouth, stones = [0x6e6a62, 0x7a756b, 0x5e5a53, 0x868076], beaten = 0x4a3a2c, chips, seed = 1, shapes = defaultUnitShapes() },
) {
  const random = mulberry32(seed),
    last = chambers.at(-1),
    shaded = stones[2] ?? stones[0],
    inside = (room, x, z, grow = 0) => ((x - room.x) / (room.rx + grow)) ** 2 + ((z - room.z) / (room.rz + grow)) ** 2 < 1,
    // the way through to another chamber, and the mouth
    open = (room, x, z) =>
      chambers.some(other => other !== room && inside(other, x, z, -0.4)) ||
      (room === last && z < room.z && Math.abs(x - room.x) < mouth.half + 0.4),
    // from about the floor to near three metres under it, so that rock and no flat underside shows where the ground falls away beside it
    footing = (x, z) => rock.add(shapes.rock, C(shaded, 0.08, random), TRS(x, -1.6, z, FOOTING, 4, FOOTING, random() * 6));

  for (const room of chambers) {
    const { rx, rz, high } = room,
      round = Math.ceil((TAU * Math.max(rx, rz)) / 1.6);
    for (let k = 0; k < round; k++) {
      const a = (k / round) * TAU,
        x = room.x + Math.cos(a) * (rx + 0.7),
        z = room.z + Math.sin(a) * (rz + 0.7);
      if (open(room, x, z)) continue;
      footing(x, z);
      for (let tier = 0; tier < 3; tier++) {
        const size = 1.8 + random() * 1.4,
          lean = tier * 0.35, // each in a little over the last, as a cave's walls close to its roof
          at = [x - Math.cos(a) * lean, tier * (high / 3) + size * 0.3, z - Math.sin(a) * lean];
        rock.add(shapes.rock, C(pickR(random, stones), 0.1, random), TRS(...at, size, size * 1.1, size, random() * 6, random() * 0.4));
      }
    }
    // rock behind the walls' top, up under the cap, so that no chink shows the sky
    for (let k = 0; k < round; k++) {
      const a = ((k + 0.5) / round) * TAU,
        x = room.x + Math.cos(a) * (rx + 1.6),
        z = room.z + Math.sin(a) * (rz + 1.6);
      if (!open(room, x, z)) rock.add(shapes.rock, C(shaded, 0.08, random), TRS(x, high + 0.4, z, 2.6, 3, 2.6, random() * 6));
    }
    // the roof: slabs over all of it, lowest at the rim, and a cap over them that stops short of the mouth
    for (let x = room.x - rx; x <= room.x + rx; x += 2.2)
      for (let z = room.z - rz; z <= room.z + rz; z += 2.2) {
        if (!inside(room, x, z, 1.2)) continue;
        const out = ((x - room.x) / rx) ** 2 + ((z - room.z) / rz) ** 2;
        rock.add(shapes.rock, C(pickR(random, stones), 0.1, random), TRS(x, high * (1 - 0.25 * out) + 0.6, z, 3.2, 1.2, 3.2, random() * 6));
      }
    const from = room === last ? Math.max(room.z - rz - 2, mouth.z + 1.4) : room.z - rz - 2,
      to = room.z + rz + 2;
    rock.add(shapes.box, C(shaded, 0.06, random), TRS(room.x, high + 1.5, (from + to) / 2, (rx + 2) * 2, 1, to - from));
  }

  // the mouth's jambs, down into the ground, and its lintel
  for (const side of [-1, 1]) {
    const x = last.x + side * (mouth.half + 0.9);
    rock.add(shapes.rock, C(stones[1] ?? shaded, 0.08, random), TRS(x, 0.9, mouth.z + 0.6, 1.8, 4.4, 1.6, random() * 6));
    footing(x, mouth.z + 0.6);
  }
  rock.add(shapes.rock, C(stones[0], 0.08, random), TRS(last.x, last.high, mouth.z + 0.8, mouth.half * 2 + 2.6, 1.2, 2, 0.1));

  // the floor, in strips cut to each chamber's oval, so that no corner reaches out past the walls to hang over falling ground
  for (const room of chambers) {
    const from = room === last ? mouth.z + 1 : room.z - room.rz - 0.4,
      to = room.z + room.rz + (room === last ? 0 : 0.6);
    for (let z = from; z < to - 0.01; z += 0.8) {
      const end = Math.min(z + 0.8, to),
        far = Math.max(Math.abs(z - room.z), Math.abs(end - room.z)) / (room.rz + 0.6),
        wide = 2 * (room.rx + 0.6) * Math.sqrt(Math.max(0, 1 - far * far));
      if (wide > 0.4) floor.add(shapes.box, C(beaten), TRS(room.x, -0.04, (z + end) / 2, wide, 0.1, end - z));
    }
  }
  if (!chips) return;
  const { count, tones, near = 0.27 } = chips;
  for (let i = 0; i < count; i++) {
    const share = i / count,
      room = share < 0.73 ? chambers[0] : last,
      a = random() * TAU,
      out = Math.sqrt(random()) * (share < near ? 0.45 : 0.95),
      size = 0.06 + random() * 0.2,
      x = room.x + Math.cos(a) * room.rx * out,
      z = room.z + Math.sin(a) * room.rz * out,
      chip = [C(pickR(random, tones), 0.12, random), TRS(x, size * 0.12, z, size, size * 0.3, size * 0.7, random() * 6, random() * 0.3)];
    if (z > mouth.z + 1.1) floor.add(shapes.rock, ...chip);
  }
}
