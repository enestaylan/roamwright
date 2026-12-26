/**
 * Skulls, of a person and of a beast, on the ground with their faces to +x. The rest of the bones are in skeleton-parts.js; what is told of
 * `skeleton` and `carcass` puts them together (remains-kinds.js).
 *
 * ```js
 * beastSkull(into, { long: 0.5, horns: 0.35 });
 * ```
 *
 * @level part
 * @need a skull of my own, of a person or a beast
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt } from './craft.js';
import { laidDown } from './limb.js';

const BONE = 0xcabd9f,
  SOCKET = 0.14, // how bright the hollow of an eye is beside the bone round it
  bump = (a, middle, wide) => Math.exp(-(((a - middle) / wide) ** 2));

// How far a person's skull stands out from the middle of its braincase, and how bright it is, by the way one looks from there: `round` from its
// face towards its left, `up` from the level, radians. Its height is 1.
function skullAt(round, up) {
  const side = Math.abs(round),
    [c, s] = [Math.cos(up), Math.sin(up)],
    egg = 1 / Math.hypot((c * Math.sin(round)) / 0.355, s / 0.385, (c * Math.cos(round)) / (Math.cos(round) > 0 ? 0.4 : 0.5)),
    socket = bump(side, 0.45, 0.24) * bump(up, -0.14, 0.21),
    nose = bump(side, 0, 0.1 + 0.1 * sstep(-0.3, -0.6, up)) * bump(up, -0.47, 0.14),
    cheek = bump(side, 0.82, 0.2) * bump(up, -0.42, 0.13),
    brow = bump(side, 0.4, 0.34) * bump(up, 0.1, 0.09),
    temple = bump(side, 1.2, 0.3) * bump(up, -0.08, 0.24),
    face = bump(side, 0, 0.62) * bump(up, -0.82, 0.36),
    teeth = side < 0.55 && up > -1.02 && up < -0.86;
  return {
    out: egg + face * 0.2 + cheek * 0.055 + brow * 0.03 - socket * 0.15 - nose * 0.09 - temple * 0.045,
    tone:
      (1 - (1 - SOCKET) * sstep(0.3, 0.56, socket)) *
      (1 - 0.82 * sstep(0.45, 0.8, nose)) *
      (1 - temple * 0.18) *
      (teeth && Math.cos(side * 46) < -0.55 ? 0.5 : 1),
  };
}

/** A person's skull, or that of one of their kin, on the ground, its face to +x and a little up. Joint: `top`. */
export const skull = definePart(
  'skull',
  {
    high: [0.21, 0.01, 20, 'm'], // with its jaw
    wide: [1, 0.4, 2], // beside its height, 1 as a grown person's
    brow: [0, 0, 1], // how far its brow stands out, as an ape's
    tusks: [0, 0, 1], // how long the teeth of its lower jaw are, a share of its height
    jaw: [true], // or it was lost, and the skull lies lower
    tipped: [0.12, -3.2, 3.2, 'radians'], // how far its face looks up
    bones: [BONE],
    worn: [0.3, 0, 1], // how weathered: grey and stained in its hollows
  },
  (into, own) => {
    const { high, wide, brow, tusks, jaw, tipped, bones, worn, detail, seed } = own,
      chance = mulberry32(seed),
      color = C(bones),
      [columns, rows] = [[34, 24], [20, 15], [12, 9]][detail], // prettier-ignore
      stains = [chance() * 6, chance() * 6],
      [cos, sin] = [Math.cos(tipped), Math.sin(tipped)],
      low = jaw ? 0 : 0.2,
      // from its own frame, its face to +z, to the ground, its face to +x and tipped up round the back of its head
      lay = (x, y, z) => {
        const [forth, rise] = [z + 0.4, y - low];
        return [(forth * cos - rise * sin - 0.4) * high, Math.max(0, (rise * cos + forth * sin) * high), -x * wide * high];
      };
    laidDown(into, 'clay', own, write => {
      write(
        Array.from({ length: rows + 1 }, (_, r) => {
          // finer round the face than over the crown
          const up = lerp(-Math.PI / 2, Math.PI / 2, (r / rows) ** 1.12);
          return Array.from({ length: columns }, (__, k) => {
            const t = (k / columns) * 2 - 1,
              round = Math.PI * Math.sign(t) * Math.abs(t) ** 1.45,
              { out, tone } = skullAt(round, up),
              reach = out + brow * 0.09 * bump(Math.abs(round), 0.35, 0.5) * bump(up, 0.08, 0.12),
              y = 0.61 + Math.sin(up) * reach,
              flat = Math.max(y, Math.cos(round) > 0.3 ? 0.17 : 0.25), // its underside
              stain = 1 - worn * 0.22 * (0.5 + 0.5 * Math.sin(round * 5 + stains[0]) * Math.sin(up * 7 + stains[1]));
            return [...lay(Math.cos(up) * Math.sin(round) * reach, flat, Math.cos(up) * Math.cos(round) * reach - 0.04), tone * stain];
          });
        }),
        color,
      );
      if (!jaw) return;
      // the lower jaw: from under one ear round the chin to the other
      const steps = [14, 10, 6][detail];
      write(
        Array.from({ length: steps + 1 }, (_, i) => {
          const t = (i / steps) * 2 - 1,
            side = Math.abs(t),
            back = sstep(0.62, 1, side),
            x = Math.sign(t) * lerp(0, 0.235, Math.min(1, side * 1.45) ** 0.75),
            z = lerp(0.33, 0.03, Math.min(1, side * 1.25) ** 1.7) - 0.05 * back,
            y = lerp(0.115, 0.33, back),
            [tall, thick] = [lerp(0.085, 0.13, side), lerp(0.05, 0.028, side)];
          return [
            [1, 0],
            [0.7, 1],
            [-0.7, 1],
            [-1, 0],
            [-0.7, -1],
            [0.7, -1],
          ].map(([v, w]) => [
            // prettier-ignore
            ...lay(x + Math.sin(t * 1.5) * w * thick, y + v * tall * (1 - back * 0.2), z + Math.cos(t * 1.5) * w * thick),
            v === 1 && side < 0.6 && i % 2 ? 0.62 : 0.92 - 0.12 * worn,
          ]);
        }),
        color,
      );
      if (tusks)
        for (const side of [-1, 1])
          write(
            [0, 0.5, 1].map(t =>
              Array.from({ length: 5 }, (_, k) => {
                const a = (k / 5) * TAU,
                  r = 0.045 * (1 - t * 0.96);
                return lay(side * (0.12 + 0.05 * t) + Math.sin(a) * r, 0.13 + t * tusks, 0.36 + 0.05 * Math.sin(t * 2) + Math.cos(a) * r);
              }),
            ),
            dim(color, 1.12),
          );
    });
    return { top: standAt(own, [0, high * (1 - low), 0], high * 0.4, high * 0.4) };
  },
);

// A beast's skull from the back of its head (0) to its nose (1): `[along, how broad, its upper edge, its lower edge]`, shares of its length.
const LONG_HEAD = [[0, 0.1, 0.24, 0.12], [0.05, 0.2, 0.34, 0.08], [0.16, 0.25, 0.385, 0.06], [0.28, 0.29, 0.38, 0.05], [0.36, 0.33, 0.365, 0.045], [0.44, 0.29, 0.33, 0.05], [0.56, 0.2, 0.275, 0.05], [0.7, 0.155, 0.225, 0.045], [0.84, 0.145, 0.18, 0.035], [0.95, 0.13, 0.135, 0.03], [1, 0.07, 0.09, 0.04]]; // prettier-ignore

const along = (rows, at) => {
  const i = Math.max(
      1,
      rows.findIndex(([share]) => share >= at),
    ),
    [from, to] = [rows[i - 1], rows[i]],
    t = clamp((at - from[0]) / (to[0] - from[0]), 0, 1);
  return from.map((value, k) => lerp(value, to[k], t));
};

/** The skull of a beast, its nose to +x: an ox by its horns, a horse or a mule without, a dog short in the face. Joint: `top`. */
export const beastSkull = definePart(
  'beastSkull',
  {
    long: [0.52, 0.02, 40, 'm'],
    wide: [1, 0.3, 3], // beside its length
    muzzle: [1, 0.3, 1.6], // how long its face is: 1 a horse's, 0.6 a dog's
    horns: [0, 0, 3, 'm'], // how long, 0 for none
    sweep: [0.5, -1, 1], // how far they turn up; under nought they hang
    tines: [0, 0, 9], // how many points stand on each: an antler's
    fangs: [0, 0, 0.5], // a share of its length
    teeth: [0, 0, 60], // how many daggers hang along each side of its jaw
    tooth: [0.06, 0.005, 0.4], // how long they are, a share of its length
    bones: [BONE],
    horn: [0x5a5044],
    worn: [0.3, 0, 1],
  },
  (into, own) => {
    const { long, wide, muzzle, horns, sweep, tines, fangs, teeth, tooth, bones, horn, worn, detail, seed } = own,
      chance = mulberry32(seed),
      color = C(bones),
      sides = [18, 12, 8][detail],
      steps = [26, 15, 9][detail],
      stain = chance() * 6,
      // a short face keeps the head behind it as it is
      place = share => (share < 0.36 ? share : 0.36 + (share - 0.36) * muzzle) * (long / (0.36 + 0.64 * muzzle)),
      size = long / (0.36 + 0.64 * muzzle),
      x0 = -long / 2;
    laidDown(into, 'clay', own, write => {
      const rings = Array.from({ length: steps + 1 }, (_, i) => {
        const [share, broad, top, low] = along(LONG_HEAD, i / steps);
        return Array.from({ length: sides }, (__, k) => {
          const a = (k / sides) * TAU, // from its crown to its left
            [across, rise] = [Math.sin(a), Math.cos(a)],
            eye = bump(share, 0.35, 0.06) * bump(Math.acos(rise), 1.15, 0.38),
            nose = bump(share, 0.93, 0.07) * bump(rise, 1, 0.35),
            hollow = 1 - 0.3 * eye - 0.22 * bump(share, 0.17, 0.07) * bump(Math.abs(across), 0.9, 0.35) * (rise > 0 ? 1 : 0),
            middle = (top + low) / 2;
          return [
            x0 + place(share),
            (middle + (Math.sign(rise) * Math.abs(rise) ** 0.8 * (top - low)) / 2 - nose * 0.05) * size,
            (-across * broad * hollow * size * wide) / 2,
            (1 - 0.86 * sstep(0.3, 0.75, eye)) *
              (1 - 0.7 * sstep(0.5, 0.9, nose)) *
              (share > 0.5 && share < 0.92 && rise < -0.35 && rise > -0.8 && Math.sin(share * 120) < -0.2 ? 0.6 : 1) *
              (1 - worn * 0.16 * (0.5 + 0.5 * Math.sin(share * 17 + a * 2 + stain))),
          ];
        });
      });
      // closed behind and at the nose, then turned to look out
      const shut = ring => {
        const heart = ring.reduce((sum, spot) => sum.map((value, k) => value + spot[k] / sides), [0, 0, 0]);
        return ring.map(() => [...heart, 0.5]);
      };
      write([shut(rings[0]), ...rings, shut(rings.at(-1))].reverse(), color);
      const spike = (from, way, reach, thick, turn, tone) =>
        write(
          Array.from({ length: detail ? 5 : 8 }, (_, i) => {
            const t = i / (detail ? 4 : 7),
              r = (thick / 2) * (1 - t) ** 0.8,
              rise = turn * t * t * reach * 0.8;
            return Array.from({ length: 7 }, (__, k) => {
              const a = (k / 7) * TAU;
              return [from[0] + way[0] * t * reach + Math.cos(a) * r, from[1] + way[1] * t * reach + rise + Math.sin(a) * r * 0.7, from[2] + way[2] * t * reach + Math.sin(a) * r * 0.7 * -way[1], lerp(0.8, 1.15, t)]; // prettier-ignore
            });
          }),
          tone,
        );
      if (horns)
        for (const side of [-1, 1]) {
          const [root, way] = [
            [x0 + place(0.13), size * 0.33, side * size * wide * 0.08],
            [-0.12, 0.2, side * 0.94],
          ];
          spike(root, way, horns, size * 0.13, sweep, C(horn));
          for (let i = 0; i < tines; i++) {
            const t = lerp(0.14, 0.86, i / Math.max(1, tines - 1)),
              on = root.map((value, k) => value + way[k] * t * horns + (k === 1 ? sweep * t * t * horns * 0.8 : 0));
            spike(on, [0.5, 0.75, side * 0.12], horns * (0.42 - 0.22 * t) * (0.85 + 0.3 * chance()), size * 0.07, 0.25, C(horn));
          }
        }
      for (const side of [-1, 1])
        for (let i = 0; i < teeth; i++) {
          const share = lerp(0.42, 0.95, (i + 0.5) / teeth),
            [, broad, , low] = along(LONG_HEAD, share),
            reach = tooth * long * (0.7 + 0.6 * chance());
          spike(
            [x0 + place(share), low * size + reach * 0.12, side * broad * size * wide * 0.42],
            [0, -1, 0],
            reach,
            Math.min(reach * 0.4, (long * 0.5) / teeth),
            0,
            dim(color, 1.08),
          );
        }
      if (fangs)
        for (const side of [-1, 1])
          spike(
            [x0 + place(0.9), size * 0.06, side * size * wide * 0.05],
            [0.1, -0.3, 0.02 * side],
            fangs * long,
            size * 0.05,
            0,
            dim(color, 1.1),
          );
    });
    return { top: standAt(own, [x0 + place(0.2), size * 0.38, 0], size * 0.2, size * 0.2) };
  },
);
