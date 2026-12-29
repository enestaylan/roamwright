/**
 * The light chair of an open-air stand: a shell of pierced sheet or wire net, bent in one piece from the lip of the seat to the top of its back, on a frame of thin tube. Side by side
 * they make the scalloped rows of a theatre. Worker-safe.
 *
 * ```js
 * import { netChair } from 'roamwright/geometry/props/net-chair.js';
 *
 * const { shell, frame } = netChair({ wide: 0.5 }); // arrays for a geometry each: `position`, `normal`, `uv` in metres, `index`
 * const far = netChair({ detail: 0 }); // a few faces, for the rows across the round
 * ```
 *
 * It stands on the origin and looks towards +z.
 *
 * @level part
 * @need a chair of wire net or pierced steel, hundreds of light seats in the rows of a stand, a garden chair
 * @module
 */
import { CityFaces, SURFACE } from '../builder/city-surface.js';
import { layTube, roundLine } from '../builder/city-tube.js';
import { C } from '../builder/primitives.js';
import { roofed } from '../builder/roofed-faces.js';

/** What such a chair is that does not say; metres. */
export const NET_CHAIR = Object.freeze({
  wide: 0.5,
  high: 0.42, // of the seat
  deep: 0.44,
  back: 0.37, // from the seat to its top
  recline: 0.14, // how far the top stands behind the seat's end
  hug: 0.12, // how far its sides come forward round whoever sits in it
  tube: 0.011,
  detail: 1, // 1 near, 0 far off
  colour: 0xe0dfda, // of its painted tubes, sRGB
  sky: 1, // the share of the sky they see: less under a roof
});

// The section from the lip to the top, at a share of its length: `[z, y]`.
function sectionOf({ high, deep, back, recline }) {
  const lip = deep / 2,
    line = roundLine(
      [
        [0, high - 0.055, lip + 0.015],
        [0, high + 0.012, lip - 0.01],
        [0, high - 0.018, -lip * 0.55],
        [0, high + 0.03, -lip],
        [0, high + back, -lip - recline],
      ],
      0.09,
      0.3,
    ),
    run = [0];
  for (let i = 1; i < line.length; i++) run.push(run[i - 1] + Math.hypot(line[i][1] - line[i - 1][1], line[i][2] - line[i - 1][2]));
  const long = run.at(-1);
  return {
    long,
    at(share) {
      const far = share * long;
      let i = 1;
      while (i + 1 < line.length && far > run[i]) i++;
      const part = (far - run[i - 1]) / (run[i] - run[i - 1]);
      return [line[i - 1][2] + (line[i][2] - line[i - 1][2]) * part, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * part];
    },
  };
}

/**
 * Builds one.
 *
 * @param {Partial<typeof NET_CHAIR>} [options] Changes to {@link NET_CHAIR}.
 * @returns {{ shell: { position: Float32Array, normal: Float32Array, uv: Float32Array, index: Uint16Array }, frame: ReturnType<CityFaces['parts']> | null }} `shell` one sheet to be drawn
 *   from both sides; `frame` its tubes as faces of four corners, none far off.
 */
export function netChair(options = {}) {
  const told = { ...NET_CHAIR, ...options },
    { long, at } = sectionOf(told),
    [across, down] = told.detail > 0 ? [6, 11] : [3, 4],
    position = [],
    uv = [],
    index = [];
  // its sides come forward and up a little, most at the back; the corners of its top are round
  const place = (u, v) => {
    const side = u * 2 - 1,
      [z, y] = at(v),
      bent = side * side,
      isBack = Math.max(0, (v - 0.45) / 0.55),
      corner = Math.max(0, Math.abs(side) - 0.72) / 0.28;
    return [(side * told.wide) / 2, y + bent * 0.02 - corner * corner * 0.05 * isBack ** 6, z + bent * told.hug * (0.25 + isBack)];
  };
  for (let k = 0; k <= down; k++)
    for (let i = 0; i <= across; i++) {
      position.push(...place(i / across, k / down));
      uv.push((i / across) * told.wide, (k / down) * long);
    }
  for (let k = 0; k < down; k++)
    for (let i = 0; i < across; i++) {
      const a = k * (across + 1) + i;
      index.push(a, a + 1, a + across + 1, a + 1, a + across + 2, a + across + 1);
    }
  return {
    shell: { position: new Float32Array(position), normal: smoothNormals(position, across, down), uv: new Float32Array(uv), index: new Uint16Array(index) }, // prettier-ignore
    frame: told.detail > 0 ? frameOf(told, place) : null,
  };
}

function smoothNormals(position, across, down) {
  const normal = new Float32Array(position.length),
    point = (i, k) => {
      const n = (Math.max(0, Math.min(down, k)) * (across + 1) + Math.max(0, Math.min(across, i))) * 3;
      return [position[n], position[n + 1], position[n + 2]];
    };
  for (let k = 0; k <= down; k++)
    for (let i = 0; i <= across; i++) {
      const [a, b, c, d] = [point(i - 1, k), point(i + 1, k), point(i, k - 1), point(i, k + 1)],
        [ux, uy, uz] = b.map((value, n) => value - a[n]),
        [vx, vy, vz] = d.map((value, n) => value - c[n]),
        [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx],
        far = Math.hypot(x, y, z) || 1;
      normal.set([x / far, y / far, z / far], (k * (across + 1) + i) * 3);
    }
  return normal;
}

// A tube round the shell's sides and top, two legs down to a foot plate.
function frameOf({ tube, wide, high, deep, colour, sky }, place) {
  const faces = new CityFaces().use(SURFACE.paint, C(colour), 0.1, 7),
    around = [
      ...Array.from({ length: 9 }, (_, k) => place(0, k / 8)),
      ...Array.from({ length: 3 }, (_, i) => place((i + 1) / 4, 1)),
      ...Array.from({ length: 9 }, (_, k) => place(1, 1 - k / 8)),
    ];
  roofed(faces, sky, () => {
    layTube(faces, around, tube, { sides: 5 });
    for (const side of [-1, 1])
    layTube(faces, roundLine([[side * wide * 0.36, 0, -deep * 0.24], [side * wide * 0.36, high * 0.72, -deep * 0.06], [side * wide * 0.36, high - 0.02, deep * 0.36]], 0.08, 0.5), tube * 1.25, { sides: 5 }); // prettier-ignore
  });
  return faces.parts();
}
