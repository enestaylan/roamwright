/**
 * A bird's wing as it lies shut on the flank: a shield that follows the round of the body, the coverts over the quills, the arm's feathers over the hand's, and the long primaries
 * drawn together to the tip over the tail.
 *
 * @level part
 * @module
 */

import { lerp, sstep } from '../../math/numbers/scalar.js';
import { cross, unit } from '../../math/numbers/vectors.js';
import { BIRD_BONE, sideBone } from './bird-frame.js';
import { BIRD_TAG, feather } from './bird-mesh.js';
import { ownOf } from './bird-plumage.js';

// The shield's place: u from the bend of the wing in front (0) back to its tip (1), v from its lower edge (-1) to its upper one (1).
function shieldOf(frame, shape) {
  const { kind, r: radius, trunk, tailRoot } = frame,
    front = frame.front - trunk * 0.1,
    reach = kind.wing,
    rows = [
      [-0.02, 0.1, 0.18],
      [0.08, 0.12, 0.5],
      [0.2, 0.1, 0.66],
      [0.36, 0.12, 0.64],
      [0.52, 0.2, 0.48],
      [0.68, 0.26, 0.3],
      [0.84, 0.28, 0.17],
      [1, 0.28, 0.06],
    ],
    read = (u, c) => {
      let i = 0;
      while (i < rows.length - 2 && rows[i + 1][0] < u) i++;
      const t = Math.min(1, Math.max(0, (u - rows[i][0]) / (rows[i + 1][0] - rows[i][0])));
      return lerp(rows[i][c], rows[i + 1][c], t * t * (3 - 2 * t) * 0.4 + t * 0.6);
    };
  function point(u, v, off = 0) {
    const z = front - u * reach,
      behind = sstep(frame.rear + trunk * 0.25, frame.rear - kind.tail * 0.3, z),
      middle = lerp(read(u, 1) * radius, tailRoot[1] + radius * 0.12, behind),
      y = middle + v * read(u, 2) * radius * lerp(1, 0.8, behind),
      // its upper edge lies in on the back, or it would stand off it like a shell
      flank = shape.widthAt(z, Math.min(y, radius * lerp(0.42, 0.72, sstep(0.1, 0.95, v)))),
      // over the rump the two wings close on each other
      x = Math.max(flank * lerp(1, 0.9, Math.max(0, v)), lerp(radius * 0.5, kind.tailWide * 0.9, behind) * (1 - 0.3 * Math.max(0, v))),
      stand = radius * (0.05 + 0.09 * Math.sqrt(Math.max(0, 1 - v * v * 0.8)) - 0.05 * sstep(0.4, 1, v)) * sstep(-0.06, 0.12, u) + off;
    return [x + stand, y, z];
  }
  function normal(u, v) {
    const e = 0.015,
      a = point(Math.max(-0.08, u - e), v),
      b = point(Math.min(1, u + e), v),
      c = point(u, v - 0.06),
      d = point(u, v + 0.06);
    return unit(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - c[0], d[1] - c[1], d[2] - c[2]]));
  }
  return { point, normal };
}

// What feather shows at a place of the shield, for the smooth sheet that stands for them further off: the same rows as `drawNear` lays.
function shown(plumage, u, v) {
  if (u > 0.62) return plumage.quill({ kind: 'primary', at: lerp(0.35, 1, (u - 0.62) / 0.38) }, 0.86, 1, 0.5);
  if (u > 0.4) return plumage.quill({ kind: v > 0.25 ? 'tertial' : 'secondary', at: 0.5 }, 0.6, 1, 0.5);
  return u > 0.28
    ? plumage.covert(2, 0.5, 0.5, 0.6, 1)
    : u > 0.18
      ? plumage.covert(1, 0.5, 0.5, 0.7, 1)
      : plumage.covert(0, 0.5, 0.5, 0.6, 1);
}

function drawSheet(mesh, shield, plumage, bind, along, across) {
  let before = null;
  for (let i = 0; i <= along; i++) {
    const u = lerp(-0.02, 1, i / along),
      row = [];
    for (let j = 0; j <= across; j++) {
      const v = lerp(-1, 1, j / across),
        edge = j === 0 || j === across;
      row.push(
        mesh.point(shield.point(u, v, edge ? -0.0005 : 0), shield.normal(u, v * 0.92), shown(plumage, u, v), BIRD_TAG.feather, bind.bone),
      );
    }
    if (before) for (let j = 0; j < across; j++) mesh.square(row[j], row[j + 1], before[j], before[j + 1]);
    before = row;
  }
}

function drawNear(mesh, frame, shield, plumage, bind) {
  const { kind, r: radius } = frame,
    layer = radius * 0.007,
    lay = (u0, v0, u1, v1, high, half, rows, colour, more = {}) =>
      feather(mesh, {
        path: t => {
          const u = lerp(u0, u1, t),
            v = lerp(v0, v1, t ** 0.8);
          return { p: shield.point(u, v, layer * high + (more.lift ?? 0) * radius * t * t), n: shield.normal(u, v) };
        },
        half,
        rows,
        colour,
        bind,
        tilt: 0.05,
        tip: 0.74,
        ...more,
      });
  // the primaries, from the longest, which lies undermost, in steps to the tip
  const primaries = 7;
  for (let i = 0; i < primaries; i++) {
    const at = 1 - i / 9,
      own = ownOf(i, 41);
    lay(
      0.36,
      lerp(-0.5, 0.1, i / 6),
      1 - i * 0.062,
      lerp(-0.1, 0.5, i / 6),
      i,
      kind.wing * 0.03,
      8,
      (t, k) => plumage.quill({ kind: 'primary', at }, lerp(0.4, 1, t), k, own),
      {
        tip: 0.8,
        uneven: 0.35,
      },
    );
  }
  const secondaries = 9;
  for (let i = 0; i < secondaries; i++) {
    const s = i / (secondaries - 1),
      own = ownOf(i, 42);
    lay(0.2, lerp(-0.86, 0.16, s), lerp(0.5, 0.63, s), lerp(-0.84, 0.3, s), 8 + i, radius * 0.15, 6, (t, k) =>
      plumage.quill({ kind: 'secondary', at: s }, t, k, own),
    );
  }
  for (let i = 0; i < 4; i++) {
    const s = i / 3,
      own = ownOf(i, 43);
    lay(0.16, lerp(0.4, 0.8, s), lerp(0.7, 0.54, s), lerp(0.42, 0.86, s), 18 + i, radius * 0.17, 6, (t, k) =>
      plumage.quill({ kind: 'tertial', at: s }, t, k, own),
    );
  }
  for (const [band, u0, u1, n, half, high] of [
    [2, 0.13, 0.37, 11, 0.12, 23],
    [1, 0.07, 0.25, 11, 0.13, 28],
  ])
    for (let i = 0; i < n; i++) {
      const share = i / (n - 1),
        own = ownOf(i, 44 + band);
      lay(
        u0 + 0.02 * own,
        lerp(-0.9, 0.72, share),
        u1 + 0.03 * share + 0.015 * own,
        lerp(-0.9, 0.74, share),
        high + (i % 2),
        radius * half,
        4,
        (t, k) => plumage.covert(band, share, own, t, k),
        {
          tip: 0.55,
        },
      );
    }
  // the least coverts, and the feathers of the shoulder that lie over the wing's upper edge
  for (let row = 0; row < 5; row++)
    for (let i = 0; i < 9; i++) {
      const own = ownOf(row * 9 + i, 47),
        share = (i + 0.5 * (row % 2) + 0.2 * own) / 9,
        u = -0.01 + row * 0.034;
      lay(
        u,
        lerp(-0.92, 0.95, share),
        u + 0.095 + 0.02 * own,
        lerp(-0.92, 0.95, share),
        34 - row,
        radius * 0.12,
        2,
        t => plumage.covert(0, share, own, t, 1),
        { shaft: false, tip: 0.4 },
      );
    }
  // the feathers of the breast's side, under which the bend of the wing is tucked
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 9; i++) {
      const own = ownOf(row * 9 + i, 49),
        v = lerp(-1.05, 0.9, (i + 0.5 * (row % 2) + 0.2 * own) / 9),
        u = -0.015 - row * 0.022;
      lay(u, v, u + 0.045 + 0.035 * own, v * 0.97, 42 + row, radius * 0.13, 2, t => plumage.contour(2.14, v * 0.6, own, t), {
        shaft: false,
        tip: 0.3,
      });
    }
  for (let row = 0; row < 4; row++)
    for (let i = 0; i < 4; i++) {
      const own = ownOf(row * 4 + i, 48),
        u = 0.05 + row * 0.075,
        v = lerp(0.62, 1.12, (i + 0.5 * (row % 2)) / 4);
      lay(u, v, u + 0.18 + 0.04 * own, v - 0.05, 40 - row, radius * 0.17, 3, (t, k) => plumage.covert(0, 0.9, own, t, k), { tip: 0.5 });
    }
}

/**
 * The shut wing of a side at a level of detail: 2 near, 1 middle, 0 far.
 *
 * @param {import('./bird-mesh.js').BirdMesh} mesh The bird's mesh so far; added to.
 * @param {object} options
 * @param {object} options.frame Its measures (`birdFrame`).
 * @param {object} options.shape The outline of its body (`bodyShape`).
 * @param {object} options.plumage Its colours (`plumageOf`).
 * @param {number} options.side 1 for the right wing, -1 for the left.
 * @param {number} options.detail The level of detail.
 */
export function drawFoldedWing(mesh, { frame, shape, plumage, side, detail }) {
  const shield = shieldOf(frame, shape),
    bind = { bone: sideBone(side, BIRD_BONE.folded) };
  drawSheet(mesh, shield, plumage, bind, detail > 1 ? 18 : detail ? 9 : 4, detail > 1 ? 6 : detail ? 4 : 2);
  if (detail > 1) drawNear(mesh, frame, shield, plumage, bind);
}
