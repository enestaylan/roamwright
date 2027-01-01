/**
 * The answers to thousands of questions of yes or no that are always asked in the same order, noted down once: whether another road comes near, half metre by half metre; whether a pavement may lie there. What asks
 * goes on asking, and is told without anybody working it out. Pure arithmetic, worker-safe.
 *
 * ```js
 * const first = createNotedAnswers(),
 *   isOpen = x => x < 40 || x > 43; // (something that takes long)
 * for (let x = 0; x < 100; x++) first.ask(() => isOpen(x));
 * const text = first.text(); // '14 4 1k', for a data file
 *
 * const later = createNotedAnswers(text);
 * later.ask(() => isOpen(0)); // true, read and not worked out
 * ```
 *
 * @level matter
 * @need the answers a place worked out beforehand kept in a data file
 * @module
 */

/**
 * @param {string} [text=''] What `text` gave when the same questions were asked; without it, and past its end, each is worked out.
 * @returns {{ ask: (question: () => boolean) => boolean, text: () => string }} `ask` gives the answer to the next question; `text` writes down all that were given so far: how many alike, one run after another, the first of them yes.
 */
export function createNotedAnswers(text = '') {
  const noted = text ? text.split(' ').map(run => parseInt(run, 36)) : [],
    given = [0];
  let [at, left] = [0, noted[0] ?? 0],
    isYes = true; // what the last of `given` counts
  function read() {
    while (!left && at < noted.length) left = noted[++at] ?? 0;
    if (at >= noted.length) return null;
    left--;
    return !(at % 2);
  }
  return {
    ask(question) {
      const answer = read() ?? !!question();
      if (answer !== isYes) {
        given.push(0);
        isYes = answer;
      }
      given[given.length - 1]++;
      return answer;
    },
    text: () => given.map(run => run.toString(36)).join(' '),
  };
}
