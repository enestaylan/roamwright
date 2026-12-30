/**
 * How far a world is while it is made: its steps in their words on the loading bar, the bar as full as the time they really take and never at a
 * stand while one of them runs, and how long each took. A device that is slower than thought is seen to be so by its first steps. The times are kept in the browser, so that the next visit's bar goes by those of this device.
 *
 * ```js
 * const progress = createWorldProgress({ steps: ['land', 'build', 'settling'], words: { land: 'Laying the land', build: 'Building the place' } });
 * progress.show({ show: (step, steps, text, { full, until }) => console.log(`${step} of ${steps}, ${text}: ${full} to ${until}`) });
 * progress.tell();
 * ```
 *
 * @level part
 * @need a loading bar that moves with the time a world really takes
 * @module
 */

// Milliseconds a step takes in a world of middle size, until a visit has told better.
const USUAL = Object.freeze({
  ...{ land: 1200, houses: 200, machines: 200, trees: 100, sky: 100, people: 100, page: 200, build: 1200, waiting: 2500 },
  ...{ picture: 400, first: 200, settling: 4000 },
});
const LONGEST_WAIT = 20000, // milliseconds a title waits while nothing more of the first view comes to stand
  SLOWEST = 20, // how many times slower than thought a device is taken to be
  NEARLY = 0.96; // how much of what is left of a step the bar goes on through before the next is told

const breath = () => new Promise(done => setTimeout(done)); // the page draws and hears between two steps

/**
 * @param {object} options
 * @param {string[]} options.steps The steps in their order, by the names of `WORLD_WORDS`; `settling`, the last, is what goes on frame by frame.
 * @param {Record<string, string>} options.words What is said of each.
 * @param {string} [options.id='world'] Under which the times are kept.
 * @param {{ localStorage?: Storage }} [options.storage=globalThis]
 * @param {() => number} [options.now] Milliseconds.
 * @returns {object} `show(bar)`: where it is told, as `createLoadingBar` makes one; `begin(step)`, a promise; `tell(text)`: other words for the step
 *   it is at; `clock(step)`: the time goes to that one from here; `everyOne(parts)`: waits for them all, by name; `raised(parts)`: how much stands of what the
 *   world goes on raising, by the words for each, 0 to 1 or `{ all, inSight }`, true once all does; `isRaising()`: whether what is in sight is still waited for, as it is while more of it comes; `end()`: all stands, and the bar is full; `took`: the times.
 */
export function createWorldProgress({ steps, words, id = 'world', storage = globalThis, now = () => performance.now() }) {
  const took = {},
    key = `${id}:took`;
  let bar = null,
    at = 0,
    since = now(),
    timed = 'start',
    began = since, // when the first step was
    said = '',
    raising = null, // what the world still raises by its frames for its first view: its words, and how much of that stands
    raisedFrom = null, // when that began to be waited for,
    raisedLast = null, // when more of it last came,
    raisedMost = 0; // and how much was the most of it

  let usual = USUAL;
  try {
    usual = { ...USUAL, ...JSON.parse(storage.localStorage.getItem(key)) };
  } catch {
    // no storage, or nothing kept that can be read
  }
  const timeOf = step => Math.max(1, Number(usual[step]) || 0),
    all = steps.reduce((sum, step) => sum + timeOf(step), 0);
  /** How full the bar is at a step of which this part is done. */
  const fullAt = part => (steps.slice(0, at).reduce((sum, step) => sum + timeOf(step), 0) + timeOf(steps[at]) * part) / all;
  /** How many times slower than thought the steps so far were. */
  function slowness() {
    const thought = steps.slice(0, at).reduce((sum, step) => sum + timeOf(step), 0);
    return thought ? Math.min(SLOWEST, Math.max(1, (since - began) / thought)) : 1;
  }
  function tell(text = words[steps[at]], part = 0) {
    said = text;
    const left = timeOf(steps[at]) * (1 - part) * slowness(),
      within = raisedFrom === null ? left : Math.min(left, LONGEST_WAIT);
    bar?.show(at + 1, steps.length, text, { full: fullAt(part), until: fullAt(part + (1 - part) * NEARLY), within });
  }

  function clock(step) {
    const time = now();
    took[timed] = Math.round((took[timed] ?? 0) + time - since);
    [since, timed] = [time, step];
  }
  return {
    took,
    tell,
    clock,
    show(to) {
      bar = to;
      tell();
    },
    async begin(step) {
      clock(step);
      at = Math.max(0, steps.indexOf(step));
      if (!at) began = since;
      tell();
      await breath();
    },
    // `took.waits` says how long each was waited for, so that it is seen which one keeps the page
    everyOne(parts) {
      const from = now(),
        waits = (took.waits = {}),
        rows = Object.entries(parts);
      return Promise.all(
        rows.map(async ([part, ready]) => {
          await ready;
          waits[part] = Math.round(now() - from);
          tell(undefined, Object.keys(waits).length / (rows.length + 1));
        }),
      );
    },
    raised(parts) {
      const rows = Object.entries(parts).map(([said, part]) => {
          const { all, inSight } = typeof part === 'number' ? { all: part, inSight: part } : part;
          // where all stand, those in sight do: they are counted a frame earlier, and what is all there is not told again
          return { said, all, inSight: all >= 1 ? 1 : inSight };
        }),
        next = rows.find(({ inSight }) => inSight < 1);
      raising = next ? { words: next.said, share: rows.reduce((sum, { inSight }) => sum + inSight / rows.length, 0) } : null;
      return rows.every(({ all }) => all >= 1);
    },
    isRaising() {
      if (!raising) return false;
      raisedFrom ??= now();
      if (raisedLast === null || raising.share > raisedMost) [raisedLast, raisedMost] = [now(), raising.share];
      at = steps.length - 1;
      tell(raising.words, raisedMost); // (some may walk into the view who are still to come: the bar never goes back)
      return now() - raisedLast < LONGEST_WAIT;
    },
    end() {
      took.settling = raisedFrom === null ? 0 : Math.round(now() - raisedFrom);
      bar?.show(steps.length, steps.length, said, { full: 1 });
      try {
        storage.localStorage.setItem(key, JSON.stringify(Object.fromEntries(steps.map(step => [step, took[step] ?? 0]))));
      } catch {
        // no storage: the next visit goes by the usual times
      }
    },
  };
}
