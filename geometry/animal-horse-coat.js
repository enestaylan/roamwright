import { sstep } from '../math/scalar.js';
import { C } from './primitives.js';

// ════════════════════════════════════════════════════════════════════════
//  A horse's coat (animal-horse-body.js builds the horse): its colours from the body's colour, and the skin's colour at each point.
// ════════════════════════════════════════════════════════════════════════
const SLEEK = 0.55, // a groomed coat: smoother than fur, with a sheen
  COAT_GAIN = 1.6, // a coat's colour is given as it looks; in the sun's exposure a dark bay needs this much to keep its form
  MEALY = [0.5, 0.42, 0.33]; // the pale points of a mule's coat: its muzzle, round its eyes, its belly

// The colours of a coat from its body colour (a hex, or linear [r, g, b]): black points on a bay or a dun, a chestnut's mane of
// its own red, a grey's dapples; here and there a white sock or a blaze (marked; a number picks which, where the colour does not).
function coatOf(colour, marked) {
  const body = (Array.isArray(colour) ? colour : C(colour)).map(v => v * COAT_GAIN),
    max = Math.max(...body),
    min = Math.min(...body),
    grey = max - min < 0.08 * (max + 0.05) + 0.012,
    black = max < 0.03,
    seed = typeof marked === 'number' ? marked : Array.isArray(colour) ? Math.round(colour[0] * 977 + colour[1] * 613) % 89 : colour % 89,
    luck = n => {
      const v = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453;
      return v - Math.floor(v);
    },
    chestnut = !grey && !black && luck(7) < 0.4, // of the browns, some are red all over, the rest bay or dun with black points
    points = grey || chestnut || black ? body.map(v => v * (grey ? 0.55 : 0.8)) : [0.03, 0.026, 0.024],
    socks = [0, 1, 2, 3].map(i => (marked !== false && luck(i) < 0.22 ? 0.16 + 0.1 * luck(i + 9) : 0)), // how high each leg is white
    blaze = marked !== false && luck(5) < 0.4 ? 0.3 + 0.7 * luck(6) : 0;
  return {
    body,
    points,
    grey,
    socks,
    blaze,
    hair: grey ? points : chestnut ? body.map(v => v * 1.1) : points,
    white: [0.62, 0.6, 0.56],
    seed,
  };
}
// A coat whose colours are not colours yet but shares: red of the body's colour, green of the points', blue of white. A horse cast
// from it takes its real colours afterwards (motion/animal-horse-still.js), so one model serves a whole picket line.
function codedCoat(marks) {
  const coat = coatOf([0.5, 0.5, 0.5], marks);
  return { ...coat, body: [1, 0, 0], points: [0, 1, 0], hair: [0, 1, 0], white: [0, 0, 1], grey: false };
}

// The body's skin colour at a point: the coat, darkening down the legs to the points, dappled if grey, lighter under the belly.
// The coat carries the noise its dapples are drawn with (`fbm`, as animal-horse-body.js gives it).
function skinOf(coat, legIndex = -1) {
  return (col, x, y, z, nx, ny) => {
    const down = legIndex < 0 ? 0 : sstep(0.42, 0.22, y),
      sock = legIndex < 0 ? 0 : sstep(coat.socks[legIndex] + 0.02, coat.socks[legIndex] - 0.02, y) * (coat.socks[legIndex] ? 1 : 0),
      dapple = coat.grey ? 0.16 * sstep(0.45, 0.65, coat.fbm(z * 14 + x * 5, y * 14, 2, coat.seed)) : 0,
      under = 0.1 * sstep(-0.3, -0.9, ny),
      streak = 0.94 + 0.12 * (Math.sin(x * 190 + y * 311 + z * 127) * 0.5 + 0.5),
      // a mule's belly, flanks underneath and the insides of its legs pale
      pale = coat.mealy ? sstep(-0.2, -0.75, ny) * (legIndex < 0 ? 1 : sstep(0.35, 0.5, y)) : 0;
    for (let i = 0; i < 3; i++) {
      let v = coat.body[i] * (1 + under * (1 - pale) + dapple);
      v += (MEALY[i] - v) * pale * 0.75;
      v += (coat.points[i] - v) * down * (coat.grey ? 0.5 : 1);
      v += (coat.white[i] - v) * sock;
      col[i] = v * streak;
    }
    col[3] = SLEEK;
  };
}

export { MEALY, SLEEK, coatOf, codedCoat, skinOf };
