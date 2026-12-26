/**
 * What a shore gives and people carry off: a fan shell with its ribs.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { fanShell } from 'roamwright/geometry/props/shell-parts.js';
 *
 * fanShell(new GeometryBuilder(), { wide: 0.14, ribs: 7 });
 * ```
 *
 * @level part
 * @need sea shells, on a beach, an altar or a sill
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { within } from './craft.js';

/** A fan shell lying on its rim, its hinge to the back: ribs run out from there, and it is domed between. */
export const fanShell = definePart(
  'fanShell',
  {
    wide: [0.1, 0.004, 4, 'm'],
    deep: [null, 0.004, 4, 'm'], // from hinge to rim; null, nine tenths of that
    high: [null, 0.001, 2, 'm'], // null, a third
    ribs: [7, 2, 24],
    shell: [0xe4d5ba],
    vary: [0.15, 0, 1],
  },
  (into, own) => {
    const { wide, ribs, detail, seed } = own,
      deep = own.deep ?? wide * 0.9,
      high = own.high ?? wide * 0.33,
      chance = mulberry32(seed),
      shell = C(own.shell, own.vary, chance),
      groove = shell.map(value => value * 0.68),
      columns = detail > 1 ? 6 : ribs * 2;
    within(into, 'cloth', own, builder =>
      sampleSurface(
        builder,
        columns,
        [4, 2, 1][detail],
        (u, v) => {
          const angle = (u - 0.5) * 2.5,
            out = v * (1 + 0.04 * Math.cos(u * columns * Math.PI)) * (1 - 0.12 * Math.abs(u - 0.5));
          return [
            Math.sin(angle) * out * wide * 0.53,
            high * Math.sin(Math.PI * Math.min(1, 0.12 + v * 0.88)) + (Math.round(u * columns) % 2 ? 0 : high * 0.12 * v),
            (Math.cos(angle) * out - 0.5) * deep,
          ];
        },
        u => (Math.round(u * columns) % 2 ? groove : shell),
        { blend: true, back: groove },
      ),
    );
    return {};
  },
);
