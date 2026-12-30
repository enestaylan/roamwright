/**
 * What a fire on open ground is made from: a ring of stones round its ash and embers, and a felled log to sit on beside it. The legs, the pot
 * and the chain over it are parts of light-parts.js and vessel-parts.js.
 *
 * ```js
 * import { stoneHearth, trunk } from 'roamwright/geometry/props/hearth-parts.js';
 * import { standing } from 'roamwright/geometry/props/craft.js';
 *
 * // a camp's fire at [4, 7] on `groundAt`, and a charred log beside it, in a kit of builders
 * stoneHearth(kit, { at: standing(4, groundAt(4, 7), 7) });
 * trunk(kit, { at: standing(5.4, groundAt(5.4, 7), 7, 1.2), long: 1.8, bark: 0x1e1a17 });
 * ```
 *
 * @level part
 * @need a ring of stones round a fire's ash, or a felled log to sit on
 * @module
 */
import { IcosahedronGeometry } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS, createUnitShapes } from '../builder/primitives.js';
import { builderOf, standAt, within } from './craft.js';
import { writeShared } from './shared-corners.js';
import { turned } from './turned.js';
import { sidesFor } from '../meshes/round-sides.js';

const STONES = 14,
  STONES_OUT = 0.61, // metres from the middle to the stones, at a scale of 1
  HEARTH_TONES = { stone: 0x7a6352, ash: 0x554637, char: 0x352d29, ember: 0xac4821 };
let made = null;
const unitShapes = () => (made ??= { ...createUnitShapes(), coal: new IcosahedronGeometry(0.5, 0).translate(0, 0.1, 0) });

/**
 * Lays a hearth on open ground: a ring of stones round a bed of ash and charred ends, its embers red if it is still in use.
 *
 * @param {object} kit A kit's builders.
 * @param {() => number} random Its random stream.
 * @param {object} [options]
 * @param {number} [options.scale=1] Its size: at 1 the ring is 1.2 m across.
 * @param {boolean} [options.live=true] Whether it burns.
 * @param {[number, number, number]} [options.at] Where its middle lies in the builders' frame, metres.
 * @param {object} [options.stones] The builder its stones go into, if not the kit's rubble.
 * @param {{ stone?: number, ash?: number, char?: number, ember?: number }} [options.tones] sRGB hex.
 * @param {object} [options.shapes] The unit shapes (`createUnitShapes`), and `coal` for a plainer burnt end than their rock.
 * @returns {number} How far out from its middle its stones stand, metres.
 */
export function hearthRing(
  kit,
  random,
  { scale = 1, live = true, at: [x, y, z] = [0, 0, 0], stones = kit.rubble, tones, shapes = { ...unitShapes(), coal: undefined } } = {},
) {
  const { stone, ash, char, ember } = { ...HEARTH_TONES, ...tones };
  for (let i = 0; i < STONES; i++) {
    const a = (i * TAU) / STONES,
      r = (0.58 + random() * 0.04) * scale,
      tone = C(stone, 0.29, random);
    stones.add(
      shapes.rock,
      tone,
      TRS(x + Math.sin(a) * r, y + 0.036, z + Math.cos(a) * r, 0.32 * scale, 0.21 + random() * 0.24, 0.32 * scale, a),
    );
  }
  kit.wood.add(shapes.sph, C(ash), TRS(x, y - 0.014, z, 1.2 * scale, 0.13, 1.2 * scale));
  for (let i = 0; i < 23; i++) {
    const a = 2.4 * i,
      r = random() * 0.42 * scale,
      tone = C(live && i % 3 === 0 ? ember : char, 0.27, random);
    kit.wood.add(
      shapes.coal ?? shapes.rock,
      tone,
      TRS(x + Math.sin(a) * r, y + 0.069, z + Math.cos(a) * r, 0.12, 0.095, 0.36 * scale, a + 0.5),
    );
  }
  return STONES_OUT * scale;
}

/** A ring of stones with a fire in it, or its ashes. Joint: `flame`, in its middle. */
export const stoneHearth = definePart(
  'stoneHearth',
  {
    wide: [1.22, 0.2, 8, 'm'], // across its stones
    lit: [true],
    over: [0.12, 0, 3, 'm'], // how far over the ground the foot of its fire is
    stone: [HEARTH_TONES.stone],
    ash: [HEARTH_TONES.ash],
    char: [HEARTH_TONES.char],
    ember: [HEARTH_TONES.ember],
  },
  (into, told) => {
    const { wide, lit, over, stone, ash, char, ember, seed, detail } = told;
    within(into, 'stone', told, stones =>
      within(into, 'cloth', stones === builderOf(into, 'cloth') ? {} : told, bed =>
        hearthRing({ wood: bed }, mulberry32(seed), {
          scale: wide / (STONES_OUT * 2),
          live: lit,
          stones,
          tones: { stone, ash, char, ember },
          shapes: detail ? unitShapes() : { ...unitShapes(), coal: undefined },
        }),
      ),
    );
    return { flame: standAt(told, [0, over, 0]) };
  },
);

const RIVEN = 0.1; // how far over its heart a trunk is split, of its half thickness

// The face a trunk is split to, over the half of it that is left: long splinters stand and sink along the grain, and catch the light by turns.
function riven(builder, { long, half, detail }, chance, color) {
  const steps = Math.max(2, Math.min(24, Math.round(long / (detail ? 1.2 : 0.5)))),
    grains = detail ? 3 : 5,
    wide = half * 0.95,
    corners = [],
    triangles = [],
    tones = Array.from({ length: grains + 1 }, () => 0.75 + 0.4 * chance());
  for (let step = 0; step <= steps; step++)
    for (let grain = 0; grain <= grains; grain++) {
      const edge = grain % grains && step % steps ? 1 : 0,
        rise = half * (RIVEN + 0.02 + edge * 0.12 * chance()),
        lean = edge * (chance() - 0.5) * 0.5,
        nz = lean / Math.hypot(1, lean);
      corners.push([
        -rise,
        (long * step) / steps,
        wide * ((2 * grain) / grains - 1),
        -Math.sqrt(1 - nz * nz),
        0,
        nz,
        tones[grain] * (0.9 + 0.2 * chance()),
      ]);
      if (!step || !grain) continue;
      const here = step * (grains + 1) + grain,
        under = here - grains - 1;
      triangles.push(under - 1, under, here, under - 1, here, here - 1);
    }
  writeShared(builder, corners, triangles, color);
}

/**
 * A length of a felled trunk lying along x, its bark on, for a seat or a chopping block; or the half of one split down its length, on its back
 * with the riven face up. Joint: `top`.
 */
export const trunk = definePart(
  'trunk',
  {
    long: [1.3, 0.1, 40, 'm'],
    thick: [0.38, 0.05, 2, 'm'],
    upright: [false], // stood on its end
    split: [false], // the half of it, `thick` still the whole one's
    bark: [0x4f3d2c],
    cut: [0x8f7350],
  },
  (into, told) => {
    const { long, thick, upright, split, bark, cut, seed, detail } = told,
      half = thick / 2,
      chance = mulberry32(seed),
      sides = sidesFor(half, detail),
      at = standAt(told, [0, upright ? 0 : half * 0.92, 0]).at, // it has sunk a little under its own weight
      along = upright ? { at } : { at: at.multiply(TRS(-long / 2, 0, 0, 1, 1, 1, 0, 0, -Math.PI / 2).clone()) },
      tone = 0.85 + 0.3 * chance(),
      // of a split one, what was over the face is gone
      drawn = split ? angle => Math.min(1, RIVEN / Math.max(-Math.sin(angle), 1e-6)) : undefined,
      shape = { sides, drawn };
    within(into, 'wood', { ...told, ...along }, builder => {
      const barked = C(bark).map(part => part * tone),
        sawn = C(cut).map(part => part * tone);
      turned(builder, (detail ? [0, 0.6, 1] : [0, 0.35, 0.7, 1]).map(share => [half * (share % 1 ? 0.93 + 0.1 * chance() : 0.96), long * share, 0.9 + 0.2 * chance()]), shape, barked); // prettier-ignore
      const rings = detail ? [[half * 0.96, 0.95], [0, 0.9]] : [[half * 0.96, 0.8], [half * 0.5, 1.1], [0, 0.85]], // prettier-ignore
        face = (up, out) => rings.map(([radius, shade], ring) => [radius, up + (ring ? out : 0), shade]);
      turned(builder, face(long, 0.002), shape, sawn);
      if (!upright) turned(builder, face(0, -0.002).reverse(), shape, sawn);
      if (split) riven(builder, { long, half, detail }, chance, sawn);
    });
    return {
      top: upright
        ? standAt(told, [0, long, 0], thick, thick)
        : standAt(told, [0, split ? half * 1.04 : thick * 0.94, 0], long, thick * 0.6),
    };
  },
);
