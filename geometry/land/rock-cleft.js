/**
 * A cleft split through rock: broken slabs shoulder to shoulder on both its sides, ledges along their foot, higher ones behind, and a stretch
 * where slabs that lean together close over it; and a wall across it, faced with such slabs.
 *
 * ```js
 * import { stoneShape } from 'roamwright/geometry/stones/stones.js';
 * import { rockCleft } from 'roamwright/geometry/land/rock-cleft.js';
 *
 * const slab = stoneShape('broken', { seed: 4 });
 * rockCleft(into, slab, { halfWidth: z => 3 + Math.sin(z * 0.2), from: -40, to: 20, roofed: z => z < -10, tones: [0x6a6867, 0x81776b] });
 * ```
 *
 * @level part
 * @need a narrow way split through rock, partly roofed, and a hewn wall across it
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { C, TRS } from '../builder/primitives.js';

/**
 * Splits the cleft along z, its floor at 0.
 *
 * @param {{ add: Function, box: Function }} rock What takes its stones: a builder, or `createRemains` where they are drawn as instances.
 * @param {import('three').BufferGeometry} slab One broken stone a metre each way (`wornStone`, `stoneShape`).
 * @param {object} options
 * @param {(z: number) => number} options.halfWidth Half how wide it is there, metres.
 * @param {number} options.from Where it starts along z, metres; `to` where it ends.
 * @param {number} options.to
 * @param {(z: number) => boolean} [options.roofed] Whether it is closed overhead there. Nowhere, if not said.
 * @param {number} [options.high=14] How high its sides stand, metres.
 * @param {number} [options.roof=8.3] How high over the floor it is closed.
 * @param {number[]} [options.ends=[]] Where along z a row of tall slabs shuts it. Under its roof there is a mass of rock behind them, down to the floor.
 * @param {number[]} [options.tones] Its colours, the first the commonest.
 * @param {() => number} [options.random] Its numbers, each in [0, 1).
 * @param {(box: { x: number, z: number, hx: number, hz: number }) => void} [options.block] Told each stretch that stops a walker.
 */
export function rockCleft(
  rock,
  slab,
  {
    halfWidth,
    from,
    to,
    roofed = () => false,
    high = 14,
    roof = 8.3,
    ends = [],
    tones = [0x6a6867, 0x81776b],
    random = mulberry32(41),
    block,
  },
) {
  const stone = () => C(tones.length > 1 && random() < 0.3 ? tones[1 + Math.floor(random() * (tones.length - 1))] : tones[0], 0.2, random);
  for (let z = from; z <= to; z++) {
    const width = halfWidth(z),
      closed = roofed(z);
    for (const side of [-1, 1]) {
      const x = side * (width + 0.98);
      block?.({ x: side * (width + 2.7), z, hx: 3, hz: 0.63 });
      rock.add(
        slab,
        stone(),
        TRS(x, 1.23, z, 2.14, 3.3 + random(), 1.62 + random() * 0.5, (random() - 0.5) * 0.26, 0, side * (random() - 0.45) * 0.18),
      );
      if (z % 2) continue;
      const rise = closed ? roof - 0.3 + random() : high - 1 + 4 * random();
      rock.add(
        slab,
        stone(),
        TRS(x + side * 0.72, 2 + rise * 0.5, z, 4 + random(), rise + 1.5, 3.2 + random() * 1.8, 0.09, 0, -side * 0.08),
      );
      for (let i = 0; i < 3; i++)
        rock.add(
          slab,
          stone(),
          TRS(
            x - side * 0.47,
            0.37 + random() * 2.5,
            z + 0.6 * random(),
            1.33,
            0.12 + random() * 0.4,
            0.8 + 1.2 * random(),
            random() * 0.25,
            0.27,
          ),
        );
    }
    if (!closed || z % 2) continue;
    // the slabs that have closed over it, and rock behind them so that no sky shows between
    const reach = width + 4.1;
    rock.box(0, roof + 0.7, z, 2 * reach, 6.3, 2.14, stone());
    for (let i = -2; i <= 2; i++) {
      const low = roof + random() * 1.8 - 0.58 * Math.abs(i);
      rock.add(slab, stone(), TRS(i * reach * 0.39, low, z, 0.62 * reach, 5.3, 4.1, random() * 0.17, 0.16, 0.21 * i));
      rock.add(slab, stone(), TRS(i * reach * 0.39, roof + 6.5, z, 0.62 * reach, 2 + 4 * random(), 4.6, random() * 0.47, 0.17));
    }
  }
  for (const z of ends) {
    const width = halfWidth(z) + 1;
    block?.({ x: 0, z, hx: width, hz: 0.97 });
    if (roofed(z)) rock.box(0, -0.35, z + (z * 2 < from + to ? -0.36 : 0.36), 2 * width, roof + 3.7, 1.65, stone());
    for (let i = -5; i <= 5; i++) rock.add(slab, stone(), TRS(i * 1.7, 7.8, z, 3.6, 18 + random() * 2.2, 1.56, random() * 0.36));
  }
}

/**
 * Faces both sides of a wall across the way with split slabs, as if it had been hewn from the rock that is there.
 *
 * @param {{ add: Function }} rock What takes its stones.
 * @param {import('three').BufferGeometry} slab One broken stone a metre each way.
 * @param {object} [options] Metres.
 * @param {number} [options.z=0] Where the wall stands, along z.
 * @param {number} [options.thick=1.7] How thick it is.
 * @param {number} [options.from=2.6] How far from the middle the first slab stands: beside the way through it.
 * @param {number} [options.to=12] And the last.
 * @param {number} [options.step=0.84]
 * @param {[number, number]} [options.high=[4.5, 7.5]] The least and the most.
 * @param {number[]} [options.tones] Its colours, the first the commonest.
 * @param {number} [options.vary=0.13] How far a slab's tone may stray.
 * @param {() => number} [options.random] Its numbers, each in [0, 1).
 */
export function hewnFace(
  rock,
  slab,
  {
    z = 0,
    thick = 1.7,
    from = 2.6,
    to = 12,
    step = 0.84,
    high: [low, tall] = [4.5, 7.5],
    tones = [0x79736e],
    vary = 0.13,
    random = mulberry32(42),
  } = {},
) {
  for (const side of [-1, 1])
    for (let out = from; out <= to; out += step)
      for (const face of [-1, 1]) {
        const high = low + (tall - low) * random(),
          tone = C(tones[Math.floor(random() ** 2 * tones.length)], vary, random);
        rock.add(slab, tone, TRS(side * out, high * 0.44, z + (face * thick) / 2, step * 1.44, high, 0.48 + random() * 0.32, 0, 0, side * (random() * 0.11 - 0.06))); // prettier-ignore
      }
}
