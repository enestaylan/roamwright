/**
 * A low square armchair in smooth hide, as reading rooms and lobbies have them: slabs of arms that rise from the front to the back, a deep seat between them, a rolled head and four short feet.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { clubChair } from 'roamwright/geometry/props/club-chair.js';
 *
 * clubChair(new GeometryBuilder(), { cloth: 0xb3202c });
 * clubChair(new GeometryBuilder(), { each: 1.1, of: 'cloth', cloth: 0x6d6a60, rises: 0 }); // for two, in wool, its arms level
 * ```
 *
 * @level part
 * @need a square leather armchair for a lobby, a lounge or a reading room
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { softBox } from './soft-box.js';
import { flatPiece, timber } from './timber.js';

const BEHIND = 0.2, // metres its back is thick at the foot
  FOOT = 0.045; // the side of one

/** It stands with its front to +z. Joint: `seats`, as a sofa has it. */
export const clubChair = definePart(
  'clubChair',
  {
    each: [0.52, 0.35, 2.4, 'm'], // the breadth of its seat
    deep: [0.84, 0.5, 1.3, 'm'], // the whole of it
    high: [0.42, 0.25, 0.6, 'm'], // of the seat
    back: [0.36, 0.1, 0.9, 'm'], // over the seat, its rolled head with it
    lean: [0.16, 0, 0.5, 'radians'],
    arms: [0.15, 0.05, 0.4, 'm'], // how broad
    rest: [0.09, 0, 0.4, 'm'], // how high they stand over the seat at the front
    rises: [0.17, 0, 0.4, 'm'], // how much higher they are at the back
    legs: [0.07, 0.01, 0.3, 'm'],
    of: ['wood'], // the stuff its cover takes the light as: hide shines a little, as varnished wood does; 'cloth' for wool
    cloth: [0x8c2f2a], // its colour
    wood: [0x9a6a3c], // that of its feet
  },
  (into, own) => {
    const { each, deep, high, back, lean, arms, rest, rises, legs, of, cloth, wood, detail } = own,
      wide = each + arms * 2,
      hide = C(cloth),
      thick = 0.15, // of its cushion
      framed = frame => ({ ...own, at: own.at ? own.at.clone().multiply(frame) : frame }),
      box = (frame, foot, size, shape) =>
        within(into, of, frame, builder => softBox(builder, foot, size, { detail, belly: 0.003, crown: 0.004, ...shape }, hide));
    box(own, [0, legs, -0.01], [each + 0.03, high - thick - legs + 0.02, deep - 0.05], { round: 0.02, soft: 0.02 });
    box(own, [0, high - thick, BEHIND / 2], [each - 0.006, thick, deep - BEHIND - 0.01], { round: 0.03, soft: 0.03, crown: 0.014 });
    // an arm from its side, `[up, along]`: straight up behind, sloping down to the front, where it falls in one bend
    const [front, top] = [deep / 2, high + rest - legs],
      turns = [5, 2, 1][detail] ?? 1,
      bend = Array.from({ length: turns + 1 }, (_, i) => (i / turns) * (Math.PI / 2)),
      side = [
        [0, -front],
        [0, front - 0.02],
        ...bend.map(angle => [top - 0.13 * (1 - Math.sin(angle)), front - 0.09 * (1 - Math.cos(angle))]),
        [top + rises, -front + 0.05],
        [top + rises - 0.03, -front],
      ];
    for (const x of [-1, 1]) {
      // `flatPiece` lies: its x becomes up and its own height goes to the left
      const lies = new Matrix4().makeRotationZ(Math.PI / 2).setPosition(x * (wide - arms) * 0.5, legs, 0);
      within(into, of, framed(lies), builder =>
        flatPiece(builder, side, { low: -arms / 2, high: arms / 2, ease: 0.022, round: 0.6 }, hide),
      );
    }
    const leans = framed(new Matrix4().makeRotationX(-lean).setPosition(0, high - thick, -deep / 2 + BEHIND / 2 + 0.03));
    box(leans, [0, 0, 0], [each - 0.004, back + thick, BEHIND], { round: 0.03, soft: 0.085, belly: 0.01, crown: 0.006 });
    within(into, 'wood', own, builder => {
      for (const x of [-1, 1])
        for (const z of [-1, 1]) {
          const at = y => [x * (wide / 2 - 0.05), y, z * (deep / 2 - 0.06)];
          timber(builder, at(0), at(legs + 0.01), { wide: FOOT, thick: FOOT, ease: 0, step: Infinity, end: 1 }, C(wood));
        }
    });
    return { seats: [standAt(own, [0, high + 0.015, BEHIND * 0.4], each, deep - BEHIND)] };
  },
);
