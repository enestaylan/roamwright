/**
 * What tells the wind how a piece of cloth moves: one number to a vertex, its tag, which says what the piece hangs from and how far off
 * (motion/weather/cloth-wind.js moves it). A tag of 0 is a thing that does not move.
 *
 * ```js
 * const tag = clothTag(CLOTH_HOLD.flown, 0.8); // a corner of a flag 0.8 m from its pole
 * ```
 *
 * @level matter
 * @need a flag, a curtain or a tent's cloth of my own that the wind moves
 * @module
 */

/** How far apart two kinds of tag lie: the metres of hold told in one. */
export const CLOTH_BAND = 32;
/** The tag's finest step to a metre: a centimetre, and sixteen shares of slack inside it. */
export const CLOTH_STEPS = 1600;
/** The centimetres a sail's give is told in, and the ways round the compass it may belly: together one kind's steps. */
export const SAIL_CENTIMETRES = 400,
  SAIL_WAYS = (CLOTH_BAND * CLOTH_STEPS) / SAIL_CENTIMETRES;
/**
 * How a cloth is held: `hung` below a line, `flown` from a pole (its two faces apart), `stretched` between its edges, a `sail` set to
 * the wind (its tag is {@link sailTag}'s).
 */
export const CLOTH_HOLD = Object.freeze({ hung: 1, flown: 2, flownBack: 3, stretched: 4, sail: 5 });
/**
 * A cloth vertex's tag.
 * @param {number} kind - One of {@link CLOTH_HOLD}.
 * @param {number} hold - Metres from what holds it: below the line, out from the pole, or, for a stretched cloth, how far it
 *   may give there (0 at a held edge).
 * @param {number} [slack=0] - For a hung cloth, how freely the line it hangs on swings there, 0 at its ends to 1.
 * @returns {number}
 */
export function clothTag(kind, hold, slack = 0) {
  const cm = Math.min(CLOTH_BAND * 100 - 1, Math.max(0, Math.round(hold * 100)));
  return kind * CLOTH_BAND + (cm * 16 + Math.min(15, Math.max(0, Math.round(slack * 15)))) / CLOTH_STEPS;
}

/**
 * The tag of a vertex of a sail, or of a rope made fast to one, so that both move together. A sail is built full, bellied to leeward;
 * the wind it has then holds it so, or lets it fall back toward the plane of its edges and shiver.
 * @param {number} give - Metres it may fall back there: how far it bellies, 0 where a spar or a taut rope holds it.
 * @param {number} way - The level way it bellies in the mesh's own frame, radians from -z toward +x.
 * @returns {number}
 */
export function sailTag(give, way) {
  const cm = Math.min(SAIL_CENTIMETRES - 1, Math.max(0, Math.round(give * 100))),
    turn = ((Math.round((way / (Math.PI * 2)) * SAIL_WAYS) % SAIL_WAYS) + SAIL_WAYS) % SAIL_WAYS;
  return CLOTH_HOLD.sail * CLOTH_BAND + (turn * SAIL_CENTIMETRES + cm) / CLOTH_STEPS;
}
