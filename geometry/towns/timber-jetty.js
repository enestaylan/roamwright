/**
 * A jetty of timber on piles, sound or wrecked: bays of planks between two rows of mooring piles, and past the last sound one, where a storm or a fire
 * has had the rest, splintered boards that hang down, leaning piles broken off over the water and planks that drift.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { timberJetty } from 'roamwright/geometry/towns/timber-jetty.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 4 });
 * timberJetty(into, { bays: 4 }); // out over the water to +z
 * timberJetty(into, { aside: 20, bays: 1, lost: 3, water: 1.8 });
 * ```
 *
 * @level part
 * @need a wooden jetty or a pier on piles, sound or broken off
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS, stick } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { buildTimberDeck } from '../props/timber-deck.js';
import { woodOf } from './front-parts.js';
import { uprightJoint } from './house-parts.js';
import { shaded } from './stonework-parts.js';

/** Its joint is the middle of its shore end, on the planks. Its joints: `end`, the outer edge of its last sound bay; `treads`, its sound length. */
export const timberJetty = placedPart(
  'timberJetty',
  {
    wide: [5, 1, 40, 'm'],
    bay: [10, 1, 40, 'm'], // how long each is
    bays: [3, 0, 60], // that stand
    lost: [0, 0, 60], // that are gone after those, all but their piles
    down: [8, 0.5, 200, 'm'], // how deep under its planks the piles go
    water: [1.8, 0, 100, 'm'], // how far under its planks the water lies
    pile: [0.4, 0.05, 3, 'm'],
    over: [0.63, 0, 6, 'm'], // how far a mooring pile stands over the planks
    standing: [0.78, 0, 1], // the share of the lost bays' piles that still show
    leaning: [0.95, 0, 10, 'm'], // how far one of those may lean
    splinters: [13, 0, 200], // boards hanging from the broken edge
    adrift: [13, 0, 400], // planks in the water beyond it
    wood: [null],
    planks: [0x6c5236], // the colour of its deck and what bears it
    grey: [0x80684f], // the broken boards'
    wet: [0x665343], // and those in the water
    iron: [0x504438], // the caps of its piles
    vary: [0.2, 0, 1],
    walked: [false], // whether it carries a visitor
    solid: [false], // whether its piles stop one
  },
  (into, own) => {
    const { wide, bay, bays, lost, down, water, pile, over, vary } = own,
      chance = mulberry32(own.seed),
      wood = woodOf(into, own.wood),
      [grey, wet, iron] = [own.grey, own.wet, own.iron].map(color => paint(into, color)),
      { box, cyl } = into.shapes,
      frame = own.at ?? new Matrix4(),
      end = bays * bay,
      out = wide * 0.468,
      piles = [];
    for (let i = 0; i < bays; i++)
      inFrame(into, { ...own, at: frame.clone().multiply(new Matrix4().makeTranslation(0, 0, (i + 0.5) * bay)) }, () =>
        buildTimberDeck(into.wood, { width: wide, length: bay, top: 0, bottom: -down, oak: own.planks }, chance, into.shapes),
      );
    inFrame(into, own, () => {
      for (let i = 0; i < bays + lost; i++)
        for (const side of [-1, 1]) {
          const x = side * out,
            z = (i + 0.5) * bay,
            gone = i >= bays;
          if (gone && chance() > own.standing) continue;
          const top = gone ? lerp(-water, over * 0.2, chance()) : over,
            leans = gone ? (chance() * 2 - 1) * own.leaning : 0;
          stick(into.wood, [x, -down, z], [x + leans, top, z + leans * (chance() - 0.5)], pile / 2, shaded(wood, vary, chance));
          if (gone) continue;
          into.trim.add(cyl, iron, TRS(x, top - pile * 0.4, z, pile * 1.12, pile * 0.24, pile * 1.12));
          piles.push(uprightJoint(own, [x, 0, z], { wide: pile, deep: pile, round: true }));
        }
      if (!lost) return;
      for (let i = 0; i < own.splinters; i++) {
        const long = 0.8 + 0.4 * bay * chance() ** 1.4,
          pitch = 0.08 + chance() * 0.35,
          x = ((i + 0.5) / own.splinters - 0.5) * (wide - 0.2);
        into.wood.add(
          box,
          shaded(grey, vary, chance),
          TRS(x, -0.15 - long * 0.45 * Math.sin(pitch), end + long * 0.45 * Math.cos(pitch), (wide / own.splinters) * 0.85, 0.12, long, (chance() - 0.5) * 0.14, pitch),
        ); // prettier-ignore
      }
      for (let i = 0; i < own.adrift; i++) {
        const x = (chance() - 0.5) * wide * 1.3,
          z = end + bay * lerp(0.4, Math.max(0.6, lost), chance());
        into.wood.add(
          box,
          shaded(wet, vary, chance),
          TRS(x, -water - 0.05, z, 0.17 + chance() * 0.26, 0.14, 1.4 + chance() * 3, chance() * Math.PI, (chance() - 0.5) * 0.1),
        );
      }
    });
    return {
      end: uprightJoint(own, [0, 0, end], { wide }),
      treads: own.walked && bays ? [uprightJoint(own, [0, 0, end / 2], { wide, deep: end })] : [],
      solids: own.solid ? piles : [],
    };
  },
);
