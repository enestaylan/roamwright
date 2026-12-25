/**
 * What the engines of a siege are made of: the frames of a trebuchet and a mangonel, the arm, the sling and the shot they throw, a great bow's stand, stock
 * and arms, a tower that is rolled to a wall, a ram's house and its log. All face +z, where they throw and strike. Worker-safe.
 *
 * ```js
 * const camp = new GeometryBuilder();
 * const { skein } = mangonelFrame(camp, { long: 3.2, wide: 1.2 });
 * throwingArm(camp, { at: skein.at, fits: skein, cup: true });
 * ```
 *
 * @level part
 * @need an engine of war of my own
 * @module
 */
import { Matrix4 } from 'three';
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS, defaultUnitShapes, stick } from '../builder/primitives.js';
import { acrossAt, alongAt, beam, jointOn, sideJoint, turned, uprightAt, within, woodOf } from '../vehicles/part-stuffs.js';
import { BACK, LEFT, MACHINE_STUFFS } from './gear-parts.js';

const { rope: ROPE } = MACHINE_STUFFS,
  WOOD = 0x5c4a36,
  IRON = 0x3a3836,
  STONE = 0x8a8275,
  HIDE = 0x7a5a3c;

const WAR = { wood: [WOOD], iron: [IRON], rope: [ROPE] };
// The dark timber of what lies on the ground beside the rest.
const dark = tone => dim(tone(), 0.75);
const rising = angle => new Matrix4().makeRotationX(-angle); // ahead, raised by so many radians

/**
 * The frame of a trebuchet: two sills with their outriggers, an upright and two raked braces to a side, and the axle its arm turns on. `arm` is how long
 * the arm's throwing end is to be. Joints: `axle`, that looks back, as `deep` as it is high and as `wide` as that end is long; `winch`, on the
 * ground behind; `shot`, where a stone leaves the sling.
 */
export const trebuchetFrame = definePart(
  'trebuchetFrame',
  { long: [9, 1, 40, 'm'], wide: [3.2, 0.4, 14, 'm'], high: [6, 0.6, 30, 'm'], arm: [8.58, 0.8, 40, 'm'], ...WAR },
  (into, own) => {
    const { long, wide, high, arm, detail } = own,
      size = high / 6, // how stout its timbers are
      tone = woodOf(own.wood, own.seed),
      half = wide / 2,
      halfLong = long / 2,
      sill = 0.36 * size,
      out = half + 2 * size;
    within(into, own, ['wood', 'trim'], (timber, trim) => {
      for (const x of [-half, half]) beam(timber, alongAt(x, sill / 2, halfLong), [0.42 * size, sill], tone());
      for (const z of [-halfLong + 0.4 * size, halfLong - 0.4 * size])
        beam(timber, acrossAt(half + 0.45 * size, sill * 0.4, z), [0.38 * size, sill * 0.8], dark(tone));
      beam(timber, acrossAt(out + 0.1 * size, sill * 0.4, 0), [0.4 * size, sill * 0.8], dark(tone));
      for (const side of [-1, 1]) {
        const x = side * half;
        beam(timber, uprightAt(x, [sill, high + 0.3 * size], 0), [0.4 * size, 0.4 * size], tone());
        for (const z of [-1, 1]) beam(timber, [[x, sill, z * (halfLong - 0.9 * size)], [x, high - 0.5 * size, z * 0.25 * size]], [0.3 * size, 0.3 * size], tone()); // prettier-ignore
        beam(timber, [[side * out, sill * 0.8, 0], [x, high * 0.55, 0]], [0.26 * size, 0.26 * size], dark(tone)); // prettier-ignore
        if (!detail) beam(timber, alongAt(x, high + 0.45 * size, 0.45 * size), [0.5 * size, 0.3 * size], dark(tone));
      }
      stick(trim, [-half - 0.3 * size, high, 0], [half + 0.3 * size, high, 0], 0.22 * size, C(own.iron));
      // the trough its sling runs in
      timber.box(0, 0, -halfLong - 0.5 * size, 0.9 * size, 0.22 * size, 3.4 * size, dark(tone));
    });
    return {
      axle: jointOn(own, [0, high, 0], arm, high, BACK),
      winch: jointOn(own, [0, sill * 0.5, -halfLong + 0.3 * size]),
      shot: jointOn(own, [0, high + arm * 1.3, 0], 0, 0, rising(0.62)),
    };
  },
);

/**
 * The frame of a mangonel: two beams on skids, a skein of twisted rope across them that drives the arm, and the padded bar the arm strikes. `arm` is how
 * long that is to be. Joints: `skein`, that looks back; `winch`, at its back; `shot`, over the bar.
 */
export const mangonelFrame = definePart(
  'mangonelFrame',
  { long: [4.6, 0.6, 20, 'm'], wide: [1.7, 0.3, 8, 'm'], high: [2.3, 0.4, 12, 'm'], arm: [2.4, 0.4, 14, 'm'], ...WAR },
  (into, own) => {
    const { long, wide, high, arm, detail } = own,
      size = high / 2.3,
      tone = woodOf(own.wood, own.seed),
      half = wide / 2,
      halfLong = long / 2,
      skein = [0, 0.62 * size, 0.2 * size],
      stop = 1.3 * size;
    within(into, own, ['wood', 'cloth', 'trim'], (timber, cloth, trim) => {
      for (const x of [-half, half]) {
        beam(timber, alongAt(x, 0.11 * size, halfLong + 0.2 * size), [0.3 * size, 0.22 * size], dark(tone));
        beam(timber, alongAt(x, 0.38 * size, halfLong), [0.26 * size, 0.32 * size], tone());
        beam(timber, uprightAt(x, [0.5 * size, high], stop), [0.22 * size, 0.22 * size], tone());
        beam(timber, [[x, 0.5 * size, halfLong - 0.3 * size], [x, high * 0.85, stop]], [0.16 * size, 0.16 * size], dark(tone)); // prettier-ignore
      }
      for (const z of [-halfLong + 0.2 * size, halfLong - 0.3 * size])
        beam(timber, acrossAt(half, 0.35 * size, z), [0.26 * size, 0.26 * size], tone());
      beam(timber, acrossAt(half + 0.1 * size, high + 0.12 * size, stop), [0.26 * size, 0.24 * size], tone());
      cloth.box(0, high - 0.06 * size, stop - 0.2 * size, 0.6 * size, 0.36 * size, 0.18 * size, dim(C(own.rope), 0.8));
      const { cyl, cyl6 } = defaultUnitShapes(),
        flat = (x, wideOf, thick) => TRS(x, skein[1], skein[2], thick, wideOf, thick, 0, 0, -Math.PI / 2);
      cloth.add(cyl, C(own.rope), flat(-half, wide, 0.46 * size));
      for (const x of [-half - 0.18 * size, half + 0.08 * size]) trim.add(cyl6, C(own.iron), flat(x, 0.1 * size, 0.6 * size));
      if (!detail) for (const x of [-half - 0.2 * size, half + 0.2 * size]) beam(trim, [[x, skein[1] - 0.3 * size, skein[2]], [x, skein[1] + 0.3 * size, skein[2]]], [0.05 * size, 0.06 * size], C(own.iron)); // prettier-ignore
    });
    return {
      skein: jointOn(own, skein, arm, skein[1], BACK),
      winch: jointOn(own, [0, 0.5 * size, -halfLong + 0.3 * size], wide),
      shot: jointOn(own, [0, high + 0.5 * size, stop], 0, 0, rising(0.7)),
    };
  },
);

/**
 * The arm of an engine, along +z from what it turns on to its tip, and `short` behind it; with `cup` it ends in one, for the shot, else in a prong for a sling. Joints:
 * `tip`; `cup`, in it; `butt`, its other end. The first and the last hand on what the joint it stands on asks.
 */
export const throwingArm = definePart(
  'throwingArm',
  { long: [null, 0.3, 40, 'm'], short: [0, 0, 20, 'm'], thick: [null, 0.02, 2, 'm'], cup: [false], ...WAR },
  (into, own) => {
    const { short, cup, fits } = own,
      long = own.long ?? fits?.wide ?? 2.4,
      thick = own.thick ?? (cup ? 0.09 : 0.05) * long,
      tone = woodOf(own.wood, own.seed),
      metal = C(own.iron);
    within(into, own, ['wood', 'trim'], (timber, trim) => {
      const bark = tone();
      if (short) beam(timber, [[0, 0, -short], [0, 0, 0]], [thick, thick * 1.1], bark); // prettier-ignore
      beam(timber, [[0, 0, 0], [0, 0, long]], [thick, thick * 1.1], bark, { taper: 0.62 }); // prettier-ignore
      for (const share of cup ? [0.3] : [0.12, 0.4, -0.12])
        trim.box(0, -thick * 0.62, share * long, thick * 1.12, thick * 1.24, thick * 0.3, metal);
      if (cup)
        timber.add(defaultUnitShapes().dome, dim(bark, 0.8), TRS(0, thick * 0.9, long, thick * 2.5, thick * 1.5, thick * 2.5, 0, Math.PI));
      else stick(trim, [0, 0, long], [0, thick * 0.3, long + thick * 0.8], thick * 0.24, metal);
    });
    const { deep } = fits ?? {};
    return {
      tip: jointOn(own, [0, 0, long], long, deep),
      cup: jointOn(own, [0, thick * 1.1, long], thick * 2.2),
      butt: jointOn(own, [0, 0, -short + thick * 0.5], long, deep),
    };
  },
);

/** The two cords of a sling and the pouch they hold, along +z. Joint: `pouch`, where its shot lies. */
export const sling = definePart('sling', { long: [2.7, 0.2, 14, 'm'], size: [0.6, 0.05, 3, 'm'], rope: [ROPE] }, (into, own) => {
  const { long, size } = own,
    hemp = C(own.rope);
  within(into, own, ['cloth'], cloth => {
    for (const x of [-1, 1]) stick(cloth, [0, 0, 0], [x * size * 0.4, 0, long], 0.05, hemp);
    cloth.add(defaultUnitShapes().sph, dim(hemp, 0.7), TRS(0, 0, long, size, size * 0.8, size * 0.6));
  });
  return { pouch: jointOn(own, [0, 0, long + size * 0.16], size) };
});

/** What an engine throws, its middle at the joint: `of` `'stone'`, or `'bolt'` with its head along +z. */
export const shot = definePart(
  'shot',
  { of: ['stone'], size: [null, 0.02, 4, 'm'], stone: [STONE], wood: [0x413835], iron: [IRON] },
  (into, own) => {
    const { of } = own,
      size = own.size ?? (of === 'bolt' ? 1.5 : 0.48);
    within(into, own, ['stone', 'wood', 'trim'], (stone, timber, trim) => {
      if (of === 'stone') {
        stone.add(defaultUnitShapes().sph, C(own.stone, 0.08, mulberry32(own.seed)), TRS(0, 0, 0, size, size * 0.94, size));
        return;
      }
      stick(timber, [0, 0, 0], [0, 0, size], size * 0.045, C(own.wood));
      turned(trim, [[size, size * 0.035, C(own.iron)], [size * 1.14, 0, C(own.iron)]], 4); // prettier-ignore
      for (const [x, y] of [[size * 0.07, 0], [-size * 0.07, 0], [0, size * 0.07]]) beam(timber, [[x * 0.5, y * 0.5, size * 0.03], [x * 0.5, y * 0.5, size * 0.24]], x ? [Math.abs(x), 0.012] : [0.012, y], dim(C(own.wood), 1.6)); // prettier-ignore
    });
    return {};
  },
);

/** A heap of round stones beside an engine, the largest at the bottom. */
export const shotPile = definePart('shotPile', { count: [9, 1, 200], size: [0.5, 0.05, 3, 'm'], stone: [STONE] }, (into, own) => {
  const { count, size } = own,
    random = mulberry32(own.seed),
    { rock } = defaultUnitShapes();
  within(into, own, ['stone'], stone => {
    for (let i = 0; i < count; i++) {
      const isUp = i >= count * 0.6,
        a = (i / count) * TAU * 2.3 + random(),
        r = isUp ? random() * size * 0.6 : size * (0.5 + random() * 0.9),
        d = size * (0.9 + random() * 0.25);
      stone.add(rock, C(own.stone, 0.12, random), TRS(Math.cos(a) * r, (isUp ? 0.7 : 0) * d - d * 0.12, Math.sin(a) * r, d, d * 0.9, d, random() * TAU, (random() - 0.5) * 0.6)); // prettier-ignore
    }
  });
  return {};
});

/** The four braced legs a great bow stands on. Joint: `top`, that the bow turns on. */
export const bowStand = definePart(
  'bowStand',
  { high: [1.25, 0.2, 6, 'm'], wide: [1.6, 0.2, 8, 'm'], thick: [0.17, 0.02, 1, 'm'], ...WAR },
  (into, own) => {
    const { high, wide, thick } = own,
      tone = woodOf(own.wood, own.seed),
      foot = wide / 2;
    within(into, own, ['wood'], timber => {
      for (const x of [-1, 1])
        for (const z of [-1, 1]) stick(timber, [x * foot, 0, z * foot], [x * foot * 0.3, high - thick / 2, 0], thick, tone());
      timber.box(0, high - thick, 0, foot, thick, foot * 0.8, tone());
    });
    return { top: jointOn(own, [0, high, 0], wide) };
  },
);

/**
 * The stock of a great bow, its trough along z, and before it the frame of its two skeins of rope. Joints: `arms`, one in each skein, looking out of it;
 * `string`, where that lies let go, looking back, as `wide` as it can be drawn; `winch`, across its end, for a drum; `shot`, before it.
 */
export const bowStock = definePart(
  'bowStock',
  { long: [3.2, 0.4, 14, 'm'], wide: [1.5, 0.2, 8, 'm'], draw: [0.95, 0.05, 6, 'm'], skein: [0.4, 0.05, 2, 'm'], ...WAR },
  (into, own) => {
    const { long, wide, draw, skein, detail } = own,
      tone = woodOf(own.wood, own.seed),
      metal = C(own.iron),
      front = long * 0.25, // the skeins, ahead of what it turns on
      half = wide / 2 - skein / 2,
      high = skein * 2.2,
      { cyl } = defaultUnitShapes(),
      at = skein * 0.95; // the height of the trough
    within(into, own, ['wood', 'cloth', 'trim'], (timber, cloth, trim) => {
      for (const x of [-1, 1]) {
        beam(timber, [[x * skein * 0.38, at * 0.5, front - long], [x * skein * 0.38, at * 0.5, front + 0.3]], [skein * 0.42, at * 0.7], tone()); // prettier-ignore
        cloth.add(cyl, dim(C(own.rope), 0.95), TRS(x * half, 0, front, skein, high, skein));
        for (const y of [0, high]) timber.box(x * half, y - skein * 0.2, front, skein * 1.5, skein * 0.4, skein * 1.4, tone());
        for (const z of [-1, 1])
          if (!detail || z < 0)
            beam(timber, uprightAt(x * half * 0.42, [0, high], front + z * skein * 0.5), [skein * 0.3, skein * 0.3], tone());
        for (const y of [-skein * 0.26, high + skein * 0.2])
          trim.add(cyl, metal, TRS(x * half, y, front, skein * 1.1, skein * 0.1, skein * 1.1));
        beam(timber, uprightAt(x * skein * 0.85, [at * 0.2, at * 1.5], front - long + 0.12), [skein * 0.3, skein * 0.5], tone());
      }
      beam(
        trim,
        alongAt(0, at * 0.86, long * 0.36).map(([x, y, z]) => [x, y, z - long * 0.12]),
        [skein * 0.2, 0.03],
        metal,
      ); // the trough's lining
    });
    const string = front - long * 0.36;
    return {
      arms: [-1, 1].map(side => sideJoint(own, side, [side * half, high / 2, front], half, high)),
      string: jointOn(own, [0, at, string], draw, 0, BACK),
      winch: jointOn(own, [-skein * 1.3, at, front - long + 0.12], skein * 2.6, 0, LEFT),
      shot: jointOn(own, [0, at, string]),
    };
  },
);

/** One arm of a great bow, along +z out of its skein. Joint: `tip`, where the string is made fast. */
export const bowArm = definePart('bowArm', { long: [1.5, 0.1, 8, 'm'], thick: [0.17, 0.01, 1, 'm'], ...WAR }, (into, own) => {
  const { long, thick } = own;
  within(into, own, ['wood', 'trim'], (timber, trim) => {
    beam(timber, [[0, 0, -thick], [0, 0, long]], [thick, thick * 1.1], woodOf(own.wood, own.seed)(), { taper: 0.55 }); // prettier-ignore
    trim.box(0, -thick * 0.4, long - thick * 0.6, thick * 0.7, thick * 0.8, thick * 0.3, C(own.iron));
  });
  return { tip: jointOn(own, [0, 0, long - thick * 0.4]) };
});

/** The block that draws a great bow's string back along the stock. Joint: `string`, its catch; `ring`, where the winding rope is made fast; `shot`, looking ahead. */
export const bowSlide = definePart('bowSlide', { size: [0.2, 0.02, 1, 'm'], ...WAR }, (into, own) => {
  const { size } = own;
  within(into, own, ['trim'], trim => void trim.box(0, 0, size * 0.5, size * 0.7, size * 0.6, size, C(own.iron)));
  return {
    string: jointOn(own, [0, size * 0.3, 0]),
    ring: jointOn(own, [0, size * 0.3, size]),
    shot: jointOn(own, [0, size * 0.5, 0], 0, 0, BACK),
  };
});

/**
 * A tower that is rolled to a wall: storeys of floors and braces between four posts that lean in, hung with wet hides against fire. With `ruined` it has stood
 * too long: its hides rotted, boards and braces gone, a post split and lashed. Joints: `ends`, its wheels'; `bridge`, the hinge at its top storey's front; `eyes`, the two
 * places its bridge is drawn up to; `floors`, one to each storey.
 */
export const assaultTower = definePart(
  'assaultTower',
  {
    foot: [5.2, 1, 20, 'm'],
    head: [4.2, 0.8, 20, 'm'],
    storey: [3, 1, 8, 'm'],
    storeys: [4, 1, 12],
    wheel: [1.5, 0.2, 5, 'm'], // how high its wheels are
    ruined: [false],
    hide: [HIDE],
    ...WAR,
  },
  (into, own) => {
    const { foot, head, storey, storeys, wheel: high, ruined, detail } = own,
      size = storey / 3,
      random = mulberry32(own.seed),
      tone = woodOf(own.wood, own.seed + 1),
      hide = C(own.hide),
      tall = storey * storeys,
      floor = high / 2 + 0.25 * size, // the lowest, over the axles
      top = floor + tall,
      half = y => (foot + (head - foot) * Math.min(1, Math.max(0, (y - floor) / tall))) / 2,
      square = thick => [thick * size, thick * size],
      over = half(top),
      axles = [foot / 2 - 0.7 * size, 0.7 * size - foot / 2];
    within(into, own, ['wood', 'cloth', 'trim'], (timber, cloth, trim) => {
      for (const z of axles)
        stick(trim, [-foot / 2 - 0.24 * size, high / 2, z], [foot / 2 + 0.24 * size, high / 2, z], 0.14 * size, C(own.iron));
      for (const x of [-1, 1]) beam(timber, alongAt(x * (foot / 2 - 0.3 * size), floor - 0.13 * size, foot / 2), square(0.34), dark(tone));
      for (const x of [-1, 1])
        for (const z of [-1, 1]) {
          const low = [x * half(floor), floor - 0.3 * size, z * half(floor)],
            up = [x * over, top + 1.1 * size, z * over];
          if (!ruined || x < 0 || z > 0) {
            beam(timber, [low, up], square(0.3), tone());
            continue;
          }
          const mid = low.map((value, i) => value + (up[i] - value) * 0.55);
          beam(timber, [low, [mid[0] + 0.12 * size, mid[1], mid[2]]], square(0.3), tone());
          beam(timber, [[mid[0] - 0.05 * size, mid[1] - 0.3 * size, mid[2]], up], square(0.26), tone());
          cloth.box(mid[0], mid[1] - 0.25 * size, mid[2], 0.42 * size, 0.5 * size, 0.42 * size, C(own.rope));
        }
      for (let k = 0; k <= storeys; k++) {
        const y = floor + k * storey,
          wide = half(y),
          count = Math.max(1, Math.round((2 * wide) / ((detail ? 0.64 : 0.32) * size)));
        for (const side of [-1, 1]) {
          beam(timber, acrossAt(wide + 0.1 * size, y - 0.1 * size, side * wide), square(0.24), dark(tone));
          beam(timber, alongAt(side * wide, y - 0.1 * size, wide + 0.1 * size), square(0.24), dark(tone));
        }
        for (let b = 0; b < count; b++) {
          if (ruined && random() < 0.3) continue;
          beam(
            timber,
            alongAt(((b + 0.5) / count - 0.5) * 2 * wide, y - 0.01 * size, wide - 0.1 * size),
            [(2 * wide) / count - 0.02 * size, 0.06 * size],
            tone(),
          );
        }
        if (k === storeys) break;
        const next = half(y + storey),
          up = y + storey - 0.3 * size;
        for (const side of [-1, 1]) {
          if (ruined && random() < 0.25) continue; // a sprung brace, fallen away
          beam(timber, [[side * wide, y, -wide], [side * next, up, next]], square(0.16), dark(tone)); // prettier-ignore
          beam(timber, [[side * wide, y, wide], [side * next, up, -next]], square(0.16), dark(tone)); // prettier-ignore
        }
        if (!ruined) beam(timber, [[-wide, y, -wide], [next, up, -next]], square(0.16), dark(tone)); // prettier-ignore
      }
      for (let k = 0; k < storeys; k++) {
        const y = floor + k * storey,
          wide = half(y + storey / 2),
          drop = storey * 0.96;
        if (ruined) {
          if (k && random() > 0.3) cloth.box((random() - 0.5) * wide, y - storey * 0.7 + storey, wide + 0.1 * size, wide * (0.5 + 0.4 * random()), storey * (0.4 + 0.3 * random()), 0.06 * size, dim(hide, 0.7)); // prettier-ignore
          continue;
        }
        cloth.box(0, y, wide + 0.1 * size, 2 * wide + 0.1 * size, drop, 0.08 * size, dim(hide, 0.9 + 0.2 * random()));
        for (const x of [-1, 1]) cloth.box(x * (wide + 0.1 * size), y, 0, 0.08 * size, drop, 2 * wide, dim(hide, 0.85 + 0.2 * random()));
      }
      if (ruined) return;
      timber.box(0, top, -over + 0.06 * size, 2 * over, 1.1 * size, 0.12 * size, dark(tone));
      for (const x of [-1, 1]) timber.box(x * (over - 0.06 * size), top, 0, 0.12 * size, 1.1 * size, 2 * over, dark(tone));
    });
    return {
      ends: axles.flatMap(z => [-1, 1].map(side => sideJoint(own, side, [side * (foot / 2 + 0.12 * size), high / 2, z], foot, high))),
      bridge: jointOn(own, [0, top + 0.08 * size, over + 0.2 * size], 2 * over - 0.4 * size, 2.6 * size),
      eyes: [-1, 1].map(side => jointOn(own, [side * (over - 0.3 * size), top + 1.1 * size, 0])),
      floors: Array.from({ length: storeys + 1 }, (_, k) =>
        jointOn(own, [0, floor + k * storey + 0.02 * size, 0], 2 * half(floor + k * storey)),
      ),
    };
  },
);

/**
 * The roof on wheels that a ram is swung under, hides over it against fire. Joints: `ends`, its wheels'; `log`, where the ram hangs, looking ahead; `hooks`, the two in its ridge that it
 * hangs from.
 */
export const ramHouse = definePart(
  'ramHouse',
  {
    long: [6.8, 1, 24, 'm'],
    wide: [3, 0.6, 12, 'm'],
    high: [3, 1, 12, 'm'], // its eaves
    roof: [1.5, 0.2, 6, 'm'],
    wheel: [1.1, 0.2, 4, 'm'],
    axles: [3, 2, 8],
    hangs: [1.4, 0.2, 6, 'm'], // how long the ram's chains are
    hide: [0x5a4632],
    ...WAR,
  },
  (into, own) => {
    const { long, wide, high, roof, wheel: tall, axles, hangs } = own,
      tone = woodOf(own.wood, own.seed),
      { prism } = defaultUnitShapes(),
      x = wide / 2,
      z = long / 2 - 0.4,
      sill = tall * 0.65,
      ridge = high + roof * 0.35,
      at = k => -z * 0.8 + (k * z * 1.6) / (axles - 1);
    within(into, own, ['wood', 'cloth'], (timber, cloth) => {
      for (const side of [-1, 1]) {
        for (const end of [-1, 1]) beam(timber, uprightAt(side * (x - 0.1), [sill, high], end * z), [0.22, 0.22], tone());
        beam(timber, alongAt(side * x, sill + 0.12, long / 2 - 0.2), [0.2, 0.24], tone());
        beam(timber, alongAt(side * (x - 0.1), high - 0.08, long / 2 - 0.2), [0.18, 0.18], tone());
      }
      for (const end of [-1, 1]) {
        beam(timber, acrossAt(x, sill + 0.12, end * z), [0.18, 0.2], tone());
        beam(timber, acrossAt(x * 0.45, ridge, end * z * 0.6), [0.16, 0.18], tone());
      }
      cloth.add(prism, C(own.hide), TRS(0, high, 0, wide * 1.2, roof, long));
    });
    return {
      ends: Array.from({ length: axles }, (_, k) =>
        [-1, 1].map(side => sideJoint(own, side, [side * (x + 0.2), tall / 2, at(k)], wide, tall)),
      ).flat(),
      hooks: [-1, 1].map(end => jointOn(own, [0, ridge, end * z * 0.6])),
      log: jointOn(own, [0, ridge - hangs, 0], long, hangs),
    };
  },
);

/** A ram: a trunk along z with a head of iron before it. Joints: `eyes`, the two places it hangs by. */
export const ramLog = definePart(
  'ramLog',
  { long: [null, 0.6, 30, 'm'], thick: [0.5, 0.05, 2, 'm'], out: [0.6, 0, 6, 'm'], wood: [0x5e4630], iron: [0x45464a] }, // `out`: how far it is hung forward
  (into, own) => {
    const { thick, out, fits } = own,
      long = own.long ?? (fits?.wide ?? 6.8) * 1.09,
      bark = C(own.wood),
      metal = C(own.iron),
      from = out - long / 2,
      to = out + long / 2,
      half = thick / 2,
      eye = (fits?.wide ?? 6.8) * 0.5 * 0.88 * 0.6;
    within(into, own, ['wood', 'trim'], (timber, trim) => {
      turned(timber, [[from, 0, bark], [from, half, bark], [to, half, bark]], 10); // prettier-ignore
      turned(trim, [[to - thick * 0.4, half * 1.1, metal], [to, half * 1.24, metal], [to + thick * 1.6, 0, metal]], 10); // prettier-ignore
      for (const z of [-eye, eye]) turned(trim, [[z - 0.07, half * 1.08, metal], [z + 0.07, half * 1.08, metal]], 10); // prettier-ignore
    });
    return { eyes: [-1, 1].map(end => jointOn(own, [0, half, end * eye])) };
  },
);
