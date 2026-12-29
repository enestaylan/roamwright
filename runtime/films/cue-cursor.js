/**
 * Plays a list of timed cues forward, each once: what a scene, a tour or a day's timetable does at its moments.
 *
 * ```js
 * const cues = new CueCursor();
 * cues.advance([[1, 'bell'], [4, 'door']], seconds, ([at, what]) => {}); // each frame: those whose second has come
 * ```
 *
 * @level matter
 * @need things that each happen once, at their second: a bell, a line, a door
 * @module
 */

/**
 * Forward playback of cues in chronological order, including ties in their authored order.
 * Each cue is an array starting with its timestamp in seconds. The caller owns the cue list
 * and the clock. Use a separate cursor per playback and reset it before replay or a new list.
 */
export class CueCursor {
  /** Index of the next cue, also available to handlers that look ahead during dispatch. */
  nextIndex = 0;

  /** Restart at the first cue. */
  reset() {
    this.nextIndex = 0;
  }

  /**
   * Deliver undelivered cues through `seconds`, advancing the cursor before each callback.
   *
   * @param {(cue: any[]) => void} dispatch Called with each cue whose time has come.
   */
  advance(cues, seconds, dispatch) {
    while (this.nextIndex < cues.length && cues[this.nextIndex][0] <= seconds) {
      dispatch(cues[this.nextIndex++]);
    }
  }
}
