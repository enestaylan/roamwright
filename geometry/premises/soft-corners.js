/**
 * Where two walls meet and stand out into a room their edge is rounded, as plaster is by hand and by the years: a narrow bead shaded as one curve, and the
 * same round the edge of a window's opening. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces();
 * faces.use(SURFACE.paint, [0.8, 0.8, 0.76], 0.2, 0);
 * layBead(faces, { at: [4, 2], looks: [[0, 1], [1, 0]], up: [0, 3] }); // of two walls that look along z and along x
 * ```
 *
 * @level part
 * @need a wall corner without a sharp edge, a worn edge of plaster
 * @module
 */

/** How far from the edge two walls begin to turn, metres. */
export const BEAD = 0.018;

const LEAST_TURN = 0.15; // as the sine between two walls: what turns less has no edge one sees

const unit = ([x, z]) => {
  const long = Math.hypot(x, z) || 1;
  return [x / long, z / long];
};

/**
 * Whether the edge between two walls stands out into the room.
 *
 * @param {number[][]} looks The way each of the two looks, into the room, `[ax, az]` and `[bx, bz]`, the one at the left first as one stands before the edge.
 * @returns {boolean}
 */
export const standsOut = ([[ax, az], [bx, bz]]) => ax * bz - az * bx < -LEAST_TURN;

// What stands before its wall is closed above, in to the edge of the wall.
function closeTop(faces, at, [[from], [to]], y, seen) {
  const start = faces.claim();
  [from, to, at, at].forEach(([x, z], i) => faces.corner(start + i, [x, y, z], [0, 1, 0], [x, z], seen));
}

/**
 * The bead along an upright edge, from where the one wall ends to where the other begins ({@link BEAD} from the edge). Both walls end there.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is of is set (`use`).
 * @param {object} o
 * @param {number[]} o.at The edge of the two walls, `[x, z]`.
 * @param {number[][]} o.looks As {@link standsOut} takes them.
 * @param {number[]} o.up Its foot and its top.
 * @param {number} [o.out=0] How far before both walls it stands, for a skirting.
 * @param {(v: number) => number[]} [o.seen] What a corner of it tells the surface at a height.
 * @param {number} [o.half] 0 or 1: only the part that belongs to the left or the right wall, where the two are not of one stuff.
 * @param {number} [o.step=Infinity] The highest piece of one, metres, for a light that is told by the corner.
 */
export function layBead(faces, { at, looks, up: [low, high], out = 0, seen = () => [0, 1], half, step = Infinity }) {
  if (high - low < 1e-4) return;
  const [left, right] = looks,
    middle = unit([left[0] + right[0], left[1] + right[1]]),
    open = left[0] * right[0] + left[1] * right[1],
    [x, z] = [0, 1].map(axis => at[axis] + ((left[axis] + right[axis]) * out) / (1 + open)), // the edge of two faces that both stand `out` before the walls
    back = BEAD + (out * Math.sqrt(Math.max(0, 1 - open))) / Math.sqrt(1 + open), // so that it ends over the ends of the walls
    ends = [
      [x + left[1] * -back, z + left[0] * back],
      [x + right[1] * back, z + right[0] * -back],
    ],
    crown = [0, 1].map(axis => 0.25 * ends[0][axis] + 0.5 * [x, z][axis] + 0.25 * ends[1][axis]), // of the curve that leaves the one wall and comes into the other
    row = [
      [ends[0], left, 0],
      [crown, middle, back],
      [ends[1], right, back * 2],
    ],
    count = Math.max(1, Math.ceil((high - low) / step));
  for (const side of half === undefined ? [0, 1] : [half])
    for (let i = 0; i < count; i++) {
      const start = faces.claim();
      [0, 1, 2, 3].forEach(corner => {
        const [[px, pz], [nx, nz], along] = row[side + (corner & 1)],
          v = low + ((high - low) * (i + (corner >> 1))) / count;
        faces.corner(start + corner, [px, v, pz], [nx, 0, nz], [along, v], seen(v));
      });
    }
  if (out) for (const side of half === undefined ? [0, 1] : [half]) closeTop(faces, at, [row[side], row[side + 1]], high, seen(high));
}

/**
 * The rounded edge round an opening in a wall, whose face ends {@link BEAD} outside the opening, and the reveal behind it {@link BEAD} within the face.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Its frame set.
 * @param {{ u0: number, u1: number, v0: number, v1: number }} hole
 * @param {number} front Metres out of the frame at which the wall's face stands.
 * @param {{ stuff: () => void, sill?: () => void }} o Each sets (`use`) what it is of: the wall, and the foot where that is of another stuff.
 */
export function layHoleBead(faces, { u0, u1, v0, v1 }, front, { stuff, sill = stuff }) {
  const rows = [
      [BEAD, 0, 0, 1],
      [BEAD / 4, BEAD / 4, 1, 1],
      [0, BEAD, 1, 0],
    ], // how far outside the opening, how far behind the face, and how much it looks in and out
    corners = [[u0, v0, -1, -1], [u1, v0, 1, -1], [u1, v1, 1, 1], [u0, v1, -1, 1]]; // prettier-ignore
  corners.forEach(([u, v, du, dv], side) => {
    const [nextU, nextV, nextDu, nextDv] = corners[(side + 1) % 4],
      [inU, inV] = [Math.sign(v - nextV), Math.sign(nextU - u)]; // from this side of it to its middle
    (side ? stuff : sill)();
    for (let row = 0; row < 2; row++) {
      const [outer, inner] = [rows[row], rows[row + 1]],
        at = ([wide, deep], [pu, pv, pdu, pdv]) => [pu + pdu * wide, pv + pdv * wide, front - deep],
        looks = ([, , into, out]) => [inU * into, inV * into, out],
        next = [nextU, nextV, nextDu, nextDv];
      faces.face(
        [at(outer, [u, v, du, dv]), at(outer, next), at(inner, [u, v, du, dv]), at(inner, next)],
        null,
        [outer, outer, inner, inner].map(looks),
      );
    }
  });
}
