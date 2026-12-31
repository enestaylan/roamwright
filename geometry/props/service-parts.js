/**
 * The small services of a house of today, under its ceilings and along its walls: what warns of smoke, watches or carries the network, grilles for the
 * air, the steel truss that carries the lights, the duct that wires run in, the unit that cools a room, and the bin by the door.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { airGrille, airUnit, ceilingHead, ceilingTruss, wasteBin, wireDuct } from 'roamwright/geometry/props/service-parts.js';
 *
 * ceilingTruss(new GeometryBuilder()); // a lighting bar
 * ceilingTruss(new GeometryBuilder(), { long: 22, wide: 1.2, bays: 14, color: 0x918a78 }); // a hall
 * ceilingTruss(new GeometryBuilder(), { long: 3, wide: 0.16, bays: 12, of: 'wood', color: 0x976440 }); // a model bridge
 * ceilingHead(new GeometryBuilder(), {}); // it warns of smoke
 * ceilingHead(new GeometryBuilder(), { wide: 0.14, drop: 0.05, dome: 0.045, eye: 0x101214 }); // a camera
 * ceilingHead(new GeometryBuilder(), { onWall: true, dome: 0.045 }); // its centre on the wall, looking out
 * airGrille(new GeometryBuilder(), { wide: 0.6, deep: 0.6, make: 'rings' });
 * airGrille(new GeometryBuilder(), { make: 'swirl' }); // a round ceiling diffuser
 * wireDuct(new GeometryBuilder(), { wide: 3, sockets: 1.2 });
 * airUnit(new GeometryBuilder(), {});
 * wasteBin(new GeometryBuilder(), { square: true, lid: 'swing', high: 0.62 });
 * ```
 *
 * @level part
 * @need a ceiling truss, a smoke detector, a camera, an air vent, an air conditioner, a cable duct or a waste bin
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { lattice } from '../vehicles/part-stuffs.js';
import { BEHIND, OVER, standAt, within } from './craft.js';
import { writeSheet } from './shared-corners.js';
import { metalBench } from './sheet-metal.js';
import { bentRod, turnedAt } from './turned.js';

const WHITE = 0xeeeeea,
  DARK = 0x4a4d50, // the depth behind a grille
  HOLES = 0x55585b, // of a socket
  LINER = 0x1d1f22, // a bag of black plastic
  SEAM = 0xc9cac6, // the gap round a cover
  INK = 0x222426,
  FLIPPED = new Matrix4().makeRotationX(Math.PI), // what is turned about y hangs from the ceiling
  AHEAD = new Matrix4().makeRotationX(Math.PI / 2);
// The same, its back to a wall: what looked down looks along +z.
const onItsWall = own => {
  const turn = new Matrix4().makeRotationX(-Math.PI / 2);
  return { ...own, at: own.at ? own.at.clone().multiply(turn) : turn };
};
const hung = (x, y, z) => FLIPPED.clone().setPosition(x, y, z),
  ahead = (x, y, z) => AHEAD.clone().setPosition(x, y, z);

/**
 * A square steel truss spanning x, hung by the middle of its top. Its four chords run the full length. The number of braced bays follows
 * the span unless specified. Joints: `ends` at the centres of its end faces and `under` for a strip of lights.
 */
export const ceilingTruss = definePart(
  'ceilingTruss',
  {
    long: [6, 0.3, 120, 'm'],
    wide: [0.4, 0.05, 4, 'm'], // overall depth and breadth
    bays: [null, 1, 240],
    of: ['iron'],
    color: [0x989b9c],
  },
  (into, own) => {
    const { long, wide, bays, of, color, detail } = own,
      thick = wide * 0.08,
      ends = [-1, 1].map(side => [(side * long) / 2, -wide / 2, 0]);
    within(into, of, own, builder =>
      lattice(
        builder,
        ends,
        { wide: wide - thick, thick, inset: thick / 2, bays: bays === null ? null : Math.round(bays), detail },
        C(color),
      ),
    );
    return {
      ends: ends.map(point => standAt(own, point, wide, wide)),
      under: standAt(own, [0, -wide, 0], long, wide),
    };
  },
);

/** A round head with a slotted cage or a dome, centred on a ceiling or wall. Joint: `foot` at its tip. */
export const ceilingHead = definePart(
  'ceilingHead',
  {
    wide: [0.105, 0.02, 2, 'm'],
    onWall: [false], // face +z instead of down
    drop: [0.045, 0.005, 1, 'm'],
    dome: [0, 0, 0.9, 'm'], // the radius of a ball let into its foot, as a camera has; 0 for the slots that smoke goes in by
    light: [null], // the colour of a small lamp in its rim
    eye: [0x17191b], // the dome's colour
    of: ['polished'],
    color: [WHITE],
  },
  (into, own) => {
    if (own.onWall) own = onItsWall(own);
    const { wide, drop, dome, light, eye, of, color, detail } = own,
      radius = wide / 2,
      sides = detail ? 9 : 18,
      neck = drop * 0.35;
    within(into, of, own, builder => {
      const paint = C(color);
      turnedAt(builder, hung(0, 0, 0), [[radius, 0], [radius, neck * 0.7], [radius * 0.93, neck], [radius * 0.72, neck]], { sides }, paint); // prettier-ignore
      if (dome)
        turnedAt(builder, hung(0, -neck, 0), [[radius * 0.8, 0], [radius * 0.76, drop - neck], [dome, drop - neck]], { sides }, paint); // prettier-ignore
      else {
        turnedAt(builder, hung(0, -neck, 0), [[radius * 0.66, 0], [radius * 0.66, (drop - neck) * 0.5]], { sides }, C(DARK)); // prettier-ignore
        turnedAt(builder, hung(0, -neck - (drop - neck) * 0.45, 0), [[radius * 0.6, 0], [radius * 0.78, 0], [radius * 0.74, (drop - neck) * 0.4], [radius * 0.4, (drop - neck) * 0.55], [0, (drop - neck) * 0.56]], { sides }, paint); // prettier-ignore
      }
      if (dome) {
        const ball = Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 10) * dome, Math.sin((i * Math.PI) / 10) * dome * 0.9]);
        turnedAt(builder, hung(0, -drop, 0), ball, { sides }, C(eye));
      }
    });
    if (light !== null && !detail) within(into, 'glow', own, builder => turnedAt(builder, hung(radius * 0.82, -neck, 0), [[0.0035, 0], [0.003, 0.003], [0, 0.004]], { sides: 6 }, C(light))); // prettier-ignore
    return { foot: standAt(own, [0, -drop - dome, 0]) };
  },
);

/** A grille the air comes and goes by, level under a ceiling, or upright on a wall. Its joint is its middle, on the ceiling or the wall. Joint: `foot`. */
export const airGrille = definePart(
  'airGrille',
  {
    wide: [0.6, 0.05, 8, 'm'],
    deep: [0.6, 0.05, 8, 'm'], // on a wall, how high it is
    onWall: [false], // face +z instead of down
    thick: [0.02, 0.004, 0.3, 'm'],
    rim: [0.035, 0.005, 0.5, 'm'],
    make: ['slats'], // or 'rings', square ones one in another; 'grid' or a round 'swirl'
    each: [0.045, 0.01, 0.5, 'm'], // from one bar to the next
    of: ['polished'],
    color: [WHITE],
  },
  (into, own) => {
    if (own.onWall) own = onItsWall(own);
    const { wide, deep, thick, rim, make, each, of, color, detail } = own,
      [x, z] = [wide / 2, deep / 2];
    if (!['slats', 'rings', 'grid', 'swirl'].includes(make))
      throw new Error(`airGrille has no make "${make}". It is one of slats, rings, grid, swirl.`);
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, { ...own, detail: 2 }, color),
        frame = (a, b, broad, low = -thick) => {
          for (const s of [-1, 1]) {
            casing([s > 0 ? a - broad : -a, low, -b], [s > 0 ? a : -a + broad, 0, b], { against: OVER });
            casing([-a + broad, low, s > 0 ? b - broad : -b], [a - broad, 0, s > 0 ? b : -b + broad], { against: OVER });
          }
        };
      if (make === 'swirl') {
        const radius = Math.min(x, z),
          slots = Math.max(8, Math.round((Math.PI * radius) / each));
        turnedAt(
          builder,
          [0, 0, 0],
          [
            [0, -thick],
            [radius * 0.98, -thick],
            [radius, -thick * 0.8],
            [radius, 0],
          ],
          { sides: detail ? 16 : 32 },
          C(color),
        );
        // The dark slots are flush with the face. Paired rows of short slots take the same slant.
        const at = (angle, r) => [radius * r * Math.cos(angle), -thick - 0.001, radius * r * Math.sin(angle)];
        for (let i = 0; i < slots; i++) {
          const a = (i * 2 * Math.PI) / slots,
            width = (Math.PI * 0.42) / slots;
          for (const [inner, outer] of [
            [0.18, 0.47],
            [0.57, 0.91],
          ]) {
            const b = a + width * 1.6;
            writeSheet(
              builder,
              [at(a - width, inner), at(b - width, outer), at(b + width, outer), at(a + width, inner)],
              [0, -1, 0],
              C(DARK),
            );
          }
        }
        return;
      }
      metalBench(builder, { ...own, detail: 2 }, DARK).casing([-x + rim, -0.002, -z + rim], [x - rim, 0, z - rim], { against: OVER });
      frame(x, z, rim);
      const apart = detail ? each * 2 : each;
      if (make === 'rings') {
        const rings = Math.floor((Math.min(x, z) - rim) / (apart * 1.3));
        for (let i = 1; i < rings; i++)
          frame(x - rim - i * apart * 1.3, z - rim - i * apart * 1.3, apart * 0.45, -thick * (0.9 - 0.4 * (i / rings)));
        casing([-apart, -thick * 0.5, -apart], [apart, 0, apart], { against: OVER });
        return;
      }
      const bars = (long, put) => {
        const many = Math.max(1, Math.round(long / apart));
        for (let i = 1; i < many; i++) put(-long / 2 + (i * long) / many);
      };
      bars(deep - rim * 2, v => casing([-x + rim, -thick * 0.8, v - apart * 0.2], [x - rim, -0.003, v + apart * 0.2]));
      if (make === 'grid') bars(wide - rim * 2, u => casing([u - apart * 0.2, -thick * 0.8, -z + rim], [u + apart * 0.2, -0.003, z - rim]));
    });
    return { foot: standAt(own, [0, -thick, 0], wide, deep) };
  },
);

/** A duct along a wall that wires run in, with sockets let into its lid. Its joint is in the wall, on the floor. Joint: `top`. */
export const wireDuct = definePart(
  'wireDuct',
  {
    wide: [2.4, 0.1, 40, 'm'],
    high: [0.1, 0.015, 0.5, 'm'],
    thick: [0.05, 0.008, 0.3, 'm'],
    from: [0.82, 0, 12, 'm'], // its lower edge over the floor
    sockets: [1.2, 0, 10, 'm'], // from one group of sockets to the next; 0 for none
    down: [false], // it goes on down to the floor at its end
    of: ['polished'],
    color: [WHITE],
  },
  (into, own) => {
    const { wide, high, thick, from, sockets, down, of, color, detail } = own,
      half = wide / 2;
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, own, color),
        seam = metalBench(builder, { ...own, detail: 2 }, SEAM).casing;
      casing([-half, from, 0], [half, from + high, thick], { against: BEHIND });
      if (down) casing([half - high, 0, 0], [half, from, thick], { against: BEHIND });
      if (detail) return;
      seam([-half + 0.004, from + high * 0.16, thick], [half - 0.004, from + high * 0.18, thick + 0.0008], { against: BEHIND });
      const groups = sockets ? Math.max(1, Math.round(wide / sockets)) : 0,
        size = high * 0.62;
      for (let i = 0; i < groups; i++)
        for (const k of [-1, 0, 1]) {
          const x = -half + ((i + 0.5) * wide) / groups + k * size * 1.12,
            y = from + high * 0.52;
          if (Math.abs(x) > half - size) continue;
          casing([x - size / 2, y - size / 2, thick], [x + size / 2, y + size / 2, thick + 0.004], { against: BEHIND });
          if (k === 1) metalBench(builder, { ...own, detail: 2 }, HOLES).casing([x - size * 0.22, y - size * 0.2, thick + 0.004], [x + size * 0.22, y + size * 0.12, thick + 0.0045], { against: BEHIND }); // prettier-ignore
          else turnedAt(builder, ahead(x, y, thick + 0.0042), [[size * 0.34, 0], [size * 0.3, -0.0006], [0, -0.0004]], { sides: 12 }, C(HOLES)); // prettier-ignore
        }
    });
    return { top: standAt(own, [0, from + high, thick / 2], wide, thick) };
  },
);

/** The unit indoors that cools a room, high on a wall. Its joint is in the wall at its lower edge. Joint: `mouth`. */
export const airUnit = definePart(
  'airUnit',
  {
    wide: [0.86, 0.3, 4, 'm'],
    high: [0.29, 0.12, 1.5, 'm'],
    deep: [0.21, 0.08, 1, 'm'],
    open: [0.5, 0, 1.4, 'radians'], // its flap; 0 when it is off
    lamp: [0x7fe0a0], // null when it is off
    pipe: [true], // its white pipe goes into the wall beside it
    of: ['polished'],
    color: [0xf0f0ec],
  },
  (into, own) => {
    const { wide, high, deep, open, lamp, pipe, of, color, detail } = own,
      half = wide / 2;
    within(into, of, own, builder => {
      const { casing, plate } = metalBench(builder, own, color),
        dark = metalBench(builder, { ...own, detail: 2 }, DARK).casing;
      casing([-half, high * 0.24, 0], [half, high, deep], { against: BEHIND, ease: detail ? 0 : high * 0.09 });
      casing([-half, 0, 0], [half, high * 0.24, deep * 0.62], { against: BEHIND });
      dark([-half + 0.03, high * 0.05, deep * 0.62], [half - 0.03, high * 0.22, deep * 0.63], { against: BEHIND });
      plate([-half + 0.03, high * 0.12 - Math.sin(open) * 0.03, deep * 0.64 + Math.cos(open) * 0.03], [half - 0.03, high * 0.12 - Math.sin(open) * 0.03, deep * 0.64 + Math.cos(open) * 0.03], 0.06, 0.004); // prettier-ignore
      if (detail) return;
      dark([-half + 0.004, high * 0.4, deep], [half - 0.004, high * 0.405, deep + 0.0006], { against: BEHIND });
      if (pipe) bentRod(builder, [[half - 0.02, high * 0.3, 0.05], [half + 0.09, high * 0.3, 0.05], [half + 0.11, high * 0.3, 0]], { thick: 0.045, sides: 8, sunk: true }, C(color)); // prettier-ignore
    });
    if (lamp !== null && !detail)
      within(into, 'glow', own, builder => metalBench(builder, { ...own, detail: 2 }, lamp).casing([half - 0.1, high * 0.47, deep], [half - 0.085, high * 0.49, deep + 0.001], { against: BEHIND })); // prettier-ignore
    return { mouth: standAt(own, [0, high * 0.1, deep * 0.7], wide) };
  },
);

/** A bin on the floor, round or square, open, or shut by a flap that swings, with its bag's edge turned over the rim. Joint: `rim`. */
export const wasteBin = definePart(
  'wasteBin',
  {
    wide: [0.26, 0.08, 1.5, 'm'],
    high: [0.32, 0.08, 1.6, 'm'],
    square: [false],
    narrows: [0.8, 0.3, 1.2], // its foot beside its rim
    lid: ['none'], // or 'swing', 'dome'
    bag: [true],
    full: [0.5, 0, 1.2], // crumpled paper; over 1 it stands out of it
    of: ['polished'],
    color: [0x3c4043],
    top: [null], // its lid's colour; the bin's if not said
  },
  (into, own) => {
    const { wide, high, square, narrows, lid, bag, full, of, color, seed, detail } = own,
      radius = wide / 2,
      sides = detail ? 9 : 20,
      paint = C(color);
    if (!['none', 'swing', 'dome'].includes(lid)) throw new Error(`wasteBin has no lid "${lid}". It is one of none, swing, dome.`);
    // its walls between two heights, `foot` and `rim` being half its breadth there
    const wall = (builder, [low, foot], [top, rim], tint) => {
      if (!square) return void turnedAt(builder, [0, 0, 0], [[foot, low], [rim, top], [rim, top], [rim * 0.97, top], [rim * 0.97, top], [foot * 0.96, low]], { sides }, tint); // prettier-ignore
      for (let i = 0; i < 4; i++) {
        const [c, s] = [Math.cos((i * Math.PI) / 2), Math.sin((i * Math.PI) / 2)],
          at = (u, y, out) => [u * c + out * s, y, out * c - u * s];
        writeSheet(builder, [at(-foot, low, foot), at(foot, low, foot), at(rim, top, rim), at(-rim, top, rim)], [s, 0, c], tint, 1 - i * 0.02); // prettier-ignore
      }
    };
    const level = (builder, y, half, tint) =>
      square ? writeSheet(builder, [[-half, y, half], [half, y, half], [half, y, -half], [-half, y, -half]], [0, 1, 0], tint) : turnedAt(builder, [0, y, 0], [[half, 0], [0, 0.001]], { sides }, tint); // prettier-ignore
    within(into, of, own, builder => {
      wall(builder, [0.004, radius * narrows], [high, radius], paint);
      level(builder, 0.012, radius * narrows * 0.97, paint);
      if (lid === 'none') return;
      const cap = C(own.top ?? color),
        rise = radius * (lid === 'dome' ? 0.7 : 0.85);
      if (square) {
        wall(builder, [high - 0.01, radius * 1.03], [high + rise, radius * 0.55], cap);
        level(builder, high + rise, radius * 0.55, cap);
      } else {
        const outline = lid === 'dome' ? [[1.02, 0], [1.02, 0.03], [0.85, 0.6], [0.5, 0.9], [0, 1]] : [[1.03, 0], [1.03, 0.04], [0.7, 1], [0.7, 1], [0, 1]]; // prettier-ignore
        turnedAt(
          builder,
          [0, high, 0],
          outline.map(([r, y]) => [r * radius, y * rise]),
          { sides },
          cap,
        );
      }
      // the flap, darker, in the slope of its front
      if (!detail) writeSheet(builder, [[-0.5, 0.22, 0.98], [0.5, 0.22, 0.98], [0.5, 0.78, square ? 0.7 : 0.82], [-0.5, 0.78, square ? 0.7 : 0.82]].map(([x, y, z]) => [x * radius, high + y * rise, z * radius]), [0, 0.45, 0.9], C(INK)); // prettier-ignore
    });
    if (bag && lid === 'none')
      within(into, 'cloth', own, builder => {
        const chance = mulberry32(seed),
          black = C(LINER);
        wall(builder, [high * (0.82 + 0.05 * chance()), radius * 1.02], [high + 0.004, radius * 1.03], black); // turned over the rim
        level(builder, high * 0.42, radius * (narrows + (1 - narrows) * 0.42) * 0.97, black);
        if (detail) return;
        for (let i = 0; i < Math.round(full * 7); i++) {
          const far = Math.sqrt(chance()) * radius * 0.6,
            way = chance() * 7,
            ball = 0.022 + chance() * 0.018,
            tone = 0.72 + chance() * 0.2;
          turnedAt(builder, [Math.sin(way) * far, high * (0.42 + full * 0.5 * chance()), Math.cos(way) * far], [[0, 0], [ball, ball * 0.7], [ball * 0.8, ball * 1.5], [0, ball * 1.9]], { sides: 5 }, [tone, tone, tone * 0.95]); // prettier-ignore
        }
      });
    return { rim: standAt(own, [0, high, 0], wide, wide) };
  },
);
