/**
 * What a tent is made from: canvas over a ridge pole, sagging in catenaries between the poles, with stitched seams, a doorway with its flaps
 * tied back, and guy ropes to pegs; and hides over a ring of poles, a cone or a dome, that stand out of its crown.
 *
 * ```js
 * import { ridgeCanvas } from 'roamwright/geometry/props/tent-parts.js';
 *
 * ridgeCanvas(into, { wide: 1.6, long: 2.4, high: 1.3, eaves: 0.3, door: 1.05, canvas: 0xd8d2c0 }); // low and pale, for one
 * ```
 *
 * @level part
 * @need the canvas of a tent of my own, with its poles, doorway and ropes
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { TAU } from '../../math/numbers/scalar.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { catenaryCanvas, contactShadowSkirt } from '../cloth/catenary-canvas.js';
import { C, TRS, createUnitShapes, stick } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { standAt, within } from './craft.js';

const CLOTH = 0.03, // metres: how thick a wall of it is drawn
  DARK_WITHIN = [0.012, 0.011, 0.01], // what one sees through the doorway
  HEMP = 0x7d6f52,
  SET_BACK = 0.2, // metres from the doorway to the dark in it
  DOORWAY = 0.38; // the doorway's share of the tent's breadth
let shapes = null;

// The canvas beside the doorway: up to the eaves, and on up along the roof to where the gable over the door begins.
function frontPanel(cloth, side, { halfWide, halfLong, eaves, high, door, sunk }, color) {
  const within = halfWide * DOORWAY,
    outline = [
      [within, -sunk],
      [halfWide, -sunk],
      [halfWide, eaves],
      ...(door > eaves ? [[(halfWide * (high - door)) / (high - eaves), door]] : []),
      [within, Math.max(door, eaves)],
    ].map(([x, y]) => [side * x, y]);
  if (side < 0) outline.reverse();
  for (const [z, out] of [
    [halfLong + CLOTH / 2, 1],
    [halfLong - CLOTH / 2, -1],
  ])
    for (let i = 1; i < outline.length - 1; i++)
      for (const [x, y] of out > 0 ? [outline[0], outline[i], outline[i + 1]] : [outline[0], outline[i + 1], outline[i]])
        cloth.raw(x, y, z, 0, 0, out, ...color);
}

/**
 * A ridge tent with walls: the ridge along z, its door at +z, closed but for the dark in its doorway, so that nobody sees it is empty. A tent
 * to go into is a room: `createRoomTent` (geometry/rooms/room-tent.js). Joint: `door`, on the ground before it.
 */
export const ridgeCanvas = definePart(
  'ridgeCanvas',
  {
    wide: [3.4, 1, 20, 'm'],
    long: [4.6, 1, 40, 'm'],
    high: [2.2, 0.8, 12, 'm'], // of its ridge
    eaves: [0.75, 0.05, 6, 'm'], // how high its walls are
    door: [1.5, 0.4, 5, 'm'], // how high its doorway is
    ropes: [0.95, 0, 6, 'm'], // how far out they are pegged
    sag: [0.1, 0, 0.6, 'm'],
    sunk: [0.2, 0, 3, 'm'], // how far its walls go into the ground: as much as that falls under it
    canvas: [0xb8ab8c],
    pole: [0x4a3a2a],
    rope: [HEMP],
  },
  (into, own) => {
    const { wide, long, high, eaves, door, ropes, sag, sunk, seed, detail } = own,
      unit = (shapes ??= createUnitShapes()),
      canvas = C(own.canvas),
      shaded = dim(canvas, 0.86),
      pole = C(own.pole),
      rope = C(own.rope),
      halfWide = wide / 2,
      halfLong = long / 2,
      eaveX = halfWide + 0.08,
      eaveZ = halfLong + 0.08,
      chance = mulberry32(seed),
      flap = 0.1 + 0.05 * wide; // the width of a door flap
    within(into, 'cloth', own, cloth => {
      for (const side of [-1, 1]) {
        catenaryCanvas(
          cloth,
          [
            [0, high, -side * eaveZ],
            [0, high, side * eaveZ],
            [side * eaveX, eaves, side * eaveZ],
            [side * eaveX, eaves, -side * eaveZ],
          ],
          {
            columns: detail > 1 ? 3 : 6,
            rows: detail > 1 ? 2 : 4,
            sag: sag * (0.8 + 0.4 * chance()),
            edgeSagU: 0.23,
            edgeSagV: 0.2,
            ridgeSag: 0.055,
            scallopV: 0.033,
            scallopCountV: 2,
            panelsU: 4,
            seamDarken: 0.15,
            panelVariation: 0.05,
            hemDarken: 0.1,
            seed: 19 + chance() * 40,
            color: canvas,
            flip: true,
            back: dim(canvas, 0.55),
          },
        );
        cloth.box(side * halfWide, -sunk, 0, CLOTH, eaves + sunk, long, shaded);
        frontPanel(cloth, side, { halfWide, halfLong, eaves, high, door, sunk }, shaded);
        cloth.box(side * halfWide * DOORWAY * 0.84, -sunk, halfLong + 0.19, CLOTH, door + sunk * 0.5, flap + 0.2, shaded, side * 0.52);
      }
      cloth.add(unit.prism, shaded, TRS(0, eaves, -halfLong, wide, high - eaves, CLOTH));
      cloth.box(0, -sunk, -halfLong, wide, eaves + sunk, CLOTH, shaded);
      cloth.add(unit.prism, shaded, TRS(0, door, halfLong, (wide * (high - door)) / (high - eaves), high - door, CLOTH));
      const inside = halfWide * 0.92,
        under = [
          [-inside, 0],
          [inside, 0],
          [inside, Math.min(eaves, door)],
          ...(door > eaves ? [1, -1].map(side => [(side * inside * (high - door)) / (high - eaves), door]) : []),
          [-inside, Math.min(eaves, door)],
        ];
      for (let i = 1; i < under.length - 1; i++)
        for (const [x, y] of [under[0], under[i], under[i + 1]]) cloth.raw(x, y, halfLong - SET_BACK, 0, 0, 1, ...DARK_WITHIN);
      contactShadowSkirt(cloth, {
        x: 0,
        y: 0,
        z: 0,
        shape: 'rect',
        doorway: wide * DOORWAY,
        width: wide + 0.04,
        depth: long + 0.04,
        height: 0.13,
        flare: 0.04,
        color: shaded,
        bottomFactor: 0.45,
      });
    });
    within(into, 'wood', own, wood => {
      for (const z of [-halfLong, halfLong]) wood.box(0, -sunk, z, 0.07, high + 0.2 + sunk, 0.07, pole);
      wood.box(0, high - 0.04, 0, 0.065, 0.065, long + 0.35, pole);
    });
    if (ropes && detail < 2) {
      const reach = ropes * 0.42; // how far along the wall the ones at its corners go
      // a rope a few pixels thick needs no more sides than a rail
      within(into, detail && into.trim ? 'polished' : 'wood', own, wood => {
        const peg = (x, z, lean, tip) => wood.box(x, -0.1, z, 0.05, 0.31, 0.05, pole, 0, lean, tip),
          line = (from, to) => stick(wood, from, to, 0.022, rope, detail ? unit.box : undefined);
        for (const side of [-1, 1])
          for (const end of [-1, 0, 1]) {
            const eave = [side * eaveX, eaves, end * halfLong],
              foot = [side * (halfWide + ropes), 0.02, end * (halfLong + reach)];
            line(eave, foot);
            if (!detail) wood.add(unit.cyl6, rope, TRS(eave[0], eaves - 0.04, eave[2], 0.045, 0.08, 0.045)); // the lashing at the eave
            peg(foot[0], foot[2], 0, side * 0.3);
          }
        if (!detail)
          for (const end of [-1, 1]) {
            line([0, high + 0.2, end * halfLong], [0, 0, end * (halfLong + ropes * 1.6)]);
            peg(0, end * (halfLong + ropes * 1.6), end * 0.3, 0);
          }
      });
    }
    return { door: standAt(own, [0, 0, halfLong], wide * 0.4), ridge: standAt(own, [0, high, 0], undefined, long) };
  },
);

/**
 * A tent of hides over a ring of poles, their ends standing out of its crown: a steep cone, or a low dome where the poles are bent, as `round` says. Its
 * doorway, a flap of darker hide, looks to +z; the crown is black with smoke. Joints: `door`, on the ground before it, and `crown`.
 */
export const hideTent = definePart(
  'hideTent',
  {
    wide: [5, 1, 30, 'm'],
    high: [5.6, 0.8, 30, 'm'], // of the hides
    round: [0, 0, 1], // from 0, a cone, to 1, a dome
    door: [1.6, 0.3, 6, 'm'], // how high its doorway is
    doorWide: [0.9, 0.2, 5, 'm'],
    poles: [9, 0, 40],
    out: [0.9, 0, 6, 'm'], // how far their ends stand over the hides
    hides: [14, 5, 60], // how many are sewn side by side, each a little lighter or darker
    smoke: [0.18, 0, 1], // the share of its height, from the top, that smoke has blackened
    sunk: [0.15, 0, 3, 'm'],
    hide: [0xb09868],
    flap: [0x2a1e16],
    pole: [0x4a3a2a],
    vary: [0.12, 0, 1],
  },
  (into, own) => {
    const { wide, high, round, door, doorWide, poles, out, hides, smoke, sunk, vary, seed, detail } = own,
      chance = mulberry32(seed),
      hide = C(own.hide),
      flap = C(own.flap),
      tones = Array.from({ length: hides }, () => 1 + vary * (chance() - 0.5)),
      // the outline from the foot, 0, to the crown, 1: how far out and how high it is
      outline = share => {
        const bent = (share * Math.PI) / 2;
        return [(wide / 2) * (1 - share + round * (Math.cos(bent) - 1 + share)), high * (share + round * (Math.sin(bent) - share))];
      },
      place = (angle, share, off = 0) => {
        const [radius, y] = outline(share);
        return [Math.sin(angle) * (radius + off), y + off * 0.5, Math.cos(angle) * (radius + off)];
      },
      rows = detail > 1 ? 3 : round ? 6 : 4;
    let doorShare = 1; // how far up the outline the doorway reaches
    for (let share = 0; share < 1; share += 0.02)
      if (outline(share)[1] >= door) {
        doorShare = share;
        break;
      }
    within(into, 'cloth', own, cloth => {
      sampleSurface(
        cloth,
        detail > 1 ? Math.min(hides, 8) : hides,
        rows + 1,
        (u, v) => {
          const [x, y, z] = place(u * TAU, Math.max(0, (v * (rows + 1) - 1) / rows));
          return v ? [x, y, z] : [x, -sunk, z];
        },
        (u, v) =>
          dim(hide, tones[Math.floor(u * hides) % hides] * (outline(v)[1] > high * (1 - smoke) ? 0.5 : v < 1 / (rows + 1) ? 0.8 : 1)),
        { flip: true }, // its outer side is its front, and takes the light
      );
      sampleSurface(
        cloth,
        2,
        detail > 1 ? 1 : 3,
        (u, v) => {
          const share = v * doorShare,
            half = (doorWide * (1 - 0.45 * v)) / 2 / Math.max(0.2, outline(share)[0]);
          return place((u * 2 - 1) * half, share, 0.05);
        },
        flap,
        { flip: true },
      );
    });
    if (poles)
      within(into, 'wood', own, wood => {
        const [low] = outline(0.94);
        for (let i = 0; i < poles; i++) {
          const angle = ((i + 0.3 * chance()) / poles) * TAU,
            [x, z] = [Math.sin(angle), Math.cos(angle)],
            beyond = low + out * (0.3 + 0.2 * chance());
          // each crosses the crown and leans out on its other side
          stick(
            wood,
            [-x * low * 0.6, high * 0.93, -z * low * 0.6],
            [x * beyond, high + out * (0.8 + 0.4 * chance()), z * beyond],
            0.035,
            C(own.pole),
          );
        }
      });
    return { door: standAt(own, [0, 0, wide / 2], doorWide), crown: standAt(own, [0, high, 0]) };
  },
);
