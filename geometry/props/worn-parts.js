/**
 * What a head wears, made to lie, hang or be worn by itself: a mask with what is painted on it and where it is cracked, a strip of cloth wound round
 * a brow, a padded cap sewn of gores; and what a body bears: a stain in its shirt, a wound in its skull. A person's own hat and mask are fitted to the head (`people/`); these are things, to be found on a table, at a
 * belt or on a body that is not the engine's.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { dressing, faceMask, goredCap, soakedStain, woundBand } from 'roamwright/geometry/props/worn-parts.js';
 *
 * const into = new GeometryBuilder();
 * faceMask(into, { color: 0xe4ddcf, marks: [{ points: [[0.6, 0], [0.66, -0.5]], wide: 0.09, color: 0xa31d19 }] }); // one red stroke on a cheek
 * goredCap(into, { gores: 12, cloth: 0xb03a4a, other: 0xd8b45a });
 * woundBand(into, { turns: 3, stain: 0x6a3a2c });
 * dressing(into, { towards: 0.7, stain: 0x7a6048 }); // under its turns, over one side of the face
 * soakedStain(into, { wide: 0.05, aside: 0.1, color: 0x692327 }); // on a shirt, over the ribs
 * ```
 *
 * @level part
 * @need a mask, a bandage, a dressing or a padded cap that nobody wears yet; blood or wine soaked into a shirt; a skull broken in
 * @module
 */
import { sstep, TAU } from '../../math/numbers/scalar.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS, defaultUnitShapes } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { standAt, within } from './craft.js';
import { writeShared } from './shared-corners.js';

const HOLE = 0x0d0c0c, // what is seen through an eye hole of a mask nobody wears
  LIFT = 0.0006; // metres what is painted lies over the face, so that it is not lost in it

const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  crossed = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit = v => {
    const long = Math.hypot(...v) || 1;
    return [v[0] / long, v[1] / long, v[2] / long];
  };

/**
 * A mask that covers a face, its middle at the joint and its face to +z. Places on it are told as shares of half its breadth and height, `[x, y]` from
 * -1 to 1: its `eyes` (`[x, y, half breadth, half height]`), its painted `marks` (`{ points, wide, color }`, a line through points) and its `cracks`
 * (lists of points). Joints: `ties`, at its two sides.
 */
export const faceMask = definePart(
  'faceMask',
  {
    wide: [0.15, 0.03, 4, 'm'],
    high: [0.21, 0.03, 4, 'm'],
    deep: [0.055, 0.005, 2, 'm'], // from its rim to its middle
    nose: [0.016, 0, 0.6, 'm'], // how far it stands out, 0 for none
    chin: [0.25, 0, 0.8], // how much narrower it is below than above
    eyes: [
      [
        [-0.42, 0.16, 0.2, 0.065],
        [0.42, 0.16, 0.2, 0.065],
      ],
    ],
    marks: [[]],
    cracks: [[]],
    color: [0xe4ddcf],
    dark: [0x1a1615], // the cracks
    stuff: ['stone'],
  },
  (into, own) => {
    const { wide, high, deep, nose, chin, eyes, marks, cracks, dark, stuff, detail } = own,
      color = C(own.color),
      [rings, around] = [
        [10, 36],
        [5, 16],
        [3, 10],
      ][detail],
      // how far out the face stands at a place of it
      out = (x, y) => {
        const bowl = deep * Math.sqrt(Math.max(0, 1 - 0.9 * (x * x + y * y))),
          ridge = nose * Math.exp(-((x / 0.13) ** 2)) * sstep(0.34, 0.06, y) * sstep(-0.32, -0.16, y),
          sockets = eyes.reduce((sum, [ex, ey, w, h]) => sum + Math.exp(-(((x - ex) / (w * 1.3)) ** 2) - ((y - ey) / (h * 2.6)) ** 2), 0),
          mouth = Math.exp(-((x / 0.34) ** 2) - ((y + 0.5) / 0.1) ** 2);
        return bowl + ridge - deep * (0.13 * sockets + 0.06 * mouth);
      },
      place = (x, y, lift = 0) => {
        const narrow = 1 - chin * sstep(0.1, -1, y);
        return [(x * narrow * wide) / 2, (y * high) / 2, out(x, y) - deep / 2 + lift];
      },
      facing = (x, y) => unit(crossed(minus(place(x + 0.02, y), place(x - 0.02, y)), minus(place(x, y + 0.02), place(x, y - 0.02)))),
      corner = (x, y, lift, tone) => [...place(x, y, lift), ...facing(x, y), tone];
    within(into, stuff, own, builder => {
      const corners = [corner(0, 0, 0, 1)],
        triangles = [];
      for (let r = 1; r <= rings; r++)
        for (let k = 0; k < around; k++) {
          const angle = (k / around) * TAU,
            share = r / rings;
          corners.push(corner(Math.sin(angle) * share, Math.cos(angle) * share, 0, 1.02 - 0.14 * share ** 3));
        }
      const at = (r, k) => (r ? 1 + (r - 1) * around + (k % around) : 0);
      for (let r = 0; r < rings; r++)
        for (let k = 0; k < around; k++) {
          if (r) triangles.push(at(r, k), at(r + 1, k + 1), at(r, k + 1));
          triangles.push(at(r, k), at(r + 1, k), at(r + 1, k + 1));
        }
      // the inside of it is seen from behind, in its own shade
      const front = corners.length,
        thick = deep * 0.07;
      for (const [x, y, z, nx, ny, nz, tone] of [...corners])
        corners.push([x - nx * thick, y - ny * thick, z - nz * thick, -nx, -ny, -nz, tone * 0.55]);
      const outside = triangles.length;
      for (let i = 0; i < outside; i += 3) triangles.push(front + triangles[i], front + triangles[i + 2], front + triangles[i + 1]);
      for (let k = 0; k < around; k++) {
        const [a, b] = [at(rings, k), at(rings, k + 1)];
        triangles.push(a, front + a, front + b, a, front + b, b);
      }
      writeShared(
        builder,
        corners,
        triangles.map((_, i) => triangles[i - (i % 3) + [0, 2, 1][i % 3]]),
        color,
      );
      const patch = (points, tint) => {
        const flat = [corner(...points.reduce(([a, b], [x, y]) => [a + x / points.length, b + y / points.length], [0, 0]), LIFT, 1)],
          faces = [];
        for (const [x, y] of points) flat.push(corner(x, y, LIFT, 1));
        for (let i = 1; i <= points.length; i++) faces.push(0, i, (i % points.length) + 1);
        writeShared(builder, flat, faces, C(tint));
      };
      for (const [x, y, w, h] of eyes)
        patch(
          Array.from({ length: detail ? 6 : 14 }, (_, i, all = detail ? 6 : 14) => {
            const angle = (i / all) * TAU; // an almond: its corners drawn out
            return [x + w * Math.cos(angle), y + h * Math.sin(angle) * Math.abs(Math.sin(angle)) ** 0.4];
          }),
          HOLE,
        );
      if (detail > 1) return;
      const line = (points, half, tint) => {
        const strip = [],
          faces = [],
          steps = Math.max(1, 4 >> detail);
        for (let i = 1; i < points.length; i++) {
          const [from, to] = [points[i - 1], points[i]],
            run = Math.hypot((to[0] - from[0]) * wide, (to[1] - from[1]) * high) || 1,
            aside = [(-(to[1] - from[1]) * high) / run, ((to[0] - from[0]) * wide) / run],
            first = strip.length;
          for (let s = 0; s <= steps; s++) {
            const share = s / steps,
              [x, y] = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share],
              ends = (i === 1 && s === 0) || (i === points.length - 1 && s === steps) ? 0.35 : 1; // drawn out to a point
            for (const side of [1, -1])
              strip.push(
                corner(x + (side * aside[0] * half * ends * 2) / wide, y + (side * aside[1] * half * ends * 2) / high, LIFT * 1.5, 1),
              );
            if (s) {
              const n = first + s * 2;
              faces.push(n - 2, n - 1, n + 1, n - 2, n + 1, n);
            }
          }
        }
        writeShared(builder, strip, faces, C(tint));
      };
      for (const { points, wide: broad = 0.08, color: tint = 0xa31d19 } of marks) line(points, (broad * wide) / 4, tint);
      for (const points of cracks) line(points, wide * 0.007, dark);
    });
    return { ties: [-1, 1].map(side => standAt(own, [(side * wide) / 2, 0, -deep / 2])) };
  },
);

/**
 * A strip of cloth wound round a head, the middle of the head at the joint, x across it and the face to +z: each turn lies a little askew over the
 * last, and its end hangs from a knot behind. Joint: `knot`.
 */
export const woundBand = definePart(
  'woundBand',
  {
    wide: [0.165, 0.02, 3, 'm'], // across the head it goes round
    deep: [0.205, 0.02, 3, 'm'],
    broad: [0.034, 0.004, 0.5, 'm'], // the strip itself
    turns: [2, 1, 8],
    tilt: [0.12, -1.2, 1.2, 'radians'], // how much higher it is on the brow than behind
    aside: [0, -1.2, 1.2, 'radians'], // and on its +x side than on the other: over an eye, under an ear
    tail: [0.11, 0, 1, 'm'], // how long its loose ends are, 0 for none
    cloth: [0x8f7f66],
    stain: [null], // the color it is stained, none if not said
    stainAt: [0.9, -7, 7, 'radians'], // where, from the face towards +x
  },
  (into, own) => {
    const { wide, deep, broad, turns, tilt, aside, tail, cloth, stain, stainAt, seed, detail } = own,
      chance = mulberry32(seed),
      color = C(cloth),
      stained = stain === null ? null : C(stain),
      steps = detail ? 14 : 30,
      thick = broad * 0.07;
    within(into, 'cloth', own, builder => {
      for (let turn = 0; turn < turns; turn++) {
        const askew = Math.tan(aside) + (chance() - 0.5) * 0.16,
          up = (turn - (turns - 1) / 2) * broad * 0.42,
          tone = 0.92 + 0.14 * chance(),
          off = turn * thick * 0.9,
          corners = [],
          triangles = [];
        for (let i = 0; i <= steps; i++) {
          const angle = (i / steps) * TAU,
            [right, front] = [Math.sin(angle), Math.cos(angle)],
            normal = unit([right / wide, 0, front / deep]),
            height = up + Math.tan(tilt) * front * (deep / 2) + askew * right * (wide / 2),
            crease = 1 + 0.05 * Math.sin(angle * 9 + turn * 2.1),
            far = stained ? Math.abs(((angle - stainAt + Math.PI * 9) % TAU) - Math.PI) : 9;
          // over the edge, across the strip and under it: five points round it
          for (const [share, stands, ny] of [
            [-0.5, 0, -0.8],
            [-0.42, 1, -0.25],
            [0, 1.25, 0],
            [0.42, 1, 0.25],
            [0.5, 0, 0.8],
          ]) {
            const soaked = sstep(0.5 - Math.abs(share) * 0.4, 0.12, far),
              shade = tone * crease * (stands ? 1 : 0.72);
            corners.push([
              right * (wide / 2 + off + stands * thick),
              height + share * broad,
              front * (deep / 2 + off + stands * thick),
              ...unit([normal[0], ny, normal[2]]),
              color.map((value, k) => (value + ((stained?.[k] ?? 0) - value) * (stained ? soaked : 0)) * shade),
            ]);
          }
          if (i)
            for (let k = 0; k < 4; k++) {
              const at = i * 5 + k;
              triangles.push(at - 5, at, at + 1, at - 5, at + 1, at - 4);
            }
        }
        writeShared(builder, corners, triangles, color);
      }
      if (!tail || detail > 1) return;
      // the two ends, hanging from the knot behind
      const behind = -Math.tan(tilt) * (deep / 2);
      for (const side of [-1, 1]) {
        const long = tail * (side > 0 ? 1 : 0.72),
          corners = [],
          triangles = [];
        for (let i = 0; i <= 4; i++) {
          const share = i / 4,
            x = side * (0.12 + 0.35 * share) * broad + 0.1 * broad * Math.sin(share * 5),
            z = -deep / 2 - turns * thick - broad * 0.12 - 0.25 * broad * Math.sin(share * 3);
          for (const [across, way] of [
            [-1, 1],
            [1, 1],
            [-1, -1],
            [1, -1],
          ])
            corners.push([
              x + across * broad * (0.12 + 0.2 * share),
              behind - share * long,
              z - way * thick * 0.3,
              0,
              0.1,
              -way,
              0.94 - 0.1 * share,
            ]);
          if (i) {
            const at = i * 4;
            triangles.push(at - 4, at + 1, at, at - 4, at - 3, at + 1, at - 2, at + 2, at + 3, at - 2, at + 3, at - 1);
          }
        }
        writeShared(builder, corners, triangles, color);
      }
    });
    return { knot: standAt(own, [0, -Math.tan(tilt) * (deep / 2), -deep / 2]) };
  },
);

/**
 * A round cap padded in gores that swell out over a rolled brim, the middle of its brim at the joint. Its gores are of one cloth, or of two by turns
 * (`other`). Joints: `crown`, its top; `front`, before its brim, where a stone or a badge is pinned.
 */
export const goredCap = definePart(
  'goredCap',
  {
    wide: [0.265, 0.03, 4, 'm'],
    deep: [0.275, 0.03, 4, 'm'],
    high: [0.13, 0.02, 3, 'm'],
    gores: [12, 3, 40],
    swell: [0.14, 0, 0.5, 'times'], // how far each stands out between its seams
    brow: [0.72, 0.3, 1, 'times'], // how wide the opening is beside the whole
    cloth: [0xb03a4a],
    other: [null],
    button: [null], // the color of a button on its crown, none if not said
    jewel: [null], // and of a stone set before its brow
  },
  (into, own) => {
    const { wide, deep, high, gores, swell, brow, other, button, jewel, detail } = own,
      cloths = [C(own.cloth), C(other ?? own.cloth)],
      each = detail ? 2 : 6, // faces across a gore
      // its section from the opening up over the swell of its side to the crown: `[how far out, how high]`
      section = [
        [brow, 0.06],
        [brow + 0.1, 0],
        [0.9, 0.08],
        [1, 0.32],
        [0.95, 0.56],
        [0.78, 0.78],
        [0.5, 0.93],
        [0.22, 0.99],
        [0, 1],
      ],
      point = (v, gore, share) => {
        const [out, up] = section[v],
          angle = ((gore + share) / gores) * TAU,
          full = 1 - swell * (1 - Math.max(0, Math.sin(Math.PI * share)) ** 0.55) * Math.min(1, out * 1.6);
        return [((Math.sin(angle) * wide) / 2) * out * full, (up - 0.3) * high, ((Math.cos(angle) * deep) / 2) * out * full];
      };
    within(into, 'cloth', own, builder => {
      for (let gore = 0; gore < gores; gore++) {
        const corners = [],
          triangles = [],
          color = cloths[gore % 2];
        for (let k = 0; k <= each; k++) {
          const share = k / each;
          for (let v = 0; v < section.length; v++) {
            const aside = minus(point(v, gore, Math.min(1, share + 0.12)), point(v, gore, Math.max(0, share - 0.12))),
              up = minus(point(Math.min(section.length - 1, v + 1), gore, share), point(Math.max(0, v - 1), gore, share)),
              normal = v === section.length - 1 ? [0, 1, 0] : unit(crossed(aside, up));
            corners.push([...point(v, gore, share), ...normal, (k === 0 || k === each ? 0.7 : 1) * (v < 2 ? 0.75 : 1)]);
          }
          if (k)
            for (let v = 0; v < section.length - 1; v++) {
              const at = k * section.length + v,
                last = at - section.length;
              triangles.push(last, at, at + 1);
              if (v < section.length - 2) triangles.push(last, at + 1, last + 1);
            }
        }
        writeShared(builder, corners, triangles, color);
      }
      // a small dome of so many metres, its middle at a place and out towards +y or +z
      const dome = (tint, [x, y, z], half, tall, upright) => {
        const corners = [upright ? [x, y + tall, z, 0, 1, 0, 1.15] : [x, y, z + tall, 0, 0, 1, 1.15]],
          triangles = [];
        for (const [ring, [out, up]] of [
          [0.7, 0.72],
          [1, 0],
        ].entries())
          for (let k = 0; k < 12; k++) {
            const angle = (k / 12) * TAU,
              [s, c] = [Math.sin(angle) * out, Math.cos(angle) * out],
              normal = unit(upright ? [s, 0.3 + up, c] : [s, c, 0.3 + up]);
            corners.push([
              ...(upright ? [x + s * half, y + up * tall, z + c * half] : [x + s * half * 0.85, y + c * half, z + up * tall]),
              ...normal,
              1,
            ]);
            const [at, next] = [1 + ring * 12 + k, 1 + ring * 12 + ((k + 1) % 12)],
              face = ring ? [at - 12, at, next, at - 12, next, next - 12] : [0, at, next];
            triangles.push(...(upright ? face : face.map((_, i) => face[i - (i % 3) + [0, 2, 1][i % 3]])));
          }
        writeShared(builder, corners, triangles, C(tint));
      };
      if (button !== null) dome(button, [0, high * 0.68, 0], wide * 0.06, high * 0.07, true);
      if (jewel !== null)
        dome(jewel, [0, high * 0.02, (deep / 2) * (1 - swell * 0.3)], high * 0.16, high * 0.11 + (deep / 2) * swell * 0.3, false);
    });
    return { crown: standAt(own, [0, high * 0.7, 0]), front: standAt(own, [0, high * 0.02, deep / 2]) };
  },
);

/**
 * What has soaked into cloth that lies on a round body: ragged at its rim, with darker threads that run away from its middle. It lies in the plane of
 * the joint, facing +z, and follows a chest `round` across, whose own middle is `aside` from it.
 */
export const soakedStain = definePart(
  'soakedStain',
  {
    wide: [0.04, 0.002, 3, 'm'],
    high: [2.13, 0.05, 20], // how many times as high as wide: it runs down the cloth
    slant: [0.27, -2, 2], // how far that runs off to the side, a share of its height
    aside: [0, -3, 3, 'm'], // how far to the wearer's left of the middle of the chest it lies
    round: [2, 0, 40, '1/m'], // how much the cloth falls back to the sides: a chest's; 0 lies flat
    color: [0x692327],
    vary: [0.08, 0, 1],
  },
  (into, own) => {
    const { wide, high, slant, aside, round, color, vary, detail } = own,
      chance = mulberry32(own.seed),
      points = detail ? 20 : 48,
      half = wide / 2,
      corners = [],
      triangles = [];
    const lay = (x, y, tone) => corners.push([x, y, -round * x * (2 * aside + x), 2 * round * (aside + x), 0, 1, tone]);
    lay(0, 0, 1);
    for (let i = 0; i < points; i++) {
      const angle = (i / points) * TAU,
        reach = half * (0.9 + 0.23 * Math.sin(3 * angle) + 0.11 * Math.sin(7 * angle) + 0.17 * chance()),
        up = high * reach * Math.sin(angle);
      lay(reach * Math.cos(angle) + up * slant, up, 1 + vary * (chance() * 2 - 1));
      triangles.push(0, 1 + i, 1 + ((i + 1) % points));
    }
    within(into, 'cloth', own, builder => writeShared(builder, corners, triangles, C(color)));
    return { middle: standAt(own, [0, 0, 0]) };
  },
);

/**
 * A skull that was broken in and has healed so, or not at all: a hollow, with plates of bone pushed over one another at its lower rim. It faces +z, its
 * middle at the joint; turn it to the side of the head it is on.
 */
export const brokenSkull = definePart(
  'brokenSkull',
  {
    wide: [0.151, 0.01, 3, 'm'],
    high: [0.16, 0.01, 3, 'm'],
    deep: [0.028, 0.002, 1, 'm'],
    plates: [3, 0, 40],
    flesh: [0x2c2022],
    bone: [0x887267],
  },
  (into, own) => {
    const { wide, high, deep, plates, flesh, bone } = own,
      { rock } = defaultUnitShapes(),
      size = [wide * 0.457, high * 0.644, deep * 0.9];
    within(into, 'cloth', own, builder => {
      builder.add(rock, C(flesh), TRS(0, 0, 0, wide, high, deep));
      for (let i = 0; i < plates; i++) {
        const off = i - (plates - 1) / 2,
          tone = C(bone).map(value => value * (off ? 0.6 : 1)),
          place = [off * wide * 0.27, -high * 0.375 + off * high * 0.08, deep * 0.36];
        builder.add(rock, tone, TRS(...place, ...size, -off * 0.27, 0.29, -off * 0.4));
      }
    });
    return { middle: standAt(own, [0, 0, 0]) };
  },
);

/**
 * A pad of folded cloth laid on a head, its edges held under a bandage's turns: the middle of the head at the joint, as `woundBand` has it. It is soaked
 * through at its middle where it has a `stain`. No joints.
 */
export const dressing = definePart(
  'dressing',
  {
    wide: [0.165, 0.02, 3, 'm'], // the head, as `woundBand` is told it
    deep: [0.205, 0.02, 3, 'm'],
    across: [0.95, 0.1, 3, 'radians'], // how far round the head it reaches
    high: [0.13, 0.01, 3, 'm'],
    up: [0, -2, 2, 'm'], // its middle over the head's
    thick: [0.014, 0.001, 0.5, 'm'],
    towards: [0.6, -7, 7, 'radians'], // which way it lies, from the face towards +x
    folds: [3, 0, 12],
    cloth: [0xa8987c],
    stain: [null],
  },
  (into, own) => {
    const { wide, deep, across, high, up, thick, towards, folds, cloth, stain, detail } = own,
      color = C(cloth),
      soaked = stain === null ? color : C(stain),
      many = detail ? 6 : 14;
    within(into, 'cloth', own, builder =>
      sampleSurface(
        builder,
        many,
        many,
        (u, v) => {
          const [a, b] = [u * 2 - 1, 1 - v * 2],
            angle = towards + (a * across) / 2,
            swell = Math.sqrt(Math.max(0, 1 - a ** 4)) * Math.sqrt(Math.max(0, 1 - b ** 4)),
            out = thick * (swell * (1 + 0.12 * Math.sin(b * Math.PI * folds + a)) - 0.15);
          return [Math.sin(angle) * (wide / 2 + out), up + (b * high) / 2, Math.cos(angle) * (deep / 2 + out)];
        },
        (u, v) => {
          const far = Math.hypot(u - 0.52, (v - 0.46) * 1.1) * (1 + 0.15 * Math.sin(u * 19) * Math.sin(v * 13)),
            share = sstep(0.36, 0.12, far),
            crease = 0.94 + 0.06 * Math.sin((1 - v * 2) * Math.PI * folds + u * 2);
          return color.map((value, k) => (value + (soaked[k] - value) * share) * crease);
        },
        { blend: true },
      ),
    );
    return {};
  },
);
