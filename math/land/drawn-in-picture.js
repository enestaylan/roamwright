/**
 * The picture of a wide land laid so that its middle has the most of the dots: near the middle a dot is two metres, at the horizon twenty. What lies on the land is drawn into it by its
 * outlines and lines in metres. Plain arrays, worker-safe.
 *
 * ```js
 * const sheet = midwardSheet({ size: 256, reach: 9000, near: 900 }),
 *   kinds = new Uint8Array(256 * 256);
 * drawArea(sheet, kinds, [[-300, 0], [400, 0], [0, 900]], 3);
 * drawLine(sheet, kinds, [[-9000, 200], [9000, -500]], 24, 255);
 * ```
 *
 * @level matter
 * @need one picture for a land many kilometres wide, sharp where one stands
 * @module
 */

/**
 * How metres and dots go over into one another; the shader's half is {@link MIDWARD_GLSL}.
 *
 * @param {object} o
 * @param {number} o.size Dots of a side.
 * @param {number} o.reach How far the picture goes from its middle, metres.
 * @param {number} [o.near=900] Metres from the middle within which the dots stay about as fine as in it.
 * @param {number[]} [o.middle=[0, 0]] `[x, z]`.
 * @returns {{ size: number, reach: number, near: number, middle: number[], metresAt: (dot: number, axis: number) => number, dotAt: (metres: number, axis: number) => number, dotSize: (metres: number, axis: number) => number }} `dotAt`
 *   may lie outside the picture; `dotSize` is how many metres a dot there is.
 */
export function midwardSheet({ size, reach, near = 900, middle = [0, 0] }) {
  const half = size / 2,
    whole = Math.log(1 + reach / near);
  return {
    ...{ size, reach, near, middle },
    metresAt(dot, axis) {
      const share = (dot + 0.5) / half - 1;
      return middle[axis] + Math.sign(share) * near * (Math.exp(Math.abs(share) * whole) - 1);
    },
    dotAt(metres, axis) {
      const off = metres - middle[axis];
      return half * (1 + (Math.sign(off) * Math.log(1 + Math.abs(off) / near)) / whole) - 0.5;
    },
    dotSize: (metres, axis) => ((near + Math.abs(metres - middle[axis])) * whole) / half,
  };
}

/** The place in that picture of a point on the ground, `0` to `1`: for a shader, which gives it `near`, `log(1 + reach / near)` and the middle. */
export const MIDWARD_GLSL = /* glsl */ `
vec2 midwardAt(vec2 ground, vec4 sheet) {
  vec2 off = ground - sheet.zw;
  return 0.5 + 0.5 * sign(off) * log(1.0 + abs(off) / sheet.x) / sheet.y;
}`;

/**
 * Fills what an outline holds with a number.
 *
 * @param {ReturnType<typeof midwardSheet>} sheet @param {Uint8Array | Float32Array} dots `size` times `size` of them, row by row from the north. @param {number[][]} points `[x, z]`, metres.
 * @param {number} value
 */
export function drawArea(sheet, dots, points, value) {
  const { size, dotAt } = sheet,
    at = points.map(([x, z]) => [dotAt(x, 0), dotAt(z, 1)]),
    from = Math.max(0, Math.ceil(Math.min(...at.map(([, v]) => v)))),
    to = Math.min(size - 1, Math.floor(Math.max(...at.map(([, v]) => v)))),
    crossed = [];
  for (let row = from; row <= to; row++) {
    crossed.length = 0;
    for (let i = 0; i < at.length; i++) {
      const [au, av] = at[i],
        [bu, bv] = at[(i + 1) % at.length];
      if (av > row === bv > row) continue;
      crossed.push(au + ((row - av) / (bv - av)) * (bu - au));
    }
    crossed.sort((a, b) => a - b);
    for (let i = 0; i + 1 < crossed.length; i += 2)
      dots.fill(value, row * size + Math.max(0, Math.ceil(crossed[i])), row * size + Math.min(size, Math.floor(crossed[i + 1]) + 1));
  }
}

/**
 * Draws a line as broad as it is, softly at its sides: where it is thinner than a dot, the dots take only its share.
 *
 * @param {ReturnType<typeof midwardSheet>} sheet @param {Uint8Array} dots What stands there is kept where it is more. @param {number[][]} line `[x, z]`, metres. @param {number} width Metres.
 * @param {number} [most=255] What a dot wholly on the line gets.
 */
export function drawLine(sheet, dots, line, width, most = 255) {
  const { size, dotAt, dotSize } = sheet;
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, az] = line[i],
      [bx, bz] = line[i + 1],
      parts = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 400)); // a long line bends in the picture
    for (let part = 0; part < parts; part++) {
      const [x0, z0, x1, z1] = [part, part + 1].flatMap(k => [ax + ((bx - ax) * k) / parts, az + ((bz - az) * k) / parts]),
        [u0, v0, u1, v1] = [dotAt(x0, 0), dotAt(z0, 1), dotAt(x1, 0), dotAt(z1, 1)],
        [du, dv] = [u1 - u0, v1 - v0],
        long = du * du + dv * dv || 1,
        // across the line, in dots: the picture is squeezed otherwise along the one axis than along the other
        slant = Math.hypot(x1 - x0, z1 - z0) || 1,
        [across, down] = [(z1 - z0) / slant / dotSize((x0 + x1) / 2, 0), (x1 - x0) / slant / dotSize((z0 + z1) / 2, 1)],
        half = (width / 2) * Math.hypot(across, down),
        share = Math.min(1, 2 * half),
        out = Math.max(half, 0.5) + 0.5;
      for (let v = Math.max(0, Math.ceil(Math.min(v0, v1) - out)); v <= Math.min(size - 1, Math.max(v0, v1) + out); v++)
        for (let u = Math.max(0, Math.ceil(Math.min(u0, u1) - out)); u <= Math.min(size - 1, Math.max(u0, u1) + out); u++) {
          const t = Math.max(0, Math.min(1, ((u - u0) * du + (v - v0) * dv) / long)),
            off = Math.hypot(u - u0 - du * t, v - v0 - dv * t),
            value = most * share * Math.max(0, Math.min(1, out - off));
          if (value > dots[v * size + u]) dots[v * size + u] = value;
        }
    }
  }
}
