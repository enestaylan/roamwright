/**
 * One count for a whole arrival. Many jobs follow each other from the choice of a place to the moment the visitor stands there: a land is
 * left, a page is loaded, the land is raised, a journey ends. Each counts its own steps from one; the visitor is told of a single row of
 * them, "4 of 9", that only ever rises, across the load of a page and also where a page was lost and loaded again.
 *
 * ```js
 * const count = createArrivalCount();
 * count.step(1, 6, 'Crossing the sea'); // { step: 1, steps: 6, share: 0.17 }: whoever begins an arrival says how many it takes
 * count.step(1, 2, 'Laying the land'); // { step: 2, steps: 6, share: 0.33 }: another job, the same count
 * count.step(2, 2, 'Raising the town'); // step 3
 * count.step(1, 2, 'Going to the quay', { isLast: true }); // step 5: the last job ends the row, whatever was left out
 * ```
 *
 * @level page
 * @need one bar and one count over all that is done until the visitor stands where they chose to go
 * @module
 */

/**
 * @param {object} [options]
 * @param {string | null} [options.key=null] The name under which the count is kept for the next page (`<keep>:arrival`, which the page's first
 *   script reads and shows: `runtime/loading/page-boot.js`). Without it each page counts for itself.
 * @param {() => Storage} [options.storage] Where it is kept.
 * @returns {{ step: (step: number, steps: number, text: string, options?: { isLast?: boolean, full?: number }) => { step: number, steps: number, share: number },
 *   told: (line: string) => void, end: () => void }}
 *   - `step` takes a job's own count and gives the arrival's: the step, how many there are, and how full the bar is, from 0 to 1. The same
 *     words again are the same step. Where a job needs more steps than are left, their number grows and the bar goes on from where it
 *     stands; with `isLast` the job is the arrival's last, and the count goes on to where only its steps are left.
 *     A job that knows how full the bar is, from 0 to 1, tells it as `full`; its words may then change within a step.
 *   - `told` keeps the line the visitor reads, for the next page to begin with; `end` closes the count: the next step is the first of another.
 */
export function createArrivalCount({ key = null, storage = () => sessionStorage } = {}) {
  let from, // the step this page began at
    here, // the step this page is at
    stood, // the highest the visitor was told, by a page that was lost too
    all,
    share,
    line,
    job; // the job's own count and words, as last told
  function begin() {
    from = here = stood = all = share = 0;
    line = '';
    job = null;
  }
  function keep() {
    if (!key) return;
    try {
      storage().setItem(key, JSON.stringify({ from, stood, all, share, line }));
    } catch {
      // storage unavailable: the next page counts for itself
    }
  }
  begin();
  try {
    const note = key && JSON.parse(storage().getItem(key));
    if (note) {
      ({ from, stood, all, share, line } = note);
      here = from;
    }
  } catch {
    // nothing kept, or nothing to be had
  }

  function step(at, of, text, { isLast = false, full } = {}) {
    const isSameStep = job?.text === text || (full !== undefined && job?.at === at && job.of === of);
    if (!isSameStep) {
      const isSameJob = job && job.of === of && at > job.at;
      // the first job may be met half done; one that comes after another is one step more, however far it says it is
      here += isSameJob ? at - job.at : here ? 1 : at;
      if (isLast) here = Math.max(here, all - of + at);
      job = { at, of, text };
      const before = stood;
      stood = Math.max(stood, here);
      all = Math.max(all, here + of - at);
      if (stood > before && full === undefined) share += ((1 - share) * (stood - before)) / (all - before);
    }
    if (full !== undefined) share = Math.max(share, full);
    return { step: stood, steps: all, share };
  }
  return {
    step,
    told(words) {
      line = words;
      keep();
    },
    end() {
      begin();
      if (!key) return;
      try {
        storage().removeItem(key);
      } catch {
        // storage unavailable: nothing was kept
      }
    },
  };
}
