// The headless page driver: what every tool that opens a world's built page starts from. It finds Playwright and a headless
// Chrome shell on this machine, launches on the graphics card, prints the page's own log and the card's warnings when the
// browser closes, offers a switch inside the page's shaders, and stops a run that has gone on too long.
//
// A world creates one driver with its environment prefix, the generic contract name, and its own debug name,
// then launches through the shell and graphics options the driver returns.
//
// A world's tools make one driver in a file of their own and take everything from it. Environment variables, with the world's
// prefix: <ENV>_PW (Playwright's folder), <ENV>_SHELL (the headless shell), <ENV>_BASE (the page's address), <ENV>_OUT (where
// stills and reports go), <ENV>_VERBOSE (plain notes of the log too), <ENV>_MOST_S (seconds a run may last). `--as-phone` on the command
// line opens every page as a phone's (as-phone.cjs), and ROAMWRIGHT_CORES=few in the environment, which the runner gives a look, has every page
// build with few of the computer's cores (few-cores.cjs).
'use strict';
const fs = require('fs'),
  os = require('os'),
  path = require('path');
const { PHONE_CONTEXT, openAsPhone, takePhoneWord } = require('./as-phone.cjs');
const { coresOf, withFewCores } = require('./few-cores.cjs');
const { yieldRemoteTurn } = require('./remote-yield.cjs');

function npxCached(name) {
  const root = path.join(os.homedir(), '.npm', '_npx');
  try {
    return fs.readdirSync(root).map(entry => path.join(root, entry, 'node_modules', name));
  } catch {
    return [];
  }
}

/**
 * Makes a page driver.
 *
 * @param {object} [options]
 * @param {string} [options.env='ROAMWRIGHT'] The prefix of the environment variables that override what is found.
 * @param {string} [options.debug='APP'] The world's own debug global, kept for its own tools.
 * @param {string} [options.contract='ROAMWRIGHT'] The generic page-contract global used by every engine tool.
 * @param {string} [options.base='http://localhost:8765/'] The built page's address unless <ENV>_BASE names another.
 * @param {string} [options.out] Where stills and reports go unless <ENV>_OUT says (the current folder's `out`).
 * @param {string[]} [options.playwright] Folders to look for Playwright in first (a checkout's `node_modules/playwright`);
 *   npx's cache is looked in after them.
 * @param {string[]} [options.shells] More folders of headless shells, beside `~/.cache/puppeteer/chrome-headless-shell`.
 * @param {string} [options.skipNotes] Plain notes of the log that begin with this are not printed (a visit's own line).
 * @param {string} [options.storagePrefix] LocalStorage key prefix (e.g. `'myworld'` for `myworld:quality`). Defaults to `env.toLowerCase()`.
 * @param {string} [options.titleId='t-enter'] Element id shown when the title screen is ready for entry.
 * @param {string} [options.startId='start'] Default button id clicked to enter the world from the title screen.
 * @param {string} [options.crossingClass='crossing'] Body class present when a direct address enters without the title screen.
 * @param {string} [options.canvasSelector='#c'] CSS selector of the WebGL canvas element.
 * @returns {{ chromium: object, shell: string, BASE: string, OUT: string, GPU: object, env: string, debug: string, contract: string,
 *   storagePrefix: string, canvasSelector: string, titleId: string, startId: string, crossingClass: string, printLog: Function, installCuts: Function, longRun: Function,
 *   yieldTurn: Function, enter: Function, openWorld: Function, routeUrl: Function, clearView: Function, closeBrowser: Function, applyStorage: Function,
 *   asPhone: boolean, PHONE_CONTEXT: object }} `asPhone`: this run's pages are a phone's; `PHONE_CONTEXT` opens one as such (as-phone.cjs).
 */
function createPageDriver({
  env = 'ROAMWRIGHT',
  debug = 'APP',
  contract = 'ROAMWRIGHT',
  base = 'http://localhost:8765/',
  out = path.join(process.cwd(), 'out'),
  playwright = [],
  shells: shellRoots = [],
  skipNotes = '',
  storagePrefix = env.toLowerCase(),
  titleId = 't-enter',
  startId = 'start',
  crossingClass = 'crossing',
  canvasSelector = '#c',
} = {}) {
  // Playwright and the headless shell are looked for where they are kept on this machine, newest first, so that a cleared /tmp
  // or npx cache breaks no tool; <ENV>_PW and <ENV>_SHELL name them outright (a runner on another machine sets both).
  function findPlaywright() {
    if (process.env[env + '_PW']) return process.env[env + '_PW']; // named outright: taken as it is (a test names a stand-in)
    const found = [...playwright, ...npxCached('playwright')].find(place => fs.existsSync(path.join(place, 'package.json')));
    if (!found)
      throw new Error(
        `No Playwright found: npm install --save-dev playwright && npx playwright install chromium-headless-shell, or set ${env}_PW`,
      );
    return found;
  }
  function findShell() {
    if (process.env[env + '_SHELL']) return process.env[env + '_SHELL'];
    const roots = [path.join(os.homedir(), '.cache/puppeteer/chrome-headless-shell'), ...shellRoots];
    const version = dir => dir.replace(/^.*-/, '').split('.').map(Number);
    const found = [];
    for (const root of roots) {
      let versions = [];
      try {
        versions = fs.readdirSync(root);
      } catch {}
      for (const dir of versions) {
        const shell = path.join(root, dir, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
        if (fs.existsSync(shell)) found.push({ shell, version: version(dir) });
      }
    }
    found.sort((a, b) => b.version[0] - a.version[0] || b.version[2] - a.version[2] || b.version[3] - a.version[3]);
    return found[0]?.shell; // none: Playwright starts the one it installed, or says how to get it
  }
  const chromium = require(findPlaywright()).chromium,
    shell = findShell(),
    BASE = process.env[env + '_BASE'] || base,
    OUT = process.env[env + '_OUT'] || out,
    GPU = {
      args: ['--use-angle=metal', '--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--disable-audio-output'],
      ignoreDefaultArgs: ['--enable-unsafe-swiftshader'],
    }; // the hardware card through Metal, muted

  // Prints the page's own log (errors, warnings and 'perf' notes: `window[contract].log()`, as runtime/pages/diagnostic-log.js keeps it) plus
  // the card's console warnings when the browser closes.
  const RUN_BEGAN = new Date().toISOString();
  const LOG_WAIT_MS = 5000; // a page too busy to answer in this time is closed without its log
  // What is printed of a run's log is what a reader acts on: errors, warnings and performance problems, each kind's first
  // LOG_LINES_MOST lines (the rest counted), and one line of totals. <ENV>_VERBOSE=1 prints the plain notes as well.
  const LOG_LINES_MOST = 8;
  async function printLog(page) {
    const read = page.evaluate(
      ([name, since, skip]) => {
        const log = window[name]?.log;
        return log ? log().filter(e => e.t >= since && !(skip && e.kind === 'note' && e.text.startsWith(skip))) : null;
      },
      [contract, RUN_BEGAN, skipNotes],
    );
    const entries = await Promise.race([read, new Promise(r => setTimeout(() => r('busy'), LOG_WAIT_MS))]).catch(() => null);
    if (entries === 'busy') return console.log('LOG: the page did not answer: its log is unread');
    if (!entries) return;
    const count = { error: 0, warn: 0, perf: 0 },
      printed = {};
    for (const e of entries) {
      if (e.kind in count) count[e.kind]++;
      else if (!process.env[env + '_VERBOSE']) continue;
      printed[e.kind] = (printed[e.kind] || 0) + 1;
      if (printed[e.kind] > LOG_LINES_MOST) continue;
      console.log('LOG', e.kind, (e.n > 1 ? e.n + ' x ' : '') + e.text.slice(0, 300) + (e.ctx ? `  [${e.ctx}]` : ''));
    }
    for (const kind in printed)
      if (printed[kind] > LOG_LINES_MOST) console.log(`LOG ${kind}: ${printed[kind] - LOG_LINES_MOST} more not shown`);
    console.log(`LOG: ${count.error} errors, ${count.warn} warnings, ${count.perf} performance problems in this run`);
  }
  const watchedPages = new WeakSet();
  function watchEngine(engine) {
    const launch = engine.launch.bind(engine);
    engine.launch = async (...options) => {
      startLimit();
      const browser = withFewCores(await launch(...options), coresOf(process.env.ROAMWRIGHT_CORES)),
        open = new Set();
      const watch = page => {
        if (watchedPages.has(page)) return;
        watchedPages.add(page);
        open.add(page);
        page.on('close', () => open.delete(page));
        // the card's own complaints, each said once: a broken shader repeats its message for every material that uses it
        const said = new Set();
        page.on('console', m => {
          const text = m.text().slice(0, 300);
          if (!/WebGL|INVALID|GL_|GPU stall/.test(text) || said.has(text)) return;
          said.add(text);
          if (said.size <= 12) console.log('GL', m.type(), text);
          else if (said.size === 13) console.log('GL: more messages of the card are not shown');
        });
      };
      const newContext = browser.newContext.bind(browser),
        newPage = browser.newPage.bind(browser),
        close = browser.close.bind(browser);
      browser.newContext = async (...o) => {
        const context = await newContext(...o);
        context.on('page', watch);
        return context;
      };
      browser.newPage = async (...o) => {
        const page = await newPage(...o);
        watch(page);
        return page;
      };
      browser.close = async (...o) => {
        for (const page of open) await printLog(page);
        open.clear();
        return close(...o);
      };
      return browser;
    };
  }
  watchEngine(chromium);
  const asPhone = takePhoneWord();
  if (asPhone) openAsPhone(chromium);

  // No run holds a page for ever: a tool stuck waiting on the page (a scene that never reached its second) once kept the second
  // Mac's graphics card busy for an hour. A run is stopped after <ENV>_MOST_S seconds (30 minutes unless set); a long run says
  // so itself (longRun). The limit begins with the first browser: a tool that waits in a line for its turn holds no page.
  let stopAt = 0;
  let stopSeconds = +process.env[env + '_MOST_S'] || 1800;
  let stopDeadline = 0;
  function scheduleLongRun(delayMs, secondsLabel) {
    clearTimeout(stopAt);
    stopDeadline = Date.now() + delayMs;
    stopAt = setTimeout(() => {
      console.error(`FAILED: the run passed ${secondsLabel} s and was stopped (${env}_MOST_S sets the limit)`);
      process.exit(3);
    }, delayMs);
    stopAt.unref();
  }
  function longRun(seconds) {
    stopSeconds = seconds;
    if (stopDeadline) scheduleLongRun(seconds * 1000, seconds);
  }
  function startLimit() {
    if (!stopDeadline) scheduleLongRun(stopSeconds * 1000, stopSeconds);
  }

  // Yields a look's remote turn while a priority measurement waits for the Mac, extending longRun's deadline by the waited time.
  async function yieldTurn(options = {}) {
    const res = await yieldRemoteTurn(options);
    if (res.yielded && res.waitedMs > 0 && stopDeadline > 0) {
      const remaining = Math.max(1000, stopDeadline - Date.now() + res.waitedMs);
      scheduleLongRun(remaining, stopSeconds);
    }
    return res;
  }

  // Opens `url` (when given), waits for the title screen or a direct crossing, clicks the start button if needed, and
  // waits until `window[contract].state.mode === 'play'`. Pass `url = null` after `page.reload()` to reuse the current page.
  async function enter(
    page,
    url,
    { waitUntil = 'domcontentloaded', titledMs = 120000, readyMs = 180000, button = startId, direct = false, polling } = {},
  ) {
    globalThis[Symbol.for('roamwright.loading')] = true; // counting.cjs: nothing is measured until the page plays
    try {
      await enterIt(page, url, { waitUntil, titledMs, readyMs, button, direct, polling });
    } finally {
      globalThis[Symbol.for('roamwright.loading')] = false;
    }
  }
  async function enterIt(page, url, { waitUntil, titledMs, readyMs, button, direct, polling }) {
    if (url != null) {
      await yieldTurn({ page });
      await page.goto(url, waitUntil ? { waitUntil } : undefined);
    }
    if (!direct) {
      const waitOptions = polling ? { timeout: titledMs, polling } : { timeout: titledMs };
      await page.waitForFunction(
        ([d, tId, bId, cls]) => {
          if (window[d]?.state?.mode === 'play') return true;
          if (!window[d]) return false;
          if (cls && document.body.classList.contains(cls)) return true;
          const wrap = tId && document.getElementById(tId);
          if (wrap) return !wrap.hidden;
          const btn = bId && document.getElementById(bId);
          return !!(btn && !btn.disabled);
        },
        [contract, titleId, button, crossingClass],
        waitOptions,
      );
      await page.evaluate(
        ([d, bId, cls]) => {
          if (window[d]?.state?.mode === 'play') return;
          if (cls && document.body.classList.contains(cls)) return;
          const btn = bId && document.getElementById(bId);
          if (btn) btn.click();
        },
        [contract, button, crossingClass],
      );
    }
    const readyOptions = polling ? { timeout: readyMs, polling } : { timeout: readyMs };
    await page.waitForFunction(d => window[d]?.state?.mode === 'play', contract, readyOptions);
  }

  // Enters the world in a context of its own, whose page says its errors: `address` in the build at `base`, on a screen of `viewport`
  // (`deviceScaleFactor` pixels to its point), with `storage` remembered from an earlier visit. `prepare(context, page)` runs before the
  // page loads; whatever else is given is `enter`'s. Returns `{ context, page }`; closing the context ends the visit.
  async function openWorld(
    browser,
    { address = '', base = BASE, viewport = { width: 1280, height: 720 }, deviceScaleFactor = 1, storage, prepare, ...entering } = {},
  ) {
    const context = await browser.newContext({ viewport, deviceScaleFactor });
    await applyStorage(context, storage ?? { quality: 'high', muted: '1' });
    const page = await context.newPage();
    page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
    await prepare?.(context, page);
    await enter(page, routeUrl(address, { base }), entering);
    return { context, page };
  }

  // Builds a cache-busted page URL from a base URL and optional route address (`?r=<address>&v=<timestamp>`).
  function routeUrl(address = '', { base: baseUrl = BASE, bust = true, param = 'r', extra = '' } = {}) {
    const root = baseUrl.endsWith('/') ? baseUrl : baseUrl + '/';
    const parts = [];
    if (address) parts.push(`${param}=${address}`);
    if (bust) parts.push(`v=${Date.now()}`);
    if (extra) parts.push(extra.replace(/^[?&]/, ''));
    return parts.length ? `${root}?${parts.join('&')}` : root;
  }

  // Nudges an inspect-mode camera out of any solid obstacle before taking a screenshot.
  function clearView(page) {
    return page.evaluate(d => window[d]?.state?.mode === 'inspect' && !!window[d]?.clearCamera && window[d].clearCamera(), contract);
  }

  // Closes a browser with a fallback timeout so a wedged headless shell does not hang after results are saved.
  function closeBrowser(browser, timeoutMs = 8000) {
    return Promise.race([browser.close(), new Promise(resolve => setTimeout(resolve, timeoutMs))]);
  }

  // Sets prefixed localStorage entries before scripts run in a browser context or page.
  async function applyStorage(target, entries) {
    const pairs = Object.entries(entries || {})
      .filter(([, value]) => value !== undefined && value !== null)
      .map(([key, value]) => [storagePrefix ? `${storagePrefix}:${key}` : key, String(value)]);
    if (!pairs.length) return;
    await target.addInitScript(items => {
      try {
        for (const [key, value] of items) localStorage.setItem(key, value);
      } catch {}
    }, pairs);
  }

  return {
    chromium,
    shell,
    BASE,
    OUT,
    GPU,
    env,
    debug,
    contract,
    storagePrefix,
    canvasSelector,
    titleId,
    startId,
    crossingClass,
    printLog,
    installCuts,
    longRun,
    yieldTurn,
    enter,
    openWorld,
    routeUrl,
    clearView,
    closeBrowser,
    applyStorage,
    asPhone,
    PHONE_CONTEXT,
  };
}

// A switch inside the page's shaders, for timing or comparing a part of one on a single page.
// Give it to context.addInitScript with a list of cuts, each [text the fragment shader holds, where, GLSL]: the GLSL is put
// into every fragment shader that holds the first text, before the first place `where` stands, or in place of every match
// of a pattern when `where` is 're:<pattern>' ($& stands for the match). In the GLSL, CUT is a switch of the cut's own,
// off until the page calls window.setCut(gl, renderer.info.programs, index, true).
function installCuts(cuts) {
  const original = WebGL2RenderingContext.prototype.shaderSource;
  window.cutsMade = cuts.map(() => 0);
  WebGL2RenderingContext.prototype.shaderSource = function (shader, source) {
    if (this.getShaderParameter(shader, this.SHADER_TYPE) === this.FRAGMENT_SHADER)
      cuts.forEach(([holds, before, glsl], i) => {
        if (!source.includes(holds)) return;
        const code = glsl.replaceAll('CUT', `(uFrameCut${i} > 0.5)`);
        if (before.startsWith('re:')) {
          // every match of a pattern replaced ($& in the GLSL stands for what was matched)
          const pattern = new RegExp(before.slice(3), 'g');
          if (!pattern.test(source)) return;
          source = source.replace(pattern, code);
        } else {
          const at = source.indexOf(before);
          if (at < 0) return;
          source = source.slice(0, at) + code + '\n' + source.slice(at);
        }
        source = source.replace(/^(#version[^\n]*\n)?/, `$1uniform highp float uFrameCut${i};\n`);
        window.cutsMade[i]++;
      });
    return original.call(this, shader, source);
  };
  // Turns cut i on or off in every program that holds it, leaving the program Three.js believes current as it was.
  window.setCut = (gl, programs, i, on) => {
    const current = gl.getParameter(gl.CURRENT_PROGRAM);
    for (const { program } of programs) {
      const at = program && gl.getUniformLocation(program, 'uFrameCut' + i);
      if (!at) continue;
      gl.useProgram(program);
      gl.uniform1f(at, on ? 1 : 0);
    }
    gl.useProgram(current);
  };
}

module.exports = { createPageDriver, installCuts };
