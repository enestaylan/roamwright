/**
 * Where hair springs from the skin and what every kind of it shares (person-hair.js, facial-hair.js): roots spread over a zone of the sculpted head, the bones the
 * skin there follows, and the locks of a head going grey. Plain numbers, so that a worker can grow it.
 *
 * @level part
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';
import { cross } from '../../math/numbers/vectors.js';
import { HEAD, NECK } from '../bodies/figure-bones.js';
import { neckFollow } from './neck-follow.js';

const EDGE_HAIR = 2.6; // how many more locks stand along a hairline than inside it, each as much finer

const GREY = { colour: [0.43, 0.42, 0.4], share: 0.4 }; // a hair gone grey (linear), and how many of a lock's are: a lock all grey is a white fleck
const greyed = colour => colour.map((v, k) => lerp(v, GREY.colour[k], GREY.share));
// The colour of the next lock: of a head going grey, some of them are streaked with it.
const nextColour = (colour, grey, chance) => (grey && chance() < grey ? greyed(colour) : colour);
// Roots spread evenly over the skin where a zone lets hair grow: a place on the sculpted head, how thick it stands there.
// (`more`: how many times as close along its edge, and finer.)
function* rootsOver(head, zone, perArea, chance, more = EDGE_HAIR) {
  const { at, index } = head.mesh;
  let owed = chance();
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3],
      thick = zone((at[a] + at[b] + at[c]) / 3, (at[a + 1] + at[b + 1] + at[c + 1]) / 3, (at[a + 2] + at[b + 2] + at[c + 2]) / 3);
    if (thick <= 0.02) continue;
    const u = [at[b] - at[a], at[b + 1] - at[a + 1], at[b + 2] - at[a + 2]],
      v = [at[c] - at[a], at[c + 1] - at[a + 1], at[c + 2] - at[a + 2]],
      area = Math.hypot(...cross(u, v)) / 200; // square centimetres
    owed += area * perArea * lerp(more, 1, Math.min(1, thick * 1.6)); // fine short hair along the edge, and more of it
    while (owed >= 1) {
      owed--;
      let [r, s] = [chance(), chance()];
      if (r + s > 1) [r, s] = [1 - r, 1 - s];
      yield { root: [0, 1, 2].map(k => at[a + k] + u[k] * r + v[k] * s), thick };
    }
  }
}

const _follows = [1, 0];
// What the skin there follows besides, of the share that is `left`: the head and, down the nape and the throat, the neck's own bone.
function withNeck([x, y, z], held, left) {
  const [head] = neckFollow(x, y, z, _follows);
  if (head < 0.99) held.push(NECK, left * (1 - head));
  held.push(HEAD, 1);
}
export { EDGE_HAIR, greyed, nextColour, rootsOver, withNeck };
