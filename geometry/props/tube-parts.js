/**
 * What a seat or a table of bent steel tube is put together from: its frame, a moulded shell to sit in, an arm to write on and a coated top.
 * Each stands upright at its joint, x across and its front to +z, and gives back the joints the next part stands on.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { shellSeat, tubeFrame } from 'roamwright/geometry/props/tube-parts.js';
 *
 * const into = new GeometryBuilder(),
 *   { top } = tubeFrame(into, { stance: 'cantilever', high: 0.45, color: 0x2b2d30 });
 * shellSeat(into, { at: top.at, wide: 0.46, deep: 0.44, shell: 0xb8432f });
 * ```
 *
 * @level part
 * @need a chair, a stool or a table of bent steel tube, with a moulded shell, an arm to write on or a coated top
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { cross, unit } from '../../math/numbers/vectors.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { bentPath } from '../shapes/bent-path.js';
import { standAt, standing, within } from './craft.js';
import { writeShared } from './shared-corners.js';
import { flatPiece, roundOutline, timber } from './timber.js';
import { bentRod, turnedAt } from './turned.js';

const STEEL = 0xa9aeb2,
  RUBBER = 0x1d1e20,
  SIDES = [8, 5, 3], // faces round a tube, near, across a room and far
  BENDS = [4, 2, 1]; // pieces to a quarter turn, likewise

const STANCES = ['legs', 'sled', 'cantilever', 'star'],
  CASTOR = 0.055, // metres through a castor's wheel
  GLIDE = 0.03; // metres an arm of a star stands clear of the floor without castors

/**
 * The frame of a seat or a table, of round tube. `stance` says how it stands: on four `legs`, as a `sled` on two runners, as a `cantilever` that
 * springs from its front, or as a `star`: one column on arms, with castors or without. Joints: `top` (what lies on it), `back` (its rear edge),
 * `front`, `ring` (what lies on the rail all round), `feet` (where it meets the floor) and `posts` (the tops of its back's posts, where it was told how far they run on: `back`).
 */
export const tubeFrame = definePart(
  'tubeFrame',
  {
    wide: [0.46, 0.1, 6, 'm'],
    deep: [0.44, 0.1, 3, 'm'],
    high: [0.45, 0.1, 2, 'm'], // to the top of what lies on it
    thick: [0.02, 0, 0.2, 'm'], // of what lies on it
    tube: [0.022, 0.004, 0.2, 'm'],
    bend: [0.055, 0.005, 0.6, 'm'], // the radius of its bends
    stance: ['legs'],
    splay: [0.03, 0, 0.6, 'm'], // how much farther out the feet stand than the top
    inset: [0.03, 0, 1, 'm'], // how far in from the edge of the top the tube runs
    tall: [0, 0, 1.5, 'm'], // how far its back's posts run on over the top
    lean: [0.2, 0, 0.8, 'radians'], // of those posts
    ring: [0, 0, 1], // a rail for the feet all round, its share of the height; 0 for none
    arms: [5, 3, 8], // of a star
    reach: [0.3, 0.05, 1.2, 'm'], // of each arm, from the column out
    castors: [false], // under a star or four legs, for what is rolled about
    color: [STEEL],
    foot: [RUBBER], // the glides under it, or the castors
  },
  (into, own) => {
    const { wide, deep, high, thick, tube, bend, stance, splay, inset, tall, lean, ring, arms, reach, castors, color, foot, detail } = own;
    if (!STANCES.includes(stance)) throw new Error(`tubeFrame has no stance "${stance}". It is one of ${STANCES.join(', ')}.`);
    const under = high - thick - tube / 2,
      x = wide / 2 - inset - tube / 2,
      z = deep / 2 - inset - tube / 2,
      feet = [],
      posts = [],
      low = tube / 2,
      sole = castors ? CASTOR * 1.1 : 0.004, // how high a leg ends
      rear = tall ? under * 0.96 : under + tube * 0.4, // a leg that ends under the seat goes into the rail; one that goes on up as a post turns below it
      headY = under + tall,
      headZ = -z - Math.sin(lean) * tall,
      sides = SIDES[detail],
      steps = BENDS[detail],
      glides = [];
    within(into, 'iron', own, builder => {
      const steel = C(color),
        bent = (points, radius = bend, more = {}) =>
          bentRod(builder, bentPath(points, { radius, steps }), { thick: tube, sides, sunk: true, ...more }, steel),
        across = (y, at, half = x) => bentRod(builder, [[-half, y, at], [half, y, at]], { thick: tube, sides, across: [0, 1, 0], sunk: true }, steel); // prettier-ignore
      if (stance === 'star') {
        for (let i = 0; i < arms; i++) feet.push([Math.sin((i / arms) * TAU) * reach, 0, Math.cos((i / arms) * TAU) * reach]);
        starFoot(builder, { ...own, under }, feet, steel);
      } else {
        for (const side of [-1, 1]) {
          const post = tall ? [[side * x, headY, headZ]] : [],
            out = side * (x + splay);
          if (stance === 'legs') {
            bent([[out, sole, z + splay], [side * x, under, z], [side * x, under, -z]]); // prettier-ignore
            bent([[out, sole, -z - splay], [side * x, rear, -z], ...post]); // prettier-ignore
            feet.push([out, 0, z + splay], [out, 0, -z - splay]);
          } else if (stance === 'sled') {
            bent([[side * x, under, z], [out, low, z + splay], [out, low, -z - splay], [side * x, rear, -z], ...post]); // prettier-ignore
            feet.push([out, 0, 0]);
          } else {
            bent([[side * x, low, -z - splay], [side * x, low, z], [side * x, under, z + splay * 0.4], [side * x, under, -z], ...post]); // prettier-ignore
            feet.push([side * x, 0, 0]);
          }
          if (tall) posts.push([side * x, headY, headZ]);
        }
        if (stance === 'cantilever') across(low, -z - splay);
        across(under, z * (stance === 'legs' ? 0.86 : 0.58)); // behind the edge of a seat that rolls down
        across(under, -z * 0.94);
        if (ring) {
          const y = under * ring,
            wider = x + splay * (1 - ring),
            deeper = z + splay * (1 - ring);
          for (const s of [-1, 1]) across(y, s * deeper, wider);
          for (const s of [-1, 1])
            bentRod(builder, [[s * wider, y, -deeper], [s * wider, y, deeper]], { thick: tube, sides, sunk: true }, steel); // prettier-ignore
        }
        if (stance === 'legs' && !castors) glides.push(...feet.map(([px, , pz]) => [px, 0, pz, tube * 0.72, 0.022]));
      }
    });
    if ((stance === 'star' || (stance === 'legs' && castors)) && detail < 2)
      within(into, 'cloth', own, builder => shoes(builder, own, feet, C(foot)));
    if (detail < 2 && glides.length)
      within(into, 'cloth', own, builder => {
        for (const [px, y, pz, radius, high] of glides)
          turnedAt(builder, [px, y, pz], [[0, 0], [radius * 0.9, 0], [radius, high * 0.2], [radius * 0.92, high]], { sides: detail ? 5 : 8 }, C(foot)); // prettier-ignore
      });
    return {
      top: standAt(own, [0, high - thick, 0], wide, deep),
      back: standAt(own, [0, high - thick, -deep / 2], wide, deep),
      front: standAt(own, [0, high - thick, deep / 2], wide, deep),
      feet: feet.map(place => standAt(own, place)),
      posts: posts.map(place => standAt(own, place, tube, tube)),
      ring: ring ? standAt(own, [0, under * ring + tube / 2, 0], (x + splay * (1 - ring)) * 2, (z + splay * (1 - ring)) * 2) : undefined,
    };
  },
);

// A star's column and arms: the column in two sleeves, a plate under the seat, each arm falling a little to its end.
function starFoot(builder, { arms, tube, under, castors, detail }, feet, steel) {
  const clear = castors ? CASTOR * 1.15 : GLIDE,
    hub = tube * 1.3,
    sides = detail ? 6 : 12;
  turnedAt(builder, [0, clear, 0], [[0, 0], [hub, 0], [hub, 0.09], [hub * 0.86, 0.1], [hub * 0.86, under * 0.62 - clear], [hub * 0.6, under * 0.62 - clear], [hub * 0.6, under - clear]], { sides }, steel); // prettier-ignore
  timber(builder, [0, under, -0.1], [0, under, 0.1], { wide: 0.2, thick: 0.014, ease: detail ? 0 : 0.003, step: Infinity }, steel);
  for (let i = 0; i < arms; i++) {
    const [x, , z] = feet[i],
      long = Math.hypot(x, z);
    timber(
      builder,
      [(x / long) * hub * 0.6, clear + 0.055, (z / long) * hub * 0.6],
      [x, clear + 0.016, z],
      { wide: tube * 1.35, thick: 0.034, across: [z / long, 0, -x / long], ease: detail ? 0 : 0.006, step: Infinity, against: [] },
      steel,
    );
  }
}

// What a star or a trolley's legs stand on: twin wheels under each end, each turned its own way, or a glide.
function shoes(builder, { castors, detail }, feet, color) {
  const sides = detail ? 5 : 9,
    half = CASTOR / 2;
  for (const [i, [x, , z]] of feet.entries()) {
    if (!castors) {
      turnedAt(builder, [x, 0, z], [[0, 0], [0.02, 0], [0.022, 0.006], [0.012, GLIDE]], { sides }, color); // prettier-ignore
      continue;
    }
    const yaw = i * 2.4; // no two of them trail alike
    for (const side of [-1, 1]) {
      const axle = standing(x, half, z, yaw).multiply(new Matrix4().makeRotationZ(-Math.PI / 2)).multiply(new Matrix4().makeTranslation(0, side * 0.014 - 0.009, 0)); // prettier-ignore
      turnedAt(builder, axle, [[0, 0], [half * 0.86, 0], [half, 0.004], [half, 0.014], [half * 0.86, 0.018], [0, 0.018]], { sides }, color); // prettier-ignore
    }
    turnedAt(builder, [x, CASTOR * 0.9, z], [[0.008, 0], [0.008, CASTOR * 0.4]], { sides: 5 }, color); // prettier-ignore
  }
}

const LOUNGE = 0.42; // the share of a shell's length that is its seat

/**
 * A shell moulded in one piece, to sit in and lean on: plastic, bent plywood or sheet steel. Its front edge rolls down, its middle is hollowed and
 * its sides stand up a little; `waist` draws it in where the seat turns into the back. With `tall` 0 it is a seat alone. Joints: `seat` (what one
 * sits on), `rest` (its back's face) and `sides`, right and left, where an arm is fixed.
 */
export const shellSeat = definePart(
  'shellSeat',
  {
    wide: [null, 0.15, 1.5, 'm'],
    deep: [null, 0.15, 1.2, 'm'],
    tall: [0.38, 0, 1.4, 'm'], // its back, over the seat
    thick: [0.008, 0.002, 0.06, 'm'],
    lean: [0.2, 0, 0.9, 'radians'],
    dished: [0.022, 0, 0.15, 'm'], // how much lower its middle is than its sides
    waist: [0.06, 0, 0.6], // how much narrower it is at the turn
    corners: [0.22, 0, 0.5], // how round its corners are: their radius, a share of its breadth
    rolled: [0.03, 0, 0.15, 'm'], // how far its front edge falls
    parted: [false], // a seat and a back by themselves, with a gap between, as of plywood
    of: ['polished'],
    shell: [0x3c4a57], // one colour or a list to choose from by seed
    grip: [false], // handhold through a one-piece back
    pad: [null], // the cloth of a thin pad on it, 0xrrggbb
    bare: [false], // whether the back of a parted one has none: one sees the seat's colour alone, from behind through the gap
    stays: [0xa9adaf], // the steel that carries the back of a parted one
  },
  (into, own) => {
    const { fits, tall, thick, lean, dished, waist, corners, rolled, parted, of, shell, grip, pad, bare, stays, detail } = own,
      wide = own.wide ?? fits?.wide ?? 0.46,
      deep = own.deep ?? fits?.deep ?? 0.42,
      paint = Array.isArray(shell) ? shell[Math.floor(mulberry32(own.seed)() * shell.length)] : shell,
      sheet = shellSheet({ wide, deep, tall, lean, dished, waist, corners, rolled, thick }),
      pieces = !tall ? [[0, 1]] : parted ? [[0, LOUNGE - 0.05], [LOUNGE + 0.2, 1]] : [[0, 1]]; // prettier-ignore
    if (grip && (parted || tall < 0.2 || pad !== null))
      throw new RangeError('A carrying grip needs a one-piece unpadded back at least 20 cm tall');
    if (paint === undefined) throw new RangeError('A shell needs at least one colour');
    for (const [from, to] of pieces) {
      within(into, of, own, builder => mouldedSheet(builder, sheet, { from, to, over: 0, under: -thick, detail, grip }, C(paint)));
      if (pad !== null && detail < 2 && !(bare && from > 0))
        within(into, 'cloth', own, builder =>
          mouldedSheet(builder, sheet, { from: from + 0.04, to: to - 0.04, over: 0.016, under: 0, narrower: 0.9, detail }, C(pad)),
        );
    }
    if (parted && tall)
      within(into, 'iron', own, builder => {
        // two stays that carry the back: out from under the seat, round its rear edge and up behind the back
        for (const u of [0.3, 0.7]) {
          const under = v => {
              const [x, y, z] = sheet(u, v);
              return v < LOUNGE ? [x, y - thick - 0.006, z] : [x, y - 0.004, z - thick - 0.007];
            },
            stay = [under(LOUNGE * 0.45), ...[0.86, 1, 1.18, 1.36, 1.75].map(share => under(LOUNGE * share))];
          bentRod(builder, detail ? [stay[0], stay[2], stay[5]] : stay, { thick: 0.014, wide: 0.018, sides: detail ? 4 : 6 }, C(stays)); // prettier-ignore
        }
      });
    const turn = tall ? LOUNGE : 1,
      [, seatY, seatZ] = sheet(0.5, turn * 0.5),
      [, restY, restZ] = sheet(0.5, turn + (1 - turn) * 0.55);
    return {
      seat: standAt(own, [0, seatY, seatZ], wide * 0.9, deep * 0.9),
      rest: standAt(own, [0, restY, restZ], wide * 0.9, thick, { high: tall }),
      sides: [-1, 1].map(s => standAt(own, [(s * wide) / 2, thick, 0], undefined, deep)),
    };
  },
);

// The middle face of a shell as a place by `u`, across, and `v`, from its front edge to the top of its back.
function shellSheet({ wide, deep, tall, lean, dished, waist, corners, rolled, thick }) {
  const turn = tall ? LOUNGE : 1,
    bend = Math.min(0.09, deep * 0.25, (tall || 1) * 0.4), // the radius of the turn from seat to back
    steep = Math.PI / 2 - lean,
    flat = deep - bend * Math.tan(steep / 2),
    round = bend * steep,
    up = Math.max(0, tall - bend * Math.sin(steep)) / Math.sin(steep),
    seat = tall ? flat + round / 2 : deep, // metres along it, from its front edge to the middle of the turn
    long = tall ? seat + round / 2 + up : deep,
    radius = Math.min(corners * wide, wide / 2, long * 0.4),
    alongOf = v => (v <= turn ? (v / turn) * seat : seat + ((v - turn) / (1 - turn)) * (long - seat));
  const side = v => {
    // along the seat, round the turn, up the back: `turn` of `v` is the seat's
    let s = alongOf(v);
    if (!tall || s <= flat) {
      const edge = Math.max(0, 1 - s / (deep * 0.3));
      return [deep / 2 - s, -rolled * edge * edge];
    }
    s -= flat;
    const angle = Math.min(steep, s / bend),
      [z, y] = [deep / 2 - flat - Math.sin(angle) * bend, bend - Math.cos(angle) * bend],
      on = Math.max(0, s - round);
    return [z - on * Math.cos(steep), y + on * Math.sin(steep)];
  };
  return (u, v) => {
    const across = u * 2 - 1,
      // each corner is a quarter of a circle, from the front edge to its side and from there to its top
      s = alongOf(v),
      left = radius ? Math.max(0, 1 - Math.min(s, long - s) / radius) : 0,
      half =
        (wide / 2 - radius * (1 - Math.sqrt(Math.max(0, 1 - left * left)))) *
        (1 - waist * Math.exp(-(((v - turn) / 0.14) ** 2)) * (tall ? 1 : 0)),
      [z, y] = side(v),
      // its hollow runs out before the corners, and before the top of its back: seen along a row of seats they would stand up as horns
      up = v > turn ? Math.max(0, 1 - ((v - turn) / (1 - turn)) ** 2 * 1.25) : 1,
      raised = dished * across * across * (1 - left) ** 2 * up,
      backwards = v > turn ? 1 : 0; // the sides of a back come forward, those of a seat stand up
    return [across * half, thick + y + raised * (1 - backwards), z + raised * backwards];
  };
}

// A sheet of some thickness between two shares of its length: its two faces with the light running smoothly over them, and the edge round it.
function mouldedSheet(builder, sheet, { from, to, over, under, narrower = 1, detail, grip }, color) {
  const columns = grip ? [8, 4, 4][detail] : [8, 4, 2][detail],
    rows = Math.max(grip ? 6 : 1, Math.round([16, 8, 4][detail] * (to - from))),
    middle = columns / 2,
    slot = grip ? Math.round(rows * 0.69) : -1,
    corners = [],
    triangles = [],
    near = 0.012,
    ends = v => v - (Math.sin(v * Math.PI * 2) / (Math.PI * 2)) * 0.8, // rows lie closer at its two ends, where its corners are round
    at = (u, v) => sheet(0.5 + (u - 0.5) * narrower, from + (to - from) * ends(v)),
    facing = (u, v) => {
      const [a, b] = [at(Math.max(0, u - near), v), at(Math.min(1, u + near), v)],
        [c, d] = [at(u, Math.max(0, v - near)), at(u, Math.min(1, v + near))],
        [p, q] = [b.map((value, axis) => value - a[axis]), d.map((value, axis) => value - c[axis])];
      return unit(cross(p, q));
    };
  for (const [face, off] of [
    [1, over],
    [-1, under],
  ])
    // prettier-ignore
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= columns; i++) {
        let u = i / columns, v = j / rows;
        // Draw the six corners of the handhold to the same places on even the coarsest grid.
        if (grip && Math.abs(i - middle) <= 1 && (j === slot || j === slot + 1)) {
          u = 0.5 + (i - middle) * (j === slot ? 0.115 : 0.19);
          v = j === slot ? (i === middle ? 0.66 : 0.68) : (i === middle ? 0.75 : 0.74);
        }
        const [x, y, z] = at(u, v),
          [nx, ny, nz] = facing(u, v);
        corners.push([x + nx * off, y + ny * off, z + nz * off, nx * face, ny * face, nz * face, face > 0 ? 1 : 0.82]);
      }
  const line = columns + 1,
    second = line * (rows + 1);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      if (j === slot && (i === middle - 1 || i === middle)) continue;
      const a = j * line + i;
      triangles.push(a, a + 1, a + line + 1, a, a + line + 1, a + line);
      triangles.push(second + a, second + a + line + 1, second + a + 1, second + a, second + a + line, second + a + line + 1);
    }
  if (detail < 2) {
    // round its edge, counter-clockwise as one looks down on it
    const rim = [];
    for (let i = 0; i < columns; i++) rim.push(i);
    for (let j = 0; j < rows; j++) rim.push(j * line + columns);
    for (let i = columns; i > 0; i--) rim.push(rows * line + i);
    for (let j = rows; j > 0; j--) rim.push(j * line);
    edgeOfSheet(rim, corners, triangles, second);
  }
  if (grip) {
    const a = slot * line + middle; // the inner edge goes clockwise
    edgeOfSheet([a + 1, a, a - 1, a - 1 + line, a + line, a + 1 + line], corners, triangles, second);
  }
  writeShared(builder, corners, triangles, color);
}

function edgeOfSheet(rim, corners, triangles, second) {
  const outs = rim.map((a, k) => {
      const [p, q, r] = [corners[a], corners[rim[(k + 1) % rim.length]], corners[second + a]];
      return unit(cross([0, 1, 2].map(axis => r[axis] - p[axis]), [0, 1, 2].map(axis => q[axis] - p[axis]))); // prettier-ignore
    }),
    // the light runs on from one stretch of the edge to the next, but breaks at a true corner
    between = (k, l) => {
      const [one, two] = [outs[k], outs[(l + rim.length) % rim.length]],
        alike = one[0] * two[0] + one[1] * two[1] + one[2] * two[2];
      return alike > 0.5 ? unit([0, 1, 2].map(axis => one[axis] + two[axis])) : one;
    };
  for (const [k, a] of rim.entries()) {
    const b = rim[(k + 1) % rim.length],
      [before, after] = [between(k, k - 1), between(k, k + 1)],
      first = corners.length;
    for (const [corner, out] of [
        [a, before],
        [b, after],
        [second + b, after],
        [second + a, before],
      ])
        // prettier-ignore
        corners.push([...corners[corner].slice(0, 3), ...out, 1.08]);
    triangles.push(first, first + 3, first + 2, first, first + 2, first + 1);
  }
}

/**
 * An arm to write on, at one side of a seat: a tube up from the seat's side and forward, and a board on it, broad before the one who sits there. It
 * stands on a shell's `sides.1` (the left hand's is `sides.0`). Joint: `top`, the board.
 */
export const writingArm = definePart(
  'writingArm',
  {
    wide: [0.3, 0.1, 0.8, 'm'], // the board at its broadest
    long: [0.52, 0.2, 1.2, 'm'],
    rise: [0.24, 0.08, 0.6, 'm'], // the board over the seat
    thick: [0.014, 0.004, 0.06, 'm'],
    tube: [0.02, 0.006, 0.06, 'm'],
    tipped: [0, 0, 1.7, 'radians'], // turned up and out of the way
    side: [1, -1, 1], // 1 at the seat's +x side, -1 at the other
    of: ['polished'],
    board: [0xd8cfba],
    color: [STEEL],
  },
  (into, own) => {
    const { wide, long, rise, thick, tube, tipped, side, of, board, color, detail } = own,
      back = -0.12,
      sides = SIDES[detail],
      // from above, `[x, z]`: a narrow rest for the elbow that widens forward and inward
      outline = [[0.05, back], [0.05, back + long], [-wide * 0.55, back + long], [-wide + 0.05, back + long * 0.86], [-wide + 0.05, back + long * 0.52], [-0.05, back + long * 0.34], [-0.05, back]].map(([x, z]) => [x * side, z]); // prettier-ignore
    if (side < 0) outline.reverse();
    outline.reverse();
    within(into, 'iron', own, builder =>
      bentRod(
        builder,
        bentPath([[-side * 0.02, -0.02, back], [side * 0.03, -0.02, back], [side * 0.03, rise - tube, back + 0.02], [side * 0.03, rise - tube, back + long * 0.8]], { radius: 0.05, steps: BENDS[detail] }), // prettier-ignore
        { thick: tube, sides, across: [0, 0, 1], sunk: true },
        C(color),
      ),
    );
    const hinge = standAt(own, [side * 0.03, rise, 0]);
    hinge.at.multiply(new Matrix4().makeRotationZ(-side * tipped));
    within(
      into,
      of,
      { ...own, at: hinge.at },
      builder =>
      flatPiece(builder, outline.map(([x, z]) => [x - side * 0.03, z]), { low: 0, high: thick, ease: detail ? 0 : 0.004 }, C(board)), // prettier-ignore
    );
    return { top: standAt({ ...own, at: hinge.at }, [-side * wide * 0.3, thick, back + long * 0.68], wide * 0.8, long * 0.5) };
  },
);

/**
 * A top of coated board or sheet, its corners as round as it is told, with an edge of another colour: a table's, a bench's, a desk's. Its joint is in
 * the middle of its underside. Joints: `top`, `back` and `front` (its edges, on the upper face), and `places`, as they were told.
 */
export const sheetTop = definePart(
  'sheetTop',
  {
    wide: [null, 0.1, 12, 'm'],
    deep: [null, 0.1, 4, 'm'],
    thick: [0.025, 0.004, 0.2, 'm'],
    corner: [0.02, 0, 3, 'm'], // the radius of its corners; half its breadth or more makes it round or oval
    of: ['polished'],
    color: [0xd9d6cc],
    edge: [null], // its rim's colour; the top's, a little darker, if not said
    places: [[]], // where things stand on it, `[x, z, yaw]` from its middle, for a recipe's rows to be on
  },
  (into, own) => {
    const { fits, thick, corner, of, color, edge, places, detail } = own,
      wide = own.wide ?? fits?.wide ?? 1.2,
      deep = own.deep ?? fits?.deep ?? 0.7,
      radius = Math.min(corner, wide / 2, deep / 2),
      isRound = corner >= Math.min(wide, deep) / 2 - 1e-6,
      outline = isRound && Math.abs(wide - deep) < 0.001 ? roundOutline(wide, deep, [28, 16, 8][detail]) : softRectangle(wide, deep, detail > 1 ? 0 : radius, detail ? 2 : 4); // prettier-ignore
    within(into, of, own, builder => {
      const lip = edge === null ? 0 : Math.min(0.0015, thick * 0.1);
      flatPiece(
        builder,
        outline,
        { low: 0, high: thick, ease: detail ? 0 : Math.min(0.003, thick * 0.2), round: isRound ? 1 : 0 },
        C(color),
      );
      // the band stands a hair's breadth out, so that nothing flickers where the two meet
      if (lip) edgeBand(builder, outline, 0, thick - lip, lip, C(edge));
    });
    return {
      top: standAt(own, [0, thick, 0], wide, deep),
      places: places.map(([x, z, turn = 0]) => standAt(own, [x, thick, z], undefined, undefined, { turn })),
      back: standAt(own, [0, thick, -deep / 2], wide, deep),
      front: standAt(own, [0, thick, deep / 2], wide, deep),
    };
  },
);

/**
 * The outline of a rectangle with round corners, in the order `flatPiece` takes.
 *
 * @param {number} wide Metres along x.
 * @param {number} deep Metres along z.
 * @param {number} radius Of its corners, metres; 0 for sharp ones.
 * @param {number} [steps=4] Straight pieces to a corner.
 * @returns {number[][]} Its points, `[x, z]`, its middle at 0.
 */
export function softRectangle(wide, deep, radius, steps = 4) {
  const outline = [],
    [x, z] = [wide / 2 - radius, deep / 2 - radius];
  if (radius < 1e-4)
    return [
      [-wide / 2, deep / 2],
      [wide / 2, deep / 2],
      [wide / 2, -deep / 2],
      [-wide / 2, -deep / 2],
    ];
  for (const [cx, cz, from] of [
    [x, z, 0],
    [x, -z, 1],
    [-x, -z, 2],
    [-x, z, 3],
  ])
    // prettier-ignore
    for (let i = 0; i <= steps; i++) {
      const angle = (from + i / steps) * (Math.PI / 2);
      outline.push([cx + Math.sin(angle) * radius, cz + Math.cos(angle) * radius]);
    }
  return outline;
}

// A band round an outline, `out` metres before it.
function edgeBand(builder, outline, low, high, out, color) {
  const corners = [],
    triangles = [];
  for (const [i, [x, z]] of outline.entries()) {
    const [nextX, nextZ] = outline[(i + 1) % outline.length],
      long = Math.hypot(nextX - x, nextZ - z);
    if (long < 1e-6) continue;
    const [nx, nz] = [-(nextZ - z) / long, (nextX - x) / long],
      first = corners.length;
    for (const [px, pz] of [[x, z], [nextX, nextZ]]) for (const y of [low, high]) corners.push([px + nx * out, y, pz + nz * out, nx, 0, nz, 1]); // prettier-ignore
    triangles.push(first, first + 2, first + 3, first, first + 3, first + 1);
  }
  writeShared(builder, corners, triangles, color);
}
