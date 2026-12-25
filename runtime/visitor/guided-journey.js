/**
 * A journey the visitor does not see the inside of: the bar says where it goes, the view darkens, the work is done step by step, they are
 * told where they are and the dark lifts. When a step fails, the screen comes back and they are told that too.
 *
 * ```js
 * const { journey } = createGuidedJourneys({
 *   curtain: { fadeTo: async share => console.log('dark', share) },
 *   screen: { progress: (step, steps, text) => console.log(text), done() {}, say: text => console.log(text) },
 *   failed: name => console.log(`The way to ${name} is closed.`),
 * });
 * journey({ name: 'the harbour', steps: [['Travelling to the harbour', () => {}]], arrived: 'You arrive at the harbour.' });
 * ```
 *
 * @level world
 * @need a journey behind the dark, with a bar and words for each step
 * @module
 */

/**
 * @param {object} options
 * @param {{ fadeTo: (share: number) => Promise<void> }} options.curtain The dark over the view (`createCurtain`).
 * @param {{ progress: (step: number, steps: number, text: string) => void, done: () => void, say: (text: string) => void }} options.screen
 *   The loading bar, what puts it away, and what tells the visitor something in passing.
 * @param {(name: string, error: Error) => void} options.failed Tells of a journey that could not be made and gives the screen back.
 * @param {() => void} [options.setOut] Called as any journey begins: what lies over the world goes.
 * @param {{ hide: () => void }} [options.card] The card of the place or person last pressed (`createInfoCard`). It goes with the journey, once
 *   it is dark: what it says ("You are here") is said of where the visitor was. A step may show the next place's.
 * @returns {{ journey: (told: { name: string, steps: Array<[string, () => any]>, count?: number,
 *   arrived?: string | (() => string | null), lifts?: boolean, onFail?: () => void }) => Promise<boolean> }} Resolves true once the dark
 *   begins to lift. `steps` are done in turn, the first once it is dark; the bar counts `count` of them, where more follow elsewhere.
 *   `arrived` is told at the end; a function may still say that nothing need be. With `lifts: false` the last step has brought the view back
 *   itself, and the bar and the dark are left to it.
 */
export function createGuidedJourneys({ curtain, screen, failed, setOut = () => {}, card = null }) {
  async function journey({ name, steps, count = steps.length, arrived = null, lifts = true, onFail = () => {} }) {
    setOut();
    screen.progress(1, count, steps[0][0]);
    try {
      await curtain.fadeTo(1);
      card?.hide();
      for (let i = 0; i < steps.length; i++) {
        if (i) screen.progress(i + 1, count, steps[i][0]);
        await steps[i][1]();
      }
      if (!lifts) return true;
      const words = typeof arrived === 'function' ? arrived() : arrived;
      if (words) screen.say(words);
      screen.done();
      curtain.fadeTo(0);
      return true;
    } catch (error) {
      onFail();
      failed(name, error);
      return false;
    }
  }
  return { journey };
}
