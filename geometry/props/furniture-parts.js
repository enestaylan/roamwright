/**
 * What tables and seats are joined from: legs with their rails, a trestle, a top of planks, a back, arms and a cushion. Each stands upright
 * at its joint, x across and its front to +z, and gives back the joints the next part stands on.
 *
 * ```js
 * const { top } = trestles(into, { wide: 1.8, deep: 0.8, high: 0.72 }); // into a geometry builder
 * cushion(into, { at: top.at, wide: 0.4, deep: 0.4, thick: 0.1 }); // on what lies over them
 * ```
 *
 * @level part
 * @need a table, a seat or a bed of my own, joined from legs, a back, arms and cushions
 * @module
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { definePart } from '../builder/assemble.js';
import { FIRM_PAD, linenCase } from './bedding.js';
import { C } from '../builder/primitives.js';
import { BEHIND, BESIDE, FACES, joinersBench, OVER, standAt, UNDER, within } from './craft.js';
import { GAP, WOODEN } from './plank-top.js';
import { plainer, turned } from './turned.js';

const FOOT_DARK = 0.72; // how bright a leg is at the floor, where it is damp and scuffed

// A leg turned on a lathe, from the foot: `[radius, height]` as shares of its thickness and its height.
const TURNED = [
  [0.34, 0],
  [0.46, 0.015],
  [0.46, 0.05],
  [0.3, 0.075],
  [0.36, 0.1],
  [0.5, 0.42],
  [0.5, 0.56],
  [0.36, 0.66],
  [0.3, 0.68],
  [0.48, 0.7],
  [0.48, 0.725],
  [0.3, 0.745],
  [0.36, 0.76],
];

const UP = new Vector3(0, 1, 0);

// The joint of a post from `foot` to `head`, both `[x, y, z]`: it stands along the post, which is `thick` each way.
function alongPost(own, foot, head, thick) {
  const way = new Vector3(...head).sub(new Vector3(...foot)),
    high = way.length(),
    joint = standAt(own, foot, thick, thick, { high });
  joint.at.multiply(new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(UP, way.normalize())));
  return joint;
}

const TIPPED = new Matrix4().makeRotationX(Math.PI / 2); // what lay on a seat stands against its back

/**
 * Legs under a top or a seat, joined by an apron under it and by rails near the floor, which feet have worn. Joints: `top` (what lies on
 * them), `back` and `front` (the top's back and front edges), `posts` (each leg, from its foot up).
 */
export const legs = definePart(
  'legs',
  {
    wide: [1.2, 0.1, 40, 'm'],
    deep: [0.75, 0.1, 6, 'm'],
    high: [0.76, 0.05, 3, 'm'], // to the top of what lies on them
    thick: [0.035, 0.005, 0.4, 'm'], // of what lies on them
    leg: [0.07, 0.01, 0.6, 'm'],
    legs: [4, 3, 24], // 3 stand in a ring; more than 4 in two rows
    shape: ['square'], // or 'turned', 'tapered'
    inset: [0.04, 0, 2, 'm'], // how far in from the edge of the top they stand
    splay: [0, 0, 0.5, 'radians'],
    apron: [0.09, 0, 0.5, 'm'], // its height, 0 for none
    rails: ['ends'], // 'box' all round, 'ends' with one between, or 'none'
    ...WOODEN,
  },
  (into, own) => {
    const { wide, deep, high, thick, leg, legs: count, shape, inset, splay, apron, rails, wood, wear, detail } = own,
      under = high - thick,
      x = wide / 2 - inset - leg / 2,
      z = deep / 2 - inset - leg / 2,
      ring = count === 3,
      across = Math.max(2, Math.ceil(count / 2)),
      places = ring
        ? [0, 1, 2].map(i => [Math.sin(i * 2.0944 + 0.5) * x, Math.cos(i * 2.0944 + 0.5) * z])
        : Array.from({ length: across * 2 }, (_, i) => [((i % across) / (across - 1)) * 2 * x - x, i < across ? -z : z]),
      spread = Math.tan(splay),
      outward = ([px, pz]) => {
        const far = Math.hypot(px, pz) || 1;
        return [(px / far) * spread * under, (pz / far) * spread * under];
      };
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood);
      for (const place of places) {
        const [ox, oz] = outward(place),
          foot = [place[0] + ox, 0, place[1] + oz];
        if (shape === 'turned' && detail < 2) {
          const before = builder.M,
            stand = standAt({ at: before }, [place[0], 0, place[1]]).at;
          builder.M = stand;
          const rows = TURNED.map(([radius, share], i) => [radius * leg, share * under, i < 5 ? FOOT_DARK + 0.05 * i : 1]);
          turned(builder, plainer(rows, detail && 2), { sides: detail ? 6 : 10 }, C(wood));
          builder.M = before;
          board([place[0], TURNED.at(-1)[1] * under, place[1]], [place[0], under, place[1]], leg, leg, { against: OVER });
        } else {
          const slim = shape === 'tapered' ? [[0, 0.62, 1]] : [];
          board(foot, [place[0], under, place[1]], leg, leg, { tones: [FOOT_DARK, 1], worn: slim, against: OVER });
        }
      }
      // under a seat or a top nothing is seen of an apron's upper edge, nor of the ends that are in the legs
      const between = (y, tall, broad, worn, sides, more) => {
        const lean = 1 + (spread * (under - y)) / Math.max(x, z);
        for (const s of [-1, 1]) {
          if (sides)
            board([s * x * lean, y, -z * lean], [s * x * lean, y, z * lean], broad, tall, {
              across: [1, 0, 0],
              worn,
              tone: 0.92,
              against: [...FACES, ...more],
            });
          if (rails === 'box' || y > under / 2)
            board([-x * lean, y, s * z * lean], [x * lean, y, s * z * lean], broad, tall, {
              worn,
              tone: 0.92,
              against: [...BESIDE, ...more],
            });
        }
      };
      if (ring) return;
      if (apron) between(under - apron / 2, apron, Math.min(0.028, leg * 0.5), [], true, OVER);
      if (rails === 'none') return;
      const low = Math.min(0.16, under * 0.3),
        trodden = detail
          ? []
          : [
              [0.3, 1 - 0.12 * wear, 1.12],
              [0.62, 1 - 0.3 * wear, 1.24],
            ];
      between(low, leg * 0.75, leg * 0.5, trodden, true, []);
      if (rails === 'ends') board([-x, low, 0], [x, low, 0], leg * 0.5, leg * 0.7, { worn: trodden, tone: 0.92, against: BESIDE });
    });
    return {
      top: standAt(own, [0, high, 0], wide, deep),
      back: standAt(own, [0, high, -deep / 2], wide, deep),
      front: standAt(own, [0, high, deep / 2], wide, deep),
      posts: places.map(([px, pz]) => {
        const [ox, oz] = outward([px, pz]);
        return alongPost(own, [px + ox, 0, pz + oz], [px, under, pz], leg);
      }),
    };
  },
);

/**
 * Two trestles with a beam through them, held by wedges: a table that is carried to where it is wanted. Joint: `top`.
 */
export const trestles = definePart(
  'trestles',
  {
    wide: [2, 0.4, 40, 'm'],
    deep: [0.8, 0.2, 4, 'm'],
    high: [0.76, 0.2, 3, 'm'],
    thick: [0.04, 0.005, 0.4, 'm'],
    leg: [0.09, 0.02, 0.5, 'm'],
    crossed: [false], // legs that cross, in place of a post on a foot
    ...WOODEN,
  },
  (into, own) => {
    const { wide, deep, high, thick, leg, crossed, wood } = own,
      under = high - thick,
      x = wide / 2 - Math.min(0.35, wide * 0.18),
      half = deep / 2 - 0.05,
      beam = crossed ? under / 2 : under * 0.42;
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood),
        frontal = { across: [1, 0, 0] };
      for (const side of [-1, 1]) {
        const px = side * x;
        if (crossed)
          for (const c of [-1, 1])
            board([px + c * leg * 0.25, 0, c * half], [px + c * leg * 0.25, under - 0.05, -c * half], leg * 0.5, leg, {
              ...frontal,
              tones: [FOOT_DARK, 1],
            });
        else {
          board([px, leg * 0.4, -half], [px, leg * 0.4, half], leg, leg * 0.8, { ...frontal, tone: 0.85 });
          board([px, leg * 0.8, 0], [px, under - leg * 0.6, 0], leg * 0.6, deep * 0.3, {
            ...frontal,
            tones: [0.85, 1],
            against: [...OVER, ...UNDER],
          });
        }
        board([px, under - leg * 0.35, -half], [px, under - leg * 0.35, half], leg * 0.9, leg * 0.7, frontal);
        // the beam'side end stands through the trestle, and a wedge holds it there
        board([px + side * leg * 0.75, beam - 0.09, 0], [px + side * leg * 0.75, beam + 0.1, 0], 0.028, 0.045, { ...frontal, tone: 1.15 });
      }
      board([-x - leg * 1.25, beam, 0], [x + leg * 1.25, beam, 0], leg * 0.45, leg * 1.1, { worn: [[0.5, 0.94, 1.12]] });
    });
    return { top: standAt(own, [0, high, 0], wide, deep) };
  },
);

/**
 * The back of a seat: two posts that lean, and between them slats, spindles, rails or a panel. It stands on a seat's `back`. Joints:
 * `crest` (its top), `rest` (the face a back leans on), `posts` (each, from the seat up) and `heads` (their tops).
 */
export const backrest = definePart(
  'backrest',
  {
    wide: [null, 0.1, 6, 'm'],
    tall: [0.5, 0.1, 3, 'm'], // over the seat
    thick: [0.04, 0.005, 0.4, 'm'], // of the seat it stands through
    post: [0.042, 0.01, 0.4, 'm'],
    lean: [0.13, 0, 0.6, 'radians'],
    filled: ['slats'], // or 'spindles', 'rails', 'panel'
    count: [null, 1, 60],
    ...WOODEN,
  },
  (into, own) => {
    const { fits, tall, thick, post, lean, filled: filling, wood, wear, detail } = own,
      wide = own.wide ?? fits?.wide ?? 0.46,
      x = wide / 2 - post / 2,
      slope = Math.tan(lean),
      at = y => post / 2 - Math.max(0, y) * slope,
      inside = wide - post * 2,
      top = tall - 0.045,
      low = filling === 'panel' ? 0.03 : 0.1;
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood),
        thin = post * 0.45,
        // a board across, leaning as the posts do
        crossing = (y, high, broad, more) => {
          const reach = inside / 2 + (detail ? 0 : 0.002);
          board([-reach, y, at(y)], [reach, y, at(y)], broad, high, { across: [0, slope, 1], against: BESIDE, ...more });
        };
      for (const s of [-1, 1])
        board([s * x, -thick - 0.02, at(0)], [s * x, tall, at(tall)], post, post, { tones: [0.95, 1 + 0.12 * wear], against: UNDER });
      crossing(top, 0.085, thin * 1.4, { worn: detail ? [] : [[0.5, 0.92, 1 + 0.4 * wear]] });
      if (filling === 'panel') {
        const boards = Math.max(1, own.count ?? Math.round(inside / 0.2));
        for (let i = 0; i < boards; i++) {
          const px = -inside / 2 + ((i + 0.5) * inside) / boards;
          board([px, low, at(low)], [px, top - 0.04, at(top - 0.04)], inside / boards - GAP, thin * 0.8, {
            against: detail ? [...OVER, ...BESIDE] : OVER,
          });
        }
      } else if (filling === 'rails') {
        const count = own.count ?? 2;
        for (let i = 0; i < count; i++) crossing(low + ((top - low) * i) / count, 0.055, thin);
      } else {
        const spindles = filling === 'spindles',
          count = own.count ?? Math.max(2, Math.round(inside / (spindles ? 0.075 : 0.12))),
          broad = spindles ? 0.017 : Math.min(0.055, (inside / count) * 0.6);
        crossing(low, 0.045, thin);
        for (let i = 0; i < count; i++) {
          const px = -inside / 2 + ((i + 0.5) * inside) / count;
          board([px, low, at(low)], [px, top - 0.03, at(top - 0.03)], broad, spindles ? 0.017 : thin * 0.6, {
            against: [...OVER, ...UNDER],
          });
        }
      }
    });
    return {
      crest: standAt(own, [0, tall, at(tall)], wide, post),
      posts: [-1, 1].map(s => alongPost(own, [s * x, 0, at(0)], [s * x, tall, at(tall)], post)),
      heads: [-1, 1].map(s => standAt(own, [s * x, tall, at(tall)], post, post)),
      rest: standAt(own, [0, 0.02, at(0) + post / 2], inside, post, { high: tall }),
    };
  },
);

/** Arms on a seat, each on a post at its front, their ends worn by hands. It stands on a seat's `top`. Joint: `rests`, one on each arm. */
export const armrests = definePart(
  'armrests',
  {
    wide: [null, 0.1, 6, 'm'],
    deep: [null, 0.1, 4, 'm'],
    rise: [0.24, 0.05, 1, 'm'], // over the seat
    post: [0.042, 0.01, 0.4, 'm'],
    ...WOODEN,
  },
  (into, own) => {
    const { fits, rise, post, wood, wear, detail } = own,
      wide = own.wide ?? fits?.wide ?? 0.5,
      deep = own.deep ?? fits?.deep ?? 0.45,
      x = wide / 2 - post / 2,
      front = deep / 2 - post * 0.75;
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood);
      for (const s of [-1, 1]) {
        board([s * x, 0, front], [s * x, rise - post * 0.3, front], post * 0.9, post * 0.9, { against: [...OVER, ...UNDER] });
        board([s * x, rise, -deep / 2 + post * 0.5], [s * x, rise, deep / 2 + 0.03], post * 1.5, post * 0.62, {
          across: [1, 0, 0],
          worn: detail ? [] : [[0.8, 0.94, 1 + 0.45 * wear]],
          against: BEHIND,
          tones: [1, 1 + 0.45 * wear],
        });
      }
    });
    const over = rise + post * 0.31;
    return {
      rests: [-1, 1].map(s => standAt(own, [s * x, over, 0], post * 1.5, deep)),
      ends: [-1, 1].map(s => standAt(own, [s * x, over, deep / 2 + 0.03 - post * 0.75], post * 1.5, post * 1.5)), // where a hand closes, and a knob sits
    };
  },
);

/** A stuffed cushion, as wide and deep as what it lies on allows. Joint: `top`, or `rest` of one that stands against a back. */
export const cushion = definePart(
  'cushion',
  {
    wide: [null, 0.05, 4, 'm'],
    deep: [null, 0.05, 4, 'm'],
    thick: [0.07, 0.01, 0.6, 'm'],
    upright: [false], // stuffed against a back in place of lying on a seat
    firm: [false], // a pad made for its seat, to its edges, in place of one laid on it
    cloth: [0x6a3a2c],
  },
  (into, own) => {
    const { fits, thick, upright, firm, cloth, detail } = own,
      wide = own.wide ?? (fits?.wide ?? 0.5) - (firm ? 0.012 : 0.06),
      deep = own.deep ?? (upright ? (fits?.high ?? 0.5) - (firm ? 0.03 : 0.1) : (fits?.deep ?? 0.45) - (firm ? 0.03 : 0.07)),
      lying = upright ? { ...own, at: standAt(own, [0, deep / 2 + (fits ? 0.03 : 0), 0]).at.multiply(TIPPED) } : own;
    within(into, 'cloth', lying, builder =>
      linenCase(builder, {
        x: 0,
        y: -0.004,
        z: 0,
        width: wide,
        height: thick,
        length: deep,
        tone: C(cloth),
        detail: detail && 2,
        ...(firm && { profile: FIRM_PAD }),
      }),
    );
    return upright ? { rest: standAt(own, [0, deep / 2, thick]) } : { top: standAt(own, [0, thick, 0], wide, deep) };
  },
);
