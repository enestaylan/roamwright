/**
 * Trunks as old as a wood: thick, furrowed from foot to crown and turned on themselves, living or long since stone; and a face cut into one, or into
 * a standing stone, brows and eyes, a nose and the folds of its cheeks. Each is as round as what it is cut into.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { cutFace, furrowedTrunk } from 'roamwright/geometry/props/old-trunk-parts.js';
 *
 * const into = new GeometryBuilder();
 * const { face } = furrowedTrunk(into, { high: 7, thick: 2.6, furrows: 9, looks: 2.6 });
 * cutFace(into, { at: face.at, fits: face, wide: 1.6, high: 2.2 });
 * ```
 *
 * @level part
 * @need a great old furrowed trunk, of wood or of stone; a face carved in a tree or in a standing stone
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { standAt, within, withinRock } from './craft.js';
import { limb } from './limb.js';

const SIDES = [40, 24, 14],
  ROWS = [22, 10, 5],
  // turned to stone it is drawn as natural rock is, no wall's joints laid over it
  write = (into, own, make) => (own.stuff === 'rock' ? withinRock(into, own, make) : within(into, own.stuff, own, make));

/**
 * A trunk of folds that run up it, fork and close again. Joints: `top`; `face`, on its bark at the height it is `looks`, facing its front, with how
 * round it is there; and `roots`, round its foot, each as thick and long as a root of it would be.
 */
export const furrowedTrunk = definePart(
  'furrowedTrunk',
  {
    high: [6, 0.2, 80, 'm'],
    thick: [1.8, 0.05, 20, 'm'], // across, a little over its foot
    narrows: [0.6, 0.02, 1.5], // how thick it is at its top, a share of that
    flare: [0.3, 0, 2], // how much wider its foot is
    furrows: [9, 0, 40], // how many run round it
    deep: [0.06, 0, 0.5], // how deep they are, a share of its girth
    twist: [0.5, -7, 7, 'radians'], // how far it turns on its way up
    leans: [0, 0, 20, 'm'], // how far its top stands from over its foot
    crown: [0.12, 0, 0.6], // how much of its height closes over to its top
    looks: [2, 0, 80, 'm'], // how high its face is
    roots: [0, 0, 14],
    sunk: [0.4, 0, 6, 'm'],
    bark: [0x54463a], // on the folds
    hollow: [0x2c2624], // between them, and at its foot
    stuff: ['wood'], // or 'rock', turned to stone
  },
  (into, own) => {
    const { high, thick, narrows, flare, furrows, deep, twist, leans, crown, roots, sunk, detail } = own,
      chance = mulberry32(own.seed),
      phase = chance() * TAU,
      away = chance() * TAU,
      whole = high + sunk,
      half = thick / 2,
      bark = C(own.bark),
      hollow = C(own.hollow),
      fold = (a, share) =>
        Math.sin(furrows * a + Math.sin(6 * share + a + phase)) + 0.5 * Math.cos(Math.round(furrows * 0.65) * a - share * 9),
      girth = share =>
        half *
        (lerp(1, narrows, share) + flare * Math.exp((-share * whole) / thick)) *
        Math.sqrt(Math.min(1, (1.002 - share) / Math.max(crown, 1e-3))),
      // on its bark, `a` radians round it from its front where it leaves the ground
      point = (a, share) => {
        const turn = a + share * twist,
          out = girth(share) * (1 + deep * fold(a, share));
        return [
          Math.sin(turn) * out + share * leans * Math.sin(away),
          share * whole - sunk + share * share * thick * 0.12 * Math.cos(a + phase) * (1 - share),
          Math.cos(turn) * out + share * leans * Math.cos(away),
        ];
      };
    write(into, own, builder =>
      sampleSurface(
        builder,
        Math.max(SIDES[detail], detail > 1 ? 0 : furrows * 2),
        ROWS[detail],
        (u, share) => point(u * TAU, share),
        (u, share) => (share < 0.09 || fold(u * TAU, share) < -0.15 ? hollow : bark),
        { blend: true, flip: true },
      ),
    );
    const at = (own.looks + sunk) / whole,
      [x, y, z] = [Math.sin(away) * at * leans, own.looks, Math.cos(away) * at * leans],
      round = girth(at) * (1 + deep * 0.6);
    return {
      top: standAt(own, [leans * Math.sin(away), high, leans * Math.cos(away)], girth(0.8) * 2),
      face: { ...standAt(own, [x, y, z + round], round * 1.6), round },
      roots: Array.from({ length: roots }, (_, i) => {
        const turn = (i / roots) * TAU + chance() * 0.6,
          out = half * 0.8;
        return {
          ...standAt(own, [Math.sin(turn) * out, thick * 0.12, Math.cos(turn) * out], thick * 0.3, undefined, { turn }),
          long: thick * (0.9 + 0.7 * chance()),
          over: thick * 0.12,
        };
      }),
    };
  },
);

/** A face on what it is cut into: brows over two eyes, a nose, folds down its cheeks. It stands proud by `proud`, bent round `round`. */
export const cutFace = definePart(
  'cutFace',
  {
    wide: [0.8, 0.05, 20, 'm'],
    high: [1.1, 0.05, 20, 'm'],
    round: [null, 0.02, 40, 'm'], // the radius of what it is cut into; null, its joint's, or flat
    proud: [0.03, 0, 1, 'm'],
    line: [0.11, 0.01, 1], // how thick a brow is, a share of its breadth
    nose: [true],
    mouth: [0, 0, 1], // how wide its mouth is, a share of its breadth; none at 0
    folds: [4, 0, 12], // forked cuts down each cheek
    light: [0xb48967], // the brows and the cuts
    dark: [0x261f23], // the eyes
    middle: [0x493734], // the nose, and the folds beside it
    stuff: ['wood'], // or 'rock', in a standing stone
  },
  (into, own) => {
    const { wide, high, folds, detail } = own,
      round = own.round ?? own.fits?.round ?? null,
      chance = mulberry32(own.seed),
      [light, dark, middle] = [own.light, own.dark, own.middle].map(color => C(color)),
      thick = wide * own.line,
      sides = detail > 1 ? 3 : 4,
      // across by half its breadth and up by its height, on the bent face
      on = ([across, up], proud = own.proud) => {
        const x = (across * wide) / 2,
          y = up * high;
        return round ? [Math.sin(x / round) * (round + proud), y, Math.cos(x / round) * (round + proud) - round] : [x, y, proud];
      };
    write(into, own, builder => {
      const cut = (points, share, color, tip = 0.3) =>
        limb(
          builder,
          points.map(point => on(point)),
          { thick: thick * share, tip, sides, chance },
          color,
        );
      for (const side of [-1, 1]) {
        const mark = points => points.map(([across, up]) => [side * across, up]);
        cut(
          mark([
            [0.05, 0.3],
            [0.45, 0.4],
            [0.8, 0.38],
          ]),
          1,
          light,
        );
        cut(
          mark([
            [0.14, 0.24],
            [0.4, 0.29],
            [0.62, 0.26],
          ]),
          0.75,
          dark,
          0.5,
        );
        cut(
          mark([
            [0.72, 0.28],
            [0.46, 0.02],
            [0.2, -0.2],
          ]),
          0.85,
          middle,
        );
        cut(
          mark([
            [0.08, 0.06],
            [0.22, 0.02],
            [0.34, 0.04],
          ]),
          0.5,
          dark,
        );
        for (let i = 0; i < folds; i++) {
          const across = 0.92 + 0.08 * Math.sin(i * 5),
            up = 0.12 - i * 0.17;
          cut(
            mark([
              [across, up],
              [across - 0.24, up + 0.12],
            ]),
            0.34,
            light,
          );
          cut(
            mark([
              [across, up],
              [across + 0.2, up + 0.08 + 0.06 * chance()],
            ]),
            0.3,
            light,
          );
        }
      }
      if (own.nose)
        cut(
          [
            [0, 0.3],
            [0, 0.08],
            [0, -0.06],
          ],
          1.2,
          middle,
          0.8,
        );
      if (own.mouth)
        cut(
          [-1, -0.45, 0, 0.45, 1].map(across => [across * own.mouth, -0.32 - 0.03 * across ** 2]),
          0.7,
          dark,
          0.6,
        );
    });
    return { middle: { at: own.at ? own.at.clone() : new Matrix4() } };
  },
);
