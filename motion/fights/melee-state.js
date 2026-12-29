/**
 * An actor's fight state (`actor.fx_`): the record every melee module writes a blow, a flinch or a fall into and the figure's
 * pose solvers read. A leaf every melee module reads, so an exchange and the coordinator that runs it do not import each other.
 *
 * ```js
 * const state = fightFx(actor);
 * ```
 *
 * @level part
 * @need to see or set what a fighter is in the middle of
 * @module
 */

/**
 * Lazily initializes and returns an actor's melee fight-state record (`actor.fx_`).
 * @param {object} actor Actor record.
 * @returns {object} Mutable fight-state object read by figure pose solvers.
 */
export function fightFx(actor) {
  return (
    actor.fx_ ||
    (actor.fx_ = {
      ra: 0,
      la: 0,
      outR: 0,
      outL: 0,
      foreR: -0.2,
      foreL: -0.2,
      lw: 0,
      wrist: 0,
      across: 0,
      cover: 0,
      nod: 0,
      turn: 0,
      tw: 0,
      lean: 0,
      sink: 0,
      shift: 0,
      lead: 0, // how far the hips are round ahead of the shoulders, and the leg the weight is on (1 the right, -1 the left)
      weight: 0,
      w: 0,
      y: 0,
      busy: false,
      die: 0,
      fl: 0,
      br: 0,
      bx: 0,
      bz: 0,
      reach: 0,
      cr: 0,
      jaw: 0,
      worry: 0,
      thrown: 0,
      down: false,
      landing: false,
      tuck: 0,
      // the body's shape is a bystander's flinch, a brace or a throw-down, taken with empty hands, not a blow struck or met
      shy: false,
    })
  );
}
