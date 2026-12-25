/**
 * A great web hung between two high places: its rim slung from one to the other in two sagging lines, spokes to a hub that is off its middle,
 * rings of thread that hang a little between the spokes, drops of rain on its lower rim, and by chance something wrapped up in it.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { buildHungWeb } from 'roamwright/geometry/animals/hung-web.js';
 *
 * const silk = new GeometryBuilder();
 * buildHungWeb(silk, [-20, 30, 0], [20, 34, 6], { deep: 5, sag: 8, seed: 3 });
 * const web = silk.build();
 * ```
 *
 * @level part
 * @need a spider's web across a street, a gorge or a ruined tower, seen from below or from far off
 * @module
 */
import { ConeGeometry, CylinderGeometry } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';
import { C, TRS, plainUnitShapes, stick } from '../builder/primitives.js';

const shared = {};
// Three flat sides and no ends, as nobody sees the end of a thread; and a drop, or what is wrapped up: pointed above and below.
const threadShape = () => (shared.thread ??= new CylinderGeometry(0.5, 0.5, 1, 3, 1, true).toNonIndexed().translate(0, 0.5, 0));
const dropShape = () => (shared.drop ??= new ConeGeometry(0.5, 1, 5, 1, true).toNonIndexed().translate(0, 0.5, 0));

/**
 * Writes the web into a builder.
 *
 * @param {object} builder Takes the silk: a `GeometryBuilder`.
 * @param {number[]} from Where its upper line is made fast, `[x, y, z]`, metres.
 * @param {number[]} to And its other end.
 * @param {object} [o]
 * @param {number} [o.deep=5] How far down its lower line is made fast, metres.
 * @param {number} [o.sag=7] How far the middle of the upper line hangs under its ends, metres.
 * @param {number} [o.belly=6] How much more the lower one hangs, metres.
 * @param {number} [o.parts=10] How many spokes run to each line.
 * @param {number} [o.rings=5] How many rounds of thread, the rim among them.
 * @param {number} [o.thick=0.1] The rim's thread, metres; spokes and rings are thinner by a half and two thirds.
 * @param {number} [o.hub] How far along its hub is, 0 to 1; left out, by chance about the middle.
 * @param {number} [o.out=0] How far the wind holds its hub out to the side, metres.
 * @param {number} [o.caught=0] The chance that something hangs wrapped up in it.
 * @param {number | number[]} [o.silk=0xe9ede5] Its color; `wet` that of the spokes and of every other ring.
 * @param {number | number[]} [o.wet=0xbecfd2]
 * @param {number} [o.seed=1]
 * @returns {{ rim: number[][], hub: number[] }} The points of its rim, along the upper line and back along the lower, and its hub.
 */
export function buildHungWeb(
  builder,
  from,
  to,
  {
    deep = 5,
    sag = 7,
    belly = 6,
    parts = 10,
    rings = 5,
    thick = 0.1,
    hub,
    out = 0,
    caught = 0,
    silk = 0xe9ede5,
    wet = 0xbecfd2,
    seed = 1,
  } = {},
) {
  const random = mulberry32(seed),
    [dry, damp] = [silk, wet].map(color => (Array.isArray(color) ? color : C(color))),
    [x, y, z] = [0, 1, 2],
    long = Math.hypot(to[x] - from[x], to[z] - from[z]) || 1,
    side = [(to[z] - from[z]) / long, 0, (from[x] - to[x]) / long],
    hung = (t, down, slack) => [lerp(from[x], to[x], t), lerp(from[y], to[y], t) - down - 4 * slack * t * (1 - t), lerp(from[z], to[z], t)],
    shares = Array.from({ length: parts + 1 }, (_, i) => i / parts),
    rim = [...shares.map(t => hung(t, 0, sag)), ...shares.toReversed().map(t => hung(t, deep, sag + belly))],
    along = hub ?? 0.34 + random() * 0.32,
    middle = hung(along, deep / 2, sag + belly / 2).map((v, k) => v + side[k] * out),
    toward = (point, share) => middle.map((v, k) => lerp(v, point[k], share)),
    thread = (a, b, wide, color) => stick(builder, a, b, wide, color, threadShape());
  rim.forEach((point, i) => {
    const next = rim[(i + 1) % rim.length];
    thread(point, next, thick, dry);
    thread(middle, point, thick * 0.5, damp);
    for (let ring = 1; ring < rings; ring++) {
      const [a, b] = [point, next].map(end => toward(end, ring / rings)),
        // between two spokes a thread hangs in toward the hub
        slack = toward(
          a.map((v, k) => (v + b[k]) / 2),
          0.93,
        );
      thread(a, slack, thick * 0.36, ring % 2 ? dry : damp);
      thread(slack, b, thick * 0.36, ring % 2 ? dry : damp);
    }
    if (i > parts) {
      const [px, py, pz] = point;
      builder.add(dropShape(), dry, TRS(px, py - thick * 2.6, pz, thick * 1.4, thick * 2.6, thick * 1.4));
    }
  });
  if (random() < caught) {
    const [px, py, pz] = rim[parts + 2 + Math.floor(random() * (parts - 2))],
      size = 0.42 + 0.16 * random(),
      { sph } = plainUnitShapes();
    thread([px, py, pz], [px, py - size * 0.5, pz], thick * 0.5, dry);
    builder.add(sph, damp, TRS(px, py - size, pz, size * 0.5, size * 1.15, size * 0.46, random() * 6, 0.16));
    for (const up of [-0.25, 0, 0.25])
      builder.add(sph, dry, TRS(px, py - size * (1 - up), pz, size * 0.54, size * 0.09, size * 0.5, 0, 0.3));
  }
  return { rim, hub: middle };
}
