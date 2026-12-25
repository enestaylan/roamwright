/**
 * The first script of a page, written into it and run before the world's own has arrived: it shows the loading bar at once for an address
 * inside the world or a crossing from another part of it, and a moment later on the title where the world's script is still on its way. If
 * that script, or a part of it, does not come (a build was replaced while the page loaded, the browser held an old one that asks for parts
 * no longer there, or there is no network), the page is loaded afresh once, past the browser's own copies; if that fails too it says so
 * instead of waiting forever. It also starts one of the world's workers, so that its code is there when the world asks for it.
 *
 * ```js
 * import { bootScripts } from 'roamwright/runtime/loading/page-boot.js';
 *
 * const { first, last } = bootScripts({ keep: 'haven', ready: 'haven', panels: ['map', 'wiki'] }); // for the head, and the end of the body
 * ```
 *
 * @module
 * @level page
 * @need a page that says it is loading, and helps itself when a script does not come
 */

/** What the bar says before the world's own script can, each to be replaced by a world's own. */
export const BOOT_WORDS = Object.freeze({
  loading: '1 of 2 · Loading the world',
  waiting: '1 of 2 · Still loading the page',
  reloading: '1 of 2 · Reloading the page',
  crossing: '1 of 2 · Crossing to the next land',
  panel: '1 of 2 · Opening the page',
  place: '1 of 2 · Opening the world',
  failed: 'Could not load: reload the page',
});

const BOOT_TIMES = Object.freeze({ show: 200, wait: 6000, giveUp: 20000 }); // milliseconds until the bar shows, says so, and tries again

/**
 * Starts one worker while the page's own script loads: `window.pool` holds it, and `window.startPoolWorker` starts another like it. The
 * address is read once, for the page's own changes as the visitor goes about.
 *
 * @param {Window} host
 * @param {string} worker The worker's script, from the page.
 */
export function startFirstWorker(host, worker) {
  const script = new URL(worker, host.document.baseURI).href;
  host.startPoolWorker = () => {
    const made = new host.Worker(script, { type: 'module' });
    made.onerror = function () {
      this.failed = true; // until the pool adopts it
    };
    return made;
  };
  try {
    host.pool = [host.startPoolWorker()];
  } catch {
    host.pool = [];
  }
}

/**
 * Shows how the page comes, and helps it where it does not. Written into the page as text, so it uses nothing but what it is given.
 *
 * @param {Window} host The page's window, of which it takes the `document`, the `location` and the `sessionStorage`.
 * @param {object} options What `bootScripts` takes, each given.
 * @param {string} options.keep What the page's own keys in the session's storage begin with.
 * @param {string} options.ready The name on `window` that is there once the world's script has run.
 * @param {ReadonlyArray<string>} options.panels The first words of addresses that open a panel and need no world.
 * @param {ReadonlyArray<string>} options.keepsPanel Those of them that stay open when the page is reloaded.
 * @param {string} options.base The site's path.
 * @param {typeof BOOT_WORDS} options.words What the bar says.
 * @param {typeof BOOT_TIMES} options.times Milliseconds until it shows, says so, and tries again.
 */
export function bootPage(host, { keep, ready, panels, keepsPanel, base, words, times }) {
  const { document, location, sessionStorage } = host,
    part = id => document.getElementById(id),
    isReady = () => !!host[ready];

  function show(text, percent, isFailed = false) {
    const bar = part('load');
    if (!bar) return;
    bar.hidden = false;
    bar.classList.toggle('ld-failed', isFailed);
    part('load-text').textContent = text;
    part('load-bar').style.width = `${percent}%`;
  }
  // also called by what loads the world's script, when it cannot be had
  host.scriptFailed = () => {
    let isSecond;
    try {
      isSecond = sessionStorage.getItem(`${keep}:reloaded`) === '1';
      sessionStorage.setItem(`${keep}:reloaded`, '1');
    } catch {
      isSecond = true; // storage unavailable: it cannot be told, so the page is not loaded over and over
    }
    if (!isSecond) {
      show(words.reloading, 50);
      const query = new URLSearchParams(location.search);
      query.set('again', Date.now());
      return location.replace(`${location.pathname}?${query}`);
    }
    show(words.failed, 0, true);
    const way = document.querySelector('.tt-way');
    if (way) way.textContent = words.failed;
  };
  host.setTimeout(() => isReady() || show(words.waiting, 25), times.wait);
  host.setTimeout(() => isReady() || host.scriptFailed(), times.giveUp);

  const trimmed = path => path.replace(/^\/+|\/+$/g, '');
  // the address inside the site, or the place under a panel that was reloaded over the world, to which the page goes back
  function routeOf() {
    const { pathname, search } = location,
      path = trimmed(pathname.startsWith(base) ? pathname.slice(base.length) : pathname),
      route = trimmed(new URLSearchParams(search).get('r') || (path === 'index.html' ? '' : path));
    try {
      const under = JSON.parse(sessionStorage.getItem(`${keep}:under`)),
        opened = host.performance.getEntriesByType('navigation')[0].type;
      if (under && opened === 'reload' && under.panel === route.split('/')[0] && !keepsPanel.includes(under.panel)) return under.over;
    } catch {
      // nothing kept, or nothing to be had
    }
    return route;
  }
  let isCrossing = false;
  try {
    isCrossing = !!sessionStorage.getItem(`${keep}:crossing`);
  } catch {
    // storage unavailable: nobody crosses
  }
  const route = routeOf();
  if (route && !isCrossing && panels.includes(route.split('/')[0])) show(words.panel, 20);
  else if (route || isCrossing) {
    document.body.classList.add('crossing');
    show(isCrossing ? words.crossing : words.place, 15);
  } else host.setTimeout(() => isReady() || show(words.loading, 15), times.show);
}

/** A function and what it is called with, as a script of the page. No `<` stands in it, which could end the script. */
const callScript = (work, given) => `<script>(${work})(window, ${JSON.stringify(given).replaceAll('<', '\\u003c')})</script>`;

/**
 * The scripts as HTML.
 *
 * @param {object} options
 * @param {string} options.keep What the page's own keys in the session's storage begin with: `<keep>:reloaded`, and `<keep>:crossing` and
 *   `<keep>:under`, by which a page tells the next that it is crossed to, or which panel lay over what place.
 * @param {string} options.ready The name on `window` that is there once the world's script has run.
 * @param {ReadonlyArray<string>} [options.panels=[]] The first words of addresses that open a panel over the title and need no world.
 * @param {ReadonlyArray<string>} [options.keepsPanel=[]] Those of them that stay open when the page is reloaded.
 * @param {string} [options.base='/'] The site's path.
 * @param {string} [options.worker=''] A worker's script to start with the page.
 * @param {Partial<typeof BOOT_WORDS>} [options.words]
 * @param {Partial<typeof BOOT_TIMES>} [options.times] `show`, `wait` and `giveUp`, in milliseconds.
 * @returns {{ first: string, last: string }} `first` is for the page's head, `last` for the end of its body, before the world's script.
 */
export function bootScripts({ keep, ready, panels = [], keepsPanel = [], base = '/', worker = '', words = {}, times = {} }) {
  const given = { keep, ready, panels, keepsPanel, base, words: { ...BOOT_WORDS, ...words }, times: { ...BOOT_TIMES, ...times } };
  return { first: worker && callScript(startFirstWorker, worker), last: callScript(bootPage, given) };
}
