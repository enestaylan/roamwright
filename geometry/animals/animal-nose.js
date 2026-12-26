/**
 * A nose leather: the bare, wet pad at the tip of a short-muzzled beast's nose (a cat's, a fox's, a bear's), a rounded triangle
 * broadest at its top and pointed down, swelling out of the muzzle it sits on. Laid over the muzzle's surface from vertex colours and
 * one tag, so it needs no socket, and a worker can build it.
 *
 * @level part
 * @module
 */

/**
 * Lays a nose leather on a muzzle.
 * @param {import('../builder/builder.js').GB} builder The builder, which keeps tags.
 * @param {object} o In the lengths of the head it is laid on.
 * @param {number[]} o.at The middle of its foot, on the muzzle's surface.
 * @param {number[]} o.face The unit direction the muzzle's front faces.
 * @param {number[]} o.up A unit direction across it: the head's own up.
 * @param {number} o.wide Its half-width at the top.
 * @param {number} o.high Its half-height (to its point below the middle).
 * @param {number} o.depth How far it swells out of the muzzle.
 * @param {number[]} o.colour Linear [r, g, b].
 * @param {number} o.tag The tag of bare, wet skin.
 * @param {number} o.bone The bone every point follows.
 * @param {number} o.segments The points of its rim.
 */
function noseLeather(builder, { at, face, up, wide, high, depth, colour, tag, bone, segments: n }) {
  const rx = up[1] * face[2] - up[2] * face[1],
    ry = up[2] * face[0] - up[0] * face[2],
    rz = up[0] * face[1] - up[1] * face[0],
    rl = Math.hypot(rx, ry, rz) || 1,
    ux = rx / rl,
    uy = ry / rl,
    uz = rz / rl,
    REACH = 1.22; // the outline's furthest points, as a share of a circle's: the three corners of the triangle
  // the outline at the angle phi: a circle swelled towards three corners, one below and two above, so the leather is a rounded
  // triangle pointed down
  const outline = phi => 1 + 0.22 * Math.cos(3 * (phi + Math.PI / 2)),
    point = (phi, f, lift, out) => {
      const r = outline(phi) * f,
        u = wide * r * Math.cos(phi),
        v = high * r * Math.sin(phi),
        d = depth * (1 - (r / REACH) ** 2) + lift;
      out[0] = at[0] + ux * u + up[0] * v + face[0] * d;
      out[1] = at[1] + uy * u + up[1] * v + face[1] * d;
      out[2] = at[2] + uz * u + up[2] * v + face[2] * d;
      const nx = face[0] / depth + (ux * u) / (wide * wide),
        ny = face[1] / depth + (uy * u) / (wide * wide) + (up[1] * v) / (high * high),
        nz = face[2] / depth + (uz * u) / (wide * wide) + (up[2] * v) / (high * high),
        l = Math.hypot(nx, ny, nz) || 1;
      out[3] = nx / l;
      out[4] = ny / l;
      out[5] = nz / l;
      return out;
    },
    sunkStart = [0, 0, 0, 0, 0, 0],
    sunkEnd = [0, 0, 0, 0, 0, 0],
    rimStart = [0, 0, 0, 0, 0, 0],
    rimEnd = [0, 0, 0, 0, 0, 0],
    put = p => builder.raw(p[0], p[1], p[2], p[3], p[4], p[5], colour[0], colour[1], colour[2], bone, bone, 1),
    // the eye's way round (right, up) has its outward normal along `face`, so a ring wound counter-clockwise faces out
    tri = (a, b, c) => {
      put(a);
      put(b);
      put(c);
    };
  builder.tv = tag;
  for (let j = 0; j < n; j++) {
    const a = (j / n) * Math.PI * 2,
      b = ((j + 1) / n) * Math.PI * 2;
    // the rim's strip, from the ring sunk into the muzzle to the outline...
    point(a, 1.1, -depth * 0.25, sunkStart);
    point(b, 1.1, -depth * 0.25, sunkEnd);
    point(a, 1, 0, rimStart);
    point(b, 1, 0, rimEnd);
    tri(sunkStart, rimStart, rimEnd);
    tri(sunkStart, rimEnd, sunkEnd);
    // ...and the dome, a fan from its centre
    point(0, 0, 0, sunkStart);
    tri(sunkStart, rimStart, rimEnd);
  }
}

export { noseLeather };
