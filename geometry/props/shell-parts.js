/**
 * What a shore gives and people carry off: a fan shell with its ribs, and a whorled one, as large as is blown for a horn.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { fanShell, whorledShell } from 'roamwright/geometry/props/shell-parts.js';
 *
 * fanShell(new GeometryBuilder(), { wide: 0.14, ribs: 7 });
 * whorledShell(new GeometryBuilder(), { long: 0.3, turns: 5 }); // a conch
 * ```
 *
 * @level part
 * @need sea shells, on a beach, an altar or a sill
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, sstep } from '../../math/numbers/scalar.js';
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

/**
 * A whorled shell, a conch or a whelk, lying along z with its spire to -z: each whorl is so much larger than the one before, and the last opens in a lip
 * that is drawn out to one side, to +x. Its joint is in its middle.
 */
export const whorledShell = definePart(
  'whorledShell',
  {
    long: [0.33, 0.01, 4, 'm'],
    wide: [0.15, 0.005, 3, 'm'],
    turns: [4.5, 1, 12],
    grows: [1.75, 1.1, 4, 'times'], // each whorl against the one before
    flares: [1, 0, 3], // how far its lip is drawn out
    knobs: [7, 0, 24], // round its shoulder, to a whorl
    shell: [0xe2d6c2],
    lip: [0xd9a89a],
    vary: [0.12, 0, 1],
  },
  (into, own) => {
    const { long, wide, turns, grows, flares, knobs, vary, detail, seed } = own,
      chance = mulberry32(seed),
      [shell, lip, sun] = [C(own.shell), C(own.lip), chance() * TAU],
      columns = Math.round(turns * [22, 12, 7][detail]),
      rows = [14, 9, 6][detail],
      // the size of the whorl at a share of the way out, against the last
      grown = share => grows ** (turns * (share - 1)),
      point = (u, v) => {
        const size = grown(u),
          angle = (u - 1) * turns * TAU,
          open = sstep(1 - 0.32 / turns, 1, u) * flares,
          round = v * TAU,
          knob = knobs ? 1 + 0.09 * Math.max(0, Math.cos(angle * knobs)) ** 3 * Math.exp(-(((v - 0.12) / 0.09) ** 2)) : 1,
          [half, tall] = [wide * 0.29 * size * knob * (1 + 0.45 * open), long * 0.36 * size * (1 + 0.12 * open)],
          out = wide * 0.24 * size + half * Math.cos(round),
          // the lower side of a whorl reaches far down, to the canal; the upper is a short shoulder
          down = tall * (Math.sin(round) > 0 ? 0.42 * Math.sin(round) : Math.sin(round) * 1.05);
        return [Math.cos(angle) * out, Math.sin(angle) * out, long * 0.5 - long * 0.36 * 1.1 - long * 0.63 * (1 - size) - down];
      };
    within(into, 'cloth', own, builder =>
      sampleSurface(
        builder,
        columns,
        rows,
        point,
        (u, v) => {
          const pale = sstep(1 - 0.2 / turns, 1, u) * (0.35 + 0.65 * sstep(0.2, 0.5, Math.abs(v - 0.05))),
            band = 1 + vary * (0.5 * Math.sin(v * TAU * 3 + sun) + 0.5 * Math.sin(u * turns * 31 + sun));
          return shell.map((value, i) => (value + (lip[i] - value) * pale) * band);
        },
        { blend: true, back: lip },
      ),
    );
    return {};
  },
);
