/**
 * Builds what is made for the engine's figure on whatever bones the caller has, in any frame.
 * @level part
 * @module
 */

/**
 * Writes with the figure's own bones and gives the points the caller's, and leaves the builder as it was.
 *
 * @param {object} into The builder: its frame `M`, its `bone`, the tag `tv` that says what is written is made of, and `sewn`
 *   are given back after.
 * @param {object} o
 * @param {?import('three').Matrix4} o.at The frame it is written in.
 * @param {Map<number, number>} o.moves The caller's bone for each of the figure's (geometry/bodies/figure-bones.js).
 * @param {number} [o.rest] The caller's bone for any other; what `moves` has for the figure's first, if not said.
 * @param {() => void} build Writes into the builder.
 */
export function boundTo(into, { at, moves, rest = moves.get(0) }, build) {
  const { M, bone, tv, sewn } = into,
    first = into.count / 3,
    named = found => moves.get(found) ?? rest;
  into.M = at;
  into.bone = 0;
  build();
  Object.assign(into, { M, bone, tv });
  // only a cloth's material reads where its seams run, and it reads the tags
  if (!into.tg) into.sewn = sewn;
  if (!into.sk) return;
  for (let i = first; i < into.sk.length; i++) {
    into.sk[i] = named(into.sk[i]);
    if (into.sk2) into.sk2[i] = named(into.sk2[i]);
    const more = into.sk3?.get(i);
    if (more) into.sk3.set(i, [named(more[0]), more[1], named(more[2]), more[3]]);
  }
}
