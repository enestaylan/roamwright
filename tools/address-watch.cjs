// Whether the address bar tells of an article in the very frame that shows it: a visitor who reads a page by a click, and copies the address,
// must never copy the page before. The watch notes what the bar holds as the wiki (runtime/wiki/) draws an article, and every later write.
//
//   await watchAddress(page, '#wk-root');
//   await page.click('.rw-chip');
//   const { same, late, shown } = await articleDrawn(page);       // `late` says in words what was wrong, and is empty when nothing was
'use strict';

/**
 * Watches from here to the next click and the article it draws. What is drawn before the click is the article read so far, drawn again once
 * as its portraits come: it does not count.
 *
 * @param {object} page
 * @param {string} root What the wiki is drawn in.
 */
async function watchAddress(page, root) {
  await page.evaluate(holder => {
    if (!window.addressSeen) {
      new MutationObserver(() => {
        const seen = window.addressSeen;
        if (!seen.click || seen.drawn || !document.querySelector(`${holder} .rw-article h2`)) return;
        seen.drawn = performance.now();
        seen.held = decodeURIComponent(location.pathname);
      }).observe(document.querySelector(holder), { childList: true, subtree: true });
      for (const name of ['replaceState', 'pushState']) {
        const write = history[name].bind(history);
        history[name] = (state, title, url) => {
          window.addressSeen.writes.push([performance.now(), String(url)]);
          return write(state, title, url);
        };
      }
      // the button or link the next click lands on
      document.addEventListener(
        'click',
        event => {
          const at = event.target.closest?.('button, a');
          window.addressSeen.click = at ? at.outerHTML.slice(0, 200) : event.target.tagName;
        },
        true,
      );
    }
    window.addressSeen = { drawn: 0, before: decodeURIComponent(location.pathname), held: '', writes: [], click: '' };
  }, root);
}

/**
 * What a watch saw, as a judgement.
 *
 * @param {{ drawn: number, before: string, held: string, writes: Array<[number, string]> }} seen `drawn`: when the article was; `held`: the
 *   address then; `before`: the one before the click; `writes`: every address written, and when.
 * @param {string} shown The address now.
 * @returns {{ drawn: boolean, before: string, held: string, shown: string, same: boolean, lag: number | null }} `same`: the bar held the page's
 *   address as it was drawn. `lag`: how many ms after that it first moved (0 or less: in the same task).
 */
function judgeAddress({ drawn, before, held, writes }, shown) {
  const write = writes.find(([, url]) => url !== before);
  return {
    drawn: !!drawn,
    before,
    held,
    shown,
    same: !!drawn && held !== before && held === shown,
    lag: drawn && write ? Math.round(write[0] - drawn) : null,
  };
}

const readWatch = async page => {
  const { seen, shown } = await page.evaluate(() => ({ seen: window.addressSeen, shown: decodeURIComponent(location.pathname) }));
  return judgeAddress(seen, shown);
};

/**
 * Waits for the article the click drew. When its address did not change with it, waits for the bar to move and says how late that was.
 *
 * @param {object} page
 * @returns {Promise<ReturnType<typeof judgeAddress> & { late: string }>}
 */
async function articleDrawn(page) {
  try {
    await page.waitForFunction(() => window.addressSeen?.drawn, null, { timeout: 20000 });
  } catch {
    const shown = await page.evaluate(() => ({
      address: decodeURIComponent(location.pathname),
      title: document.querySelector('.rw-article h2')?.textContent.trim() ?? '',
      click: window.addressSeen.click,
    }));
    throw new Error(`the click drew no article: ${JSON.stringify(shown)}`);
  }
  const seen = await readWatch(page);
  if (seen.same) return { ...seen, late: '' };
  await page
    .waitForFunction(() => window.addressSeen.writes.some(([, url]) => url !== window.addressSeen.before), null, { timeout: 8000 })
    .catch(() => {});
  const moved = await readWatch(page);
  return {
    ...moved,
    same: false,
    late:
      moved.lag === null
        ? 'the address bar did not move in the 8 s after the article was drawn'
        : `the address bar moved ${moved.lag} ms after the article was drawn, not in the same frame`,
  };
}

module.exports = { articleDrawn, judgeAddress, watchAddress };
