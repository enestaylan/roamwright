/**
 * What is worn on a head and what grows out of it besides hair: hoods, helmets and hats, horns, antlers, tusks.
 *
 * ```js
 * const { buildBody } = createFigureBuilder({ bareSkull: (fig, head) => boneHelm(fig, head) }); // what a skull without hair wears
 * const { parts } = buildBody({ skull: 1, hairStyle: 'bald' }, 0, 1);
 * ```
 *
 * @level part
 * @need a hood, a helmet, a hat or horns on somebody's head
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';
import { HAIR_FAR } from './hair-tags.js';
import { HANGS, KIND, garmentTag } from '../bodies/garment-tags.js';
import { C, TRS, plainUnitShapes } from '../builder/primitives.js';
import { growBeard } from './figure-beard.js';
import { growHair } from './figure-hair.js';
import { faceAt } from './face-grid.js';
import { SEAM } from './head-lines.js';
import { HEAD } from '../bodies/figure-bones.js';
import { SKULL } from './head-presets.js';
import { capFn, loft, sculptMesh } from './figure-sculpt.js';
import { addFaceMask } from './figure-mask.js';
import { addFaceGuards, addHungGuards, addVisor } from './helmet.js';
import { dressedNear } from './outfit.js';

const shapes = plainUnitShapes();

const MILLIMETRE = 0.001,
  JAW_BONE = 12,
  // the cone a peaked helmet rises in over its crown: metres over the middle of the head, half as broad, half as deep
  PEAK = [
    [0.04, 0.098, 0.12],
    [0.098, 0.078, 0.096],
    [0.145, 0.045, 0.055],
    [0.19, 0.016, 0.019],
    [0.215, 0.003, 0.003],
  ],
  OVER_SKULL = { skull: SKULL.skull }; // a helmet is shaped to the skull it sits on

// The face's opening in a hood, as how far a direction from the head's middle lies outside it: an oval from the middle of the
// brow to under the chin and out to the cheekbones, its rim turned in onto the skin.
const HOOD_OPEN = [0.66, 0.74, -0.1], // half its width and height, as shares of the head, and how far above the eyes its middle is
  hoodMargin = (x, y, z) =>
    Math.hypot(x / HOOD_OPEN[0], (y - HOOD_OPEN[2]) / HOOD_OPEN[1]) - 1 + 2 * sstep(0.45, 0.1, z) + 2 * sstep(-0.62, -0.74, y),
  HOOD_FULL = 0.05, // how much fuller than over the crown it is where it reaches the shoulders
  HOOD_BACK = [0.055, 0.03], // how much further down and back it falls behind the neck (metres)
  HOOD_FOLDS = [7, 0.03, 2.4], // folds round it: how many each side, how deep (a share of its width), how far back they run as they fall
  HOOD_CHEEK = [0.08, -0.16, 0.3, 0.75, 0.42], // how much further out it stands over the cheekbones, at what height, over how much of it, how far round (radians), over how much
  // how far out from the skull the cloth lies at a direction from the head's middle, as a share: a little fuller as it falls, in
  // folds round the sides and back that run down and back from the temples, and coming to a soft point at the back of the
  // crown where its seam runs
  hoodHang = (x, y, z) =>
    1 +
    HOOD_FULL * sstep(0.1, -0.8, y) +
    HOOD_CHEEK[0] *
      Math.exp(-(((y - HOOD_CHEEK[1]) / HOOD_CHEEK[2]) ** 2) - ((Math.abs(Math.atan2(x, z)) - HOOD_CHEEK[3]) / HOOD_CHEEK[4]) ** 2) +
    HOOD_FOLDS[1] * Math.cos(HOOD_FOLDS[0] * Math.abs(Math.atan2(x, z)) + HOOD_FOLDS[2] * y) * sstep(0.25, -0.5, y) * sstep(0.4, -0.2, z) +
    0.06 * sstep(0.1, -0.7, z) * Math.exp(-((y - 0.45) * (y - 0.45)) / 0.06 - (x * x) / 0.03),
  // the hood's shape: a cap, its back hanging from the crown down past the nape and out over the mantle
  hanging = cap => (d, o, ch) => {
    cap(d, o, ch);
    const behind = sstep(0.2, -0.7, d.z) * sstep(-0.1, -0.85, d.y);
    o.y -= HOOD_BACK[0] * behind;
    o.z -= HOOD_BACK[1] * behind;
  },
  hoodShape = hanging(
    capFn(1.11, 1.07, 1.1, { noise: 0.008, ahead: -0.006, lower: 0.3, margin: hoodMargin, strands: { skull: SKULL.skull, k: hoodHang } }),
  );

// A deep cowl: its rim is not drawn in against the face but brought forward past it, so the face's opening is the mouth of a
// hollow, and in that hollow lies a dark cap a little before the face, its edge tucked under the rim, so what is under the cowl
// is seen only as darkness and, from the side or above, the hollow is behind the cloth. COWL: how far forward the rim is brought
// (metres), how far outside the opening the cloth is still drawn forward (as hoodMargin), how far out from the skull the dark
// lies (a share), how far forward it is moved (metres), how far under the rim its edge reaches (as hoodMargin), and how much of
// the cloth's own colour is left in its dark.
const COWL = { reach: 0.06, round: 0.6, out: 1.12, forward: 0.02, tuck: -0.02, light: 0.12 },
  cowlShape = (cap => (d, o, ch) => {
    cap(d, o, ch);
    o.z += COWL.reach * sstep(COWL.round, -0.12, hoodMargin(d.x, d.y, d.z));
  })(
    hanging(
      capFn(1.11, 1.07, 1.1, { noise: 0.008, ahead: -0.006, lower: 0.3, margin: null, strands: { skull: SKULL.skull, k: hoodHang } }),
    ),
  ),
  hollowShape = capFn(COWL.out, COWL.out, COWL.out, {
    noise: 0,
    ahead: COWL.forward,
    lower: 0.3,
    margin: null,
    strands: { skull: SKULL.skull },
  });

// A hood over the head and shoulders, open at the face: cloth laid over the skull, hanging to the shoulders in folds that run
// down and back, its rim drawn in against the brow and cheeks and open under the chin (the cape it falls onto is worn on the
// body: figure-clothes.js, mantle). With `cowl`, it is drawn deep and the face is lost in its shadow.
function hood(fig, head) {
  const { L: look, HY: middle, body, lod } = fig,
    cloth = C(look.hood === true ? look.cloak || look.c1 : look.hood);
  if (!lod) body.tv = garmentTag(HANGS, fig.cloth);
  head.hd.sc(
    look.cowl ? sculptMesh('cowl', 11, cowlShape) : sculptMesh('hood', 11, hoodShape),
    cloth,
    cloth,
    (x, y, z) => hoodMargin(x, y, z) < -0.12 || (y < -0.86 && z > -0.2),
    middle + 0.004,
  );
  body.tv = 0;
  if (look.cowl) {
    const dark = cloth.map(c => c * COWL.light);
    head.hd.sc(
      sculptMesh('cowl hollow', 9, hollowShape),
      dark,
      dark,
      (x, y, z) => !(hoodMargin(x, y, z) < COWL.tuck && z > 0),
      middle + 0.004,
    );
  }
}

// A helmet: a skull-cap with a brim, a nasal bar and cheek plates; with `helm: 'grille'`, a grilled face-guard in place of the
// nasal bar, hiding the face; with 'visor', a slitted plate; 'peaked' rises to a point, 'cheeked' has broad cheek plates
// that come round before the face and hang past the jaw, and 'open' leaves the face bare.
function helm(fig, head) {
  const { L: look, metal, metalEdge, body, HY: middle, lod } = fig,
    { hd: headBuilder } = head;
  body.tv = garmentTag(0, KIND.plate); // at every distance: a crowd's helms are seen near too
  const barred = look.helm === 'grille' || look.helm === 'visor';
  headBuilder.sc(
    sculptMesh(
      ...(dressedNear(lod) ? ['helm near', 12] : ['helm', 7]),
      capFn(1.1, 1.065, 1.085, { noise: 0, ahead: 0, lower: 0, margin: null, strands: OVER_SKULL }),
    ),
    metal,
    metal,
    (x, y) => y < 0.27,
    middle,
  );
  if (look.helm === 'peaked') {
    body.M = head.HM;
    loft(
      body,
      0,
      0,
      0,
      PEAK.map(([up, rx, rz]) => [middle + up, rx, rz, 0, -0.004, metal, HEAD]),
      dressedNear(lod) ? 16 : 8,
    );
    body.M = null;
  }
  if (head.known && look.helm === 'visor') addVisor(fig, metal);
  else if (head.known && look.helm === 'cheeked') addHungGuards(fig, metal);
  else if (head.known && look.helm !== 'open') addFaceGuards(fig, metal, !barred);
  body.tv = 0;
  headBuilder.add(shapes.cyl16, metalEdge, TRS(0, middle + 0.027, -0.003, 0.182, 0.015, 0.226));
  if (look.helm === 'grille') grille(fig, head);
  if (head.known) return;
  if (!barred) headBuilder.box(0, middle - 0.006, 0.108, 0.014, 0.075, 0.01, metal);
  for (const s of [-1, 1]) headBuilder.box(s * 0.082, middle - 0.045, 0.02, 0.01, 0.1, 0.075, metal);
}

// A grilled face-guard: upright bars on an arc before the face, from under the brim to below the chin, between the cheek
// plates, crossed by bands. Its arc's half-width and depth from the head's middle (metres), how far round it reaches each way
// (radians), where it starts and ends against the brim, how many bars a near and a far head have, the bands' heights and the
// bars' thickness.
const GRILLE = {
  half: [0.1, 0.134],
  middle: -0.003,
  reach: 1.05,
  top: 0.024,
  chin: -0.112,
  bars: [9, 5],
  bands: [0.002, -0.052, -0.106],
  bar: 0.0075,
};
function grille(fig, head) {
  const { metal, metalEdge, HY: headHeight, lod } = fig,
    { hd: headBuilder } = head,
    bars = GRILLE.bars[lod ? 1 : 0],
    angle = k => GRILLE.reach * ((2 * k) / (bars - 1) - 1),
    x = a => GRILLE.half[0] * Math.sin(a),
    z = a => GRILLE.middle + GRILLE.half[1] * Math.cos(a);
  for (let k = 0; k < bars; k++) {
    const a = angle(k);
    headBuilder.box(x(a), headHeight + GRILLE.chin, z(a), GRILLE.bar, GRILLE.top - GRILLE.chin, GRILLE.bar, metal, a);
  }
  for (const y of GRILLE.bands)
    for (let k = 0; k + 1 < bars; k++) {
      const a0 = angle(k),
        a1 = angle(k + 1),
        dx = x(a1) - x(a0),
        dz = z(a1) - z(a0);
      headBuilder.box(
        (x(a0) + x(a1)) / 2,
        headHeight + y,
        (z(a0) + z(a1)) / 2,
        GRILLE.bar,
        GRILLE.bar,
        Math.hypot(dx, dz) + GRILLE.bar,
        metalEdge,
        Math.atan2(dx, dz),
      );
    }
}

// A broad-brimmed hat of felt, over the hair: a soft crown, narrowing and creased at the top, and a wide brim that droops at its edge.
function hat(fig, head) {
  const { L: look, HY: headHeight, body, lod } = fig,
    { hd: headBuilder } = head,
    felt = C(look.hat === true ? 0x161412 : look.hat),
    dent = (x, y) => 1 - 0.05 * sstep(0.5, 1, y) - 0.07 * sstep(0.88, 1, y) * sstep(0.3, 0, Math.abs(x));
  if (!lod) body.tv = garmentTag(0, KIND.wool);
  headBuilder.sc(
    sculptMesh(
      'hat',
      7,
      capFn(1.13, 1.3, 1.11, { noise: 0.006, ahead: 0, lower: 0, margin: null, strands: { skull: SKULL.skull, k: dent } }),
    ),
    felt,
    felt,
    (x, y) => y < 0.28,
    headHeight,
  );
  headBuilder.add(shapes.cyl16, felt, TRS(0, headHeight + 0.034, -0.004, 0.4, 0.007, 0.42));
  headBuilder.add(shapes.cyl16, felt, TRS(0, headHeight + 0.028, -0.004, 0.46, 0.005, 0.48));
  body.tv = 0;
}

// Curve each horn with short, narrowing sections. The foot is pale and the tip dark.
const HELM_HORN = { steps: 8, tilt: [1.3, 0.08], long: 0.25, wide: [0.05, 0.008], colour: [C(0x9e8c68), C(0x3a2e22)] };

/**
 * Draw a bone skull-cap with a projecting brow and two horns that curve up.
 *
 * @param {object} fig The figure's builder state as passed to `kit.bareSkull`.
 * @param {object} head The head's builder state as passed to `kit.bareSkull`.
 * @param {{ side: -1 | 1, length: number }} [breakAt] Which horn is broken and its remaining length in metres.
 */
export function boneHelm(fig, head, breakAt) {
  const { HY: headHeight, body } = fig,
    { hd: headBuilder } = head,
    from = body.count,
    bone = C(0xbcaa80), // yellowed
    cut = C(0x5e4a32),
    tag = body.tv,
    edge = (x, y, z) => y - 0.2 + 0.6 * Math.max(0, -z) - 0.05 * Math.cos(x * 2.4); // low on the brow, lower still behind
  body.tv = garmentTag(0, KIND.leather); // bone is smooth, with a low sheen: no cloth's weave
  headBuilder.sc(
    sculptMesh('bonehelm', 9, capFn(1.09, 1.06, 1.08, { noise: 0.012, ahead: 0, lower: 0, margin: edge, strands: OVER_SKULL })),
    bone,
    cut,
    (x, y, z) => edge(x, y, z) < -0.25,
    headHeight,
  );
  headBuilder.add(shapes.sph, bone, TRS(0, headHeight + 0.03, 0.06, 0.14, 0.05, 0.072, 0.22, 0, 0)); // the brow's shelf of bone, heavy and short
  stain(body, from, 0.32);
  for (const side of [-1, 1]) addHelmHorn(headBuilder, headHeight, side, breakAt?.side === side ? breakAt.length : null);
  body.tv = tag;
}

function addHelmHorn(headBuilder, headY, side, brokenLength) {
  const { steps, tilt, long, wide, colour } = HELM_HORN,
    step = long / steps,
    hornZ = 0.01;
  let x = side * 0.088,
    y = headY + 0.075;
  if (brokenLength !== null) {
    const foot = tilt[0];
    headBuilder.add(shapes.cyl6, colour[0], TRS(x, y, hornZ, wide[0], brokenLength, wide[0], 0, 0, -side * foot));
    // The break shows the horn's paler core.
    headBuilder.add(
      shapes.cyl6,
      C(0xc4b28c),
      TRS(
        x + side * Math.sin(foot) * brokenLength,
        y + Math.cos(foot) * brokenLength,
        hornZ,
        wide[0] * 0.84,
        0.004,
        wide[0] * 0.84,
        0,
        0,
        -side * foot,
      ),
    );
    return;
  }
  for (let i = 0; i < steps; i++) {
    const t = i / steps,
      lean = tilt[0] + (tilt[1] - tilt[0]) * sstep(0, 1, t + 0.5 / steps),
      across = wide[0] + (wide[1] - wide[0]) * Math.pow(t, 0.8),
      tone = colour[0].map((v, k) => v + (colour[1][k] - v) * t * t),
      last = i === steps - 1;
    headBuilder.add(
      last ? shapes.cone6 : shapes.cyl6,
      tone,
      TRS(x, y, hornZ, across, step * (last ? 1.6 : 1.02), across, 0, 0, -side * lean),
    );
    x += side * Math.sin(lean) * step;
    y += Math.cos(lean) * step;
    if (!last) headBuilder.add(shapes.sph, tone, TRS(x, y, hornZ, across * 0.98, across * 0.98, across * 0.98));
  }
}

// Old bone stained in blotches: what was put into the body from vertex `from` on is darkened and browned by up to `depth`.
const BLOTCH = 180; // radians a metre: blotches some three centimetres across
function stain(body, from, depth) {
  const { positions: P, colours: col, colourBytes: bytes } = body;
  for (let q = from; q < body.count; q += 3) {
    const x = P[q] * BLOTCH,
      y = P[q + 1] * BLOTCH,
      z = P[q + 2] * BLOTCH,
      n = 0.5 + 0.35 * Math.sin(x * 1.3 + y * 0.7 + 1.1) * Math.sin(y * 1.1 - z * 1.6) + 0.15 * Math.sin(x * 3.1 - z * 2.7 + y * 2.3),
      dark = depth * n;
    for (let k = 0; k < 3; k++) {
      col[q + k] *= 1 - dark * (k === 0 ? 0.8 : k === 1 ? 1 : 1.25);
      bytes[q + k] = Math.min(255, Math.round(col[q + k] * 255));
    }
  }
}

// Tusks that rise from the lower jaw outside the upper lip, as long as the look says (1: some 4 cm).
function tusks(fig, head, size) {
  const { body, HY: headHeight } = fig,
    { fn } = head,
    ivory = C(0xd8d0b0),
    stained = C(0x9a8c6a),
    x = fn.mouth.x * 0.72,
    z = faceAt(fn, x, (SEAM + 2) * MILLIMETRE)[2] + 0.0015,
    foot = headHeight + (SEAM - 7) * MILLIMETRE,
    long = 0.036 * size,
    thick = 0.0052 + 0.0022 * size;
  body.M = head.HM;
  for (const side of [-1, 1])
    loft(
      body,
      0,
      0,
      0,
      [
        [foot, thick, thick, side * x, z - 0.004, stained, JAW_BONE],
        [foot + 0.35 * long, thick * 0.92, thick * 0.92, side * (x + 0.003 * size), z + 0.002, ivory, JAW_BONE],
        [foot + 0.75 * long, thick * 0.55, thick * 0.55, side * (x + 0.005 * size), z + 0.004, ivory, JAW_BONE],
        [foot + long, 0.0004, 0.0004, side * (x + 0.004 * size), z + 0.003, ivory, JAW_BONE],
      ],
      6,
    );
  body.M = null;
}

// A hood slipped back off the head (the look's `hoodDown`): its cloth lies in a loose roll round the back and sides of the neck,
// on the cape it belongs to, the hair bare above it.
function fallenHood(fig) {
  const { body, L, w, fem } = fig,
    cloth = C(L.hood === true ? L.cloak || L.c1 : L.hood),
    k = (fem ? 0.85 : 1) * (0.8 + 0.2 * w),
    roll = (y, rx, rz, cz) => [y, rx * k, rz * k, 0, cz, cloth, 0];
  loft(
    body,
    0,
    0,
    0,
    [roll(1.445, 0.118, 0.11, -0.02), roll(1.48, 0.13, 0.128, -0.04), roll(1.52, 0.114, 0.12, -0.058), roll(1.548, 0.084, 0.098, -0.068)],
    18,
  );
}

/**
 * Puts on the head what the look names: a hood (up, or slipped back off it), a helmet or hair, and a hat over it; a beard; tusks,
 * horns, antlers (a scar is the face's own, head-shape.js). Returns the cut of the hair.
 *
 * @param {object} fig The figure being built: its look, its builder and its measures.
 */
function dressHead(fig, head) {
  const { L: look, HY: headHeight } = fig,
    { hd: headBuilder } = head;
  // a known person's hair and beard are grown with their head (figure-person.js); the rest is put on it as on any other's
  const { known = false } = head;
  let cut = known ? head.swings : '';
  if (look.hood && !look.hoodDown) hood(fig, head);
  else if (look.helm) {
    if (look.helmHair && !known) {
      fig.body.tv = HAIR_FAR;
      cut = growHair(fig, head, true);
      fig.body.tv = 0;
    }
    helm(fig, head);
  } else if (look.skull && !head.cut && fig.kit.bareSkull)
    fig.kit.bareSkull(fig, head); // what a skull with no hair of its own wears (createFigureBuilder, bareSkull: boneHelm, say)
  else if (!known) {
    fig.body.tv = HAIR_FAR;
    cut = growHair(fig, head);
    fig.body.tv = 0;
  }
  if (look.hood && look.hoodDown) fallenHood(fig);
  if (look.hat) hat(fig, head);
  if (look.beard && !known) {
    fig.body.tv = HAIR_FAR;
    growBeard(fig, head);
    fig.body.tv = 0;
  }
  if (look.tusks) tusks(fig, head, look.tusks);
  if (look.horns)
    for (const s of [-1, 1])
      headBuilder.add(shapes.cone6, C(0x1a1210), TRS(s * 0.06, headHeight + 0.085, 0, 0.05, 0.2, 0.05, 0, 0, -s * 0.55));
  if (look.antler)
    for (const side of [-1, 1]) {
      headBuilder.add(shapes.cyl6, C(0xb8a888), TRS(side * 0.05, headHeight + 0.1, 0, 0.022, 0.2, 0.022, 0, 0, -side * 0.5));
      headBuilder.add(shapes.cyl6, C(0xb8a888), TRS(side * 0.12, headHeight + 0.22, 0, 0.018, 0.11, 0.018, 0, 0, side * 0.4));
    }
  const mask = typeof look.mask === 'string' ? fig.kit.masks?.[look.mask] : look.mask;
  if (mask) addFaceMask(fig, head, mask);
  return cut;
}

export { dressHead };
