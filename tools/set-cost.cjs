// Generic streamed-set frame-hold audit built on a Roamwright page driver: raises each declared lazy set
// on one or more lands in turn inside a single browser while the visitor stands still, measures the longest
// animation frame held during each build, and fails if any set exceeds the frame-hold limit (ms), throws (a page
// error while it rose: the run stops that land there, naming it), does not stand within its deadline, or reuses a land
// material through a program variant the land did not warm.
// A world whose `sets` debug handle has `prepare(id)` (async) has it run before each set is raised, outside the measured
// window: the end of the visitor's own arrival, whose dark would let a set hold frames nobody sees, and the work a scene does behind its curtain
// before it raises the set (warming the set's pipelines), as a visitor sees the set.
// With `--compare=<addr:id,id;...>`, judges only the named sets beside a reference build (`<ENV>_BASE2`), the two by turns in
// one browser, so both meet the same load: a busy host only ever adds to a frame, so the shortest of a set's longest frames is
// its own, and no quiet is needed (judgeHeld). Fails sets that newly hold or newly reuse a land material through an unwarmed
// program; one the reference has too is named on a `reference too:` line and fails nothing.
//
//   const { runSetCost } = require('roamwright/tools/set-cost.cjs');
//   const ok = await runSetCost(driver, { defaultAddress: 'location/harbour', argv: process.argv.slice(2) });
'use strict';

const fs = require('fs');
const path = require('path');
const { formatHeldFrames, measuredWindows, nameHeldDraws, readHeldTrace, summarizeHeldFrames } = require('./trace-held.cjs');
const { formatPipelines, watchPipelines } = require('./pipeline-watch.cjs');
const { loadRenewShaders, renewalFlags, saltFor } = require('./shader-renewal.cjs');
const { INFO_CARD_PARTS } = require('../runtime/pages/info-card.js');

// What --trace records: the page's main thread, compositor and frames, V8's collections, and the GPU process's own work
// (ANGLE's calls, the command buffer service), so a held frame can be followed into the process that held it.
const TRACE_CATEGORIES = [
  'devtools.timeline',
  'disabled-by-default-devtools.timeline',
  'disabled-by-default-devtools.timeline.frame',
  'disabled-by-default-v8.cpu_profiler',
  'disabled-by-default-v8.gc',
  'v8.execute',
  'blink',
  'blink.user_timing',
  'cc',
  'viz',
  'gpu',
  'gpu.angle',
  'disabled-by-default-gpu.service',
  'toplevel',
];

/**
 * Parses CLI arguments `[address[,address2,...]] [id,id,...] [--spaces=id,id,...] [--order=declared|reverse|<seed>] [--trace=<file>]
 * [--trace-commands] [--watch-pipelines] [--fresh[=<n>]] [--parallel] [--own=id,id,...] [--compare=<addr:id,id;...>]` for `runSetCost`.
 * `--own` names the only sets that are raised of those a land declares, for a change that can have altered no other.
 * Comma-separated addresses share one browser launch and context. Listed ids are raised in the order listed; otherwise
 * `--order` picks the order of the declared sets: as declared, the last first, or shuffled by a numeric seed.
 * `--trace-commands` (with `--trace`) has the GPU process trace every GL command it runs; `--watch-pipelines` names the
 * native pipelines each raise draws first (pipeline-watch.cjs) and, with both, the draw each held frame's GPU wait sat in.
 * `--fresh[=<n>]` and `--parallel` are shader-renewal.cjs's: every page's shaders new to the driver, so each pipeline is
 * built as on a first visit, not taken from the cache earlier runs (or other browsers) left.
 *
 * @param {string[]} argv Raw CLI arguments (excluding `node` and script path).
 * @param {string} [defaultAddress=''] Fallback address when none is passed.
 * @returns {{ address: string, addresses: string[], only: string[], spaces: string[], order: string, trace: string,
 *   own: ?string[], traceCommands: boolean, watchPipelines: boolean, renewal: { fresh: boolean, start: number|undefined, parallel: boolean }, compare: Array<{ address: string, only: string[] }> }}
 */
function parseSetCostArgs(argv, defaultAddress = '') {
  const { fresh, start, parallel, rest } = renewalFlags(argv);
  argv = rest;
  const flag = name => argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? '';
  const [addressRaw = defaultAddress, onlyRaw = ''] = argv.filter(arg => !arg.startsWith('--'));
  const addresses = addressRaw ? addressRaw.split(',').filter(Boolean) : [];
  const spaceRaw = flag('spaces');
  const compareRaw = flag('compare');
  const compare = compareRaw
    ? compareRaw
        .split(';')
        .map(part => part.trim())
        .filter(Boolean)
        .map(part => {
          const sep = part.indexOf(':');
          if (sep === -1) return { address: part, only: [] };
          return {
            address: part.slice(0, sep),
            only: part
              .slice(sep + 1)
              .split(',')
              .filter(Boolean),
          };
        })
        .filter(entry => entry.address)
    : [];
  return {
    address: addresses[0] ?? '',
    addresses,
    only: onlyRaw ? onlyRaw.split(',').filter(Boolean) : [],
    spaces: spaceRaw ? spaceRaw.split(',').filter(Boolean) : [],
    order: flag('order') || 'declared',
    own: argv.some(arg => arg.startsWith('--own=')) ? flag('own').split(',').filter(Boolean) : null,
    trace: flag('trace'),
    traceCommands: argv.includes('--trace-commands'),
    watchPipelines: argv.includes('--watch-pipelines'),
    renewal: { fresh, start, parallel },
    compare,
  };
}

/**
 * Sorts measured set timings, identifies sets exceeding `limitMs`, sets that timed out and sets that threw, and formats
 * report lines. A set that held a frame ends its line with `HELD`; one that timed out with `TIMED OUT`; one that threw
 * with `THREW` and the error. Any of the three fails the report with a `FAILED:` line: a throw's reads `PAGE ERROR`, a time-out's
 * `did not answer`, so that a caller watching for either ends at once.
 *
 * @param {Array<{ id: string, ms: number, took: number, stood: boolean, timedOut?: boolean, error?: string }>} rows
 * @param {object} [options]
 * @param {string} [options.address=''] Land address label.
 * @param {number} [options.limitMs=40] Longest acceptable frame in milliseconds.
 * @returns {{ sorted: Array<object>, held: Array<object>, timedOut: Array<object>, threw: Array<object>, lines: string[], failed: boolean }}
 */
function formatSetCostReport(rows, { address = '', limitMs = 40 } = {}) {
  const sorted = [...rows].sort((a, b) => b.ms - a.ms);
  const lines = sorted.flatMap(r => {
    const why = r.error ? '  THREW ' + r.error : r.timedOut ? '  TIMED OUT' : r.stood ? '' : '  (not fetched)';
    const built = r.pipelines == null ? '' : `  ${r.pipelines.length} new pipelines`;
    return [
      `${String(r.ms).padStart(5)} ms longest frame, raised in ${String(r.took).padStart(5)} ms  ${r.id}${why}${r.ms > limitMs ? '  HELD' : ''}${r.unwarmed?.length ? '  UNWARMED' : ''}${built}`,
      ...(r.heldPipelines?.length ? ['  new pipelines drawn in its held frames:', ...formatPipelines(r.heldPipelines)] : []),
      ...(r.pipelines?.length ? ['  new pipelines drawn while it rose (ms from the raise):', ...formatPipelines(r.pipelines)] : []),
    ];
  });
  const held = sorted.filter(r => r.ms > limitMs),
    timedOut = sorted.filter(r => r.timedOut && !r.error),
    threw = sorted.filter(r => r.error),
    unwarmed = sorted.filter(r => r.unwarmed?.length);
  lines.push(`${sorted.length} sets raised on ${address}: ${held.length} held a frame over ${limitMs} ms`);
  for (const r of threw) lines.push(`FAILED: PAGE ERROR as ${r.id} was raised: ${r.error}`);
  if (timedOut.length) lines.push(`FAILED: ${timedOut.map(r => r.id).join(', ')} did not answer before the deadline (timed out)`);
  if (held.length) {
    lines.push(`FAILED: ${held.map(r => r.id).join(', ')} held a frame: give the builder breaths between its parts`);
  }
  for (const r of unwarmed) lines.push(`FAILED: ${r.id} reused a land material through an unwarmed program: ${variantsText(r.unwarmed)}`);
  return { sorted, held, timedOut, threw, unwarmed, lines, failed: held.length + timedOut.length + threw.length + unwarmed.length > 0 };
}

const meshText = v => `${v.instanced ? 'instanced' : 'plain'} mesh, ${v.instanceColor ? 'instance colour' : 'no instance colour'}`;
const variantsText = variants => variants.map(v => `${v.signature} (${meshText(v)})`).join('; ');

/**
 * The unwarmed variants of one set the reference does not have: of each kind (material type and mesh form), those beyond as many
 * as a reference run showed. A change to the material's own look alters its signature and not its kind, so it is not new.
 */
function newlyUnwarmed(candidate, references) {
  const kind = v => `${v.signature.split(':')[0]} ${meshText(v)}`;
  const count = (list, k) => (list ?? []).filter(v => kind(v) === k).length;
  return candidate.filter(
    (v, i) => count(candidate.slice(0, i + 1), kind(v)) > Math.max(0, ...references.map(list => count(list, kind(v)))),
  );
}

/**
 * What the runs so far say of one set that held a frame. Load on the host lengthens a frame and never shortens one, so each
 * build is judged by the shortest of its longest frames. `clear`: one candidate run held none. `reference`: the reference holds one
 * too, and the candidate's is not worse (half as long again and a frame more). `newly`: it held in every run and the
 * reference does not, or for far less long. A set that holds now and then (what it makes may be made already) can miss the
 * limit by one frame in its shortest run: that is no new hold where the reference holds in most runs, and as long. Null while
 * more runs are needed.
 *
 * @param {number[]} candidate The candidate's longest frame in each run so far, in ms.
 * @param {number[]} reference The reference's, empty when it has no such set.
 * @param {{ limitMs?: number, rounds?: number }} [options] `rounds`: runs of each build before a hold is called new.
 * @returns {'clear'|'reference'|'newly'|null}
 */
function judgeHeld(candidate, reference, { limitMs = 40, rounds = 3 } = {}) {
  const own = Math.min(...candidate),
    theirs = reference.length ? Math.min(...reference) : 0;
  if (own <= limitMs) return 'clear';
  const middle = runs => [...runs].sort((a, b) => a - b)[runs.length >> 1] ?? 0;
  const exceeds = (mine, other) => mine > (other > limitMs ? other * 1.5 + 17 : limitMs);
  const worse = exceeds(own, theirs);
  // one run of the reference may have held under load alone
  if (!worse) return reference.length > 1 ? 'reference' : null;
  if (candidate.length < rounds) return null;
  const sameFault = own <= theirs + 17 && middle(reference) > limitMs && !exceeds(middle(candidate), middle(reference));
  return sameFault ? 'reference' : 'newly';
}

/**
 * Reports a comparison: the sets of each address by what `judgeHeld` says of their runs, and by the programs they missed.
 * An address fails when one threw, timed out, newly held or misses a program the reference does not.
 *
 * @param {Array<{ address: string, candidate: Array<Array<object>>, ref: Array<Array<object>> }>} results Each build's runs, a
 *   run being the rows of the sets it raised.
 * @param {{ limitMs?: number, rounds?: number }} [options] As `judgeHeld`'s.
 * @returns {{ entries: Array<{ address: string, newly: string[], undecided: string[], unwarmedCandidate: string[], failed: boolean }>,
 *   lines: string[], failed: boolean }}
 */
function formatSetCompareReport(results, options = {}) {
  const entries = [],
    lines = [];
  for (const { address, candidate = [], ref = [] } of results) {
    const cand = candidate.flat(),
      refRows = ref.flat();
    const said = { newly: [], undecided: [], unwarmed: [] };
    const tell = line => lines.push(line);
    for (const id of [...new Set(cand.map(r => r.id))].sort()) {
      const mine = cand.filter(r => r.id === id),
        theirs = refRows.filter(r => r.id === id);
      const spans = `${mine.map(r => r.ms).join(', ')} ms, on the reference ${theirs.map(r => r.ms).join(', ') || 'no such set'}${theirs.length ? ' ms' : ''}`;
      const judged = judgeHeld(
        mine.map(r => r.ms),
        theirs.map(r => r.ms),
        options,
      );
      if (judged === 'newly') said.newly.push(id);
      if (judged === null) said.undecided.push(id);
      tell(
        `compare ${address}: ${id} ${{ clear: 'does not hold every time', reference: 'is held as long by the reference', newly: 'newly holds a frame' }[judged] ?? 'is not decided'}: ${spans}`,
      );
      const cold = mine.find(r => r.unwarmed?.length);
      if (cold) {
        const fresh = newlyUnwarmed(
          cold.unwarmed,
          theirs.map(r => r.unwarmed),
        );
        if (fresh.length) said.unwarmed.push(id);
        tell(
          `${fresh.length ? 'FAILED' : 'reference too'}: ${address}: ${id} reused a land material through an unwarmed program: ${variantsText(fresh.length ? fresh : cold.unwarmed)}`,
        );
      }
    }
    const threw = cand.filter(r => r.error),
      timedOut = cand.filter(r => r.timedOut && !r.error);
    for (const r of threw) tell(`FAILED: PAGE ERROR on ${address} as ${r.id} was raised: ${r.error}`);
    if (timedOut.length) tell(`FAILED: ${address}: ${timedOut.map(r => r.id).join(', ')} did not answer before the deadline (timed out)`);
    if (said.newly.length)
      tell(`FAILED: ${address}: ${said.newly.join(', ')} newly held a frame in every run: give the builder breaths between its parts`);
    const failed = threw.length + timedOut.length + said.newly.length + said.unwarmed.length > 0;
    if (!failed && !said.undecided.length) tell(`OK: ${address}: no set newly holds a frame`);
    entries.push({ address, newly: said.newly, undecided: said.undecided, unwarmedCandidate: said.unwarmed, failed });
  }
  return { entries, lines, failed: entries.some(e => e.failed) };
}

const HALT_MS = 1000; // a timer this late: the whole run stood still (hush.cjs stops every look while a flight measures)
const HALT_TRIES = 3; // the most often a set is raised again for that

/**
 * When this process stood still, and with it its browser: a frame it held then is not the set's.
 *
 * @param {{ now?: () => number, every?: (look: () => void) => () => void }} [options]
 * @returns {{ during: (row: { from: number, took: number }) => boolean, end: () => void }} Times in Unix ms.
 */
function watchHalts({
  now = Date.now,
  every = look => {
    const timer = setInterval(look, 100);
    return () => clearInterval(timer);
  },
} = {}) {
  const halts = [];
  let last = now();
  const look = () => {
    const at = now();
    if (at - last > HALT_MS) halts.push([last, at]);
    last = at;
  };
  const end = every(look);
  return {
    during({ from, took }) {
      look(); // the page's answer may come before the timer does
      return halts.some(([began, ended]) => began < from + took && ended > from);
    },
    end,
  };
}

/**
 * Measures declared lazy sets (or `only` / `spaces`) on one route inside an existing page, waiting on smooth animation
 * frames instead of fixed multi-second sleeps.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} page Playwright page instance reused across lands.
 * @param {object} options Measurement options for this land.
 * @returns {Promise<Array<{ id: string, ms: number, took: number, stood: boolean, timedOut?: boolean, error?: string }>>}
 */
async function measureAddress(
  driver,
  page,
  { base, address, only, spaces, order, settleMs, pauseMs, timeoutMs, own = null, freshBlank = false, markOverMs = 0, limitMs = 40 },
) {
  const { contract: debug, enter, routeUrl } = driver;
  if (freshBlank) await page.goto('about:blank');
  // Avoid cache-busting query timestamps across lands so the browser keeps HTTP, V8 bytecode and shader caches warm.
  await enter(page, routeUrl(address, { base, bust: false }), { waitUntil: 'domcontentloaded', direct: true });
  return page.evaluate(
    async ({ d, filter, spaceIds, settle, pause, closeCard, deadline, order, markOver, limit, own }) => {
      const g = window[d];
      const declared = () => g.sets.declared().filter(({ id }) => !own || own.includes(id));
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const frame = () => new Promise(requestAnimationFrame);
      const SMOOTH_MS = 30;
      // Waits for a short floor then consecutive smooth animation frames (capped at maxMs) rather than sleeping blindly.
      const waitSmooth = async (minMs, maxMs, smoothNeeded) => {
        const start = performance.now();
        if (minMs > 0) await wait(minMs);
        let last = await frame();
        let streak = 0;
        while (performance.now() - start < maxMs) {
          const now = await frame();
          const dt = now - last;
          last = now;
          if (dt <= SMOOTH_MS) {
            if (++streak >= smoothNeeded) return;
          } else {
            streak = 0;
          }
        }
      };

      g.holdQuality(true);
      document.querySelector(closeCard)?.click();
      // Skip the post-entry settle when a land declares no lazy sets and no standalone spaces were requested.
      if (declared().length > 0 || spaceIds.length > 0) {
        await waitSmooth(Math.min(300, settle), settle, 6);
      }

      // A lazy set may bring materials of its own. What it may not do is reuse one of the land's materials through a
      // mesh variant the land did not already warm: that links and builds a pipeline in the visible frame. Keep this
      // baseline for every set so an earlier set cannot hide the same gap in a later one. Clones have no shared identity,
      // so compare the material fields that identify a clone too; mesh instancing and colour deliberately stay outside the
      // signature because those are the variant differences this audit is meant to catch.
      const materialSignature = m =>
        [
          m.type,
          m.customProgramCacheKey?.() ?? '',
          m.vertexColors,
          m.flatShading,
          m.side,
          m.transparent,
          m.roughness,
          m.metalness,
          m.color?.getHex(),
          !!m.map,
          !!m.normalMap,
          !!m.roughnessMap,
          !!m.metalnessMap,
          !!m.emissiveMap,
          !!m.alphaMap,
        ].join(':');
      const land = g.space?.group && g.renderer?.properties && g.renderer?.info?.programs ? g.space : null,
        landMaterials = new Set(),
        landSignatures = new Set(),
        landPrograms = new Set(land ? g.renderer.info.programs : []);
      if (land)
        land.group.traverse(o => {
          if (!o.isMesh) return;
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
            if (!m) continue;
            landMaterials.add(m);
            landSignatures.add(materialSignature(m));
          }
        });

      const out = [];
      let threw = false;
      const measure = async (id, raise, suffix = '') => {
        await g.sets.prepare?.(id); // behind the curtain, so not in the window below
        await waitSmooth(Math.min(32, pause), pause, 3);
        const childCount = land && g.space === land ? land.group.children.length : 0;
        let last = await frame(),
          before = last;
        let longest = 0;
        let going = true;
        let error = null;
        const onError = e => {
          const reason = e.error ?? e.reason ?? e.message;
          error ??= String(reason?.message ?? reason ?? 'an error').slice(0, 200);
        };
        addEventListener('error', onError);
        addEventListener('unhandledrejection', onError);
        const began = performance.now();
        const watch = window.__pipelines,
          heldPipelines = new Set(),
          drawLogs = [];
        watch?.logDraws(true);
        let stood = false;
        const raised = Promise.resolve()
          .then(raise)
          .then(
            ok => (stood = !!ok),
            e => onError({ error: e }),
          )
          .finally(() => (going = false));
        try {
          while (going && !error && performance.now() - began < deadline) {
            const t = await frame();
            longest = Math.max(longest, t - last);
            // Under --trace, name each held frame in the trace (trace-held.cjs reads these windows), with its start in
            // Unix seconds so it can be laid beside a record of the host's load.
            const heldName = `held-frame ${id}${suffix} ${Math.round(t - last)} ms at ${((performance.timeOrigin + last) / 1000).toFixed(2)}`;
            if (markOver > 0 && t - last > markOver) performance.measure(heldName, { start: last, end: t });
            // Under --watch-pipelines, the pipelines first drawn from the frame before a held frame until it ended: the GPU
            // process runs a frame's draws after the page issued them, so a draw that holds it holds the next frame the page sees.
            if (watch && t - last > limit) {
              for (const e of watch.since(before - 5)) if (e.at <= t) heldPipelines.add(e);
              // the frames just drawn, each draw named, for a trace of the GPU process's commands to name the one that held it
              if (markOver > 0) drawLogs.push({ name: heldName, last, frames: watch.recent() });
            }
            before = last;
            last = t;
          }
          if (!going) await raised;
        } finally {
          removeEventListener('error', onError);
          removeEventListener('unhandledrejection', onError);
        }
        const row = { id: id + suffix, ms: Math.round(longest), took: Math.round(performance.now() - began), stood };
        row.from = Math.round(performance.timeOrigin + began);
        if (watch) {
          row.pipelines = watch.since(began).map(e => ({ ...e, at: Math.round(e.at - began) }));
          row.heldPipelines = [...heldPipelines].map(e => ({ ...e, at: Math.round(e.at - began) }));
          if (drawLogs.length) row.drawLogs = drawLogs;
          watch.logDraws(false);
        }
        if (land && g.space === land) {
          const unwarmed = [],
            seen = new Set();
          for (const root of land.group.children.slice(childCount))
            root.traverse(o => {
              if (!o.isMesh) return;
              for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
                if (!m || (!landMaterials.has(m) && !landSignatures.has(materialSignature(m)))) continue;
                const program = g.renderer.properties.get(m).currentProgram;
                if (!program || landPrograms.has(program)) continue;
                const signature = materialSignature(m),
                  key = `${signature}:${!!o.isInstancedMesh}:${!!o.instanceColor}`;
                if (seen.has(key)) continue;
                seen.add(key);
                unwarmed.push({ signature, instanced: !!o.isInstancedMesh, instanceColor: !!o.instanceColor });
              }
            });
          if (unwarmed.length) row.unwarmed = unwarmed;
        }
        if (error) {
          row.error = error;
          threw = true;
        } else if (going) row.timedOut = true;
        out.push(row);
      };

      // Seeded stream for a shuffled order (mulberry32), so an order that held can be raised again.
      let seed = Number(order) >>> 0;
      const random = () => {
        seed = (seed + 0x6d2b79f5) >>> 0;
        let t = seed;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      if (filter.length)
        for (const id of filter) {
          if (threw) break;
          if (declared().some(s => s.id === id)) await measure(id, () => g.sets.raise(id));
        }
      else if (!spaceIds.length)
        while (!threw) {
          // A set may declare others as the land fills in, so query declared sets afresh each turn.
          const left = declared().filter(s => !out.some(r => r.id === s.id));
          if (!left.length) break;
          const next =
            order === 'declared' ? left[0] : order === 'reverse' ? left[left.length - 1] : left[Math.floor(random() * left.length)];
          await measure(next.id, () => g.sets.raise(next.id));
        }
      for (const id of threw ? [] : spaceIds) {
        if (typeof g.enterVision !== 'function' || typeof g.leaveVision !== 'function')
          throw new Error('this page has no standalone-space journey');
        await measure(id, () => g.enterVision(id).then(() => g.space.id === id));
        g.leaveVision();
        for (let i = 0; i < 3600 && !g.space.flyable; i++) await wait(50);
        await measure(id, () => g.enterVision(id).then(() => g.space.id === id), ' (rebuild)');
        g.leaveVision();
        for (let i = 0; i < 3600 && !g.space.flyable; i++) await wait(50);
      }
      return out;
    },
    {
      d: debug,
      filter: only,
      spaceIds: spaces,
      settle: settleMs,
      pause: pauseMs,
      closeCard: INFO_CARD_PARTS.close,
      deadline: timeoutMs,
      order,
      markOver: markOverMs,
      limit: limitMs,
      own,
    },
  );
}

/**
 * Raises every declared lazy set on one or more addresses (or the subset in `only`, in its order) inside one browser
 * launch and reports frame-hold times. With `--compare`, judges only the sets named beside `<ENV>_BASE2`, by turns until each is decided.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]] CLI arguments (`[address[,...]] [id,id,...] [--spaces=...] [--order=...] [--trace=<file>] [--own=...] [--compare=...]`).
 * @param {string} [options.defaultAddress=''] Default route address.
 * @param {number} [options.limitMs=40] Frame-hold failure limit in milliseconds.
 * @param {number} [options.settleMs=4000] Maximum wait after entry for smooth arrival frames before measuring.
 * @param {number} [options.pauseMs=600] Maximum cooldown between consecutive set builds while waiting for smooth frames.
 * @param {number} [options.timeoutMs=60000] How long a set's raise may take before it is recorded as timed out.
 * @returns {Promise<boolean>} True when no set exceeded `limitMs` (or newly held in `--compare` mode), timed out or threw.
 */
async function runSetCost(
  driver,
  { argv = [], defaultAddress = '', limitMs = 40, settleMs = 4000, pauseMs = 600, timeoutMs = 60000 } = {},
) {
  const { chromium, shell, BASE, OUT, GPU, env, applyStorage, printLog, closeBrowser } = driver;
  const {
    addresses,
    only,
    spaces,
    order,
    own,
    trace,
    traceCommands,
    watchPipelines: watching,
    renewal,
    compare,
  } = parseSetCostArgs(argv, defaultAddress);
  // --fresh: each page's shaders under a salt no earlier page had, so the driver builds every pipeline as on a first visit
  const renewShaders = renewal.fresh || renewal.parallel ? await loadRenewShaders() : null;
  let pages = 0;
  // A relative trace goes to the driver's output folder, which a remote runner brings back.
  const tracePath = trace ? path.resolve(OUT || '.', trace) : '';
  // --trace-commands has the GPU process trace every GL command it runs, so a held frame names the command it waited in.
  const launch = traceCommands && tracePath ? { ...GPU, args: [...(GPU.args ?? []), '--enable-gpu-service-tracing'] } : GPU;
  const browser = await chromium.launch({ executablePath: shell, ...launch });
  const halts = watchHalts();
  try {
    const newBoundPage = async () => {
      const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
      await applyStorage(ctx, { quality: 'high', muted: '1' });
      if (watching) await ctx.addInitScript(watchPipelines, { debugName: driver.contract, mark: !!tracePath });
      if (renewShaders)
        await ctx.addInitScript(renewShaders, { salt: renewal.fresh ? saltFor(renewal, pages++) : 0, parallel: renewal.parallel });
      const page = await ctx.newPage();
      page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 200)));
      return page;
    };

    if (compare.length) {
      const base2 = process.env[env + '_BASE2'];
      if (!base2) throw new Error(`--compare requires ${env}_BASE2 (a reference build server)`);
      // One page inside one context: different ports give candidate and reference separate IndexedDB caches
      // while ensuring only one WebGL land ever draws at a time.
      const page = await newBoundPage();
      let loaded = false,
        failed = false;
      const visit = async (base, address, ids, tries = HALT_TRIES) => {
        const rows = await measureAddress(driver, page, {
          base,
          address,
          only: ids,
          spaces: [],
          order: 'declared',
          settleMs,
          pauseMs,
          timeoutMs,
          own,
          freshBlank: loaded,
        });
        loaded = true;
        const halted = rows.filter(row => halts.during(row)).map(row => row.id);
        if (!halted.length || !tries) return rows;
        console.log(`compare ${address}: raised while the run was held, once more: ${halted.join(', ')}`);
        return [...rows.filter(row => !halted.includes(row.id)), ...(await visit(base, address, halted, tries - 1))];
      };
      for (const { address, only: ids } of compare) {
        const runs = { address, candidate: [], ref: [] };
        let left = ids,
          entry;
        do {
          // reference first, then candidate, then the other way round: neither always finds the page the other left warm
          for (const base of runs.ref.length % 2 ? [BASE, base2] : [base2, BASE])
            runs[base === BASE ? 'candidate' : 'ref'].push(await visit(base, address, left));
          [entry] = formatSetCompareReport([runs], { limitMs }).entries;
          left = entry.undecided;
          if (left.length && !entry.failed) console.log(`compare ${address}: once more beside the reference: ${left.join(', ')}`);
        } while (left.length && !entry.failed);
        if (typeof printLog === 'function') await printLog(page);
        for (const line of formatSetCompareReport([runs], { limitMs }).lines) console.log(line);
        failed ||= entry.failed;
      }
      return !failed;
    }

    const page = await newBoundPage();
    let anyFailed = false;
    const drawLogs = [];
    for (let i = 0; i < addresses.length; i++) {
      const addr = addresses[i];
      if (addresses.length > 1) console.log(`--- ${addr} ---`);
      if (tracePath && i === 0) {
        fs.mkdirSync(path.dirname(tracePath), { recursive: true });
        const categories = traceCommands ? [...TRACE_CATEGORIES, 'gpu.decoder', 'disabled-by-default-gpu.decoder'] : TRACE_CATEGORIES;
        await browser.startTracing(page, { path: tracePath, screenshots: false, categories });
      }
      const rows = await measureAddress(driver, page, {
        base: BASE,
        address: addr,
        only,
        spaces,
        order,
        settleMs,
        pauseMs,
        timeoutMs,
        freshBlank: i > 0,
        markOverMs: tracePath ? limitMs : 0,
        limitMs,
        own,
      });
      for (const r of rows) if (r.drawLogs) drawLogs.push(...r.drawLogs.splice(0));
      if (tracePath && i === addresses.length - 1) {
        await browser.stopTracing();
        console.log(`trace written to ${tracePath}`);
        const events = await readHeldTrace(tracePath);
        for (const line of formatHeldFrames(summarizeHeldFrames(events))) console.log(line);
        if (drawLogs.length) {
          // each log is laid on the trace by its held window
          const at = new Map(measuredWindows(events).map(w => [w.name, w.ts]));
          const logs = drawLogs.filter(l => at.has(l.name)).map(l => ({ ...l, ts: at.get(l.name) }));
          for (const d of nameHeldDraws(events, logs))
            console.log(
              `trace: the GPU process ran ${d.call} for ${d.ms} ms${d.cpuMs == null ? '' : ` (cpu ${d.cpuMs} ms)`}: ${d.draw ? `frame ${d.frame}'s draw ${d.place}: ${d.draw}` : `draw ${d.place} of a frame not in the page's logs`}`,
            );
        }
      }
      if (order !== 'declared' && !only.length)
        console.log(
          `raised in ${order === 'reverse' ? 'reverse' : 'shuffled (seed ' + order + ')'} order: ${rows.map(r => r.id).join(', ')}`,
        );
      const report = formatSetCostReport(rows, { address: addr, limitMs });
      for (const line of report.lines) console.log(line);
      if (report.failed) anyFailed = true;
      // Print this land's page log before navigating to the next land (browser.close() prints the final land's log).
      if (i < addresses.length - 1 && typeof printLog === 'function') await printLog(page);
    }
    return !anyFailed;
  } finally {
    halts.end();
    await (typeof closeBrowser === 'function' ? closeBrowser(browser) : browser.close());
  }
}

module.exports = { parseSetCostArgs, formatSetCostReport, judgeHeld, formatSetCompareReport, runSetCost, watchHalts };
