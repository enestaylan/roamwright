/**
 * One person's near head, as a mesh of living flesh (flesh-mesh.js): the sculpted head (head-mesh.js) moved to their own form
 * (head-traits.js), coloured by where blood, sun and beard lie, weighted to the bones that work the face, with everything that
 * makes its openings whole: the lids' thickness and wet line, the inner corners of the eyes, the balls of the eyes, the ears,
 * the nostrils, the lips' insides, teeth and tongue. Its material is rendering/materials/person-skin.js.
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { CHEST, HEAD, HEAD_BONES, NECK } from '../bodies/figure-bones.js';
import { EAR_AT, earForm, placeEar } from './ear-form.js';
import { FLESH, FleshMesh } from './flesh-mesh.js';
import { addSheet, mirrored } from './flesh-sheet.js';
import { ROUND, faceMarks } from './face-marks.js';
import { BROW, EYE, SEAM, headForm } from './head-form.js';
import { outward } from './head-mesh-ease.js';
import { RING, headMesh } from './head-mesh.js';
import { finerAlong } from './head-finer.js';
import { along, lidEdge } from './head-mesh-folds.js';
import { neckFollow } from './neck-follow.js';
import { SHUT, eyeball, eyelids, lidShare } from './person-eyes.js';
import { complexion, skinColour } from './person-skin-colour.js';
import { headWarp } from './head-traits.js';
import { gumsForm, hollowForm, nostrilForm, teethForm, tongueForm } from './mouth-form.js';

/** Where the jaw turns, in the head's millimetres. */
const BYTE = 255,
  SEAM_Y = SEAM[0][1],
  MOUTH = SEAM[SEAM.length - 1][0],
  MARKS = 16, // how many different skins there are to have
  JAW_HINGE = [-10, -4]; // where the jaw turns: up, forward

const browLine = x => along(BROW, clamp(x, BROW[0][0], BROW[BROW.length - 1][0]));

/**
 * How much of the jaw a point of the skin follows.
 *
 * @param {number} ax How far to the side the point is, whichever side; `y` up and `z` forward, millimetres.
 * @param {number} y
 * @param {number} z
 * @returns {number} The share, 0 to 1.
 */
function jawShare(ax, y, z) {
  const wide = sstep(MOUTH * 0.55, MOUTH + 14, ax);
  return sstep(SEAM_Y + 6 * wide, SEAM_Y - 0.15 - 26 * wide, y) * sstep(-14, 24, z) * sstep(-134, -114, y + 0.22 * (z - 40));
}
const _follows = [1, 0];
// The bones a point of the skin follows, bone then share, the last taking what is left.
function skinBones(x, y, z, onLower, bones) {
  const ax = Math.abs(x),
    side = x < 0 ? 0 : 1;
  bones.length = 0;
  let left = 1;
  const follow = (bone, share) => {
    if (share > 0.012 && left > 0) {
      bones.push(bone, share * left);
      left *= 1 - share;
    }
  };
  if (z > 40 && y > -20 && y < 40) {
    const t = (ax - EYE.inner[0]) / (EYE.outer[0] - EYE.inner[0]),
      above = y - lidEdge(clamp(t, 0.001, 0.999), 1)[1];
    if (above > -0.35 && above < 11)
      follow(HEAD_BONES.lid, lidShare(t) * sstep(11, 2.2, above) * sstep(-0.22, 0.02, t) * sstep(1.3, 0.98, t));
    follow(HEAD_BONES.brow[side], 0.92 * Math.exp(-(((y - browLine(ax)) / 9) ** 2)) * sstep(2, 13, ax) * sstep(66, 50, ax));
  }
  const dy = y - SEAM_Y,
    corner = z > 30 ? sstep(18, 48, z) * Math.exp(-((ax - MOUTH) ** 2) / 92 - (dy * dy) / (dy > 0 ? 310 : 60)) : 0;
  follow(HEAD_BONES.corner[side], corner);
  follow(HEAD_BONES.jaw, onLower ?? jawShare(ax, y, z));
  if (left > 0) {
    const [head, chest] = neckFollow(x, y, z, _follows),
      other = chest > 0 ? CHEST : HEAD,
      share = chest > 0 ? chest : head;
    if (share < 1 && bones.length < 6) bones.push(NECK, left * (1 - share));
    bones.push(other, left);
  }
  if (bones.length > 8) bones.length = 8;
  return bones;
}

let earSides = null; // kept
/**
 * How far out the side of the sculpted head lies at a height of the ear.
 * @param {number} f How far above the ear's middle, millimetres.
 * @returns {number} Millimetres from the middle of the head.
 */
function sideOfHead(f) {
  earSides ??= Array.from({ length: 17 }, (_, i) => {
    const up = (i - 8) * 5,
      p = [0, EAR_AT[0] + up * 0.98, EAR_AT[1] - up * 0.2];
    let x = 110;
    for (let k = 0; k < 40; k++) x -= headForm.distance(x, p[1], p[2]) * 0.9;
    return x;
  });
  const s = clamp(f / 5 + 8, 0, 15.999),
    i = Math.floor(s);
  return lerp(earSides[i], earSides[i + 1], s - i);
}

/**
 * @typedef {object} PersonLook What sets one person's head apart, besides its form.
 * @property {object} traits - The form's traits (head-traits.js).
 * @property {function(): number} [chance] - Chances for the unevenness of the two sides.
 * @property {number[]} skin - The skin's colour, linear, 0 to 1 each; `lips` and `iris` likewise.
 * @property {number[]} lips
 * @property {number[]} iris
 * @property {number} [age=0] - 0 young to 1 old: how deep the lines lie.
 * @property {number} [weather=0] - What sun and wind have done, 0 to 1.
 * @property {number} [man=1] - Whether the jaw has a man's cooler shade.
 * @property {number} [tired=0]
 * @property {number} [marks=0] - Which of sixteen skins it is: where its moles, spots and flushes lie.
 * @property {number} [oil=0.25] - How it shines, from a dry skin (0) to a greasy one (1).
 * @property {boolean} [slit=false] - A pupil like a cat's.
 * @property {number[]} [teeth] - The teeth's colour.
 * @property {boolean} [filed=false]
 * @property {number} [earHollow=1] - How dark the opening of the ear is.
 * @property {number} [noseHollow=0] - How much of the sun is kept out of the nostrils, 0 to 1: at 0 a high sun lights them red from within, as thin bright skin has it.
 * @property {number} [earSize=1]
 * @property {number} [earFlare=0]
 * @property {number} [earLobe=0]
 * @property {number} [earPoint=0] - How far its rim runs up to a point behind, 0 to 1.
 * @property {boolean} [ears=true] - Left out under a helmet or a hood.
 * @property {function(number, number, number): number} [roots] - How thick hair stands at a place of the sculpted head, 0 to 1.
 * @property {boolean} [fineRoots=false] - Whether the skin is divided finer where hair thins out, so that its shade ends in no steps there.
 * @property {number[]} [hair] - The colour of that hair.
 * @property {number} [underHair=1] - How light the skin is under the thickest of it: near 0 no scalp shows between dark locks.
 * @property {number} [eyeWhites=1] - How bright the whites of the eyes are, of the common ones'.
 * @property {function(number, number, number): number} [brows] - How much of their brows' colour the skin has at a place, 0 to 1.
 * @property {number[]} [browColour]
 * @property {{ colour: number[], at: function(number, number, number): number }} [paint] - What is drawn on the face, and how
 *   strongly at a place (across from the middle, up, forward).
 * @property {number[][]} [scars] - Old cuts, healed pale: from x, y to x, y, and how wide.
 * @property {boolean} [raw] - They are fresh, and open.
 * @property {boolean} [inked=false] - Whether paint and scars are in the colours of the points, for a skin whose material draws no image over them.
 * @property {boolean} [balls=true] - Whether the balls of the eyes are in it; without them another's eye may be set there.
 * @property {number[]} [size=[1, 1, 1]] - The whole head's breadth, height and depth.
 */
/**
 * Builds a person's near head.
 * @param {PersonLook} look
 * @param {function(number[], number[]): number[]} set - Sets a point given in the head's millimetres in the figure.
 * @param {FleshMesh} [flesh] - What it is written into: any other with the same `add`, `triangle` and `count` does (head-paint.js).
 * @returns {{ flesh: FleshMesh, eye: number[], ball: number, shut: number, warp: Function, skin: Float64Array }} The mesh; where
 *   the left eye's ball turns and its size, how far the lids turn to shut; the person's warp, and every point of their skin
 *   (millimetres), in the order of the sculpted head's own points.
 */
function buildPersonHead(look, set, flesh = new FleshMesh(9000)) {
  const mesh = look.fineRoots && look.roots ? finerAlong(headMesh(), look.roots) : headMesh(),
    form = headWarp(look.traits, look.chance ?? null),
    warp = (p, out) => form(p, out),
    person = complexion(look.inked ? look : { ...look, paint: null, scars: null }),
    lines = clamp(look.age ?? 0, 0, 1) * 0.9,
    points = mesh.at.length / 3,
    skin = new Float64Array(mesh.at.length),
    colour = [0, 0, 0],
    bones = [],
    p = [0, 0, 0];
  for (let i = 0; i < points; i++) {
    p[0] = mesh.at[i * 3];
    p[1] = mesh.at[i * 3 + 1];
    p[2] = mesh.at[i * 3 + 2];
    warp(p, _q);
    skin.set(_q, i * 3);
  }
  const normal = outward(skin, mesh.index);
  // a point is set in the figure whole: its place in the head's millimetres in, its place in figure units out
  // (its hollow carries what is the person's alone above its 256 steps: which marks their skin has, and how it shines)
  const own = ownSkin(look),
    add = (at, n, c, u, v, a, b, tag, on) => flesh.add(set(at, _s), n, c, u, v, a + own, b, tag, on);
  for (let i = 0; i < points; i++) {
    const [x, y, z] = [mesh.at[i * 3], mesh.at[i * 3 + 1], mesh.at[i * 3 + 2]],
      kind = mesh.ring[i],
      low = kind === RING.lowerSeam ? 1 : kind === RING.upperSeam ? (Math.abs(x) > MOUTH - 0.1 ? 0.5 : 0) : null,
      root = look.roots?.(x, y, z) ?? 0;
    const red = skinColour(x, y, z, person, colour);
    // the roots of the lashes draw a dark line along the upper lid, which holds an eye together from farther off, where no lash is seen
    if (kind === RING.upperLid) for (let k = 0; k < 3; k++) colour[k] *= LASHED[k];
    else if (kind === RING.lowerLid) for (let k = 0; k < 3; k++) colour[k] *= [0.92, 0.72, 0.7][k];
    const browed = look.brows?.(x, y, z) ?? 0;
    if (browed > 0) for (let k = 0; k < 3; k++) colour[k] = lerp(colour[k], look.browColour[k], browed);
    // between the locks one sees more hair, in their shade; and pale hair colours a dark skin only where it stands thick, or its line would
    // be a grey smear on the brow
    const pale = look.hair && look.hair[1] > colour[1] ? sstep(1.5, 5, look.hair[1] / Math.max(colour[1], 1e-3)) : 0,
      rooted = sstep(lerp(0.12, 0.5, pale), lerp(0.75, 0.95, pale), root);
    if (rooted > 0 && look.hair) {
      // all three parts of the colour by one share: each by its own would leave the skin under grey hair green
      const share = (brightness(look.hair) < brightness(colour) ? 0.93 : lerp(0.7, 0.85, pale)) * rooted;
      // where it stands thickest no light comes down to the skin at all
      const deep = lerp(1, look.underHair ?? 1, sstep(0.55, 0.9, root) * (1 - pale));
      for (let k = 0; k < 3; k++) colour[k] = lerp(colour[k], look.hair[k] * lerp(0.6, 0.44, pale), share) * deep;
    }
    skinBones(x, y, z, low, bones);
    if (kind === RING.lowerLid) dropLid(bones);
    add(
      skin.subarray(i * 3, i * 3 + 3),
      normal.subarray(i * 3, i * 3 + 3),
      colour,
      Math.atan2(Math.abs(x), z) * ROUND, // each half of the face its own way round, so that nothing breaks at the back
      y,
      mesh.hollow[i] * BYTE * (low === null ? 1 - 0.45 * between(x, y, z) : 0.45),
      red > 0.5 ? -red * BYTE : root * BYTE,
      FLESH.skin + lines,
      bones,
    );
  }
  for (let i = 0; i < mesh.index.length; i += 3) flesh.triangle(mesh.index[i], mesh.index[i + 1], mesh.index[i + 2]);
  const eye = warp(EYE.at, [0, 0, 0]),
    ball = ballOf(warp);
  for (const side of [1, -1]) {
    eyelids(add, flesh, side, { mesh, warp, person, ball });
    if (look.balls !== false) eyeball(add, flesh, side, { warp, person, ball });
    if (look.ears !== false) earOf(add, flesh, side, { warp, person, lines });
    nostril(add, flesh, side, { mesh, warp, person });
  }
  mouth(add, flesh, { mesh, warp, person });
  return { flesh, marks: look.inked ? null : faceMarks(look), eye, ball, shut: SHUT, warp, skin, mesh, lidShare };
}
/**
 * How large the ball of an eye is in a face: as the opening of its lids is drawn wider or narrower.
 *
 * @param {Function} warp The person's own shape of face.
 * @returns {number} Its radius, millimetres.
 */
function ballOf(warp) {
  const eye = warp(EYE.at, [0, 0, 0]),
    size = [0, 1, 2].map(k => {
      const q = [...EYE.at];
      q[k] += EYE.lid;
      return Math.hypot(...warp(q, [0, 0, 0]).map((v, j) => v - eye[j])) / EYE.lid;
    });
  return EYE.ball * Math.min(...size);
}

const brightness = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const LASHED = [0.4, 0.3, 0.28],
  _q = [0, 0, 0],
  _s = [0, 0, 0];
/**
 * What the third number of every point of a person's flesh carries above its 256 steps of light: which marks their skin has, and how
 * it shines.
 *
 * @param {object} look The person's look.
 * @returns {number} The number.
 */
function ownSkin(look) {
  return 256 * (Math.floor((look.marks ?? 0) % MARKS) + MARKS * Math.round(clamp(look.oil ?? 0.25, 0, 1) * 7));
}
// A lower lid keeps still while the upper one comes down: whatever of the lids' bone it was given goes to the head's.
function dropLid(bones) {
  for (let i = 0; i < bones.length; i += 2) if (bones[i] === HEAD_BONES.lid) bones[i] = HEAD;
}

// How close a point of the lips lies to the line where they meet, where little light comes in.
const between = (x, y, z) =>
  z > 78 && Math.abs(x) < MOUTH && y < -60 && y > -80 ? Math.exp(-(((y - along(SEAM, Math.abs(x))) / 1.3) ** 2)) : 0;

function earOf(add, flesh, side, { warp, person, lines }) {
  const { at, index, back } = earForm(),
    hollow = person.earHollow ?? 1,
    count = at.length / 3,
    placed = new Float64Array(at.length),
    own = { size: person.earSize ?? 1, flare: person.earFlare ?? 0, lobe: person.earLobe ?? 0, point: person.earPoint ?? 0, x: sideOfHead },
    first = flesh.count,
    corners = side > 0 ? index : index.map((v, i) => index[i % 3 === 0 ? i : i % 3 === 1 ? i + 1 : i - 1]);
  for (let i = 0; i < count; i++) {
    placeEar(at[i * 3], at[i * 3 + 1], at[i * 3 + 2], own, _q);
    placed.set(warp(mirrored(_q, side), _s), i * 3);
  }
  const n = outward(placed, corners);
  for (let i = 0; i < count; i++) {
    const [across, up, ahead] = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]],
      deep = i < back ? sstep(2, -10, ahead) : 0.25 * sstep(back, count, i),
      hole = i < back ? Math.exp(-(((across - 4) / (6.5 - 2.5 * hollow)) ** 2) - ((up + 4) / (10 - 5 * hollow)) ** 2) : 0,
      thin = sstep(18, 32, across) + sstep(-16, -28, up),
      c = person.skin.map((v, k) => v * (1 + person.warmth * (0.35 + 0.45 * thin) * [0.05, -0.3, -0.32][k]) * (1 - 0.6 * hollow * hole));
    add(
      placed.subarray(i * 3, i * 3 + 3),
      n.subarray(i * 3, i * 3 + 3),
      c,
      side * (120 + across),
      up,
      BYTE * (1 - 0.62 * deep) * (1 - 0.6 * hollow * hole),
      0,
      lines * 0.3,
      [HEAD, 1],
    );
  }
  for (let i = 0; i < corners.length; i += 3) flesh.triangle(first + corners[i], first + corners[i + 1], first + corners[i + 2]);
}

const SHUT_IN = [0.35, 0.75, 0.94, 0.98, 1]; // how much of the light from without does not come in to each ring of a nostril, from its rim inward
function nostril(add, flesh, side, { mesh, warp, person }) {
  const loop = mesh.loops.nostril.map(i => [mesh.at[i * 3], mesh.at[i * 3 + 1], mesh.at[i * 3 + 2]]),
    rows = nostrilForm([...loop, loop[0]]).map(r => r.map(p => mirrored(p, side)));
  addSheet(flesh, side > 0 ? rows : rows.map(r => r.slice().reverse()), warp, (at, n, r) =>
    add(
      at,
      n,
      person.skin.map((v, k) => v * [0.7, 0.42, 0.38][k] * (1 - (person.noseHollow ?? 0) * SHUT_IN[r])),
      0,
      0,
      [120, 60, 24, 8, 3][r],
      0,
      r > 1 ? FLESH.wet : FLESH.skin,
      [HEAD, 1],
    ),
  );
}

const TOOTH = [0.68, 0.6, 0.47],
  GUM = [0.5, 0.2, 0.18],
  INSIDE = [0.36, 0.1, 0.09];
function mouth(add, flesh, { mesh, warp, person }) {
  const { upperSeam } = mesh.loops,
    left = upperSeam.map(i => [mesh.at[i * 3], mesh.at[i * 3 + 1], mesh.at[i * 3 + 2]]),
    seam = [
      ...left
        .slice(1)
        .reverse()
        .map(p => [-p[0], p[1], p[2]]),
      ...left,
    ],
    follow = jaw => (jaw > 0.99 ? [HEAD_BONES.jaw, 1] : jaw < 0.01 ? [HEAD, 1] : [HEAD_BONES.jaw, jaw, HEAD, 1]),
    hollow = hollowForm(seam),
    corner = seam.length - 1;
  addSheet(
    flesh,
    hollow.map(h => h.row),
    warp,
    (at, n, row, column) => {
      const inside = Math.min(1, Math.min(row, hollow.length - 1 - row) / 2),
        ends = column === 0 || column === corner;
      add(
        at,
        n,
        person.lips.map((v, k) => lerp(v, INSIDE[k], inside)),
        0,
        0,
        [235, 190, 90, 40, 20, 8, 20, 40, 90, 190, 235][row],
        0,
        FLESH.wet,
        follow(ends ? 0.5 : hollow[row].jaw),
      );
    },
  );
  if (person.traits.jawless) return;
  const tooth = person.teeth ?? TOOTH;
  for (const { rows, jaw } of teethForm(person.filed))
    addSheet(flesh, rows, warp, (at, n, row, column) => {
      const deep = sstep(6, 30, Math.abs(at[0]));
      void column;
      add(
        at,
        n,
        tooth.map((v, k) => v * lerp(1, [0.92, 0.8, 0.62][k], row / 3)),
        0,
        0,
        lerp(200, 70, deep),
        0,
        FLESH.tooth,
        follow(jaw),
      );
    });
  for (const { rows, jaw } of [...gumsForm(), tongueForm()])
    addSheet(flesh, rows, warp, (at, n) => add(at, n, GUM, 0, 0, lerp(150, 50, sstep(8, 30, Math.abs(at[0]))), 0, FLESH.wet, follow(jaw)));
}

export { JAW_HINGE, ballOf, buildPersonHead, jawShare, ownSkin, sideOfHead };
