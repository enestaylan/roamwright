/**
 * The large parasols that stand over tables and stalls: a pole in a weighted foot, ribs, and cloth in as many breadths that sinks between
 * them, round or square, wide or small, with a hem or none, a vent at its top or none, open or folded up. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces();
 * buildParasol(faces, { x: 2, y: 0, z: 1, sides: 4, reach: 1.9, pole: 'metal', poleColour: [0.9, 0.9, 0.85], ballast: 0.88 }); // square, over a table of a tea garden
 * buildParasol(faces, { x: 6, y: 0, z: 1, sides: 8, reach: 1.2, colours: [[0.5, 0.06, 0.05], [0.8, 0.78, 0.7]], lean: 0.2 }); // a street seller's
 * buildParasol(faces, { x: 12, y: 0, z: 1, sides: 4, reach: 2.1, legs: true, hem: 0.28, words: { text: 'TOMBOLA' } }); // a tent on four legs, put up for a day
 * buildParasol(faces, { x: 9, y: 0, z: 1, sides: 6, reach: 1.5, open: 0 }); // folded up and tied
 * ```
 *
 * @level part
 * @need a parasol over a table or a stall, or a tent on four legs at a fair
 * @module
 */

import { SIDE, SURFACE } from '../builder/city-surface.js';
import { layWriting, textWidth } from './sign-letters.js';

const LEG = { half: 0.016, within: 0.03, shears: 0.42 }; // metres: how thick a leg is, how far inside the corner, and how far below the rim its rails begin
const TIED = 0.09, // metres: how thick one is that is folded up
  TUCKED = 0.3; // of a folded one: how far out the cloth between two ribs lies, as a share of theirs
const POLES = { wood: [SURFACE.wood, [0.42, 0.27, 0.14]], metal: [SURFACE.metal, [0.62, 0.62, 0.6]] };

const CONCRETE = [0.3, 0.3, 0.29];
const TRAY = 0.065, // metres from the paving to the underside of the weights
  BLOCK = 0.12;

/** Height to the top of the four loose stones, in metres, for a walking obstruction. */
export const BALLAST_HEIGHT = TRAY + BLOCK;

/**
 * A pole socket and its weights in the current frame, centred at the origin. One cast slab, or four loose stones on a steel tray.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Where the stand is drawn.
 * @param {object} [o]
 * @param {number} [o.ballast=0] Width of the tray in metres, at least 0.4. Zero for the single slab.
 * @param {number[]} [o.ballastColour] Linear colour of the stone.
 * @param {number[]} [o.poleColour] Linear colour of the metalwork.
 * @param {number} [o.wear=0.35] Wear from zero to one.
 */
export function buildParasolFoot(faces, { ballast = 0, ballastColour = CONCRETE, poleColour = POLES.metal[1], wear = 0.35 } = {}) {
  if (!ballast) {
    faces.use(SURFACE.concrete, ballastColour, wear);
    faces.slab([-0.27, 0.27], [0, 0.08], [-0.27, 0.27], SIDE.all);
    faces.drum([0, 0.08, 0], 0.22, [0.045, 0.04], { sides: 8 });
    return;
  }
  const half = ballast / 2,
    pad = half * 0.77;
  faces.use(SURFACE.metal, poleColour, wear);
  for (const u of [-pad, pad]) for (const v of [-pad, pad]) faces.drum([u, 0, v], TRAY - 0.025, [0.035, 0.035], { capped: false });
  faces.slab([-half, half], [TRAY - 0.025, TRAY], [-half, half], SIDE.all);
  faces.drum([0, TRAY, 0], 0.32, [0.05, 0.042]);
  // A hand's breadth between the stones leaves room for the socket.
  const spans = [
    [-half + 0.008, -0.038],
    [0.038, half - 0.008],
  ];
  faces.use(SURFACE.concrete, ballastColour, wear);
  for (const across of spans) for (const along of spans) faces.slab(across, [TRAY, BALLAST_HEIGHT], along, SIDE.all ^ SIDE.bottom);
}

/**
 * Builds one.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What its faces are added to; its frame is changed.
 * @param {object} o
 * @param {number} o.x Where its foot stands, metres. @param {number} o.y @param {number} o.z
 * @param {number} [o.turn=0] How it is turned, radians.
 * @param {number} [o.reach=1.5] From its pole to a corner of the cloth, metres.
 * @param {number} [o.sides=8] How many ribs it has: 4 for a square one.
 * @param {number} [o.height=2.35] The height of its rim, metres.
 * @param {number} [o.rise=0.55] How much higher its top is than its rim.
 * @param {number} [o.hem=0.16] How far the cloth hangs down from the rim; 0 for none.
 * @param {number} [o.sag=0] Extra drop of an unlettered hem midway between ribs, metres.
 * @param {boolean} [o.translucent=false] Light the underside of thin canvas from above.
 * @param {number[]} [o.hemColour] The colour of that hem, linear; unless told, the next breadth's.
 * @param {{ text: string, high?: number, colour?: number[] }} [o.words] What is lettered on the hem of every side, as a café has it: `text` as `layWriting` takes it, `high` the
 *   height of a letter (half the hem's unless told), `colour` linear, white unless told. Only one that stands upright and open has it.
 * @param {boolean} [o.vented=false] Whether a small second roof stands over a hole at its top, for the wind.
 * @param {number[][]} [o.colours] The colours of its breadths by turns, linear.
 * @param {'wood' | 'metal'} [o.pole='wood'] What its pole is of.
 * @param {number} [o.ballast=0] Width of a stand with four paving stones, metres. Zero for a single slab.
 * @param {number[]} [o.ballastColour] Linear colour of the stones.
 * @param {boolean} [o.legs=false] On a leg at each corner, with rails under its hem, and no pole in its middle: the tent of a stand that folds up. It neither leans nor folds here.
 * @param {number[]} [o.poleColour] And its colour, linear, of its ribs too; that of its stuff unless given.
 * @param {number} [o.lean=0] How far it is tipped towards its front, radians.
 * @param {number} [o.open=1] 1 open; under a half it is folded, its breadths tucked in between the ribs: 0 tied to the pole, 0.25 let hang.
 * @param {number} [o.wear=0.35] 0 to 1.
 * @param {boolean} [o.isPlain=false] Without foot, ribs and lining, for one far off.
 */
export function buildParasol(
  faces,
  {
    x,
    y,
    z,
    turn = 0,
    reach = 1.5,
    sides = 8,
    height = 2.35,
    rise = 0.55,
    hem = 0.16,
    hemColour,
    sag = 0,
    translucent = false,
    words,
    vented = false,
    colours = [[0.74, 0.7, 0.58]],
    pole = 'wood',
    legs = false,
    ballast = 0,
    ballastColour,
    poleColour = POLES[pole][1],
    lean = 0,
    open = 1,
    wear = 0.35,
    isPlain = false,
  },
) {
  const [ax, az] = [Math.cos(turn), Math.sin(turn)],
    [cos, sin] = [Math.cos(lean), Math.sin(lean)],
    top = height + rise,
    bend = height * 0.62, // over this height it is tipped
    tipped = ([u, v, out]) => (v <= bend ? [u, v, out] : [u, bend + (v - bend) * cos - out * sin, out * cos + (v - bend) * sin]);
  faces.place({ x, y, z, ax, az, nx: -az, nz: ax }, { gap: 16, rise: 12 });
  const bar = (from, to, half) => faces.bar(tipped(from), tipped(to), half),
    face = (corners, along, looks) => faces.face(corners.map(tipped), along, looks);

  faces.use(POLES[pole][0], poleColour, wear);
  if (!legs) {
    bar([0, 0, 0], [0, bend, 0], 0.024);
    bar([0, bend, 0], [0, top + (open < 0.5 ? 0.03 : 0.1), 0], 0.02);
  }
  if (!isPlain && !legs) buildParasolFoot(faces, { ballast, ballastColour, poleColour, wear });

  const share = Math.max(0, Math.min(1, open)),
    rim = TIED + (reach - TIED) * share,
    // folded, the ribs hang down along the pole
    low = height * share + (top - reach * 1.05) * (1 - share),
    corner = (i, far, v) => {
      const angle = ((i + 0.5) / sides) * Math.PI * 2;
      return [Math.sin(angle) * far, v, Math.cos(angle) * far];
    },
    // half way out the cloth lies a little over the straight line between top and rim, and half way between two ribs under it
    rows = share > 0.5 ? [0, 0.5, 1] : [0, 1],
    heightOf = t => top - (top - low) * (share > 0.5 ? t ** 1.12 : t),
    from = vented && share > 0.5 ? 0.16 : 0;

  if (legs)
    for (let i = 0; i < sides; i++) {
      const [ux, , uz] = corner(i, 1, 0),
        foot = reach - LEG.within,
        at = v => [ux * foot, v, uz * foot],
        [nx, , nz] = corner(i + 1, foot, 0);
      bar(at(0), at(height), LEG.half);
      // two rails that cross like shears from leg to leg
      bar(at(height - LEG.shears), [(ux * foot + nx) / 2, height - 0.04, (uz * foot + nz) / 2], LEG.half * 0.5);
      bar([nx, height - LEG.shears, nz], [(ux * foot + nx) / 2, height - 0.04, (uz * foot + nz) / 2], LEG.half * 0.5);
      if (!isPlain) faces.slab([ux * foot - 0.05, ux * foot + 0.05], [0, 0.012], [uz * foot - 0.05, uz * foot + 0.05], SIDE.all);
    }

  const breadth = (i, near, far, lift, colour) => {
    faces.use(SURFACE.cloth, colour, wear, i);
    for (let k = 0; k + 1 < rows.length; k++) {
      const [t0, t1] = [near + (far - near) * rows[k], near + (far - near) * rows[k + 1]],
        // a face looks out: its lower left is the corner to the right as seen from the pole
        corners = [
          corner(i - 1, rim * t1, heightOf(t1) + lift),
          corner(i, rim * t1, heightOf(t1) + lift),
          corner(i - 1, rim * t0, heightOf(t0) + lift),
          corner(i, rim * t0, heightOf(t0) + lift),
        ],
        along = [
          [0, t1 * reach],
          [t1 * reach, t1 * reach],
          [0, t0 * reach],
          [t0 * reach, t0 * reach],
        ];
      face(corners, along);
      if (isPlain) continue;
      // A thin cloth transmits the daylight on its upper surface to the eye below it.
      faces.shade = translucent ? 1 : 0.7;
      const angle = (i / sides) * Math.PI * 2,
        slope = (top - low) / (rim * Math.cos(Math.PI / sides)),
        radial = slope * Math.cos(angle);
      face(
        [1, 0, 3, 2].map(n => [corners[n][0], corners[n][1] - 0.008, corners[n][2]]),
        [1, 0, 3, 2].map(n => along[n]),
        translucent ? Array(4).fill([slope * Math.sin(angle), cos - radial * sin, sin + radial * cos]) : null,
      );
      faces.shade = 1;
    }
  };
  // hung folded: each breadth goes in between its two ribs and out again, and is a little longer there
  const folded = (i, colour) => {
    const angle = (i / sides) * Math.PI * 2,
      tuck = far => [Math.sin(angle) * rim * TUCKED * far, 0, Math.cos(angle) * rim * TUCKED * far],
      at = (point, v) => [point[0], v, point[2]],
      [sag, crown] = [low - 0.06, top - 0.02];
    faces.use(SURFACE.cloth, colour, wear, i);
    for (const [from, to] of [
      [corner(i - 1, rim, low), at(tuck(1), sag)],
      [at(tuck(1), sag), corner(i, rim, low)],
    ]) {
      const up = ([u, , out]) => [u * 0.12, crown, out * 0.12],
        corners = [from, to, up(from), up(to)],
        along = [[0, 0], [reach / 2, 0], [0, reach], [0.1, reach]]; // prettier-ignore
      face(corners, along);
      faces.shade = 0.6;
      face([1, 0, 3, 2].map(n => corners[n].map((value, axis) => (axis === 1 ? value : value * 0.98))), [1, 0, 3, 2].map(n => along[n])); // prettier-ignore
      faces.shade = 1;
    }
  };
  for (let i = 0; i < sides; i++) {
    const colour = colours[i % colours.length];
    if (share <= 0.5 && !isPlain) {
      folded(i, colour);
      continue;
    }
    breadth(i, from, 1, 0, colour);
    if (from) breadth(i, 0, from * 1.5, 0.06, colours[(i + 1) % colours.length]);
    if (hem && share > 0.5) {
      const [a, b] = [corner(i - 1, rim, low), corner(i, rim, low)],
        drop = words || isPlain ? 0 : sag,
        cuts = drop ? 12 : 1,
        edge = t => [a[0] + (b[0] - a[0]) * t, low, a[2] + (b[2] - a[2]) * t],
        lower = t => {
          const [u, v, w] = edge(t),
            fold = drop * Math.sin(Math.PI * t),
            out = 1 + (fold * Math.cos(6 * Math.PI * t) * 0.45) / rim;
          return [u * out, v - hem - fold, w * out];
        };
      faces.use(SURFACE.cloth, hemColour ?? colours[(i + 1) % colours.length], wear, i);
      for (let j = 0; j < cuts; j++) {
        const l = j / cuts,
          r = (j + 1) / cuts,
          front = [lower(l), lower(r), edge(l), edge(r)];
        face(front);
        faces.shade = 0.7;
        face([1, 0, 3, 2].map(n => front[n].map((value, axis) => (axis === 1 ? value : value * 0.997))));
        faces.shade = 1;
      }
    }
  }
  if (isPlain) return;
  if (words && hem && share > 0.5 && !lean) {
    const { text, high = hem / 2, colour = [0.86, 0.85, 0.8] } = words;
    for (let i = 0; i < sides; i++) {
      const angle = turn - (i / sides) * Math.PI * 2, // of the side's own way along the ground
        [ux, uz] = [Math.cos(angle), Math.sin(angle)],
        off = rim * Math.cos(Math.PI / sides);
      faces.place({ x: x - uz * off, y: y + low - hem, z: z + ux * off, ax: ux, az: uz, nx: -uz, nz: ux }, { gap: 16, rise: 12 });
      faces.use(SURFACE.paint, colour, wear);
      layWriting(faces, text, { u: (-textWidth(text) * high) / 2, v: (hem - high) / 2, high, out: 0.006, steps: 5 });
    }
    faces.place({ x, y, z, ax, az, nx: -az, nz: ax }, { gap: 16, rise: 12 });
  }
  if (share < 0.5) {
    // the strap it is tied with
    faces.use(
      SURFACE.cloth,
      colours[0].map(value => value * 0.7),
      wear,
    );
    const tied = TIED + (rim - TIED) * 0.5;
    faces.drum([0, low + (top - low) * 0.52, 0], 0.05, [tied * 0.9, tied * 0.82], { sides: 12, capped: false });
    return;
  }
  faces.use(POLES[pole][0], poleColour, wear);
  for (let i = 0; i < sides; i++) {
    bar([0, top - 0.03, 0], corner(i, rim, low - 0.02), 0.009);
    if (!legs) bar([0, height - 0.12, 0], corner(i, rim * 0.52, heightOf(0.52) - 0.03), 0.008);
  }
}
