/**
 * What people without a house live under, or put up for a season: a shelter of rags against a stump of wall, a screened dwelling on
 * an old footing, a bay of a market's street-long awning, an awning of reeds before a door, and the runs a ruin's wall and a kraal's
 * fence are made of. Each is built into a house kit's builders round the kit frame's origin, its front to +z, and takes its measures
 * and its colours from its own random stream, so copies of a look are alike and looks differ. Worker-safe.
 *
 * ```js
 * const houses = createHouseKit({ shapes: createUnitShapes() }),
 *   kit = houses.kitNew(),
 *   { stoneFence } = createCampShelters();
 * houses.kitAt(kit, 4, 0, 2, 0.3, false, stoneFence, mulberry32(3)); // at x 4, z 2, turned by 0.3
 * ```
 *
 * @level place
 * @need a shelter of rags, an awning over a street, a crumbled wall or a stone fence
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { pickR } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { hungCloth, stretchedCanvas } from '../cloth/hung-cloth.js';
import { C, TRS, createUnitShapes, stick } from '../builder/primitives.js';

/** Metres one bay of an awning runs along its street, a run of crumbled wall and a run of stone fence. */
export const SHELTER_RUNS = Object.freeze({ awning: 4.4, wall: 6, fence: 5 });

/** The colours they are drawn from, sRGB hex: a world gives those of its own that differ. */
export const SHELTER_TONES = Object.freeze({
  canvas: [0xc2b08c, 0xad9874, 0x988364, 0xcabd9e], // undyed and faded cloth
  rag: [0x8a7a64, 0x6e6252, 0x9c8c70, 0x7a5a48],
  wicker: [0xa8925e, 0x9a8454, 0xb49e6a], // and rattan
  reed: [0x8a7c56, 0x7c6e4c, 0x9a8a60], // or dried palm fronds
  brick: [0x9c7a56, 0x8a6a4a, 0xa6865e],
  stone: [0xada08a, 0x9c907c, 0xb8ac96],
  goods: [0x8a6a3a, 0x6a7a3a, 0xa08050, 0x7a4a30], // sacks and baskets
  board: 0x6a5440,
  pole: 0x4e3e2c,
  door: 0x2c241c, // the dark of a doorway
});

/**
 * The builders of shelters, bound to a world's shapes and colours.
 *
 * @param {object} [options]
 * @param {object} [options.shapes] The unit shapes (`createUnitShapes`).
 * @param {Partial<typeof SHELTER_TONES>} [options.tones] The world's own colours beside {@link SHELTER_TONES}.
 * @returns {{ awningBay: Function, crumbledWall: Function, ragShelter: Function, reedAwning: Function, screenDwelling: Function,
 * screenDwellingFar: Function, stoneFence: Function }} Builders, each (kit, random, ...) into a kit's builders. `reedAwning(kit, random, wide, deep)`
 * stands before the front of a hut `wide` by `deep` metres; `crumbledWall(kit, random, height, thick)` takes metres.
 */
export function createCampShelters({ shapes = createUnitShapes(), tones } = {}) {
  const colours = { ...SHELTER_TONES, ...tones },
    { awning: BAY, wall: WALL, fence: FENCE } = SHELTER_RUNS;

  function ragShelter(kit, random) {
    const wide = 2.2 + random() * 1.2,
      rag = C(pickR(random, colours.rag), 0.1, random);
    kit.wall.box(0, -0.3, -0.9, wide + 0.6, 1.1 + random() * 0.5, 0.5, C(pickR(random, colours.brick), 0.06, random)); // the stump it leans on
    const ragged = (u, v) => dim(rag, 0.86 + 0.14 * Math.abs(Math.sin(u * 9 + v * 5)));
    stretchedCanvas(kit.cloth, {
      corners: [
        [-wide / 2, 0.1, 0.95],
        [wide / 2, 0.02, 1.02],
        [wide / 2, 1.06, -0.92],
        [-wide / 2, 1.08, -0.92],
      ],
      color: ragged,
      sag: 0.16,
      give: 0.09,
    });
    for (const s of [-1, 1])
      stick(kit.wood, [s * wide * 0.45, 0, 0.75], [s * wide * 0.42, 0.95, 0.72], 0.03, C(colours.pole, 0.12, random));
  }

  // A low course of old brick, and over it walls of canvas or wicker under a flat cloth roof.
  function screenDwelling(kit, random) {
    const wide = 3.6 + random() * 2.4,
      deep = 3.2 + random() * 2.0,
      foot = 0.5 + random() * 0.5,
      high = foot + 1.5 + random() * 0.3,
      brick = C(pickR(random, colours.brick), 0.06, random),
      screen = C(pickR(random, random() < 0.5 ? colours.wicker : colours.canvas), 0.06, random);
    kit.wall.box(0, -0.3, 0, wide, foot + 0.3, deep, brick);
    for (const [x, z, sx, sz] of [
      [0, deep / 2 - 0.05, wide, 0.06],
      [0, -deep / 2 + 0.05, wide, 0.06],
      [wide / 2 - 0.05, 0, 0.06, deep],
      [-wide / 2 + 0.05, 0, 0.06, deep],
    ])
      kit.cloth.box(x, foot, z, sx, high - foot, sz, dim(screen, 0.92 + random() * 0.1));
    kit.cloth.add(shapes.box, C(pickR(random, colours.canvas), 0.05, random), TRS(0, high + 0.02, 0, wide + 0.3, 0.05, deep + 0.3, 0.04));
    kit.wood.box(wide * 0.2, foot, deep / 2 + 0.03, 0.8, high - foot - 0.2, 0.04, C(colours.door));
  }
  // From afar: its course of brick and the pale screens over it, all in the wall's material.
  function screenDwellingFar(kit, random) {
    kit.wall.box(0, -0.3, 0, 4.8, 1.05, 4.2, C(colours.brick[0], 0, random));
    kit.wall.box(0, 0.75, 0, 4.7, 1.55, 4.1, C(colours.wicker[2], 0, random));
  }

  // Two poles on the street's side and a sheet of faded cloth sloping back to two more, a trestle of goods under it. Bays set end to
  // end along a market make its awning.
  function awningBay(kit, random) {
    const cloth = C(pickR(random, colours.canvas), 0.05, random),
      pole = C(colours.pole, 0.1, random);
    for (const s of [-1, 1]) {
      stick(kit.wood, [s * BAY * 0.5, 0, 1.1], [s * BAY * 0.5, 2.55, 1.1], 0.045, pole);
      stick(kit.wood, [s * BAY * 0.5, 0, -1.6], [s * BAY * 0.5, 2.25, -1.6], 0.045, pole);
    }
    // laced to its poles, so it hangs between them and lifts in a gust
    stretchedCanvas(kit.cloth, {
      corners: [
        [-BAY / 2, 2.55, 1.14],
        [BAY / 2, 2.55, 1.14],
        [BAY / 2, 2.25, -1.64],
        [-BAY / 2, 2.25, -1.64],
      ],
      color: (u, v) => dim(cloth, 0.94 + 0.08 * Math.sin(u * 13 + v * 3)),
      nu: 8,
      sag: 0.17,
      give: 0.13,
    });
    hungCloth(kit.cloth, { x: 0, y: 2.55, z: 1.15, w: BAY, h: 0.42, color: dim(cloth, 0.9), slack: 0.2, seed: cloth[0] }); // the valance
    kit.wood.box(0, 0.75, 0, BAY * 0.7, 0.08, 0.9, C(colours.board, 0.1, random)); // the trestle's board
    for (const s of [-1, 1]) kit.wood.box(s * BAY * 0.3, 0, 0, 0.08, 0.75, 0.8, C(colours.pole, 0.1, random));
    for (let k = 0; k < 4; k++)
      kit.cloth.add(
        shapes.sph,
        C(pickR(random, colours.goods), 0.15, random),
        TRS((k - 1.5) * 0.7, 0.92, (random() - 0.5) * 0.3, 0.5, 0.3, 0.45),
      );
  }

  // Reeds or fronds laid over two poles before a hut's door.
  function reedAwning(kit, random, wide, deep) {
    const reeds = C(pickR(random, colours.reed), 0.08, random),
      reach = 1.6 + random() * 0.6;
    kit.cloth.add(shapes.box, reeds, TRS(0, 2.0, deep / 2 + reach / 2, wide * 0.86, 0.07, reach + 0.2, 0, -0.14));
    for (const s of [-1, 1])
      stick(kit.wood, [s * wide * 0.4, 0, deep / 2 + reach], [s * wide * 0.4, 1.86, deep / 2 + reach], 0.05, C(colours.pole, 0.1, random));
  }

  // A footing of stone blocks under mud brick crumbled to an uneven top, its rubble at its foot.
  function crumbledWall(kit, random, height, thick) {
    const stone = C(pickR(random, colours.stone), 0.05, random),
      brick = C(pickR(random, colours.brick), 0.05, random),
      blocks = 4,
      steps = 5;
    for (let k = 0; k < blocks; k++)
      kit.stone.box(-WALL / 2 + 0.75 + k * 1.5, -0.4, 0, 1.46, 0.9 + random() * 0.15, thick + 0.2, dim(stone, 0.9 + random() * 0.15));
    for (let k = 0; k < steps; k++) {
      const top = Math.max(0.2, height * (0.45 + 0.55 * random()));
      kit.wall.box(-WALL / 2 + (k + 0.5) * (WALL / steps), 0.45, 0, WALL / steps + 0.02, top, thick, dim(brick, 0.9 + random() * 0.15));
    }
    for (let k = 0; k < 3; k++) {
      const place = TRS(
        (random() - 0.5) * WALL,
        0,
        thick * (0.8 + random()),
        0.6 + random() * 0.5,
        0.3 + random() * 0.2,
        0.5 + random() * 0.4,
        random() * TAU,
      );
      kit.rubble.add(shapes.rock, dim(brick, 0.85), place);
    }
  }

  // An arc of a ring of piled stones.
  function stoneFence(kit, random) {
    const stone = C(pickR(random, colours.stone), 0.08, random);
    for (let k = 0; k < FENCE; k++)
      kit.stone.add(
        shapes.rock,
        dim(stone, 0.8 + random() * 0.25),
        TRS(-FENCE / 2 + 0.5 + k, 0, 0, 1.1, 0.8 + random() * 0.3, 0.9, random() * TAU),
      );
  }

  return { awningBay, crumbledWall, ragShelter, reedAwning, screenDwelling, screenDwellingFar, stoneFence };
}
