/**
 * How cloth lies on a body: the fields of folds a loft is given by whoever builds a sleeve, a trouser leg, a tunic's body or a
 * skirt.
 * @module
 */
import { TAU, clamp, sstep } from '../math/scalar.js';

// How cloth lies on a body. Each field of folds is { relief, tight }: what stands out of a garment's surface at a height y and
// an angle a round it (metres, never less than 0: cloth stands off what it lies on and folds outward), which is the relief a
// loft is given (figure-sculpt.js, o.relief) by whoever builds a sleeve, a trouser leg, a tunic's body or a skirt; and how
// gathered the cloth is there (0 to 1), which is its crease (o.crease), drawn as finer folds by its material. Cloth folds
// where it is pushed together (the inside of an elbow, behind a knee, a sleeve stacked on its cuff), pouches over what holds
// it in (a belt, a boot's top, a bracer) and falls in long shallow folds where it hangs free. Plain arithmetic, for the pool's
// workers; each field is drawn from a run of chances of the person's own (`rand`), so that no two sleeves crease alike.

// Folds round a limb where its cloth is pushed together: ridges `wave` metres apart about the height `at`, dying away over
// `span` metres ([below, above]), `deep` metres at the angle `side` where the joint closes and `round` of that on the far side;
// the ridges lean (`lean` waves lower on the far side) and wander, and each stands out more here and less there.
function creases({ at, span, wave, deep, side = Math.PI / 2, round = 0.4, lean = 0.35 }, rand) {
  const [below, above] = span,
    p0 = rand() * TAU,
    p1 = rand() * TAU,
    p2 = rand() * TAU,
    p3 = rand() * TAU,
    // how much of the folds a height and an angle have
    tight = (y, a) => {
      const t = y < at ? (at - y) / below : (y - at) / above;
      return t >= 1 ? 0 : (1 - t * t) * (1 - t * t) * (round + (1 - round) * (0.5 + 0.5 * Math.cos(a - side)));
    };
  return {
    tight,
    relief: (y, a) => {
      const share = tight(y, a);
      if (!share) return 0;
      const far = 0.5 - 0.5 * Math.cos(a - side),
        phase = (y - at) / wave + lean * far + 0.16 * Math.sin(a + p1) + 0.09 * Math.sin(2 * a + p2);
      return deep * share * (0.75 + 0.25 * Math.sin(3 * a + p3)) * (0.5 + 0.5 * Math.cos(TAU * phase + p0));
    },
  };
}
// Cloth held in at the height `at` and hanging over it from above (`up` 1: a sleeve over its cuff, a trouser leg over a boot's
// top, a tunic over its belt) or standing out under it (`up` -1): it stands out `out` metres a third of the way along the
// `tall` metres it takes to lie flat again, a little more here than there round the limb.
const POUCH_TIGHT = 0.7; // how gathered the cloth of a pouch is at its fullest
function pouch({ at, tall, out, up = 1 }, rand) {
  const p0 = rand() * TAU,
    p1 = rand() * TAU,
    full = y => {
      const t = ((y - at) * up) / tall;
      return t <= 0 || t >= 1 ? 0 : 6.75 * t * (1 - t) * (1 - t);
    };
  return {
    tight: y => POUCH_TIGHT * full(y),
    relief: (y, a) => out * full(y) * (0.8 + 0.14 * Math.sin(2 * a + p0) + 0.06 * Math.sin(5 * a + p1)),
  };
}
// Cloth hanging free between the heights `from` and `to` (either order: it begins at `from`): `n` shallow folds round it, `deep`
// metres at their fullest (reached `full` of the way along, 1 the far end), wandering a little as they fall.
function falls({ from, to, n, deep, full = 1 }, rand) {
  const p0 = rand() * TAU,
    p1 = rand() * TAU,
    p2 = rand() * TAU,
    turns = 2 + 2 * rand();
  return {
    tight: () => 0,
    relief: (y, a) => {
      const t = (y - from) / (to - from);
      if (t <= 0 || t >= 1) return 0;
      const fold = 0.5 + 0.5 * Math.cos(n * a + p0 + 0.5 * Math.sin(turns * t * Math.PI + p1) + 0.3 * Math.sin(a + p2));
      return deep * sstep(0, full, t) * sstep(1, Math.min(0.999, full + 0.5 * (1 - full)), t) * fold * fold;
    },
  };
}
// The folds of cloth that hangs, round it: `n` of them, unevenly spaced and some fuller than others, each 1 where it stands
// out and 0 in the hollow beside it, swaying a little as they fall (t: how far down the cloth, 0 to 1).
function pipes(n, rand) {
  const p0 = rand() * TAU,
    p1 = rand() * TAU,
    p2 = rand() * TAU,
    p3 = rand() * TAU,
    p4 = rand() * TAU,
    sway = 0.25 + 0.35 * rand();
  return (a, t = 0) => {
    const wave = 0.5 + 0.5 * Math.cos(a * n + p0 + 0.55 * Math.sin(a + p1) + 0.3 * Math.sin(2 * a + p2) + sway * Math.sin(3 * t + p4));
    return wave * (0.7 + 0.3 * Math.sin(3 * a + p3));
  };
}
// Cloth that is nowhere gathered: the crease of a garment that has no folds of its own (a far body's, a collar).
const SMOOTH = () => 0;
// Several fields as one, lying flat above the height `over` (coming in over `ease` metres under it): where the garment is
// sewn to the rest (a sleeve at its shoulder, a trouser leg at the hips).
function folded(fields, over = Infinity, ease = 0.03) {
  const sewn = y => clamp((over - y) / ease, 0, 1);
  return {
    relief: (y, a) => {
      if (y >= over) return 0;
      let out = 0;
      for (let i = 0; i < fields.length; i++) out += fields[i].relief(y, a);
      return out * sewn(y);
    },
    tight: (y, a) => {
      if (y >= over) return 0;
      let most = 0;
      for (let i = 0; i < fields.length; i++) most = Math.max(most, fields[i].tight(y, a));
      return most * sewn(y);
    },
  };
}
const RING_GAP = 0.004; // the least height between two rings (metres)
// Rows of numbers that begin with a height, from the highest down, with more rows between them (each number between its
// neighbours' by the height) so that no two are further apart than `step` between the heights `from` and `to` of each band
// ([from, to, step]): the rings folds need where the cloth creases.
function refined(rows, bands) {
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    out.push(rows[i]);
    const a = rows[i],
      b = rows[i + 1];
    if (!b) break;
    const heights = [];
    for (const [from, to, step] of bands) {
      const top = Math.min(a[0], from),
        end = Math.max(b[0], to);
      if (top - end < step * 0.5) continue;
      // whole steps from the band's own top, so that a band crossing several rows is evenly ringed
      for (let y = from - Math.ceil((from - top) / step - 1e-9) * step; y > end + step * 0.35; y -= step)
        if (y < a[0] - step * 0.35) heights.push(y);
    }
    heights.sort((p, q) => q - p);
    let last = a[0];
    for (const y of heights) {
      if (last - y < RING_GAP) continue; // two bands' rings at nearly one height
      last = y;
      const t = (a[0] - y) / (a[0] - b[0]),
        row = a.map((v, k) => (typeof v === 'number' && typeof b[k] === 'number' ? v + (b[k] - v) * t : v));
      row[0] = y;
      out.push(row);
    }
  }
  return out;
}

export { SMOOTH, creases, falls, folded, pipes, pouch, refined };
