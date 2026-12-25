/**
 * What folding seats are joined from: two pairs of legs that cross on a pin, and the cloth slung between their rails. A stool takes the legs and a
 * seat, a chair has them run on into a back.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { crossedLegs, slungCloth } from 'roamwright/geometry/props/folding-parts.js';
 *
 * const into = new GeometryBuilder();
 * const { seat, rest } = crossedLegs(into, { wide: 0.55, back: 0.5 });
 * slungCloth(into, { at: seat.at, fits: seat, cloth: 0x8b2f3a });
 * slungCloth(into, { at: rest.at, fits: rest, cloth: 0x8b2f3a, sag: 0.02 });
 * ```
 *
 * @level part
 * @need a folding stool or chair, or cloth slung between two rails
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { BESIDE, joinersBench, standAt, within } from './craft.js';
import { WOODEN } from './plank-top.js';
import { writeShared } from './shared-corners.js';
import { turned } from './turned.js';

const FOOT_DARK = 0.74, // how bright a leg is at the floor, where it is damp and scuffed
  SIDEWAYS = new Matrix4().makeRotationZ(-Math.PI / 2),
  LEANT = new Matrix4().makeRotationX(Math.PI / 2); // what lay on a seat stands against its back

/**
 * Two pairs of legs crossed on a pin, a rail over the heads of each, and with `back` the posts of a back over the rear rail. Joints: `seat`, between
 * the rails; `rest`, the room between the posts, lying against them, where there is a back; `heads`, the tops of the posts.
 */
export const crossedLegs = definePart(
  'crossedLegs',
  {
    wide: [0.5, 0.1, 6, 'm'],
    deep: [0.46, 0.1, 3, 'm'],
    high: [0.44, 0.05, 3, 'm'], // of the rails the seat hangs from
    leg: [0.032, 0.008, 0.3, 'm'],
    back: [0, 0, 3, 'm'], // how far its posts rise over the seat, 0 for a stool
    lean: [0.1, 0, 1, 'm'], // how far they lean back in that
    iron: [0x4a4642], // the pin
    ...WOODEN,
  },
  (into, own) => {
    const { wide, deep, high, leg, back, lean, iron, wood, detail } = own,
      z = deep / 2 - leg / 2,
      outer = wide / 2 - leg / 2,
      inner = outer - leg * 1.15, // the second pair stands inside the first, so that they fold past each other
      top = high - leg / 2;
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood),
        slim = leg * 0.72;
      for (const side of [-1, 1]) {
        board([side * outer, 0, z], [side * outer, top, -z], slim, leg, { tones: [FOOT_DARK, 1] });
        board([side * inner, 0, -z], [side * inner, top, z], slim, leg, { tones: [FOOT_DARK, 1] });
        if (back) board([side * outer, top - leg * 0.4, -z], [side * outer, high + back, -z - lean], slim, leg, { tones: [1, 1.08] });
      }
      const low = high * 0.2;
      for (const [reach, front] of [
        [outer, -1],
        [inner, 1],
      ]) {
        board([-reach, top, front * z], [reach, top, front * z], leg, leg, { across: [0, 0, 1] });
        if (detail < 2)
          board([-reach, low, -front * z * 0.6], [reach, low, -front * z * 0.6], leg * 0.7, leg * 0.7, { tone: 0.9, against: BESIDE });
      }
      if (back) board([-outer, high + back - leg, -z - lean], [outer, high + back - leg, -z - lean], leg, leg * 0.8, { across: [0, 1, 0] });
    });
    if (!detail)
      within(into, 'iron', own, builder => {
        const before = builder.M;
        for (const side of [-1, 1]) {
          const pin = standAt({ at: before }, [side * (outer - leg * 1.7), high / 2, 0]).at.multiply(SIDEWAYS);
          if (side < 0) pin.multiply(new Matrix4().makeRotationZ(Math.PI));
          builder.M = pin;
          turned(builder, [[leg * 0.2, 0], [leg * 0.2, leg * 2.2], [leg * 0.32, leg * 2.2], [leg * 0.24, leg * 2.36], [0, leg * 2.4]], { sides: 6 }, C(iron)); // prettier-ignore
        }
        builder.M = before;
      });
    const joints = { seat: standAt(own, [0, high, 0], (inner - leg / 2) * 2, deep, {}) };
    if (!back) return joints;
    // the middle of what is between the posts, in the slope they stand in
    const tall = back * 0.56,
      share = 0.62,
      rest = standAt(own, [0, high + back * share, -z - lean * share + leg * 0.6], (outer - leg / 2) * 2, tall);
    rest.at.multiply(new Matrix4().makeRotationX(-Math.atan2(lean, back))).multiply(LEANT);
    return {
      ...joints,
      rest,
      heads: [-1, 1].map(side => standAt(own, [side * outer, high + back, -z - lean], leg, leg)),
    };
  },
);

/**
 * Cloth or hide slung between two rails, its middle hanging by its own weight and by who has sat in it, its two ends rolled round the rails. As
 * large as the room it is given, if told no size. Joint: `top`, in its hollow.
 */
export const slungCloth = definePart(
  'slungCloth',
  {
    wide: [null, 0.05, 6, 'm'],
    deep: [null, 0.05, 6, 'm'], // from one rail to the other
    sag: [0.035, 0, 1, 'm'],
    thick: [0.005, 0.001, 0.1, 'm'],
    roll: [0.02, 0, 0.3, 'm'], // how thick it is where it goes round a rail
    cloth: [0x7d6a4c],
    band: [null], // the color of a stripe along each edge, none if not said
  },
  (into, own) => {
    const { fits, sag, thick, roll, cloth, band, detail } = own,
      wide = own.wide ?? fits?.wide ?? 0.42,
      deep = own.deep ?? fits?.deep ?? 0.4,
      [across, along] = [
        [8, 8],
        [4, 4],
        [2, 2],
      ][detail],
      color = C(cloth),
      stripe = band === null ? null : C(band),
      // hangs straight from rail to rail at its edges and lower in its middle
      hang = (u, v) => -sag * (1 - (2 * v - 1) ** 2) * (0.62 + 0.38 * (1 - (2 * u - 1) ** 2)),
      corners = [],
      triangles = [];
    for (const way of [1, -1])
      for (let i = 0; i <= across; i++)
        for (let k = 0; k <= along; k++) {
          const [u, v] = [i / across, k / along],
            slopeX = (hang(u + 0.01, v) - hang(u - 0.01, v)) / (0.02 * wide),
            slopeZ = (hang(u, v + 0.01) - hang(u, v - 0.01)) / (0.02 * deep),
            long = Math.hypot(slopeX, 1, slopeZ),
            edge = stripe && Math.abs(u - 0.5) > 0.36,
            tone = (way > 0 ? 1 : 0.7) * (0.93 + 0.1 * Math.abs(2 * v - 1)),
            own = edge ? stripe : color;
          corners.push([
            (u - 0.5) * wide,
            hang(u, v) + (way > 0 ? 0 : -thick),
            (v - 0.5) * deep,
            (-slopeX * way) / long,
            way / long,
            (-slopeZ * way) / long,
            own.map(value => value * tone),
          ]);
        }
    const each = (across + 1) * (along + 1),
      row = along + 1;
    for (const [from, flip] of [
      [0, false],
      [each, true],
    ])
      for (let i = 0; i < across; i++)
        for (let k = 0; k < along; k++) {
          const a = from + i * row + k,
            [b, c, d] = [a + 1, a + row + 1, a + row];
          if (flip) triangles.push(a, d, c, a, c, b);
          else triangles.push(a, b, c, a, c, d);
        }
    // its two free edges, as thick as it is
    for (const [i, side] of [
      [0, -1],
      [across, 1],
    ])
      for (let k = 0; k < along; k++) {
        const at = corners.length;
        for (const from of [0, each])
          for (const n of [k, k + 1]) {
            const [x, y, z] = corners[from + i * row + n];
            corners.push([x, y, z, side, 0, 0, color.map(value => value * 0.8)]);
          }
        if (side > 0) triangles.push(at, at + 1, at + 3, at, at + 3, at + 2);
        else triangles.push(at, at + 3, at + 1, at, at + 2, at + 3);
      }
    within(into, 'cloth', own, builder => {
      writeShared(builder, corners, triangles, color);
      if (!roll || detail > 1) return;
      const before = builder.M;
      for (const end of [-1, 1]) {
        builder.M = standAt({ at: before }, [-wide / 2, -roll * 0.3, (end * deep) / 2]).at.multiply(SIDEWAYS);
        turned(builder, [[0, 0, 0.7], [roll, 0, 0.8], [roll, wide], [0, wide, 0.7]], { sides: detail ? 6 : 10 }, color); // prettier-ignore
      }
      builder.M = before;
    });
    return { top: standAt(own, [0, -sag, 0], wide, deep) };
  },
);
