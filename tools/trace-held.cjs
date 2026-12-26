// Where a held frame's time went, read from a Chromium trace: for each window a page named with a user-timing measure
// (`performance.measure('held-frame …', { start, end })`, as set-cost.cjs --trace writes one for every frame over its
// limit), sums each thread's busy time inside the window, in wall time and, where the trace has it, in the thread's own CPU
// time (a task long on the wall and short on the CPU waited: on the GPU, a lock, or another process), and names its longest
// tasks with the chain of their heaviest children. It reads every process the trace holds: the page's renderer, the GPU
// process (its main thread runs ANGLE and the command buffers), the browser and the display compositor.
//
//   node tools/trace-held.cjs <trace.json[.gz]> [--prefix=held-frame] [--min-ms=2] [--tasks=3]
//   const { summarizeHeldFrames } = require('roamwright/tools/trace-held.cjs');
'use strict';

const fs = require('fs');
const readline = require('readline');
const zlib = require('zlib');

/**
 * Builds each thread's nested slices from a trace's complete (`X`) and begin/end (`B`/`E`) events, and names threads
 * and processes from the trace's metadata.
 *
 * @param {Array<object>} events Chrome trace events (`traceEvents`).
 * @returns {Map<string, { process: string, thread: string, slices: Array<object> }>} Per `pid:tid`, the top-level
 *   slices (`{ name, ts, end, cpu, children }`, times in microseconds, `cpu` null where the trace has no thread time).
 */
function threadSlices(events) {
  const processNames = new Map(),
    threadNames = new Map(),
    flat = new Map(),
    open = new Map();
  const add = (key, slice) => {
    if (!flat.has(key)) flat.set(key, []);
    flat.get(key).push(slice);
  };
  for (const e of events) {
    if (e.ph === 'M') {
      if (e.name === 'process_name') processNames.set(e.pid, e.args?.name ?? '');
      else if (e.name === 'thread_name') threadNames.set(`${e.pid}:${e.tid}`, e.args?.name ?? '');
      continue;
    }
    const key = `${e.pid}:${e.tid}`;
    if (e.ph === 'X' && Number.isFinite(e.dur)) {
      add(key, { name: e.name, ts: e.ts, end: e.ts + e.dur, cpu: Number.isFinite(e.tdur) ? e.tdur : null, children: [] });
    } else if (e.ph === 'B') {
      if (!open.has(key)) open.set(key, []);
      open.get(key).push(e);
    } else if (e.ph === 'E') {
      const begin = open.get(key)?.pop();
      if (!begin) continue;
      const cpu = Number.isFinite(begin.tts) && Number.isFinite(e.tts) ? e.tts - begin.tts : null;
      add(key, { name: begin.name, ts: begin.ts, end: e.ts, cpu, children: [] });
    }
  }
  const threads = new Map();
  for (const [key, slices] of flat) {
    // Parents first: earlier start, and of two starting together the longer one.
    slices.sort((a, b) => a.ts - b.ts || b.end - a.end);
    const top = [],
      stack = [];
    for (const s of slices) {
      while (stack.length && stack[stack.length - 1].end <= s.ts) stack.pop();
      const parent = stack[stack.length - 1];
      if (parent && s.end <= parent.end) parent.children.push(s);
      else {
        stack.length = 0;
        top.push(s);
      }
      stack.push(s);
    }
    const pid = Number(key.split(':')[0]);
    threads.set(key, { process: processNames.get(pid) ?? `pid ${pid}`, thread: threadNames.get(key) ?? key, slices: top });
  }
  return threads;
}

/**
 * Finds the windows a page named with user-timing measures whose name starts with `prefix` (async `b`/`e` pairs, matched
 * by name and id).
 *
 * @param {Array<object>} events Chrome trace events.
 * @param {string} [prefix='held-frame'] Measure name prefix.
 * @returns {Array<{ name: string, ts: number, end: number }>} Windows in microseconds, in time order.
 */
function measuredWindows(events, prefix = 'held-frame') {
  const begins = new Map(),
    windows = [];
  for (const e of events) {
    if ((e.ph !== 'b' && e.ph !== 'e') || typeof e.name !== 'string' || !e.name.startsWith(prefix)) continue;
    const key = `${e.name}|${e.id ?? e.id2?.local ?? e.id2?.global ?? ''}`;
    if (e.ph === 'b') begins.set(key, e.ts);
    else if (begins.has(key)) {
      windows.push({ name: e.name, ts: begins.get(key), end: e.ts });
      begins.delete(key);
    }
  }
  return windows.sort((a, b) => a.ts - b.ts);
}

const overlap = (s, from, to) => Math.max(0, Math.min(s.end, to) - Math.max(s.ts, from));

// The chain of heaviest children under a slice, inside the window: "A 40 > B 38 > C 30" (ms).
function heavyChain(slice, from, to, depth = 6) {
  const parts = [];
  let s = slice;
  for (let i = 0; s && i < depth; i++) {
    const ms = overlap(s, from, to) / 1000;
    parts.push(`${s.name} ${ms.toFixed(1)}${s.cpu != null && i === 0 ? ` (cpu ${(s.cpu / 1000).toFixed(1)})` : ''}`);
    let next = null;
    for (const c of s.children) if (!next || overlap(c, from, to) > overlap(next, from, to)) next = c;
    s = next && overlap(next, from, to) > 0 ? next : null;
  }
  return parts.join(' > ');
}

/**
 * Summarizes where each named window's time went, thread by thread.
 *
 * @param {Array<object>|{ traceEvents: Array<object> }} trace Chrome trace (array or object form).
 * @param {object} [options]
 * @param {string} [options.prefix='held-frame'] Measure name prefix naming the windows.
 * @param {number} [options.minMs=2] Least busy time, in ms, for a thread to be listed.
 * @param {number} [options.tasks=3] Longest tasks listed per thread.
 * @returns {Array<{ name: string, ms: number, threads: Array<{ process: string, thread: string, busyMs: number,
 *   cpuMs: number|null, tasks: string[] }> }>} One entry per window, threads busiest first.
 */
function summarizeHeldFrames(trace, { prefix = 'held-frame', minMs = 2, tasks = 3 } = {}) {
  const events = Array.isArray(trace) ? trace : (trace?.traceEvents ?? []);
  const threads = threadSlices(events);
  return measuredWindows(events, prefix).map(w => {
    const rows = [];
    for (const t of threads.values()) {
      const inside = t.slices.filter(s => overlap(s, w.ts, w.end) > 0);
      if (!inside.length) continue;
      const busy = inside.reduce((sum, s) => sum + overlap(s, w.ts, w.end), 0);
      if (busy / 1000 < minMs) continue;
      // CPU time is known only for whole slices: scale each by the share of it inside the window.
      const timed = inside.filter(s => s.cpu != null);
      const cpu = timed.length ? timed.reduce((sum, s) => sum + (s.cpu * overlap(s, w.ts, w.end)) / Math.max(1, s.end - s.ts), 0) : null;
      const longest = [...inside].sort((a, b) => overlap(b, w.ts, w.end) - overlap(a, w.ts, w.end)).slice(0, tasks);
      rows.push({
        process: t.process,
        thread: t.thread,
        busyMs: Math.round(busy / 100) / 10,
        cpuMs: cpu == null ? null : Math.round(cpu / 100) / 10,
        tasks: longest.map(s => heavyChain(s, w.ts, w.end)),
      });
    }
    rows.sort((a, b) => b.busyMs - a.busyMs);
    return { name: w.name, ms: Math.round((w.end - w.ts) / 100) / 10, threads: rows };
  });
}

/**
 * Formats `summarizeHeldFrames` output as report lines.
 *
 * @param {ReturnType<typeof summarizeHeldFrames>} summary
 * @returns {string[]}
 */
function formatHeldFrames(summary) {
  const lines = [];
  if (!summary.length) lines.push('trace: no held frame was marked in the trace');
  for (const w of summary) {
    lines.push(`trace: ${w.name}: a ${w.ms} ms window`);
    for (const t of w.threads) {
      lines.push(`  ${t.process} / ${t.thread}: busy ${t.busyMs} ms${t.cpuMs == null ? '' : `, cpu ${t.cpuMs} ms`}`);
      for (const task of t.tasks) lines.push(`    ${task}`);
    }
  }
  return lines;
}

/**
 * Names the draws that held the GPU process: a WebGL draw command that ran `minMs` or longer on the GPU process's side of a
 * trace recorded with its GL commands (Chrome's `--enable-gpu-service-tracing`), counted back to the page's draw log
 * (pipeline-watch.cjs `logDraws`): before each frame's first draw the page sent a run of `glHint` calls, as many as the
 * frame's number modulo 4 plus one, so the run before a long draw gives its frame and the draws since, its place there.
 *
 * @param {Array<object>} events Trace events (all of them, or what `readHeldTrace` kept).
 * @param {Array<{ ts: number, last: number, frames: Array<{ seq: number, t: number, draws: string[] }> }>} logs Draw logs
 *   the page took at held frames: `ts` the held window's start in the trace (microseconds), `last` the same moment in the
 *   page's clock (ms), so the page's frame times can be laid on the trace's.
 * @param {{ minMs?: number }} [options]
 * @returns {Array<{ ts: number, ms: number, cpuMs: number|null, call: string, frame: number|null, place: number,
 *   draw: string|null }>} Each long draw, with the page's name for it where its frame was in a log.
 */
function nameHeldDraws(events, logs, { minMs = 8 } = {}) {
  // Only the page's own commands: a WebGL context's flushes, not the raster or display compositor's.
  const flushes = events.filter(
    e => e.ph === 'X' && e.name === 'CommandBufferService:PutChanged' && String(e.args?.handler ?? '').startsWith('.WebGL'),
  );
  const inFlush = e => flushes.some(f => f.pid === e.pid && f.tid === e.tid && e.ts >= f.ts && e.ts <= f.ts + f.dur);
  const calls = events
    .filter(e => e.ph === 'X' && /^TraceGLAPI::gl(Hint|Draw|MultiDraw)/.test(e.name) && inFlush(e))
    .sort((a, b) => a.ts - b.ts);
  const named = [];
  for (let i = 0; i < calls.length; i++) {
    const e = calls[i];
    if (e.name.endsWith('glHint') || e.dur < minMs * 1000) continue;
    let place = 0,
      j = i - 1;
    while (j >= 0 && !calls[j].name.endsWith('glHint')) {
      place++;
      j--;
    }
    let run = 0;
    while (j >= 0 && calls[j].name.endsWith('glHint')) {
      run++;
      j--;
    }
    let found = null;
    if (run > 0)
      for (const log of logs) {
        const offset = log.ts - log.last * 1000;
        for (const f of log.frames) {
          if (f.seq % 4 !== run - 1 || f.draws.length <= place || f.t * 1000 + offset > e.ts) continue;
          if (!found || f.t * 1000 + offset > found.at) found = { at: f.t * 1000 + offset, frame: f.seq, draw: f.draws[place] };
        }
      }
    named.push({
      ts: e.ts,
      ms: Math.round(e.dur / 100) / 10,
      cpuMs: Number.isFinite(e.tdur) ? Math.round(e.tdur / 100) / 10 : null,
      call: e.name.slice('TraceGLAPI::'.length),
      frame: found?.frame ?? null,
      place,
      draw: found?.draw ?? null,
    });
  }
  return named;
}

// Each event of a trace file, one at a time: Chrome writes one event a line, so a trace past V8's longest string
// (512 MB, easily reached with the GPU command categories) is read line by line; any other layout is parsed whole.
async function* traceEvents(file) {
  let stream = fs.createReadStream(file);
  if (file.endsWith('.gz')) stream = stream.pipe(zlib.createGunzip());
  const lines = readline.createInterface({ input: stream, crlfDelay: Infinity });
  let first = true,
    whole = null;
  for await (const raw of lines) {
    if (whole !== null) {
      whole.push(raw);
      continue;
    }
    if (first) {
      first = false;
      if (raw.trim() === '{"traceEvents":[') continue;
      whole = [raw];
      continue;
    }
    const line = raw.trim().replace(/,$/, '');
    if (!line.startsWith('{"')) continue;
    try {
      yield JSON.parse(line);
    } catch {
      // the closing line, or a line holding the trace's metadata
    }
  }
  if (whole !== null) {
    const trace = JSON.parse(whole.join('\n'));
    yield* Array.isArray(trace) ? trace : (trace.traceEvents ?? []);
  }
}

/**
 * Reads a trace file (plain or gzipped) in two passes, keeping only what `summarizeHeldFrames` needs: the metadata,
 * the named windows, and the events within `padMs` of one, so a trace of any size can be summarized.
 *
 * @param {string} file Trace path (`.json` or `.json.gz`).
 * @param {object} [options]
 * @param {string} [options.prefix='held-frame'] Measure name prefix naming the windows.
 * @param {number} [options.padMs=1000] Events kept this far either side of a window (begin/end pairs must both land).
 * @returns {Promise<Array<object>>} The kept events.
 */
async function readHeldTrace(file, { prefix = 'held-frame', padMs = 1000 } = {}) {
  const named = e => (e.ph === 'b' || e.ph === 'e') && typeof e.name === 'string' && e.name.startsWith(prefix);
  const marks = [];
  for await (const e of traceEvents(file)) if (named(e)) marks.push(e);
  const windows = measuredWindows(marks, prefix).map(w => [w.ts - padMs * 1000, w.end + padMs * 1000]);
  const kept = [];
  if (!windows.length) return kept;
  for await (const e of traceEvents(file)) {
    if (e.ph === 'M' || named(e)) kept.push(e);
    else if (e.ph === 'X' || e.ph === 'B' || e.ph === 'E') {
      const end = e.ts + (e.dur ?? 0);
      if (windows.some(([from, to]) => end >= from && e.ts <= to)) kept.push(e);
    }
  }
  return kept;
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  const file = argv.find(a => !a.startsWith('--'));
  const flag = (name, fallback) => argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
  if (!file) {
    console.error('usage: node tools/trace-held.cjs <trace.json> [--prefix=held-frame] [--min-ms=2] [--tasks=3]');
    process.exitCode = 2;
  } else {
    const prefix = flag('prefix', 'held-frame');
    readHeldTrace(file, { prefix }).then(events => {
      const summary = summarizeHeldFrames(events, { prefix, minMs: Number(flag('min-ms', 2)), tasks: Number(flag('tasks', 3)) });
      for (const line of formatHeldFrames(summary)) console.log(line);
    });
  }
}

/** What a trace records to tell what a held frame waited for: the page's own thread, the collections, the compositor and the card. */
const HELD_TRACE_CATEGORIES = [
  'devtools.timeline',
  'disabled-by-default-devtools.timeline',
  'disabled-by-default-devtools.timeline.frame',
  'disabled-by-default-v8.gc',
  'blink',
  'blink.user_timing',
  'cc',
  'viz',
  'gpu',
  'gpu.angle',
  'disabled-by-default-gpu.service',
  'toplevel',
];

module.exports = {
  HELD_TRACE_CATEGORIES,
  threadSlices,
  measuredWindows,
  summarizeHeldFrames,
  formatHeldFrames,
  readHeldTrace,
  nameHeldDraws,
};
