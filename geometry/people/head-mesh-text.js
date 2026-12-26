/**
 * The net of the sculpted head (head-mesh.js) as text, so that a world has it made when it is built and the first person met does not
 * wait for it (garment-data.js keeps it by its name).
 *
 * @level part
 * @module
 */
import { apartBy, summed } from './garment-data.js';

const FINE = 64, // to a millimetre: the fineness places are kept to,
  SHARES = 10000; //   and shares

const whole = (values, by) => Int32Array.from(values, v => Math.round(v * by)),
  shared = (text, by) => Float64Array.from(summed(text, 1), v => v / by);

/**
 * Half of a head's mesh written down as text, for one that is made ahead of time and kept with the page.
 *
 * @param {{ at: number[], ring: number[], share: number[], open: Float64Array, loops: Object<string, number[]>, corners: Uint32Array
 *   }} half The half.
 * @returns {object} The texts, for {@link headFromText}.
 */
const headAsText = ({ at, ring, share, open, loops, corners }) => ({
  at: apartBy(whole(at, FINE), 3),
  ring: apartBy(Int32Array.from(ring), 1),
  share: apartBy(whole(share, SHARES), 1),
  open: apartBy(whole(open, SHARES), 1),
  corners: apartBy(Int32Array.from(corners), 3),
  loops: Object.fromEntries(Object.entries(loops).map(([name, loop]) => [name, apartBy(Int32Array.from(loop), 1)])),
});
/**
 * A head's half read back from its text: what {@link headAsText} gave, whose `at`, `ring`, `share`, `open`, `corners` and `loops` are
 * the texts of the arrays of the same names.
 *
 * @param {object} text The texts.
 * @returns {object} The half.
 */
const headFromText = ({ at, ring, share, open, corners, loops }) => ({
  at: Float64Array.from(summed(at, 3), v => v / FINE),
  ring: Uint8Array.from(summed(ring, 1)),
  share: shared(share, SHARES),
  open: shared(open, SHARES),
  corners: Uint32Array.from(summed(corners, 3)),
  loops: Object.fromEntries(Object.entries(loops).map(([name, loop]) => [name, [...summed(loop, 1)]])),
});

export { headAsText, headFromText };
