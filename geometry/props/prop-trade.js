/**
 * What stands about where people trade: barrels, crates and sacks by a wall, a market stall (its night cover: stall-cover.js), a goldsmith's stall, a
 * toll booth and a trough. The goods and the stalls are the engine's things (street-kinds.js) in a street's own colours, taken from its
 * random stream. Each is built into a house kit's builders (`B.wood`, `B.cloth`, ...) round the kit frame's origin, its front to +z.
 * Worker-safe.
 *
 * @level place
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { pickR, seedFrom } from '../../math/numbers/random.js';
import { contactShadowPad } from '../cloth/catenary-canvas.js';
import { C, TRS } from '../builder/primitives.js';
import { HOUSE_PALETTE } from '../builder/house-kit-palette.js';
import { buildFrom } from './barrel-kind.js';
import { foldedCloth } from './sacking.js';
import { standing } from './craft.js';
import { spread } from './spread.js';
import { standsUpright } from './stand-from.js';
import { STREET, standInStreet } from './street-kinds.js';

/**
 * The trade props, bound to a world's shapes, kit frame and palette.
 * @param {object} o
 * @param {object} o.shapes - The unit shapes (`createUnitShapes`).
 * @param {Function} o.kitPush - The house kit frame's push (`createHouseKit`).
 * @param {Function} o.kitPop - The house kit frame's pop.
 * @param {object} [o.palette] - The house palette (`hemp` for rope, `cloths` and `awnings`, sRGB hex choices); a house kit's
 *   `palette`, or the kit's default (`HOUSE_PALETTE`).
 * @param {Function} [o.onStall] - Called as each market stall is begun, with the kit frame where it stands (a world may note
 *   them, to cover their wares at night).
 * @returns {object} Builders, each (B, R, ...) into a kit's builders with a random: `propBarrel(B, R, options)`, `propCrates(B, R, n)`,
 * `propGoods`, `propStall`, `propTollBooth`, `propTrough` and `propGoldStall`.
 */
export function createTradeProps({ shapes, kitPush, kitPop, palette = HOUSE_PALETTE, onStall: noteStall = () => {} }) {
  const { awnings: AWN, cloths: CLOTHS } = palette;
  const FRUIT = [0xb8322a, 0xd8a028, 0x6a9a30, 0xd06a20, 0x7a3a6a];

  // A layout hangs on how many numbers each prop takes from its street's stream, so what no longer asks for one still takes it.
  const pass = (random, numbers) => {
    for (let i = 0; i < numbers; i++) random();
  };

  /**
   * A cask of wine or oil, and the shade it stands in.
   * @param {object} kit A kit's builders.
   * @param {() => number} random Its random stream, from which it takes two numbers.
   * @param {object} [options] As `standOnGround` (on-ground.js) takes them: `x`, `y`, `z`, `size`, and `shade: false` for one on a cart or a floor.
   */
  function propBarrel(kit, random, options) {
    const wood = C(0x5a4330, 0.15, random);
    standInStreet(kit, 'barrel', { wide: 0.65, high: 0.86, wood, seed: seedFrom(random), ...options });
  }

  function propCrates(builders, random, n = 3) {
    for (let nth = 0; nth < n; nth++) {
      const size = 0.5 + random() * 0.3,
        x = (nth - (n - 1) / 2) * 0.75 + (random() - 0.5) * 0.2,
        z = (random() - 0.5) * 0.4,
        wood = C(0x7a6245, 0.2, random),
        yaw = random() * 0.5,
        crate = { wide: size, deep: size, high: size * 0.85, wood, seed: seedFrom(random) };
      standInStreet(builders, 'crate', { x, y: -0.05, z, yaw, ...crate });
      if (random() < 0.35) {
        const smaller = { wide: size * 0.75, deep: size * 0.75, high: size * 0.6, wood: C(0x6d583f, 0.2, random) };
        standInStreet(builders, 'crate', {
          x: x + 0.06,
          y: size * 0.85 - 0.032,
          z,
          yaw: random(),
          ...smaller,
          seed: nth + 2,
          shade: false,
        });
      }
    }
  }
  function propGoods(builders, random) {
    // barrels, crates and sacks left by a wall
    for (let q = 0; q < 2 + ((random() * 3) | 0); q++) {
      const [x, z, size] = [(random() - 0.5) * 2.2, (random() - 0.5) * 1.2, 0.85 + random() * 0.3];
      propBarrel(builders, random, { x, z, size });
    }
    kitPush(1.6, 0, 0, random());
    propCrates(builders, random, 2);
    kitPop();
    // two sacks lying side by side and a third across them
    for (const [z, y, turn] of [
      [-0.25, 0, 0],
      [0.25, 0, 0],
      [0, 0.3, 0.5],
    ]) {
      const cloth = C(0x8a7a5a, 0.15, random);
      standInStreet(builders, 'lyingSack', { x: -1.5, y, z, yaw: turn + (random() - 0.5) * 0.3, cloth, shade: false });
    }
    if (standsUpright(builders))
      contactShadowPad(builders.stain, { x: -1.5, y: 0.015, z: 0, width: 1.25, depth: 1.15, mode: 'uv', pattern: 1 });
  }

  // What lies on one quarter of a stall's counter: a box of fruit, jars or lengths of cloth, by chance.
  function lotOfGoods(random, boxWood) {
    const chance = random(),
      dressed = (name, words) => ({ ...STREET[name], usual: { ...STREET[name].usual, ...words } });
    if (chance < 0.55) {
      const color = C(pickR(random, FRUIT), 0.12, random);
      pass(random, 8);
      return dressed('fruitBox', { wood: boxWood, fruit: { told: { detail: 1, wide: 0.12, high: 0.11, color } } });
    }
    if (chance < 0.8) return dressed('jars', { jars: { told: { wide: 0.16, high: 0.26, color: [0.3, 0.13, 0.07] } } });
    const colors = [0, 1, 2].map(() => {
      const color = C(pickR(random, CLOTHS), 0.15, random);
      pass(random, 1);
      return color;
    });
    return dressed('foldedCloth', { colors });
  }
  function propStall(builders, random) {
    noteStall(); // a world may cover its wares overnight
    const wood = C(0x4a3828, 0.15, random),
      canvas = C(pickR(random, AWN), 0.1, random),
      stripe = C(0xd8cfb8, 0.06, random),
      boxWood = C(0x7a6245, 0.15, random),
      seed = seedFrom(random),
      goods = { things: [0, 1, 2, 3].map(() => lotOfGoods(random, boxWood)) },
      sack = { cloth: C(0x8a7a5a, 0.15, random) };
    pass(random, 1);
    const barrel = { wood: C(0x5a4330, 0.15, random) };
    pass(random, 1);
    standInStreet(builders, 'stall', { wood, canvas, stripe, seed, goods, sack, barrel, frame: { sunk: 0.3 } });
  }

  function propTollBooth(builders, random) {
    // the Watch's booth at a gate, where tolls are taken: rubble walls, a hipped tile roof, a counter at its window; front is +z
    const st = C(0x9a8f7c, 0.06, random),
      dk = [0.03, 0.028, 0.026],
      tim = C(0x5a4632, 0.1, random);
    builders.stone.box(0, -0.3, 0, 2.6, 0.34, 2.3, dim(st, 0.82));
    builders.stone.box(0, 0, 0, 2.4, 2.55, 2.1, st);
    builders.roof.add(shapes.pyr, C(0x8a4a35, 0.08, random), TRS(0, 2.55, 0, 3.3, 1.2, 3.0));
    builders.stone.box(-0.45, 0.95, 1.06, 1.05, 0.85, 0.02, dk);
    builders.wood.box(-0.45, 0.88, 1.2, 1.25, 0.07, 0.36, tim); // the window and the counter under it
    builders.wood.box(-0.45, 1.82, 1.32, 1.2, 0.05, 0.6, tim, 0, -0.5); // its shutter propped up as a hood
    builders.trim.box(0.72, 0, 1.06, 0.72, 1.95, 0.03, dim(tim, 0.8)); // the door
    builders.wood.box(-0.45, 0.94, 1.24, 0.3, 0.06, 0.2, C(0x6a5a40, 0.1, random)); // the toll box
  }
  function propTrough(B, R) {
    // a stone drinking trough for the beasts coming in, kept full from a pipe; front is +z
    const st = C(0x8d8676, 0.08, R);
    B.stone.box(0, 0, 0, 2.4, 0.72, 0.85, st);
    B.stone.box(0, 0.6, 0, 2.2, 0.08, 0.65, [0.05, 0.065, 0.07]);
    B.stone.box(-1.0, 0, -0.55, 0.3, 1.25, 0.3, dim(st, 0.9));
    B.cloth.add(shapes.cyl6, [0.05, 0.05, 0.05], TRS(-1.0, 1.0, -0.38, 0.06, 0.25, 0.06, 0, Math.PI / 2));
    B.stone.box(0, -0.02, 0.62, 2.6, 0.04, 0.5, C(0x5a5448, 0.08, R)); // the wet flags in front of it
  }

  function propGoldStall(builders, random) {
    // a goldsmith's stall: closed with boards, trays of gold on its counter and a coffer on the ledge behind; front is +z
    const wood = C(0x6e5640, 0.15, random),
      canvas = C(pickR(random, [0x9a3a30, 0x2f5a7a, 0xb08a30, 0x5a3a6a, 0x3a6a4a, 0xa05a2a]), 0.1, random),
      stripe = C(0xcfc6b0, 0.05, random),
      gold = { part: spread, on: 'tray.top', things: [STREET.goblet, STREET.dish, STREET.cup], lay: 'strewn', count: 5, gap: 0.01 },
      told = { detail: 2, color: C(0xd8b04a, 0.08, random) },
      things = [0, 1, 2, 3].map(() => {
        const tray = { part: foldedCloth, wide: 0.5, deep: 0.42, high: 0.03, lengths: 1, turned: 0 };
        tray.colors = [C(pickR(random, [0x2a1a2a, 0x1a2a3a, 0x3a1a1a]), 0.2, random)];
        pass(random, 10);
        return { recipe: { tray, gold: { ...gold, told } } };
      }),
      words = {
        wide: 2.62,
        deep: 1.3,
        stripe,
        canvas,
        wood,
        frame: { boarded: ['front', 'sides', 'back'], counter: 0.98, shelf: 0, sunk: 0.1 },
      },
      { frame } = standInStreet(builders, 'stall', {
        ...words,
        goods: { things },
        awning: { stripes: 5 },
        shelf: null,
        barrel: null,
        sack: null,
      });
    buildFrom(STREET, builders, 'coffer', { at: frame.ledge.at.clone().multiply(standing(0.6, 0, 0)), detail: 1, wide: 0.38, deep: 0.2, high: 0.26, wood: C(0x5e4028, 0.1, random) }); // prettier-ignore
  }
  return { propBarrel, propCrates, propGoldStall, propGoods, propStall, propTollBooth, propTrough };
}
