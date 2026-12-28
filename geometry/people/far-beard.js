/**
 * A long beard as it is seen from farther off: one closed body in the outline its locks end in near by (facial-hair.js, beardOutline), hung under the
 * raised jaw of a far head (person-far.js). A short beard needs none: there the jaw itself is raised.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { unitInPlace } from '../../math/numbers/vectors.js';
import { CHEST, HEAD, HEAD_BONES } from '../bodies/figure-bones.js';
import { beardOutline } from './facial-hair.js';
import { beardOf } from './hair-choice.js';
import { HAIR_FAR } from './hair-tags.js';

const ROWS = 5,
  ROUND = 10,
  LEAST = 30, // the length under the chin from which on a beard hangs free (millimetres)
  TOP = -84, // the height at which its body begins, inside the raised jaw,
  AT_JAW = 62, //   and half its breadth there: the hair that springs so far aside makes its edge
  ENDS = 0.97, // where the body ends, of where the longest hairs do: past it only their tips are seen
  DARKER = 0.75; // how much darker it is under the jaw than at its end

/**
 * Hangs it, where a head has a beard with a form of its own that is long enough.
 *
 * @param {import('./person-hair.js').HairLook} hair Whose it is.
 * @param {object} o
 * @param {(p: number[], n: number[], colour: number[], tag: number, bone: number, other: number, held: number) => number} o.add Adds a point of the head: its place,
 *   the way out there, its colour, tag, two bones and the first one's share.
 * @param {(p: number[], out: number[]) => number[]} o.warp The person's own shape of face.
 * @param {number[]} o.colour The beard's, linear.
 * @param {number[]} o.corners The triangles' corners, added to.
 */
export function hangBeard(hair, { add, warp, colour, corners }) {
  const kind = beardOf(hair);
  if (!kind?.shape) return;
  const long = kind.long * (hair.beardLength ?? 1) * ENDS;
  if (long < LEAST) return;
  const outline = beardOutline(long, kind.shape),
    end = [0, 0, 0],
    grid = [];
  for (let row = 0; row <= ROWS; row++)
    for (let i = 0; i < ROUND; i++) {
      const angle = (i / ROUND) * Math.PI * 2,
        [aside, front] = [Math.sin(angle), Math.cos(angle)],
        down = row / ROWS;
      // where the hair that springs here ends, before or behind; and from the jaw to there, bulging as its outline does
      outline.endOf([aside * AT_JAW, TOP, 70], front > 0 ? 0.05 : 0.95, end);
      const y = lerp(TOP, end[1], down),
        closing = down === 1 ? 0.7 : 1,
        face = outline.frontAt(y) - (kind.shape.deep ?? 52) * (0.5 - 0.5 * front * closing) - 16 * aside * aside,
        p = [lerp(aside * AT_JAW, end[0], sstep(0, 1, down)) * closing, y, face],
        n = unitInPlace([aside, down === 1 ? -0.8 : -0.05, front]);
      grid.push(
        add(
          warp(p, [0, 0, 0]),
          n,
          colour.map(v => v * lerp(DARKER, 1, down)),
          HAIR_FAR,
          HEAD_BONES.jaw,
          y < -150 ? CHEST : HEAD,
          0.6,
        ),
      );
    }
  const at = (row, i) => grid[row * ROUND + (i % ROUND)];
  for (let row = 0; row < ROWS; row++)
    for (let i = 0; i < ROUND; i++)
      corners.push(at(row, i), at(row + 1, i), at(row + 1, i + 1), at(row, i), at(row + 1, i + 1), at(row, i + 1));
  for (let i = 2; i < ROUND; i++) corners.push(at(ROWS, 0), at(ROWS, i), at(ROWS, i - 1));
}
