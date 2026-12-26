/**
 * What is cooked and served: a fish, a roast fowl or its leg, cut or dried meat, a joint on its bone, and the fork it is taken with. Each lies on whatever it is put
 * on, a dish, a grill or a board.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { drumstick, fish, roastFowl } from 'roamwright/geometry/props/meal-parts.js';
 *
 * const into = new GeometryBuilder();
 * fish(into, { long: 0.3, skin: 0x8a9298 });
 * roastFowl(into, {});
 * drumstick(into, { long: 0.18 }); // for a hand, its middle at the bone
 * ```
 *
 * @level part
 * @need a fish, a roast bird, a joint of meat or slices of it for a table, a fist or a market's board; a drumstick or a strip of dried meat in a hand
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { standAt, within } from './craft.js';
import { writeShared } from './shared-corners.js';
import { limb, unround } from './limb.js';
import { bentRod, turned } from './turned.js';
import { flatPiece } from './timber.js';

// A body laid along x from its rings `[along, half high, half deep, middle's height, tone]`, round.
function along(builder, rings, sides, color) {
  const corners = [],
    triangles = [];
  rings.forEach(([x, high, deep, y, tone = 1], i) => {
    const before = rings[Math.max(0, i - 1)],
      after = rings[Math.min(rings.length - 1, i + 1)],
      run = after[0] - before[0] || 1,
      narrows = (before[1] - after[1]) / run;
    for (let k = 0; k < sides; k++) {
      const angle = (k / sides) * Math.PI * 2,
        up = Math.cos(angle),
        out = Math.sin(angle),
        long = Math.hypot(narrows, up, out);
      corners.push([x, y + up * high, out * deep, narrows / long, up / long, out / long, tone * (0.86 + 0.14 * up)]);
    }
    if (!i) return;
    for (let k = 0; k < sides; k++) {
      const [a, b] = [(i - 1) * sides + k, (i - 1) * sides + ((k + 1) % sides)];
      triangles.push(a, b, b + sides, a, b + sides, a + sides);
    }
  });
  writeShared(builder, corners, triangles, color);
}

/** A whole fish on its side, its head to +x: fresh, or baked, its flesh showing where it is opened. Joint: `top`. */
export const fish = definePart(
  'fish',
  {
    long: [0.3, 0.03, 3, 'm'],
    broad: [0.3, 0.08, 1, 'times'], // from back to belly, beside its length
    thick: [0.15, 0.03, 0.6, 'times'],
    opened: [0, 0, 1], // how much of its side is cut open
    skin: [0x7d858a],
    flesh: [0xaa3c2b],
    eye: [0x16130f],
    fin: [null], // null, a darker skin
  },
  (into, own) => {
    const { long, thick, opened, skin, flesh, fin, detail } = own,
      half = (long * own.broad) / 2,
      flat = (long * thick) / 2,
      color = C(skin),
      edge = fin === null ? color.map(value => value * 0.6) : C(fin);
    within(into, 'cloth', own, builder => {
      const outline = [
        [-0.36, 0.12],
        [-0.2, 0.5],
        [0.04, 0.95],
        [0.2, 1],
        [0.36, 0.74],
        [0.47, 0.34],
        [0.5, 0.02],
      ];
      along(builder, outline.map(([share, wide], i) => [share * long, flat * wide ** 0.7, half * wide, flat, i > 4 ? 0.8 : 1]), detail ? 6 : 12, color); // prettier-ignore
      // the tail and the fins lie flat
      const [low, high] = [flat * 0.8, flat * 1.2],
        fan = points => flatPiece(builder, points.map(([x, z]) => [x * long, z * half]), { low, high, ease: 0 }, edge); // prettier-ignore
      fan([[-0.34, 0.16], [-0.5, 0.95], [-0.45, 0], [-0.5, -0.95], [-0.34, -0.16]].reverse()); // prettier-ignore
      if (detail) return;
      fan([[-0.14, -0.5], [0.02, -1.35], [0.2, -0.9]].reverse()); // prettier-ignore
      fan([[-0.02, 0.9], [-0.06, 1.3], [-0.16, 0.58]].reverse()); // prettier-ignore
      const before = builder.M;
      builder.M = standAt({ at: before }, [long * 0.4, flat * 1.55, -half * 0.12]).at;
      turned(builder, [[long * 0.016, 0], [long * 0.012, long * 0.006], [0, long * 0.008]], { sides: 7 }, C(own.eye)); // prettier-ignore
      builder.M = before;
      if (opened)
        along(
          builder,
          [-1, -0.6, 0, 0.6, 1].map(share => {
            const wide = Math.sqrt(1 - 0.96 * share * share);
            return [long * (0.06 + 0.2 * opened * share), flat * 0.35 * wide, half * 0.55 * wide, flat * 1.72];
          }),
          8,
          C(flesh),
        );
    });
    return { top: standAt(own, [0, flat * 2, 0], long * 0.5, half) };
  },
);

/** A bird plucked and roasted, on its back, its legs drawn up, its breast to the top and its legs to +x. Joint: `top`. */
export const roastFowl = definePart(
  'roastFowl',
  {
    long: [0.2, 0.04, 1.2, 'm'],
    skin: [0x7c4623],
    bones: [0xd9c9a4],
  },
  (into, own) => {
    const { long, skin, bones, detail } = own,
      color = C(skin),
      sides = detail ? 6 : 12;
    within(into, 'cloth', own, builder => {
      const body = [
        [-0.42, 0.05, 0.05],
        [-0.36, 0.16, 0.17],
        [-0.16, 0.26, 0.28],
        [0.08, 0.26, 0.27],
        [0.28, 0.18, 0.19],
        [0.38, 0.05, 0.06],
      ];
      along(builder, body.map(([x, high, deep], i) => [x * long, high * long, deep * long, long * 0.27, i % 5 ? 1 : 0.8]), sides, color); // prettier-ignore
      if (detail > 1) return;
      const limb = (points, thick, tint) =>
        bentRod(builder, points.map(point => point.map(value => value * long)), { thick: thick * long, sides: detail ? 4 : 7 }, tint); // prettier-ignore
      for (const side of [-1, 1]) {
        limb([[0.08, 0.26, side * 0.2], [0.16, 0.4, side * 0.23], [0.24, 0.42, side * 0.2]], 0.17, color); // prettier-ignore
        limb([[0.2, 0.42, side * 0.21], [0.34, 0.36, side * 0.15], [0.46, 0.33, side * 0.11]], 0.1, color); // prettier-ignore
        limb([[0.44, 0.335, side * 0.115], [0.56, 0.31, side * 0.09]], 0.045, C(bones)); // prettier-ignore
        limb([[-0.22, 0.3, side * 0.24], [-0.02, 0.2, side * 0.32], [-0.2, 0.17, side * 0.33]], 0.09, color); // prettier-ignore
      }
    });
    return { top: standAt(own, [0, long * 0.53, 0], long * 0.6, long * 0.4) };
  },
);

/** Meat cut in strips or slices, each leaning on the last, in a row along x. Joint: `top`. */
export const slicedMeat = definePart(
  'slicedMeat',
  {
    wide: [0.22, 0.02, 3, 'm'], // the whole row
    deep: [0.11, 0.02, 1, 'm'], // the length of a slice
    high: [0.026, 0.004, 0.3, 'm'],
    count: [6, 1, 60],
    skin: [0x52281c],
    flesh: [0x8a4a34],
  },
  (into, own) => {
    const { wide, deep, high, count, skin, flesh, seed, detail } = own,
      chance = mulberry32(seed),
      each = wide / count;
    within(into, 'cloth', own, builder => {
      for (let i = 0; i < count; i++) {
        const x = (i + 0.5) * each - wide / 2,
          askew = (chance() - 0.5) * 0.5,
          [c, s] = [Math.cos(askew), Math.sin(askew)],
          long = (deep / 2) * (0.85 + 0.15 * chance()),
          half = each * 0.56,
          tone = 0.85 + 0.3 * chance(),
          lift = high * 0.12 * (i % 2),
          outline = [[-half, long * 0.8], [-half * 0.4, long], [half * 0.7, long * 0.94], [half, long * 0.2], [half * 0.8, -long * 0.9], [-half * 0.3, -long], [-half, -long * 0.6]]; // prettier-ignore
        const laid = outline.map(([a, b]) => [x + a * c + b * s, b * c - a * s]);
        flatPiece(
          builder,
          laid,
          { low: lift, high: lift + high * 0.8, ease: 0 },
          C(skin).map(value => value * tone),
        );
        if (!detail)
          flatPiece(
            builder,
            laid.map(([a, b]) => [x + (a - x) * 0.74, b * 0.82]),
            { low: lift + high * 0.78, high: lift + high * 0.88, ease: 0 },
            C(flesh).map(value => value * tone),
          );
      }
    });
    return { top: standAt(own, [0, high, 0], wide, deep) };
  },
);

/**
 * A joint of meat on its bone, a leg or a rib, as it is held in a fist and eaten from: it runs along +z from the bone's bare end, where the joint is.
 * `eaten` is how much of its upper side is torn off it, showing the flesh.
 */
export const meatOnBone = definePart(
  'meatOnBone',
  {
    long: [0.4, 0.04, 4, 'm'], // the meat; the bone sticks out `bare` before it
    wide: [0.14, 0.02, 2, 'm'],
    high: [0.12, 0.02, 2, 'm'],
    bare: [0.1, 0, 1, 'm'],
    bone: [0.024, 0.004, 0.3, 'm'], // through its shaft
    thickest: [0.62, 0.1, 0.9], // how far along it is broadest, a share: far out on a haunch, in the middle of a cut
    eaten: [0.35, 0, 1],
    skin: [0x3a2418],
    flesh: [0x6d3a28],
    ivory: [0xd6c8a8],
  },
  (into, own) => {
    const { long, wide, high, bare, bone, thickest, eaten, skin, flesh, ivory, detail, seed } = own,
      chance = mulberry32(seed),
      [steps, sides] = [[16, 12], [9, 8], [5, 6]][detail], // prettier-ignore
      swell = unround(chance, 0.16, 2),
      [hide, red, pale] = [C(skin), C(flesh), C(ivory)],
      // a rounded lump from nothing to nothing, broadest where it says
      stout = share => Math.max(0.02, Math.sin(Math.PI * share ** (Math.log(0.5) / Math.log(thickest)))) ** 0.7,
      at = (u, v) => {
        const angle = u * TAU,
          up = Math.cos(angle),
          out = stout(v) * swell(angle + v * 1.3),
          torn = eaten * Math.max(0, up - 0.35) * Math.max(0, 1 - ((v - thickest) / 0.3) ** 2); // a bite out of the top
        return [(Math.sin(angle) * wide * out) / 2, ((up * (1 - torn * 0.9) * high + high * 0.07) * out) / 2, bare + v * long];
      };
    within(into, 'cloth', own, builder => {
      limb(builder, [[0, 0, -0.01], [0, 0, bare * 0.5], [0, 0, bare + long * 0.3]], { thick: bone, tip: 1.1, sides: sides >> 1 || 4, chance }, pale); // prettier-ignore
      turned(builder, [[0, -bone * 0.7], [bone * 0.72, -bone * 0.4], [bone * 0.78, bone * 0.2], [bone * 0.45, bone * 0.7]], { sides: 8, flat: 0.8 }, pale.map(v => v * 0.86)); // prettier-ignore
      sampleSurface(
        builder,
        sides,
        steps,
        at,
        (u, v) => {
          const open = eaten * Math.max(0, Math.cos(u * TAU) - 0.35) * Math.max(0, 1 - ((v - thickest) / 0.3) ** 2) > 0.09,
            tone = 0.82 + 0.36 * chance();
          return (open ? red : hide).map(value => value * tone);
        },
        { blend: true },
      );
    });
    return {};
  },
);

/** A strip of dried meat or a piece torn from one, along z from its joint: flat, ridged with the grain, ragged at both ends. No joints. */
export const driedMeat = definePart(
  'driedMeat',
  {
    long: [0.12, 0.01, 1.5, 'm'],
    wide: [0.032, 0.004, 0.5, 'm'],
    thick: [0.011, 0.001, 0.2, 'm'],
    curls: [0.12, 0, 1], // how far its middle stands out of the straight, a share of its length
    color: [0x5a2c1e],
  },
  (into, own) => {
    const { long, wide, thick, curls, color, detail, seed } = own,
      chance = mulberry32(seed),
      rings = detail ? 4 : 9,
      sides = detail ? 6 : 12,
      grain = Array.from({ length: sides }, () => 0.84 + 0.3 * chance()),
      corners = [],
      triangles = [];
    for (let i = 0; i <= rings; i++) {
      const share = i / rings,
        full = Math.min(1, 0.3 + Math.sin(Math.PI * share) * 1.6) * (0.86 + 0.2 * chance()),
        [x, y] = [(chance() - 0.5) * wide * 0.12, Math.sin(Math.PI * share) * curls * long];
      for (let k = 0; k < sides; k++) {
        const angle = (k / sides) * Math.PI * 2,
          [a, b] = [Math.cos(angle), Math.sin(angle)],
          torn = i === 0 || i === rings ? (grain[k] - 1) * wide * 1.1 : 0;
        corners.push([
          x + (a * wide * full * grain[k]) / 2,
          y + (b * thick * full * grain[k]) / 2,
          share * long + torn,
          a * 0.4,
          b,
          0,
          grain[k],
        ]);
        if (!i) continue;
        const [low, next] = [(i - 1) * sides + k, (i - 1) * sides + ((k + 1) % sides)];
        triangles.push(low, next, next + sides, low, next + sides, low + sides);
      }
    }
    for (const [ring, way] of [
      [0, -1],
      [rings, 1],
    ]) {
      const middle = corners.length;
      corners.push([0, corners[ring * sides][1], (ring / rings) * long, 0, 0, way, 1.25]);
      for (let k = 0; k < sides; k++) {
        const pair = [ring * sides + k, ring * sides + ((k + 1) % sides)];
        triangles.push(middle, ...(way < 0 ? pair.reverse() : pair));
      }
    }
    within(into, 'cloth', own, builder => writeShared(builder, corners, triangles, C(color)));
    return {};
  },
);

/** A leg of a roast fowl, along z: the end of its bone behind the joint, where a hand holds it, its meat before. Joint: `tip`. */
export const drumstick = definePart(
  'drumstick',
  {
    long: [0.2, 0.03, 1.5, 'm'],
    skin: [0x7c4623],
    bones: [0xd2c3a0],
  },
  (into, own) => {
    const { at, bone, long, skin, bones, detail } = own,
      lies = new Matrix4().makeRotationX(Math.PI / 2),
      sides = detail ? 7 : 14,
      from = -0.2 * long;
    within(into, 'cloth', { at: at ? at.clone().multiply(lies) : lies, bone }, builder => {
      const up = profile => profile.map(([radius, share, tone = 1]) => [radius * long, from + share * long, tone]);
      turned(builder, up([[0, 0], [0.034, 0.004], [0.044, 0.03], [0.034, 0.06], [0.021, 0.09], [0.02, 0.4]]), { sides: detail ? 5 : 8, drawn: angle => 1 + 0.22 * Math.cos(2 * angle) }, C(bones)); // prettier-ignore
      turned(
        builder,
        up([[0.018, 0.34, 0.7], [0.042, 0.4, 0.75], [0.085, 0.52, 0.95], [0.135, 0.68, 1.1], [0.152, 0.8, 1.12], [0.128, 0.91, 1], [0.07, 0.98, 0.9], [0, 1, 0.85]]), // prettier-ignore
        { sides, drawn: (angle, height) => 1 + 0.07 * Math.sin(3 * angle + height * 60) },
        C(skin),
      );
    });
    return { tip: standAt(own, [0, 0, 0.8 * long]) };
  },
);

/** A long fork for lifting meat, along z from behind the hand that holds it at the joint. Joint: `tip`, between its tines. */
export const meatFork = definePart(
  'meatFork',
  {
    long: [0.24, 0.04, 2.5, 'm'],
    thick: [0.008, 0.001, 0.1, 'm'],
    tines: [2, 1, 6],
    apart: [0.024, 0, 0.6, 'm'], // from the first to the last, at their points
    metal: [0xc3c7cc],
  },
  (into, own) => {
    const { long, thick, tines, apart, metal, detail } = own,
      neck = long * 0.42,
      tip = long * 0.71,
      sides = detail ? 4 : 8;
    within(into, 'metal', own, builder => {
      bentRod(builder, [[0, 0, -long * 0.29], [0, 0, -long * 0.27], [0, 0, neck]], { thick, sides }, C(metal)); // prettier-ignore
      for (let i = 0; i < tines; i++) {
        const x = tines > 1 ? (i / (tines - 1) - 0.5) * apart : 0;
        bentRod(builder, [[0, 0, neck - thick], [x * 0.7, 0, neck + long * 0.05], [x, 0, neck + long * 0.1], [x, 0, tip]], { thick: thick * 0.6, sides }, C(metal)); // prettier-ignore
      }
    });
    return { tip: standAt(own, [0, 0, tip - long * 0.06]) };
  },
);

/** The lower half of a crust of baked clay, broken open: what was cooked in it lies in its hollow, along x. Joint: `inside`. */
export const clayCrust = definePart(
  'clayCrust',
  {
    long: [0.17, 0.02, 3, 'm'],
    wide: [0.085, 0.01, 2, 'm'],
    high: [0.034, 0.005, 1, 'm'],
    thick: [0.007, 0.001, 0.2, 'm'],
    clay: [0x9b5437],
  },
  (into, own) => {
    const { long, wide, high, thick, clay, detail, seed } = own,
      chance = mulberry32(seed),
      sides = detail ? 10 : 22,
      broken = Array.from({ length: sides }, () => 0.74 + 0.36 * chance()),
      corners = [],
      triangles = [];
    // from under its middle up its outside, over the broken edge and down inside
    const rings = [[0, 0, 0.8], [0.55, 0.05, 0.85], [0.85, 0.4, 0.95], [1, 1, 1], [1 - (2 * thick) / wide, 1, 1.25], [0.7, 0.42, 0.75], [0.4, 0.2, 0.68], [0, 0.18, 0.65]]; // prettier-ignore
    rings.forEach(([out, up, tone], ring) => {
      const inside = ring > 3;
      for (let k = 0; k < sides; k++) {
        const angle = (k / sides) * Math.PI * 2,
          [a, b] = [Math.sin(angle), Math.cos(angle)],
          lean = ring === 3 || ring === 4 ? 0.9 : 0.4 + 0.6 * (1 - up);
        corners.push([(a * out * long) / 2, up * high * (up === 1 ? broken[k] : 1), (b * out * wide) / 2, (inside ? -a : a) * (1 - lean), inside || ring === 3 ? lean : -lean, (inside ? -b : b) * (1 - lean), tone]); // prettier-ignore
        if (!ring) continue;
        const [low, next] = [(ring - 1) * sides + k, (ring - 1) * sides + ((k + 1) % sides)];
        triangles.push(low, next, next + sides, low, next + sides, low + sides);
      }
    });
    within(into, 'stone', own, builder => writeShared(builder, corners, triangles, C(clay)));
    return { inside: standAt(own, [0, high * 0.45, 0], long * 0.7, wide * 0.7) };
  },
);
