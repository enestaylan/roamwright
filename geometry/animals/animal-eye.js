/**
 * An eye on a face, as a figure's material draws it from vertex colours and tags: the opening of the lids as a domed almond, a dark
 * rim round a round iris, a pupil that is a slit (a cat's, a fox's) or a disc, and a small glint of the sky. It is set at a point of a
 * face and faces a direction of its own, its rim lying in the face's surface and the eyeball swelling out from it, so it needs no
 * socket cut in the head: it is laid over a smooth face. Any feline, a fox, an owl's face or a raptor's takes it.
 *
 * @level part
 * @module
 */

/**
 * An eye as `almondEye` takes it, in the lengths of the head it is laid on.
 * @typedef {object} AlmondEye
 * @property {number[]} at A point of the face: the eye's centre on its surface.
 * @property {number[]} face The unit direction the eye looks along.
 * @property {number[]} up A unit direction across it: the head's own up.
 * @property {number} [turn=0.12] How far the outer corner (towards right = up × face) is raised, in radians.
 * @property {number} wide The opening's half-width.
 * @property {number} high The opening's half-height (the upper lid is the taller).
 * @property {number} dome How far the eyeball swells out of the face at its centre.
 * @property {number} iris The iris's radius.
 * @property {number[]} rim The colour of the dark rim round the iris and of the lids' edge, linear [r, g, b].
 * @property {number[][]} irisColours The iris from its edge to its centre: two or three colours, linear [r, g, b].
 * @property {number[]} pupil The colour of the pupil.
 * @property {[number, number]} pupilSize The pupil's half-width and half-height (a slit is tall and thin).
 * @property {number} [glint=0.18] The radius of a glint, as a fraction of the iris's; 0 for none.
 * @property {number[]} [glintColour=[0.9, 0.92, 0.95]]
 * @property {number} segments The points of each ring.
 * @property {number} tag The tag of the eyeball (wet and glossy, as a figure's material reads its tags).
 * @property {number} lidTag The tag of the lids' edge (skin).
 * @property {number} bone The bone every point follows.
 */

const TAU = Math.PI * 2;

/**
 * Lays an eye on a face: nothing but vertex colours and one bone, so a worker can build it.
 * @param {import('../builder/builder.js').GB} builder The builder, which keeps tags.
 * @param {AlmondEye} options
 */
function almondEye(builder, options) {
  const { at, face, up, wide, high, dome, iris, segments: n, tag, lidTag, bone } = options,
    turn = options.turn ?? 0.12,
    glint = (options.glint ?? 0.18) * iris,
    // across the eye, up × face: the right-hand side of the eye is the outer corner of the eye on the right of a face
    rx = up[1] * face[2] - up[2] * face[1],
    ry = up[2] * face[0] - up[0] * face[2],
    rz = up[0] * face[1] - up[1] * face[0],
    rl = Math.hypot(rx, ry, rz) || 1,
    ux = rx / rl,
    uy = ry / rl,
    uz = rz / rl,
    ct = Math.cos(turn),
    st = Math.sin(turn),
    // the opening's outline at the angle phi, a fraction f of the way out: an almond, pointed at its corners, its upper lid taller
    almond = (phi, f) => {
      const c = Math.cos(phi),
        s = Math.sin(phi),
        corner = 1 - 0.25 * Math.abs(c) ** 1.6,
        u = wide * f * c * corner,
        v = high * f * s * corner * (s > 0 ? 1 : 0.8);
      return [u * ct - v * st, u * st + v * ct];
    },
    // a round iris/inner ring naturally clipped inside the almond opening so the lids cover the top and bottom without overlap
    clipped = (phi, r, maxShare = 0.95) => {
      const [au, av] = almond(phi, 0.91),
        ar = Math.hypot(au, av);
      if (ar < 1e-6) return [0, 0];
      const d = Math.min(r, ar * maxShare);
      return [(au / ar) * d, (av / ar) * d];
    },
    innerStart = [0, 0, 0, 0, 0, 0],
    innerEnd = [0, 0, 0, 0, 0, 0],
    outerStart = [0, 0, 0, 0, 0, 0],
    outerEnd = [0, 0, 0, 0, 0, 0];
  // a point of the eye, across the face by (u, v) and out of it by the dome's height there (a shallow paraboloid, so its rim
  // meets the skin at a slope and not in a wall), lifted by `lift` along the way it faces
  const place = (uv, lift, out) => {
    const [u, v] = uv,
      d = dome * (1 - (u / wide) ** 2 - (v / high) ** 2) + lift;
    out[0] = at[0] + ux * u + up[0] * v + face[0] * d;
    out[1] = at[1] + uy * u + up[1] * v + face[1] * d;
    out[2] = at[2] + uz * u + up[2] * v + face[2] * d;
    // the dome's normal, leaning away from its centre
    const nx = face[0] + (ux * (2 * dome * u)) / (wide * wide) + (up[0] * (2 * dome * v)) / (high * high),
      ny = face[1] + (uy * (2 * dome * u)) / (wide * wide) + (up[1] * (2 * dome * v)) / (high * high),
      nz = face[2] + (uz * (2 * dome * u)) / (wide * wide) + (up[2] * (2 * dome * v)) / (high * high),
      l = Math.hypot(nx, ny, nz) || 1;
    out[3] = nx / l;
    out[4] = ny / l;
    out[5] = nz / l;
    return out;
  };
  const put = (p, c) => builder.raw(p[0], p[1], p[2], p[3], p[4], p[5], c[0], c[1], c[2], bone, bone, 1),
    // a strip between two rings (each a function of the angle), wound to face out of the face
    strip = (inner, outer, innerColour, outerColour) => {
      for (let j = 0; j < n; j++) {
        const a = (j / n) * TAU,
          b = ((j + 1) / n) * TAU;
        place(inner(a), 0, innerStart);
        place(inner(b), 0, innerEnd);
        place(outer(a), 0, outerStart);
        place(outer(b), 0, outerEnd);
        put(innerStart, innerColour);
        put(outerStart, outerColour);
        put(outerEnd, outerColour);
        put(innerStart, innerColour);
        put(outerEnd, outerColour);
        put(innerEnd, innerColour);
      }
    },
    // a disc on the dome: a fan from its centre, wound counter-clockwise in (right, up) so it faces out along `face`
    disc = (edge, centre, lift, c, step = 1) => {
      for (let j = 0; j < n; j += step) {
        place(edge((j / n) * TAU), lift, outerStart);
        place(edge(((j + step) / n) * TAU), lift, innerEnd);
        place(centre, lift, innerStart);
        put(innerStart, c);
        put(outerStart, c);
        put(innerEnd, c);
      }
    };
  // the lids' edge, sunk a little into the face so its outer rim meets the skin
  builder.tv = lidTag;
  strip(
    a => almond(a, 0.91),
    a => almond(a, 1.05),
    options.rim,
    options.rim,
  );
  builder.tv = tag;
  const [edgeRed, edgeGreen, edgeBlue] = options.irisColours[0],
    [midRed, midGreen, midBlue] = options.irisColours[1] ?? options.irisColours[0],
    [centreRed, centreGreen, centreBlue] = options.irisColours[2] ?? options.irisColours[1] ?? options.irisColours[0];
  strip(
    a => clipped(a, iris, 0.95),
    a => almond(a, 0.91),
    [edgeRed, edgeGreen, edgeBlue],
    options.rim,
  );
  strip(
    a => clipped(a, iris * 0.5, 0.55),
    a => clipped(a, iris, 0.95),
    [midRed, midGreen, midBlue],
    [edgeRed, edgeGreen, edgeBlue],
  );
  disc(a => clipped(a, iris * 0.5, 0.55), [0, 0], 0, [centreRed, centreGreen, centreBlue]);
  // the pupil, a slit or a disc, lying on the iris a little proud of it; and a glint of the sky up and towards the nose
  const [pw, ph] = options.pupilSize;
  if (pw && ph) disc(a => [pw * Math.cos(a), ph * Math.sin(a)], [0, 0], dome * 0.08, options.pupil);
  if (glint > 0) {
    const [gu, gv] = [-iris * 0.36, iris * 0.34];
    disc(a => [gu + glint * Math.cos(a), gv + glint * Math.sin(a)], [gu, gv], dome * 0.16, options.glintColour ?? [0.9, 0.92, 0.95], 2);
  }
}

export { almondEye };
