// Arrival frame-time and CPU-profile probe (`runArrivalProbe`) plus phone simulator init script (`arrivalPhoneScript`).
// Measures the longest frames when arriving at a place by direct address (`location/harbour`) or by in-page travel
// (`location/village->location/harbour`), captures V8 CPU profiles started before the move, and optionally saves
// stills of the first shown frame.
'use strict';
const fs = require('fs'),
  path = require('path');
const { findBusyStretches, startCpuProfile, stopCpuProfile } = require('./cpu-profile.cjs');
const { phoneContextOptions } = require('./stills.cjs');
const { loadRenewShaders, renewalFlags, saltFor } = require('./shader-renewal.cjs');

const DEFAULT_THRESHOLD_MS = 40;
const DEFAULT_WATCH_S = 4;
const DEFAULT_SETTLE_MS = 5000;
const DEFAULT_STRETCHES = 3;
const DEFAULT_SCREEN = { width: 3840, height: 2160, deviceScaleFactor: 1 };

/**
 * Parses CLI arguments for `runArrivalProbe`.
 * Positional targets are either an address (`location/harbour`) or a same-land jump pair (`from->to`).
 * Flags: `--rounds=N`, `--quality=<preset>`, `--watch=S`, `--settle=MS`, `--threshold=MS`,
 * `--stretches=N`, `--stills`, `--profile` / `--no-profile`, `--phone-script=<file>`, `--jump=<address>`,
 * `--screen=WxH[@DPR]`, and `--fresh[=<n>]` / `--parallel` for a first visit's shaders on every page (tools/shader-renewal.cjs).
 *
 * @param {string[]} [argv=[]]
 * @returns {object}
 */
function parseArrivalArgs(argv = []) {
  let qualitySet = false;
  const renewal = renewalFlags(argv);
  argv = renewal.rest;
  const options = {
    rounds: 1,
    quality: 'high',
    phone: false,
    watchSeconds: DEFAULT_WATCH_S,
    settleMs: DEFAULT_SETTLE_MS,
    thresholdMs: DEFAULT_THRESHOLD_MS,
    stretches: DEFAULT_STRETCHES,
    stills: false,
    stillsOnly: false,
    profile: true,
    phoneScript: '',
    jump: '',
    screen: { ...DEFAULT_SCREEN },
    targets: [],
    renewal,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--stills') options.stills = true;
    else if (arg === '--stills-only') options.stills = options.stillsOnly = true;
    else if (arg === '--profile') options.profile = true;
    else if (arg === '--no-profile') options.profile = false;
    else if (arg === '--phone') {
      options.phone = true;
      if (!qualitySet) options.quality = 'medium';
    } else if (arg.startsWith('--rounds=')) options.rounds = Math.max(1, +arg.slice(9) || 1);
    else if (arg.startsWith('--quality=')) {
      options.quality = arg.slice(10) || 'high';
      qualitySet = true;
    } else if (arg.startsWith('--watch=')) options.watchSeconds = Math.max(0.5, +arg.slice(8) || DEFAULT_WATCH_S);
    else if (arg.startsWith('--settle=')) options.settleMs = Math.max(500, +arg.slice(9) || DEFAULT_SETTLE_MS);
    else if (arg.startsWith('--threshold=')) options.thresholdMs = Math.max(1, +arg.slice(12) || DEFAULT_THRESHOLD_MS);
    else if (arg.startsWith('--stretches=')) options.stretches = Math.max(1, +arg.slice(12) || DEFAULT_STRETCHES);
    else if (arg === '--phone-script' && argv[i + 1]) options.phoneScript = argv[++i];
    else if (arg.startsWith('--phone-script=')) options.phoneScript = arg.slice(15);
    else if (arg === '--jump' && argv[i + 1]) options.jump = argv[++i];
    else if (arg.startsWith('--jump=')) options.jump = arg.slice(7);
    else if (arg.startsWith('--screen=')) {
      const m = /^(\d+)x(\d+)(?:@(\d+(?:\.\d+)?))?$/.exec(arg.slice(9));
      if (m) options.screen = { width: +m[1], height: +m[2], deviceScaleFactor: m[3] ? +m[3] : 1 };
    } else if (!arg.startsWith('--')) {
      const arrow = arg.indexOf('->');
      if (arrow > 0) {
        options.targets.push({ mode: 'jump', from: arg.slice(0, arrow), to: arg.slice(arrow + 2), label: arg });
      } else {
        options.targets.push({ mode: 'address', address: arg, label: arg });
      }
    }
  }
  return options;
}

/**
 * Summarizes recorded animation-frame gaps for an arrival window.
 *
 * @param {Array<{ ms: number, atMs: number, phase?: string }>} frames Recorded rAF intervals.
 * @param {number} [thresholdMs=40] Long-frame threshold in milliseconds.
 * @returns {{ count: number, maxMs: number, maxShownMs: number, p95Ms: number, over: Array<{ ms: number, atMs: number, phase: string }> }}
 */
function summarizeFrameGaps(frames = [], thresholdMs = DEFAULT_THRESHOLD_MS) {
  if (!frames.length) return { count: 0, maxMs: 0, maxShownMs: 0, p95Ms: 0, over: [] };
  const sorted = frames.map(f => f.ms).sort((a, b) => a - b);
  let maxMs = 0,
    maxShownMs = 0;
  const over = [];
  for (const f of frames) {
    if (f.ms > maxMs) maxMs = f.ms;
    const phase = f.phase || 'shown';
    if (phase !== 'hidden' && phase !== 'fade-out' && f.ms > maxShownMs) maxShownMs = f.ms;
    if (f.ms > thresholdMs) over.push({ ms: Math.round(f.ms * 10) / 10, atMs: Math.round(f.atMs), phase });
  }
  const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
  return {
    count: frames.length,
    maxMs: Math.round(maxMs * 10) / 10,
    maxShownMs: Math.round(maxShownMs * 10) / 10,
    p95Ms: Math.round(p95 * 10) / 10,
    over,
  };
}

/**
 * Formats one summary line for an arrival probe measurement.
 *
 * @param {string} label Build, mode and place label.
 * @param {object} result Measurement record.
 * @returns {string}
 */
function formatArrivalLine(label, result) {
  const s = result.summary || summarizeFrameGaps(result.frames, result.thresholdMs);
  const overText = s.over.length
    ? s.over
        .slice(0, 8)
        .map(f => `${Math.round(f.ms)}@${f.atMs}(${f.phase[0]})`)
        .join(',')
    : 'none';
  const span =
    result.mode === 'jump'
      ? `jump ${Math.round(result.jumpMs || 0)}ms/${result.jumpFrames || 0}f`
      : `ready ${Math.round(result.readyMs || 0)}ms reveal +${Math.round(result.revealMs || 0)}ms/${result.revealFrames || 0}f`;
  return [
    label.padEnd(36),
    `max ${String(s.maxMs.toFixed(1)).padStart(6)}ms`,
    `(shown ${String(s.maxShownMs.toFixed(1)).padStart(6)}ms)`,
    `>${result.thresholdMs || DEFAULT_THRESHOLD_MS}ms:${String(s.over.length).padStart(2)}`,
    `[${overText}]`,
    span,
  ].join(' ');
}

/**
 * Browser-side arrival frame watcher injected before page scripts load.
 * Tracks every rAF gap after entering play (direct address arrival) and exposes `window.__arrivalProbe`
 * so the runner or phone script can also measure an in-page jump via `window[debugName].goTo(target)`.
 *
 * @param {object} config
 * @param {string} config.debugName Page debug global name.
 * @param {string} [config.travelName=config.debugName] Optional global exposing `goTo(route)` if separate from `debugName`.
 * @param {string} [config.titleId='title']
 * @param {string} [config.fadeId='fade']
 * @param {number} [config.watchMs=4000]
 * @param {number} [config.thresholdMs=40]
 * @param {number} [config.settleMs=5000]
 * @param {string} [config.jumpTarget=''] Optional in-page travel target to run automatically (used on phone simulator).
 * @param {string} [config.reportAddress=''] Optional endpoint to POST the final JSON report to.
 */
function installArrivalWatcher({
  debugName,
  travelName = debugName,
  titleId = 'title',
  fadeId = 'fade',
  watchMs = 4000,
  thresholdMs = 40,
  settleMs = 5000,
  jumpTarget = '',
  reportAddress = '',
}) {
  const loafs = [];
  if (typeof PerformanceObserver === 'function' && PerformanceObserver.supportedEntryTypes?.includes('long-animation-frame')) {
    try {
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          const top = entry.scripts?.reduce((best, s) => (!best || s.duration > best.duration ? s : best), null);
          loafs.push({
            start: entry.startTime,
            duration: Math.round(entry.duration * 10) / 10,
            scriptMs: top ? Math.round(top.duration * 10) / 10 : 0,
            script: top ? `${top.sourceFunctionName || top.invoker || '(anon)'} ${(top.sourceURL || '').split('/').pop()}` : '',
          });
        }
      }).observe({ type: 'long-animation-frame' });
    } catch {
      // Browser lacks long-animation-frame observer support.
    }
  }

  const fadeOpacity = () => {
    const el = document.getElementById(fadeId);
    if (!el) return 0;
    const raw = parseFloat(window.getComputedStyle(el).opacity);
    return Number.isFinite(raw) ? raw : 0;
  };
  const titleGone = () => {
    const el = document.getElementById(titleId);
    return !el || el.hidden || el.classList.contains('gone');
  };
  const titleHidden = () => {
    const el = document.getElementById(titleId);
    return !el || el.hidden || parseFloat(window.getComputedStyle(el).opacity) < 0.01;
  };
  const readPerfLog = (skip = 0) => {
    const app = window[debugName];
    if (!app?.log) return [];
    return app
      .log()
      .slice(skip)
      .filter(e => e.kind === 'perf' || e.kind === 'error' || e.kind === 'warn')
      .map(e => `${e.kind}: ${e.text}`);
  };
  const sliceLoafs = (from, to) =>
    loafs
      .map(l => ({
        ...l,
        inWindow: Math.round((l.start + l.duration - Math.max(l.start, from)) * 10) / 10,
      }))
      .filter(l => l.start <= to && l.inWindow > thresholdMs);

  const addressState = {
    enteredAt: 0,
    revealAt: 0,
    revealFrames: 0,
    done: false,
    frames: [],
    result: null,
  };
  let prevTick = 0;

  function markEntered() {
    if (addressState.enteredAt) return;
    addressState.enteredAt = performance.now();
    prevTick = addressState.enteredAt;
    performance.mark('arrival:entered');
  }

  document.addEventListener('DOMContentLoaded', () => {
    const el = document.getElementById(titleId);
    if (!el || typeof MutationObserver !== 'function') return;
    const obs = new MutationObserver(() => {
      if (!el.classList.contains('gone') && !el.hidden) return;
      markEntered();
      obs.disconnect();
    });
    obs.observe(el, { attributes: true, attributeFilter: ['class', 'hidden'] });
  });

  function tickAddress() {
    const wall = performance.now();
    const app = window[debugName];
    if (!addressState.enteredAt) {
      if (app?.state?.mode === 'play' && titleGone()) markEntered();
      else {
        requestAnimationFrame(tickAddress);
        return;
      }
    }
    const dt = wall - prevTick;
    prevTick = wall;
    const atMs = wall - addressState.enteredAt;
    const revealed = titleHidden() && fadeOpacity() < 0.01;
    if (!addressState.revealAt) {
      addressState.revealFrames++;
      if (revealed) addressState.revealAt = wall;
    }
    const phase = addressState.revealAt ? 'shown' : 'fade-in';
    if (dt >= 0) addressState.frames.push({ ms: dt, atMs, phase });
    if (atMs >= watchMs && (addressState.revealAt || atMs >= watchMs + 3000)) {
      addressState.done = true;
      addressState.result = {
        mode: 'address',
        enteredAt: Math.round(addressState.enteredAt),
        readyMs: app?.loadTimes?.ready ?? Math.round(addressState.enteredAt),
        revealMs: addressState.revealAt ? Math.round(addressState.revealAt - addressState.enteredAt) : 0,
        revealFrames: addressState.revealFrames,
        quality: app?.state?.quality || '',
        frames: addressState.frames,
        loafs: sliceLoafs(addressState.enteredAt - 50, wall),
        perfLog: readPerfLog(),
        thresholdMs,
      };
      if (reportAddress) {
        if (jumpTarget) {
          setTimeout(async () => {
            const jumpResult = await window.__arrivalProbe.runJump(jumpTarget, watchMs);
            fetch(reportAddress, {
              method: 'POST',
              body: JSON.stringify({ address: addressState.result, jump: jumpResult }),
            });
          }, settleMs);
        } else {
          fetch(reportAddress, { method: 'POST', body: JSON.stringify({ address: addressState.result }) });
        }
      }
      return;
    }
    requestAnimationFrame(tickAddress);
  }
  requestAnimationFrame(tickAddress);

  window.__arrivalProbe = {
    addressState,
    isRevealed: () => titleHidden() && fadeOpacity() < 0.01,
    /**
     * Triggers an in-page travel via `window[debugName].goTo(target)` and records every rAF gap
     * through fade-out, dark preparation, fade-in, and `durationMs` after the destination is revealed.
     *
     * @param {string} target Destination route path.
     * @param {number} [durationMs=watchMs]
     * @returns {Promise<object>}
     */
    runJump(target, durationMs = watchMs) {
      return new Promise((resolve, reject) => {
        const app = window[debugName],
          nav = window[travelName] || app;
        if (!nav?.goTo) {
          reject(new Error(`window.${travelName}.goTo is not available`));
          return;
        }
        // Flush any buffered pre-jump perf log entries without erasing storage (simulator log reads rely on it).
        const logBefore = app?.log ? app.log().length : 0;
        const startPos = app?.player ? { x: app.player.x, z: app.player.z } : null;
        const frames = [];
        let sawDark = false,
          sawMove = false,
          revealAt = 0,
          jumpFrames = 0;
        const jumpStart = performance.now();
        let last = jumpStart;
        performance.mark('arrival:jumpStart');
        nav.goTo(target);
        const step = () => {
          const wall = performance.now();
          const dt = wall - last;
          last = wall;
          const op = fadeOpacity();
          if (op >= 0.98) sawDark = true;
          if (startPos && app.player) {
            const moved = Math.hypot(app.player.x - startPos.x, app.player.z - startPos.z);
            if (moved > 5) sawMove = true;
          }
          let phase = 'fade-out';
          if (revealAt) phase = 'shown';
          else if ((sawDark || sawMove) && op >= 0.98) phase = 'hidden';
          else if ((sawDark || sawMove) && op < 0.98) phase = 'fade-in';
          if (!revealAt) {
            jumpFrames++;
            if ((sawDark || sawMove) && op < 0.01) {
              revealAt = wall;
              phase = 'shown';
              window.__arrivalJumpRevealed = true;
            }
          }
          // where the viewer stands and how dark the veil is, so a log shows whether they stood before the veil lifted
          const pos = app?.player ? [app.player.x, app.player.y, app.player.z].map(v => Math.round(v * 10) / 10) : null;
          frames.push({ ms: dt, atMs: wall - jumpStart, phase, veil: Math.round(op * 100) / 100, pos });
          const afterReveal = revealAt ? wall - revealAt : 0;
          if ((revealAt && afterReveal >= durationMs) || wall - jumpStart > 30000) {
            resolve({
              mode: 'jump',
              target,
              jumpMs: revealAt ? Math.round(revealAt - jumpStart) : Math.round(wall - jumpStart),
              jumpFrames,
              quality: app.state?.quality || '',
              frames,
              loafs: sliceLoafs(jumpStart, wall),
              perfLog: readPerfLog(logBefore),
              thresholdMs,
            });
            return;
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    },
  };
}

/**
 * Generates a self-contained browser init script for `ios-sim.sh` (`SIM_INIT_SCRIPT`),
 * reporting arrival frame gaps to `/__roamwright-report`.
 *
 * @param {object} options
 * @param {string} options.debugName Page debug global name.
 * @param {string} [options.travelName=options.debugName] Optional global exposing `goTo(route)`.
 * @param {string} [options.jumpTarget=''] Optional in-page travel target after settling.
 * @param {number} [options.watchMs=4000]
 * @param {number} [options.settleMs=5000]
 * @param {number} [options.thresholdMs=40]
 * @returns {string}
 */
function arrivalPhoneScript(options) {
  const payload = {
    reportAddress: '/__roamwright-report',
    watchMs: DEFAULT_WATCH_S * 1000,
    settleMs: DEFAULT_SETTLE_MS,
    thresholdMs: DEFAULT_THRESHOLD_MS,
    jumpTarget: '',
    ...options,
  };
  return `(${installArrivalWatcher.toString()})(${JSON.stringify(payload)});\n`;
}

function sanitizeName(text) {
  return String(text || 'arrival')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function printStretches(stretches) {
  for (const s of stretches) {
    console.log(`   stretch ${Math.round(s.busyMs)} ms busy at +${Math.round(s.atMs)} ms`);
    for (const [k, ms] of s.incl.slice(0, 12)) console.log(`      incl ${String(Math.round(ms)).padStart(5)} ms  ${k}`);
    for (const [k, ms] of s.own.slice(0, 6)) console.log(`       own ${String(Math.round(ms)).padStart(5)} ms  ${k}`);
  }
}

/**
 * Runs arrival measurements on desk Chromium for direct addresses and/or same-land map jumps,
 * alternating builds when `base2` is supplied. Writes a JSON report and optional first-shown-frame stills to `driver.OUT`.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]]
 * @param {string} [options.base2=''] Optional comparison build base URL.
 * @returns {Promise<object[]>}
 */
async function runArrivalProbe(driver, { argv = [], base2 = '' } = {}) {
  const opts = parseArrivalArgs(argv);
  if (opts.phoneScript) {
    const code = arrivalPhoneScript({
      debugName: driver.contract,
      travelName: driver.debug || driver.contract,
      jumpTarget: opts.jump,
      watchMs: Math.round(opts.watchSeconds * 1000),
      settleMs: opts.settleMs,
      thresholdMs: opts.thresholdMs,
    });
    fs.writeFileSync(opts.phoneScript, code);
    console.log(`written phone arrival script: ${opts.phoneScript}`);
    return [];
  }
  if (!opts.targets.length) throw new Error('arrival-probe: supply at least one address or from->to target');
  driver.longRun(3600);
  fs.mkdirSync(driver.OUT, { recursive: true });
  const bases = [driver.BASE, base2].filter(Boolean);
  // each page's shaders under a salt no earlier page had, with --fresh, so every arrival compiles them as a first visit does
  const renewShaders = await loadRenewShaders();
  let pages = 0;
  const renew = context =>
    context.addInitScript(renewShaders, {
      salt: opts.renewal.fresh ? saltFor(opts.renewal, pages++) : 0,
      parallel: opts.renewal.parallel,
    });
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const results = [];
  try {
    if (!opts.stillsOnly) {
      for (const target of opts.targets) {
        for (let r = 0; r < opts.rounds; r++) {
          // Alternate build order across rounds to reduce drift bias on a shared machine.
          const order = bases.length === 2 && r % 2 === 1 ? [bases[1], bases[0]] : bases;
          for (const base of order) {
            const build = base === driver.BASE ? 'this' : 'other';
            const { deviceScaleFactor, ...viewport } = opts.screen;
            const context = await browser.newContext(opts.phone ? phoneContextOptions() : { viewport, deviceScaleFactor });
            await driver.applyStorage(context, { quality: opts.quality, muted: '1' });
            await renew(context);
            await context.addInitScript(installArrivalWatcher, {
              debugName: driver.contract,
              travelName: driver.debug || driver.contract,
              watchMs: Math.round(opts.watchSeconds * 1000),
              thresholdMs: opts.thresholdMs,
            });
            const page = await context.newPage();
            const errors = [];
            page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
            const cdp = await context.newCDPSession(page);
            let record;

            if (target.mode === 'address') {
              if (opts.profile) {
                await cdp.send('Performance.enable');
                await startCpuProfile(cdp, 200);
              }
              const url = driver.routeUrl(target.address, { base });
              await page.goto(url + (url.includes('?') ? '&' : '?') + 'v=' + Date.now() + r);
              await page.waitForFunction(() => window.__arrivalProbe?.addressState?.done, null, { timeout: 180000 });
              let stretches = [];
              if (opts.profile) {
                const profile = await stopCpuProfile(cdp);
                const { metrics } = await cdp.send('Performance.getMetrics');
                const navStart = metrics.find(m => m.name === 'NavigationStart')?.value || 0;
                const enteredAt = await page.evaluate(() => performance.getEntriesByName('arrival:entered')[0]?.startTime || 0);
                const offsetMs = Math.max(0, navStart * 1000 + enteredAt - profile.startTime / 1000 - 20);
                stretches = findBusyStretches(profile, { offsetMs, limit: opts.stretches });
              }
              const raw = await page.evaluate(() => window.__arrivalProbe.addressState.result);
              record = {
                build,
                round: r + 1,
                label: target.label,
                ...raw,
                summary: summarizeFrameGaps(raw.frames, opts.thresholdMs),
                stretches,
                errors,
              };
            } else {
              const url = driver.routeUrl(target.from, { base });
              await driver.enter(page, url + (url.includes('?') ? '&' : '?') + 'v=' + Date.now() + r);
              await page.waitForTimeout(opts.settleMs);
              if (opts.profile) {
                await startCpuProfile(cdp, 200);
                // Let the V8 profiler start pause settle so it does not pollute the jump window or perf log.
                await page.waitForTimeout(300);
              }
              const raw = await page.evaluate(({ to, ms }) => window.__arrivalProbe.runJump(to, ms), {
                to: target.to,
                ms: Math.round(opts.watchSeconds * 1000),
              });
              let stretches = [];
              if (opts.profile) {
                const profile = await stopCpuProfile(cdp);
                stretches = findBusyStretches(profile, { offsetMs: 280, limit: opts.stretches });
              }
              record = {
                build,
                round: r + 1,
                label: target.label,
                ...raw,
                summary: summarizeFrameGaps(raw.frames, opts.thresholdMs),
                stretches,
                errors,
              };
            }
            results.push(record);
            console.log(
              formatArrivalLine(`${build}#${r + 1} ${target.mode} ${target.label}`, record),
              errors.length ? 'ERRORS ' + JSON.stringify(errors) : '',
            );
            if (record.perfLog?.length) console.log('   log:', record.perfLog.slice(0, 6).join(' | '));
            if (record.loafs?.length) {
              console.log(
                '   loaf:',
                record.loafs
                  .slice(0, 5)
                  .map(l => `${l.inWindow ?? l.duration}ms (${l.scriptMs}ms ${l.script})`)
                  .join(' | '),
              );
            }
            if (record.stretches?.length && (record.summary.maxMs > Math.min(30, opts.thresholdMs) || record.stretches[0].busyMs > 30))
              printStretches(record.stretches);
            await context.close();
          }
        }
      }
    }
    // Capture first-shown-frame stills in clean dedicated contexts so screenshot readback never perturbs timed runs.
    if (opts.stills) {
      for (const target of opts.targets) {
        for (const base of bases) {
          const build = base === driver.BASE ? 'this' : 'other';
          const { deviceScaleFactor, ...viewport } = opts.screen;
          const context = await browser.newContext(opts.phone ? phoneContextOptions() : { viewport, deviceScaleFactor });
          await driver.applyStorage(context, { quality: opts.quality, muted: '1' });
          await renew(context);
          await context.addInitScript(installArrivalWatcher, {
            debugName: driver.contract,
            travelName: driver.debug || driver.contract,
            watchMs: 1000,
            thresholdMs: opts.thresholdMs,
          });
          const page = await context.newPage();
          if (target.mode === 'address') {
            const url = driver.routeUrl(target.address, { base });
            await page.goto(url + (url.includes('?') ? '&' : '?') + 'v=' + Date.now());
            await page.waitForFunction(() => window.__arrivalProbe?.isRevealed(), null, { timeout: 120000 });
            const file = path.join(driver.OUT, `arrival-${sanitizeName(target.label)}-${build}.jpg`);
            await page.screenshot({ path: file, type: 'jpeg', quality: 88 });
            console.log(`written ${file}`);
          } else {
            const url = driver.routeUrl(target.from, { base });
            await driver.enter(page, url + (url.includes('?') ? '&' : '?') + 'v=' + Date.now());
            await page.waitForTimeout(opts.settleMs);
            const jumpPromise = page.evaluate(({ to }) => window.__arrivalProbe.runJump(to, 500), { to: target.to });
            await page.waitForFunction(() => window.__arrivalJumpRevealed, null, { timeout: 60000 });
            const file = path.join(driver.OUT, `arrival-jump-${sanitizeName(target.label)}-${build}.jpg`);
            await page.screenshot({ path: file, type: 'jpeg', quality: 88 });
            console.log(`written ${file}`);
            await jumpPromise;
          }
          await context.close();
        }
      }
    }
  } finally {
    await driver.closeBrowser(browser);
  }
  const outFile = path.join(driver.OUT, `arrival-probe-${Date.now()}.json`);
  fs.writeFileSync(outFile, JSON.stringify(results, null, 1));
  console.log(`written ${outFile}`);
  return results;
}

module.exports = {
  arrivalPhoneScript,
  formatArrivalLine,
  installArrivalWatcher,
  parseArrivalArgs,
  runArrivalProbe,
  summarizeFrameGaps,
};
