/**
 * A figure's head: the sculpted skull and face in the person's own skin, weighted to the bones that work the face (jaw, lids,
 * brows, the corners of the mouth, the eyes), then the eyes themselves, brows and lashes of hair, ears, teeth and the neck
 * (figure-head-features.js).
 * @module
 */
import * as THREE from 'three';
import { clamp, lerp, sstep } from '../math/scalar.js';
import { C, TRS, plainUnitShapes } from './primitives.js';
import { CHANNELS, FACE, FACE_LIGHT, FACE_LO, FACE_OLD, FACE_ONE, faceAt, faceSculpt, withSkullDetail } from './figure-face-grids.js';
import { HEAD_BONES } from '../motion/figure-bones.js';
import { LID_LOW, LID_TOP, SEAM, headFn } from './head-shape.js';
import { browsAndLashes, ear, eyeballs, neck, oneEye, teeth } from './figure-head-features.js';
import { BEARD_EDGE, beardKind } from './figure-beard.js';
import { HAIR_EDGE, hairCut } from './figure-hair.js';

const U = plainUnitShapes();

const MM = 0.001,
  SCAR = [47, 30, 56, -42], // a scar where the look does not say where: from over the left brow down the cheek, outside the eye
  WOUND_C = [0.3, 0.024, 0.016], // torn flesh and the blood over it, as the skin's colour is given
  HEALED = [1.08, 0.7, 0.74], // a healed wound's scar, weeks old: the skin's colour reddened and shining (times the skin's own)
  HEALED_LIFT = [0.07, 0.015, 0.025], //   and lifted by this
  HALF = 118, // millimetres from the head's middle to its crown: a grid's rows are heights over this
  HAIRLINE = 0.11, // the skin below the hair's edge darkens toward it over this much of the head's height (by HAIR_EDGE.skin),
  BEARD_SKIN = 0.75; //   and the skin under a beard's edge by this much: the edge of either is soft, as fine hairs make it

// This person's own face: the head of their kind, varied by their seed, their build and age, then by what their look says of it.
// `HEADS`: the kinds of head by name (head-presets.js and the world's own): a look's `people` names one, and `<people>Woman`
// a woman's of that people where there is one.
function ownHead(HEADS, L, fem, build, age, rv) {
  const people = L.people && (HEADS[L.people + (fem ? 'Woman' : '')] ? L.people + (fem ? 'Woman' : '') : HEADS[L.people] ? L.people : ''),
    kind = L.skull ? 'skull' : L.child ? 'child' : people || (L.tusks || L.horns ? 'heavy' : fem ? 'woman' : 'man'),
    H = { ...HEADS[kind] };
  if (kind !== 'skull') {
    H.jaw = clamp(H.jaw + rv(-0.25, 0.3), 0, 1.15);
    H.chin *= rv(0.75, 1.3);
    H.chinW *= rv(0.9, 1.12);
    H.nose *= rv(0.86, 1.18);
    H.noseW *= rv(0.88, 1.16);
    H.noseL *= rv(0.94, 1.07);
    H.bridge += rv(-0.5, 0.9);
    H.brow *= rv(0.8, 1.25) + 0.2 * age;
    H.socket *= rv(0.85, 1.2);
    H.cheek *= rv(0.8, 1.3);
    H.hollow += rv(0, 0.35) + age * 0.5;
    H.lips *= rv(0.82, 1.2) * (1 - 0.18 * age);
    H.mouthW *= rv(0.94, 1.07);
    H.eye *= rv(0.9, 1.08);
    H.tilt += rv(-0.25, 0.35);
    H.eyeGap = rv(0.96, 1.04);
    H.age = age;
    H.fat = Math.max(0, build - 1.12) * (L.garb === 'fur' || L.garb === 'armor' || people ? 0.5 : 1.7);
    if (H.fat || kind === 'child') H.hollow = 0; // a child's cheeks are full
  }
  if (L.scar) H.scar = Array.isArray(L.scar) ? L.scar : SCAR;
  if (L.wound) H.wound = L.wound;
  if (L.healed) H.healed = true; // the wound has closed into a scar
  return { kind, H: { ...H, ...L.head } };
}

// Which bones a point of the face follows (millimetres from the head's middle), written into out as bone, other, weight and
// jawShare. The jaw carries the chin and the lower lip wholly and the cheeks in part; the skin about a brow or a corner of the
// mouth follows that bone, and near a corner the jaw's share is a third bone's. The far mesh has the jaw alone.
function faceBones(head, plain) {
  const { fn, human } = head,
    mouthX = fn.mouth.x / MM;
  return (x, y, z, out) => {
    const ax = Math.abs(x),
      wide = sstep(mouthX * 0.55, mouthX + 14, ax),
      jaw = sstep(SEAM + 6 * wide, SEAM - 0.15 - 26 * wide, y) * sstep(-25, 20, z);
    out.bone = jaw > 0.004 ? HEAD_BONES.jaw : HEAD_BONES.head;
    out.other = HEAD_BONES.head;
    out.weight = jaw > 0.004 ? jaw : 1;
    out.jawShare = 0;
    if (plain || !human || z < 30) return out;
    const side = x < 0 ? 0 : 1,
      dy = y - SEAM,
      // Extend mouth-corner weight softly up into the malar cheek pad so smiles and winces lift the cheeks naturally.
      atCorner = sstep(18, 48, z) * Math.exp(-((ax - mouthX) * (ax - mouthX)) / 92 - (dy * dy) / (dy > 0 ? 310 : 48)),
      line = fn.browLine(ax * MM) / MM,
      atBrow = 0.9 * Math.exp(-((y - line) * (y - line)) / 50) * sstep(4, 12, ax) * sstep(64, 52, ax);
    if (atCorner > 0.01) {
      out.bone = HEAD_BONES.corner[side];
      out.weight = Math.min(1, atCorner);
      out.jawShare = (1 - out.weight) * jaw;
    } else if (atBrow > 0.03) {
      out.bone = HEAD_BONES.brow[side];
      out.weight = atBrow;
    }
    return out;
  };
}

// How near the hair's edge each point of a face's grid lies, from 0 (well below it) to 1 (at it, or under the hair). It depends
// only on the cut and the grid, so it is worked out once for each of the two and kept.
const hairlines = new Map();
function hairlineOf(cut, grid) {
  const kept = hairlines.get(grid) || hairlines.set(grid, new Map()).get(grid);
  let near = kept.get(cut.key);
  if (near) return near;
  const { rows, angles, nr, nc } = grid;
  near = new Float64Array(nr * nc + 2);
  for (let i = 0; i < near.length; i++) {
    const up = i < nr * nc ? rows[(i / nc) | 0] / HALF : i === nr * nc ? 1 : -1,
      angle = i < nr * nc ? angles[i % nc] : 0,
      round = Math.sqrt(Math.max(0, 1 - up * up));
    near[i] = sstep(-HAIRLINE, 0, cut.inHair(Math.sin(angle) * round, up, Math.cos(angle) * round));
  }
  kept.set(cut.key, near);
  return near;
}

// Every head on a grid writes its used points in the same order. Renumber its triangles once, skipping the gaps at the back.
const skinTriangles = new WeakMap();
function trianglesOf(grid) {
  let corners = skinTriangles.get(grid);
  if (!corners) {
    const used = grid.used,
      points = new Uint16Array(used.length + 2); // the last two points close the crown and chin
    for (let i = 0, v = 0; i < points.length; i++) if (i >= used.length || used[i]) points[i] = v++;
    corners = Uint16Array.from(grid.idx, i => points[i]);
    skinTriangles.set(grid, corners);
  }
  return corners;
}

// Whether a row of the face's grid at a share t along the lids (0 the inner corner, 1 the outer) and a share m of the mouth's
// half width lies inside the opening of the lids or the seam of the lips. The seam's rows meet a little past the mouth's half
// width, two points a fifth of a millimetre apart at each corner whose triangles turn every way: they are taken in too, or each
// corner shows a dark fleck.
const EYE_ACROSS = 74.5, // half the head's width at the eyes (millimetres)
  MOUTH_CORNER = 1.08, // the seam's reach, as a share of the mouth's half width
  insideFold = (row, t, m) => (row >= LID_LOW && row <= LID_TOP && t > 0 && t < 1) || (Math.abs(row - SEAM) < 0.5 && m < MOUTH_CORNER);

// How deep in its socket's shadow a point of a fleshless face lies, 0 to 1, from where its eye would be (mm across, mm up):
// the hole wider than the eye and darkest at its middle, under a brow that overhangs it.
const SOCKET_DARK = [0.035, 0.025, 0.02],
  SOCKET_WIDE = 1.3, // the hole's half width, as a share of the eye's
  SOCKET_TALL = 1.55; // its half height, as a share of the eye's radius
function socket(ax, y, eye) {
  const across = (ax - eye.x / MM) / ((SOCKET_WIDE * (eye.outer - eye.inner)) / 2 / MM),
    up = (y - eye.y / MM) / ((SOCKET_TALL * eye.r) / MM),
    d = Math.hypot(across, up * (up > 0 ? 0.85 : 1));
  return 0.95 * sstep(1, 0.45, d);
}

// A fleshless face's sockets: a dark hollow in each where its eye was, wider than the eye and set back under the brow.
const HOLLOW = C(0x0c0806);
function sockets(fig, head) {
  const { fn, eyeP, hd } = head,
    eye = fn.eye,
    [kx, ky, kz] = [head.HM.elements[0], head.HM.elements[5], head.HM.elements[10]],
    wide = (eye.outer - eye.inner) * kx * 1.15,
    tall = eye.r * 2.3 * ky,
    deep = eye.r * 1.1 * kz;
  for (const s of [-1, 1])
    hd.add(U.sph, HOLLOW, TRS(s * eyeP[0], eyeP[1] + eye.r * 0.15 * ky, eyeP[2] + eye.r * 0.5 * kz, wide, tall, deep, s * 0.35));
}

// The skin of the face and skull, coloured and weighted point by point.
function faceSkin(fig, head, grid, mesh) {
  const { body, L, lod, skin, lipC, hair, skinD } = fig,
    { fn, human, kind, cut } = head,
    { P, N, CH } = mesh,
    { rows, nr, nc } = grid,
    count = P.length / 3,
    first = body.count / 3,
    col = new Float32Array(3),
    point = [0, 0, 0, 0, 0, 0],
    w = {},
    near = cut ? hairlineOf(cut, grid) : null;
  const stubble = L.stubble ?? (kind === 'man' && !L.beard && skin[0] > 0.15 ? fig.rv(0.05, 0.3) : 0),
    warmth = human ? clamp(skin[0] * 2.2, 0, 1) : 0,
    stubC = [(skin[0] + hair[0]) * 0.42, (skin[1] + hair[1]) * 0.42, (skin[2] + hair[2]) * 0.45],
    browC = [(hair[0] + skinD[0]) / 2, (hair[1] + skinD[1]) / 2, (hair[2] + skinD[2]) / 2],
    browK = L.skull ? 0 : lod ? 0.9 : 0.45,
    weather = L.weather ?? (L.garb === 'armor' || L.garb === 'leather' || L.garb === 'fur' ? 0.5 : 0.15), // sun and wind on the skin
    paint = fig.kit.paints[L.tattoo], // what is drawn on the face: { colour, at(ax, y, z) } (createFigureBuilder, paints)
    hollow = L.skull ? SOCKET_DARK : null, // a dried face's eyes are dark holes
    sheen = fig.sheen ? 1 : 0, // skin so dark it shows its form by the light it throws back (createFigureBuilder, skinTone)
    fresh = L.wound && !L.healed,
    scarC = fresh // a fresh wound is raw and bloody, a healed one a reddened scar
      ? WOUND_C
      : L.healed
        ? skin.map((v, k) => v * HEALED[k] + HEALED_LIFT[k])
        : [skin[0] * 1.25 + 0.05, skin[1] * 0.95 + 0.02, skin[2] * 0.95 + 0.02],
    eye = fn.eye,
    lidSpan = (eye.outer - eye.inner) / MM,
    mouthX = fn.mouth.x / MM,
    folded = !lod && human, // a face whose lips open, with their insides modelled,
    lids = folded && !fn.one, // and its lids (one eye in the brow has none of the kind)
    beard = beardKind(L),
    roots = [hair[0] * HAIR_EDGE.roots, hair[1] * HAIR_EDGE.roots, hair[2] * HAIR_EDGE.roots],
    beardC = beard?.thin ? hair.map((v, k) => lerp(v, skin[k], beard.thin)) : hair;
  body.tv = 1;
  for (let i = 0; i < count; i++) {
    if (i < nr * nc && !grid.used[i]) continue;
    const q = i * 3,
      c = i * CHANNELS,
      x = P[q] / MM,
      y = P[q + 1] / MM,
      z = P[q + 2] / MM,
      lip = CH[c],
      warm = CH[c + 2] * warmth * (1 + weather),
      mottle = 1 + 0.035 * Math.sin(x * 0.9 + y * 1.3) * Math.sin(y * 0.7 - x * 1.7 + z * 0.5) + 0.02 * Math.sin(x * 2.9 - y * 2.3),
      lit = sheen ? 1 + 0.9 * CH[c + 2] + 0.5 * Math.exp(-(x * x) / 500 - ((y - 50) * (y - 50)) / 400) + 0.35 * CH[c] : 1,
      daub = paint && z > 20 ? paint.at(Math.abs(x), y, z) : 0,
      hole = hollow && z > 20 ? socket(Math.abs(x), y, eye) : 0,
      seam = CH[c + 7],
      clot = fresh ? 0.72 + 0.22 * Math.sin(x * 1.7 + y * 0.6) * Math.sin(y * 1.3 - x * 0.8) + 0.16 * Math.sin(x * 4.1 - y * 3.3) : 1, // blood clotted dark, flesh wet and red
      st = Math.max(CH[c + 3], CH[c + 5], CH[c + 6]) * stubble,
      br = CH[c + 4] * browK,
      edge = near ? HAIR_EDGE.skin * near[i] : 0,
      bristle = beard
        ? BEARD_SKIN *
          sstep(0, BEARD_EDGE + 0.06, Math.max(beard.cheek ? CH[c + 3] : 0, beard.lip ? CH[c + 5] : 0, beard.chin ? CH[c + 6] : 0))
        : 0;
    for (let k = 0; k < 3; k++) {
      let v = lerp(skin[k], lipC[k], lip) * (k === 0 ? 1 + 0.1 * warm : k === 1 ? 1 - 0.05 * warm : 1 - 0.09 * warm);
      v += (stubC[k] - v) * st;
      v += (browC[k] - v) * br;
      v += (roots[k] - v) * edge;
      v += (beardC[k] - v) * bristle;
      v *= k === 0 ? 1 - 0.03 * weather : k === 1 ? 1 - 0.08 * weather : 1 - 0.12 * weather;
      v += (scarC[k] * clot - v) * Math.min(1, (fresh ? 1 : L.wound ? 0.85 : 0.7) * seam);
      if (daub) v += (paint.colour[k] - v) * daub;
      if (hole) v += (hollow[k] - v) * hole;
      col[k] = v * CH[c + 1] * mottle * lit;
    }
    head.bones(x, y, z, w);
    const row = i < nr * nc ? rows[(i / nc) | 0] : y,
      atLid =
        !lod && human && !fn.one && z > 30 && row >= LID_TOP - 0.4 && row < LID_TOP + 7
          ? eye.shut((Math.abs(x) - eye.inner / MM) / lidSpan) * sstep(LID_TOP + 7, LID_TOP + 3.2, row)
          : 0;
    if (atLid > 0.02) {
      // the upper lid follows the lid's bone
      w.bone = HEAD_BONES.lid;
      w.weight = atLid;
      w.jawShare = 0;
    }
    for (let k = 0; k < 3; k++) {
      point[k] = P[q + k];
      point[k + 3] = N[q + k];
    }
    if (folded && insideFold(row, (Math.abs(x) - eye.inner / MM) / lidSpan, Math.abs(x) / mouthX, lids)) {
      // Within the opening of the lids and the seam of the lips the skin turns up, down and back into the head. A light
      // behind the head (a fire, a lamp: they cast no shadow) lit those faces through it, a glowing line under each eye and
      // along the mouth: they take a normal turned out of the face, as the skin over them has.
      const out = Math.asin(clamp(x / EYE_ACROSS, -1, 1)),
        l = Math.hypot(point[3] + 2 * Math.sin(out), point[4], point[5] + 2 * Math.cos(out));
      point[3] = (point[3] + 2 * Math.sin(out)) / l;
      point[4] /= l;
      point[5] = (point[5] + 2 * Math.cos(out)) / l;
    }
    head.place(point);
    if (w.bone === HEAD_BONES.lid) head.shutLid(point, w.weight);
    // The placed points have float precision, including the normals before they are packed into bytes.
    body.raw(
      Math.fround(point[0]),
      Math.fround(point[1]),
      Math.fround(point[2]),
      Math.fround(point[3]),
      Math.fround(point[4]),
      Math.fround(point[5]),
      col[0],
      col[1],
      col[2],
      w.bone,
      w.other,
      w.weight,
    );
    if (w.jawShare > 0.004) body.third(HEAD_BONES.jaw, w.jawShare);
  }
  body.triangles(first, trianglesOf(grid));
  body.tv = 0;
}

// Builds the head of a figure into its builder and returns what the rest of the figure and its skeleton need of it.
function buildHead(fig) {
  const { L, lod, view, skin, HY, rv } = fig,
    { kind, H } = ownHead(fig.kit.heads, L, fig.fem, fig.w, fig.age, rv),
    HM = new THREE.Matrix4()
      .makeTranslation(0, HY, 0)
      .multiply(
        new THREE.Matrix4().makeScale(
          rv(0.96, 1.045) * (1 + 0.05 * (H.fat || 0)) * (H.wide || 1),
          rv(0.97, 1.04) * (H.tall || 1),
          rv(0.975, 1.035),
        ),
      )
      .multiply(new THREE.Matrix4().makeTranslation(0, -HY, 0)),
    cut = hairCut(fig),
    hidden = (L.hood && !L.hoodDown) || L.helm,
    exposed = !hidden && (L.hairStyle === 'bald' || cut?.style === 'balding' || cut?.style === 'cropped'),
    baseGrid = lod > 1 ? FACE_LIGHT : lod ? FACE_LO : H.oneEye ? FACE_ONE : fig.age > 0.45 ? FACE_OLD : FACE,
    grid = !lod && exposed ? withSkullDetail(baseGrid) : baseGrid,
    fn = headFn(H, !lod),
    mesh = faceSculpt(fn, grid),
    eye = fn.eye,
    [kx, ky, kz] = [HM.elements[0], HM.elements[5], HM.elements[10]],
    browX = 31 * MM,
    browAt = faceAt(fn, browX, fn.browLine(browX)),
    eyeP = [eye.x * kx, HY + eye.y * ky, eye.z * kz], // where the ball of an eye turns, and the lids about it
    shutFast = L.skull || H.oneEye, // no lids that open: a skull's, or sockets healed over
    lidTurn = lod || shutFast ? 0 : eye.close,
    // a point and its normal, given from the head's middle, set in the figure (the head is this person's own size)
    place = v => {
      const l = Math.hypot(v[3] / kx, v[4] / ky, v[5] / kz) || 1;
      v[0] *= kx;
      v[1] = HY + v[1] * ky;
      v[2] *= kz;
      v[3] /= kx * l;
      v[4] /= ky * l;
      v[5] /= kz * l;
      return v;
    },
    // The mesh is stored with the lids shut and the lid bone turns them open: a point modelled on the open lid,
    // following that bone by a weight, is moved to where it must be stored for the open lid to come out as modelled.
    shutLid = (v, weight) => {
      const a = 1 - weight + weight * Math.cos(lidTurn),
        b = weight * Math.sin(lidTurn),
        det = a * a + b * b,
        y = v[1] - eyeP[1],
        z = v[2] - eyeP[2],
        ny = v[4],
        nz = v[5];
      v[1] = eyeP[1] + (a * y - b * z) / det;
      v[2] = eyeP[2] + (b * y + a * z) / det;
      v[4] = (a * ny - b * nz) / det;
      v[5] = (b * ny + a * nz) / det;
      const l = Math.hypot(v[3], v[4], v[5]) || 1;
      v[3] /= l;
      v[4] /= l;
      v[5] /= l;
      return v;
    },
    head = {
      kind,
      H,
      human: kind !== 'skull', // a face that can move
      fn,
      HM,
      grid,
      mesh,
      hd: view(HEAD_BONES.head, 0, 0, 0, HM),
      jw: view(HEAD_BONES.jaw, 0, 0, 0, HM),
      lidA: shutFast ? 0 : eye.close, // the near body's, whichever is built: the far one has no lids, but sets the bones both share
      eyeP,
      place,
      shutLid,
      browP: [browAt[0] * kx, HY + browAt[1] * ky, browAt[2] * kz], // where each brow turns
      cut, // the hair's cut, which the skin below its edge darkens toward
    };
  head.bones = faceBones(head, lod);
  faceSkin(fig, head, grid, mesh);
  neck(fig);
  if (lod) {
    if (!hidden) for (const s of [-1, 1]) head.hd.add(U.sph, skin, TRS(s * 0.0765, HY - 0.008, -0.012, 0.02, 0.06, 0.034, s * 0.25));
    return head;
  }
  if (!L.skull) {
    if (fn.one) oneEye(fig, head);
    else {
      eyeballs(fig, head);
      browsAndLashes(fig, head);
    }
    teeth(fig, head);
  } else sockets(fig, head);
  if (!hidden) for (const s of [-1, 1]) ear(fig, head, s);
  return head;
}

export { buildHead };
