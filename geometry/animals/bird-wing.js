/**
 * A bird's open wing: the arm and hand under their small feathers, thick at the leading edge, the rows of coverts over the quills, and the flight feathers one by one, each
 * on its own bone; and its tail.
 *
 * @level part
 * @module
 */

import { dim as scaled } from '../../math/numbers/color.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { mixed, unit } from '../../math/numbers/vectors.js';
import { BIRD_BONE, sideBone } from './bird-frame.js';
import { BIRD_TAG, feather, straight } from './bird-mesh.js';
import { ownOf } from './bird-plumage.js';

const UP = [0, 1, 0],
  SAG = 0.045, // how far a flight feather curves down towards its tip, a share of its length
  LIGHT = 0.75; // how much of the light behind it comes through a flight feather

const wayOf = turn => [Math.cos(turn), 0, -Math.sin(turn)];
// The bones along the arm: place i of `ARM` from the body out to the end of the hand.
function armLine(frame) {
  const { wing, r } = frame,
    { shoulder, elbow, wrist, tip, chord } = wing,
    inner = [shoulder[0] - r * 0.25, shoulder[1], shoulder[2]],
    line = [
      { p: inner, front: chord * 0.13, back: chord * 0.34, thick: chord * 0.1, bind: [BIRD_BONE.humerus, BIRD_BONE.humerus, 1] },
      {
        p: mixed(shoulder, elbow, 0.5),
        front: 0,
        back: chord * 0.3,
        thick: chord * 0.085,
        bind: [BIRD_BONE.humerus, BIRD_BONE.humerus, 1],
      },
      { p: elbow, front: 0, back: chord * 0.26, thick: chord * 0.075, bind: [BIRD_BONE.humerus, BIRD_BONE.forearm, 0.5] },
      { p: mixed(elbow, wrist, 0.5), front: 0, back: chord * 0.24, thick: chord * 0.065, bind: [BIRD_BONE.forearm, BIRD_BONE.forearm, 1] },
      { p: wrist, front: chord * 0.09, back: chord * 0.22, thick: chord * 0.05, bind: [BIRD_BONE.forearm, BIRD_BONE.hand, 0.5] },
      {
        p: mixed(wrist, tip, 0.5),
        front: chord * 0.055,
        back: chord * 0.16,
        thick: chord * 0.032,
        bind: [BIRD_BONE.hand, BIRD_BONE.hand, 1],
      },
      { p: tip, front: chord * 0.03, back: chord * 0.08, thick: chord * 0.016, bind: [BIRD_BONE.hand, BIRD_BONE.hand, 1] },
    ],
    // the fold of skin before the elbow is drawn tight from shoulder to wrist: the leading edge bows in only a little between them
    a = inner[2] + line[0].front,
    b = wrist[2] + line[4].front;
  for (let i = 1; i < 4; i++) {
    const t = (line[i].p[0] - inner[0]) / (wrist[0] - inner[0]);
    line[i].front = lerp(a, b, t) - Math.sin(t * Math.PI) * chord * 0.05 - line[i].p[2];
  }
  return line;
}

// The section of the arm: [across from the leading edge (0) to the trailing one (1), how high over the bone's line, a share of its thickness]
const SECTION = [
  [1, 0.05],
  [0.62, 0.42],
  [0.3, 0.72],
  [0.1, 0.6],
  [0, 0.1],
  [0.1, -0.28],
  [0.4, -0.3],
  [1, -0.12],
];

function drawArm(mesh, frame, plumage, side, detail) {
  const line = armLine(frame),
    every = detail > 1 ? SECTION : [SECTION[0], SECTION[2], SECTION[4], SECTION[6], SECTION[7]],
    under = plumage.lining(0.5);
  let before = null;
  for (const [i, station] of line.entries()) {
    const row = every.map(([across, high], j) => {
      const prev = every[Math.max(0, j - 1)],
        next = every[Math.min(every.length - 1, j + 1)],
        run = (next[0] - prev[0]) * (station.front + station.back),
        rise = (next[1] - prev[1]) * station.thick,
        low = j >= every.length - (detail > 1 ? 3 : 2),
        n = unit([0, -run || (low ? -1 : 1), -rise]);
      if (low) n[1] = -Math.abs(n[1]);
      return mesh.point(
        [station.p[0], station.p[1] + high * station.thick, station.p[2] + station.front - across * (station.front + station.back)],
        n,
        low ? under : plumage.covert(0, 1 - i / 6, 0.5, 0.5, 1),
        BIRD_TAG.feather,
        sideBone(side, station.bind[0]),
        sideBone(side, station.bind[1]),
        station.bind[2],
        0.12,
      );
    });
    if (before) for (let k = 0; k < row.length - 1; k++) mesh.square(before[k], before[k + 1], row[k], row[k + 1]);
    before = row;
  }
  return line;
}

const boneUnder = f => (f.kind === 'primary' ? BIRD_BONE.hand : f.kind === 'secondary' ? BIRD_BONE.forearm : BIRD_BONE.humerus);

// How far a primary stands from its neighbours over the outer half of it: as broad as it must be to lie over them, so that the hand is closed but for its fingers.
function broad(feathers, i) {
  const place = f => [f.root[0] + Math.cos(f.turn) * f.length * 0.6, f.root[2] - Math.sin(f.turn) * f.length * 0.6],
    near = [feathers[i - 1], feathers[i + 1]].filter(f => f?.kind === 'primary').map(place),
    [x, z] = place(feathers[i]);
  return Math.max(...near.map(p => Math.hypot(p[0] - x, p[1] - z)));
}

function drawQuills(mesh, frame, plumage, side, detail) {
  const { wing, kind } = frame,
    spacing = wing.lengths[1] / kind.secondaries,
    pointed = kind.hand === 'pointed',
    n = wing.feathers.length;
  wing.feathers.forEach((quill, i) => {
    const own = ownOf(i, 5),
      primary = quill.kind === 'primary',
      finger = primary && (1 - quill.at) * 9 < kind.fingers,
      half = primary ? broad(wing.feathers, i) * (finger ? 0.72 : 0.84) : Math.max(spacing * 1.05, kind.chord * 0.09),
      way = wayOf(quill.turn),
      // each lies under its neighbour towards the body
      root = [quill.root[0], quill.root[1] - kind.chord * 0.004 - (primary ? quill.at * kind.chord * 0.012 : 0), quill.root[2]];
    feather(mesh, {
      path: straight(root, way, UP, quill.length * (0.985 + 0.03 * own), finger ? -0.02 : SAG),
      half,
      rows: detail > 1 ? (primary ? 9 : 6) : 3,
      shaft: detail > 1,
      tip: primary ? (pointed ? 0.55 : 0.78) : 0.84,
      notch: finger ? 0.42 : 0,
      uneven: primary ? 0.45 + 0.2 * quill.at : 0.2,
      tilt: -0.07,
      thin: LIGHT,
      colour: (t, k) => plumage.quill(quill, t, k, own),
      bind: { bone: sideBone(side, quill.bone) },
    });
    if (detail < 2) return;
    // over its quill, a great covert and a middle one, and one beneath
    const cover = (share, wide, band, high) =>
      feather(mesh, {
        path: straight(
          [
            quill.root[0],
            quill.root[1] + high * kind.chord,
            quill.root[2] + kind.chord * (0.07 + 0.05 * (2 - band)) * Math.sin(quill.turn),
          ],
          unit([way[0], -0.02, way[2]]),
          UP,
          quill.length * share,
          0.03,
        ),
        half: half * wide,
        rows: 3,
        tip: 0.6,
        tilt: -0.08,
        thin: 0.35,
        colour: (t, k) => plumage.covert(band, primary ? 0 : i / n, ownOf(i, band), t, k),
        bind: { bone: sideBone(side, quill.bone), other: sideBone(side, boneUnder(quill)), share: 0.6 },
      });
    const short = primary ? 0.7 : 1;
    cover(0.44 * short, 1.05, 2, 0.014);
    cover(0.29 * short, 1.1, 1, 0.032);
    feather(mesh, {
      path: straight(
        [quill.root[0], quill.root[1] - 0.02 * kind.chord, quill.root[2] + kind.chord * 0.05],
        way,
        [0, -1, 0],
        quill.length * 0.4 * short,
        0.02,
      ),
      half: half * 1.05,
      rows: 2,
      shaft: false,
      tip: 0.6,
      thin: 0.35,
      colour: t => scaled(plumage.lining(ownOf(i, 9)), t > 0.8 ? 1.04 : 0.95),
      bind: { bone: sideBone(side, quill.bone), other: sideBone(side, boneUnder(quill)), share: 0.6 },
    });
  });
}

// The least coverts: rows of small feathers over the arm's upper side.
function drawLesser(mesh, frame, plumage, side, line) {
  const chord = frame.wing.chord,
    rows = 4;
  for (let row = 0; row < rows; row++) {
    const across = lerp(0.08, 0.66, row / (rows - 1));
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i],
        b = line[i + 1],
        n = Math.max(1, Math.round((b.p[0] - a.p[0]) / (chord * 0.07)));
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5 * (row % 2) + 0.25) / n,
          own = ownOf(row * 7 + i, j),
          s = { front: lerp(a.front, b.front, t), back: lerp(a.back, b.back, t), thick: lerp(a.thick, b.thick, t) },
          p = mixed(a.p, b.p, t),
          high = across < 0.3 ? lerp(0.45, 0.76, across / 0.3) : lerp(0.76, 0.4, (across - 0.3) / 0.36),
          bind = t < 0.5 ? a.bind : b.bind;
        feather(mesh, {
          path: straight(
            [p[0], p[1] + high * s.thick, p[2] + s.front - across * (s.front + s.back)],
            unit([0.12 + 0.5 * sstep(4, 6, i + t), -0.05, -1]),
            unit([0, 1, 0.12 - across * 0.3]),
            chord * (0.13 + 0.03 * own),
            0.05,
          ),
          half: chord * 0.048,
          rows: 2,
          shaft: false,
          tip: 0.4,
          tilt: -0.06,
          colour: t => plumage.covert(0, 1 - i / 6, own, t, 1),
          bind: { bone: sideBone(side, bind[0]), other: sideBone(side, bind[1]), share: bind[2] },
        });
      }
    }
  }
}

/**
 * The open wing of a side at a level of detail: 2 near, 1 middle, 0 far.
 *
 * @param {import('./bird-mesh.js').BirdMesh} mesh The bird's mesh so far; added to.
 * @param {object} frame Its measures (`birdFrame`).
 * @param {object} plumage Its colours (`plumageOf`).
 * @returns {void}
 */
export function drawOpenWing(mesh, frame, plumage, side, detail) {
  if (!detail) return drawFarWing(mesh, frame, plumage, side);
  const line = drawArm(mesh, frame, plumage, side, detail);
  drawQuills(mesh, frame, plumage, side, detail);
  if (detail > 1) drawLesser(mesh, frame, plumage, side, line);
  if (detail > 1) drawAlula(mesh, frame, plumage, side);
}

// The thumb's feathers: three stiff ones along the leading edge beyond the wrist, the longest beneath.
function drawAlula(mesh, frame, plumage, side) {
  const { wrist, tip, chord } = frame.wing;
  for (let i = 0; i < 3; i++) {
    const own = ownOf(i, 71),
      root = mixed(wrist, tip, 0.04 + 0.05 * i);
    feather(mesh, {
      path: straight(
        [root[0], root[1] + chord * (0.045 - 0.008 * i), root[2] + chord * (0.055 - 0.022 * i)],
        unit([1, -0.03, -0.12 - 0.05 * i]),
        unit([0, 1, 0.35]),
        chord * (0.3 + 0.075 * i),
        0.05,
      ),
      half: chord * 0.032,
      rows: 4,
      tip: 0.6,
      uneven: 0.35,
      thin: 0.4,
      colour: (t, k) => scaled(plumage.quill({ kind: 'primary', at: 0 }, 0.8 + 0.1 * t, k, own), 1.05),
      bind: { bone: sideBone(side, BIRD_BONE.hand) },
    });
  }
}

// Far off: one sheet from the leading edge to the tips of a few feathers, with the fingers of a broad wing apart.
function drawFarWing(mesh, frame, plumage, side) {
  const { wing, kind } = frame,
    { shoulder, elbow, wrist, tip, chord, feathers } = wing,
    skin = plumage.covert(0, 0.5, 0.5, 0.5, 1),
    point = (p, colour, bone, other = bone, share = 1) =>
      mesh.point(p, UP, colour, BIRD_TAG.feather, sideBone(side, bone), sideBone(side, other), share, 0.6),
    front = [
      point([shoulder[0] * 0.5, shoulder[1], shoulder[2] + chord * 0.14], skin, BIRD_BONE.humerus),
      point([elbow[0], elbow[1] + chord * 0.03, wrist[2] + chord * 0.02], skin, BIRD_BONE.humerus, BIRD_BONE.forearm, 0.5),
      point([wrist[0], wrist[1] + chord * 0.02, wrist[2] + chord * 0.09], skin, BIRD_BONE.forearm, BIRD_BONE.hand, 0.5),
      point([tip[0], tip[1], tip[2] + chord * 0.02], skin, BIRD_BONE.hand),
    ],
    end = (f, t, bone = f.bone) =>
      point(
        [f.root[0] + Math.cos(f.turn) * f.length * t, f.root[1] - SAG * f.length * t * t, f.root[2] - Math.sin(f.turn) * f.length * t],
        plumage.quill(f, t, 1, 0.5),
        bone,
      ),
    primaries = feathers.filter(f => f.kind === 'primary'),
    second = feathers.filter(f => f.kind === 'secondary'),
    tertial = feathers.filter(f => f.kind === 'tertial'),
    slotted = kind.fingers > 0,
    // the sheet reaches to the notch of each finger
    notch = f => (slotted && (1 - f.at) * 9 < kind.fingers ? 0.55 : 1),
    ends = [
      tertial[tertial.length - 1],
      second[second.length - 1],
      second[Math.floor(second.length * 0.4)],
      primaries[0],
      primaries[3],
      primaries[6],
      primaries[8],
      primaries[9],
    ],
    // where the coverts leave off, and where the feathers end
    bare = ends.map(f => end(f, 0.36 * notch(f))),
    rear = ends.map(f => end(f, notch(f))),
    sheet = (p, q, r) => mesh.triangle(p, q, r),
    lead = [1, 1, 2, 2, 2, 3, 3, 3]; // the leading edge's point before each
  sheet(front[0], front[1], bare[0]);
  for (let i = 1; i < ends.length; i++) {
    if (lead[i] !== lead[i - 1]) sheet(bare[i - 1], front[lead[i - 1]], front[lead[i]]);
    sheet(bare[i - 1], front[lead[i]], bare[i]);
    sheet(bare[i - 1], bare[i], rear[i - 1]);
    sheet(rear[i - 1], bare[i], rear[i]);
  }
  if (!slotted) return;
  for (const feather of primaries.slice(-Math.min(5, kind.fingers))) {
    const way = wayOf(feather.turn),
      side = [way[2], 0, -way[0]],
      halfWidth = kind.wing * 0.024,
      p = t => [feather.root[0] + way[0] * feather.length * t, feather.root[1], feather.root[2] + way[2] * feather.length * t],
      colour = plumage.quill(feather, 0.8, 1, 0.5),
      a = p(0.5);
    mesh.triangle(
      point(
        a.map((v, k) => v - side[k] * halfWidth),
        colour,
        feather.bone,
      ),
      point(p(1), colour, feather.bone),
      point(
        a.map((v, k) => v + side[k] * halfWidth),
        colour,
        feather.bone,
      ),
    );
  }
}

/**
 * The tail, its feathers one by one, the middle ones on top.
 *
 * @param {import('./bird-mesh.js').BirdMesh} mesh The bird's mesh so far; added to.
 * @param {object} frame Its measures (`birdFrame`).
 * @param {object} plumage Its colours (`plumageOf`).
 * @param {number} detail 2 near, 1 middle, 0 far.
 */
export function drawTail(mesh, frame, plumage, detail) {
  const { kind, tailFeathers } = frame,
    order = tailFeathers.map((_, i) => i).sort((a, b) => Math.abs(tailFeathers[b].out) - Math.abs(tailFeathers[a].out));
  if (!detail) {
    const onFeather = (f, t) =>
        mesh.point(
          [f.root[0] + f.out * kind.tailWide * t, f.root[1], f.root[2] - f.length * t],
          UP,
          plumage.rectrix(f.out, t, 1, 0.5),
          BIRD_TAG.feather,
          f.bone,
          f.bone,
          1,
          0.6,
        ),
      picked = [0, 3, 8, 11].map(i => [onFeather(tailFeathers[i], 0), onFeather(tailFeathers[i], 1)]);
    for (let i = 1; i < picked.length; i++) mesh.square(picked[i - 1][0], picked[i][0], picked[i - 1][1], picked[i][1]);
    return;
  }
  for (const i of order) {
    const quill = tailFeathers[i],
      own = ownOf(i, 31),
      high = (1 - Math.abs(quill.out)) * kind.tailWide * 0.1 + (quill.out > 0 ? 0.0004 : 0);
    feather(mesh, {
      path: straight(
        [quill.root[0], quill.root[1] + high, quill.root[2]],
        unit([quill.out * 0.05, 0, -1]),
        unit([quill.out * 0.3, 1, 0]),
        quill.length,
        0.03,
      ),
      half: kind.tailWide * 0.52 + kind.tail * 0.02,
      rows: detail > 1 ? 7 : 2,
      shaft: detail > 1,
      tip: 0.86,
      tilt: -quill.out * 0.06,
      thin: LIGHT,
      colour: (t, k) => plumage.rectrix(quill.out, t, k, own),
      bind: { bone: quill.bone, other: quill.bone, share: 1 },
    });
  }
}
