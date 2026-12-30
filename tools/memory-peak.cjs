// The most memory a page takes while it starts (`runMemoryPeak`): the physical footprint of its renderer and graphics processes,
// what script, its arrays, each worker and the card hold by loading step, and who made what is held at the worst moment.
'use strict';
const { spawn } = require('node:child_process');
const { summarizeSamplingProfile } = require('./memory-audit.cjs');

const MEGABYTE = 1e6;
const inMB = bytes => (bytes / MEGABYTE).toFixed(0).padStart(5);

// Twice in half a second the footprint (what the system ends a process for, not its resident pages) of a browser's children.
const FOOTPRINTS = `
import ctypes, re, subprocess, sys, time
lib = ctypes.CDLL("/usr/lib/libproc.dylib")
def foot(pid):
    b = (ctypes.c_uint64 * 60)()
    return b[9] if lib.proc_pid_rusage(pid, 4, ctypes.byref(b)) == 0 else 0
kinds, looked = {}, 0
while True:
    now = time.time()
    if now - looked > 0.7:
        looked = now
        ps = subprocess.run(["ps", "-axo", "pid=,ppid=,command="], capture_output=True, text=True).stdout
        kinds = {int(p): k for p, up, k in re.findall(r"^\\s*(\\d+)\\s+(\\d+) .*--type=(renderer|gpu-process)", ps, re.M) if up == sys.argv[1]}
    row = {"renderer": 0, "gpu-process": 0}
    for pid, kind in kinds.items(): row[kind] = max(row[kind], foot(pid))
    print(int(now * 1000), row["renderer"], row["gpu-process"], flush=True)
    time.sleep(0.2)
`;

/** Runs in the page before its code: who made the large arrays that are not collected yet, at the worst moment. */
function watchArrays() {
  const book = { total: 0, most: 0, atMost: [] },
    held = new Map();
  let next = 0;
  const makers = () =>
    (new Error().stack ?? '')
      .split('\n')
      .slice(3)
      .map(line =>
        line
          .trim()
          .replace(/^at (async |new )?/, '')
          .replace(/\(?https?:\/\/[^)]*\/([^/?):]+)[^):]*(:\d+)(:\d+)\)?/, '$1$2$3'),
      ) // prettier-ignore
      .filter(line => line && !/^(TypedArray\.|Array\.(map|forEach)|Object\.construct)/.test(line))
      .slice(0, 5)
      .join(' < ');
  const gone = new FinalizationRegistry(key => {
    book.total -= held.get(key)?.bytes ?? 0;
    held.delete(key);
  });
  book.note = (buffer, maker) => {
    const key = ++next;
    held.set(key, { bytes: buffer.byteLength, maker });
    book.total += buffer.byteLength;
    gone.register(buffer, key);
    if (book.total <= book.most * 1.02) return;
    book.most = book.total;
    book.atMost = book.now();
  };
  book.now = () => {
    const by = new Map();
    for (const made of held.values()) by.set(made.maker, (by.get(made.maker) ?? 0) + made.bytes);
    return [...by].sort((a, b) => b[1] - a[1]).slice(0, 60);
  };
  for (const name of [
    'Float32Array',
    'Float64Array',
    'Uint32Array',
    'Int32Array',
    'Uint16Array',
    'Int16Array',
    'Uint8Array',
    'Int8Array',
    'Uint8ClampedArray',
  ]) {
    const Kind = globalThis[name];
    const Noted = (globalThis[name] = new Proxy(Kind, {
      construct(target, args, newTarget) {
        const array = Reflect.construct(target, args, newTarget);
        if (!(args[0] instanceof ArrayBuffer) && array.byteLength >= 32768) book.note(array.buffer, makers());
        return array;
      },
    }));
    Kind.prototype.constructor = Noted;
  }
  return book;
}

/** Runs in the page before its scripts: counts what is live by who made it. Large arrays, workers' answers and the card's stores. */
function watchMemory({ cores, who }) {
  Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => cores, configurable: true });
  globalThis.roamwrightCores = cores; // whatever the runner said
  const book = (window.__memory = { card: { buffers: 0, textures: 0, targets: 0 }, cardMost: 0 });
  // ── the card ──
  const Gl = WebGL2RenderingContext.prototype,
    sizes = new WeakMap(),
    bound = new Map();
  const count = (kind, object, key, bytes) => {
    if (!object) return;
    let parts = sizes.get(object);
    if (!parts) sizes.set(object, (parts = new Map()));
    book.card[kind] += bytes - (parts.get(key) ?? 0);
    parts.set(key, bytes);
    book.cardMost = Math.max(book.cardMost, book.card.buffers + book.card.textures + book.card.targets);
  };
  const drop = (kind, object) => {
    for (const bytes of sizes.get(object)?.values() ?? []) book.card[kind] -= bytes;
    sizes.delete(object);
  };
  const wrap = (name, before) => {
    const was = Gl[name];
    Gl[name] = function (...args) {
      before.call(this, args);
      return was.apply(this, args);
    };
  };
  const side = target => (target >= 0x8515 && target <= 0x851a ? 0x8513 : target);
  const active = { unit: 0 };
  wrap('activeTexture', ([unit]) => (active.unit = unit));
  wrap('bindBuffer', ([target, buffer]) => bound.set(target, buffer));
  wrap('bindVertexArray', () => bound.delete(0x8893));
  wrap('bindTexture', ([target, texture]) => bound.set(`${active.unit} ${target}`, texture));
  wrap('bindRenderbuffer', ([, buffer]) => bound.set('render', buffer));
  wrap('bufferData', function ([target, data]) {
    const buffer = bound.get(target) ?? this.getParameter(target === 0x8893 ? 0x8895 : 0x8894);
    count('buffers', buffer, 0, typeof data === 'number' ? data : (data?.byteLength ?? 0));
  });
  const PER = { 0x8058: 4, 0x8c43: 4, 0x881a: 8, 0x8814: 16, 0x8229: 1, 0x822b: 2, 0x822d: 2, 0x822e: 4, 0x822f: 4, 0x8230: 8, 0x8c3a: 4, 0x8c3d: 4, 0x81a5: 2, 0x81a6: 4, 0x8cac: 4, 0x88f0: 4, 0x8cad: 8, 0x8051: 3, 0x1908: 4, 0x8059: 4 }; // prettier-ignore
  const per = format => PER[format] ?? 4;
  const texture = target => bound.get(`${active.unit} ${side(target)}`);
  wrap('texStorage2D', ([target, levels, format, w, h]) =>
    count('textures', texture(target), 'all', w * h * per(format) * (levels > 1 ? 4 / 3 : 1) * (target === 0x8513 ? 6 : 1)),
  );
  wrap('texStorage3D', ([target, levels, format, w, h, d]) =>
    count('textures', texture(target), 'all', w * h * d * per(format) * (levels > 1 ? 4 / 3 : 1)),
  );
  wrap('texImage2D', args => {
    const [target, level, format] = args,
      [w, h] = args.length >= 9 ? [args[3], args[4]] : [args.at(-1)?.width ?? 0, args.at(-1)?.height ?? 0];
    count('textures', texture(target), `${target} ${level}`, w * h * per(format));
  });
  wrap('texImage3D', ([target, level, format, w, h, d]) =>
    count('textures', texture(target), `${target} ${level}`, w * h * d * per(format)),
  );
  wrap('generateMipmap', ([target]) => {
    const object = texture(target),
      parts = sizes.get(object);
    if (parts && !parts.has('all'))
      count('textures', object, 'mips', [...parts].reduce((sum, [key, bytes]) => sum + (/ 0$/.test(key) ? bytes : 0), 0) / 3);
  });
  wrap('renderbufferStorage', ([, format, w, h]) => count('targets', bound.get('render'), 0, w * h * per(format)));
  wrap('renderbufferStorageMultisample', ([, samples, format, w, h]) =>
    count('targets', bound.get('render'), 0, w * h * per(format) * Math.max(1, samples)),
  );
  wrap('deleteBuffer', ([buffer]) => buffer && drop('buffers', buffer));
  wrap('deleteTexture', ([object]) => object && drop('textures', object));
  wrap('deleteRenderbuffer', ([object]) => object && drop('targets', object));

  // what each worker is asked is always kept, so that a page that never plays can say what it waits for; who made what only with `who`
  const { note } = who ? (book.arrays = watchArrays()) : {};
  const { set, get } = Object.getOwnPropertyDescriptor(Worker.prototype, 'onmessage'),
    { postMessage } = Worker.prototype;
  const asked = new WeakMap(),
    jobs = (book.jobs = []),
    jobsNow = (book.asked = []); // each worker's, in turn
  Worker.prototype.postMessage = function (message, ...rest) {
    if (!asked.has(this)) {
      asked.set(this, []);
      jobs.push((this.jobs = []));
      jobsNow.push(asked.get(this));
    }
    asked.get(this).push(message?.job + ' ' + (message?.input?.id ?? ''));
    this.jobs.push(message?.job + (message?.input?.id ?? message?.input?.city ?? ''));
    return postMessage.call(this, message, ...rest);
  };
  Object.defineProperty(Worker.prototype, 'onmessage', {
    get,
    set(listener) {
      set.call(
        this,
        listener &&
          (event => {
            const job = asked.get(this)?.shift(),
              seen = new Set(),
              visit = value => {
                if (!value || typeof value !== 'object' || seen.has(value)) return;
                seen.add(value);
                const buffer = ArrayBuffer.isView(value) ? value.buffer : value instanceof ArrayBuffer ? value : null;
                if (!buffer) for (const part of Object.values(value)) visit(part);
                else if (!seen.has(buffer) || buffer === value) {
                  seen.add(buffer);
                  if (buffer.byteLength >= 4096) note(buffer, `from a worker: ${job}`);
                }
              };
            if (note) visit(event.data?.result);
            listener.call(this, event);
          }),
      );
    },
  });
}

/**
 * Opens a page as a new visitor, then again as one who comes back, and prints the most each kind of memory came to.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.addresses=['']] Pages to open.
 * @param {string} [options.quality='medium']
 * @param {number} [options.cores=4] Logical processors the page is told of; its pool takes one fewer.
 * @param {number} [options.visits=2] 1 for a first visit alone.
 * @param {number} [options.seconds=6] How long to go on watching once the page plays.
 * @param {boolean} [options.who=false] Whether to name who made the arrays held at the worst moment. It costs memory of its own.
 * @param {boolean} [options.steps=false] Whether to print each loading step's most.
 * @param {string} [options.base2] A second build's address: each place is then opened in both by turns, since times and peaks of two
 *   runs cannot be compared.
 * @param {string} [options.stepText] Selector of the element that says which step the loading is at.
 */
async function runMemoryPeak(
  driver,
  {
    addresses = [''],
    quality = 'medium',
    cores = 4,
    visits = 2,
    seconds = 6,
    who = false,
    steps = false,
    base2 = '',
    stepText = '.ld-bar span',
  } = {},
) {
  const rows = [];
  const builds = base2
    ? [
        ['other', base2],
        ['this', undefined],
      ]
    : [['', undefined]];
  for (const address of addresses)
    for (const [build, base] of builds) {
      const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
      const { processInfo } = await (await browser.newBrowserCDPSession()).send('SystemInfo.getProcessInfo'),
        browserPid = processInfo.find(({ type }) => type === 'browser').id;
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      await driver.applyStorage(context, { quality, muted: '1' });
      await context.addInitScript({ content: `${watchArrays}\n(${watchMemory})(${JSON.stringify({ cores, who })});` });
      for (let visit = 1; visit <= visits; visit++) {
        const seen = await watchVisit(driver, browserPid, context, address, { base, seconds, who, steps, stepText }).catch(error => ({
          failed: error.message,
        }));
        if (seen.failed) {
          console.log(`NEVER PLAYED ${build} visit ${visit}, ${seen.failed}`);
          process.exitCode = 1;
        } else rows.push({ address, build, visit, ...seen });
      }
      await driver.closeBrowser(browser);
    }
  console.log(
    '\nMB at most:                       page  graphics | script  arrays  workers  card(buffers textures targets) | after  page graphics | held after collection: script arrays, workers (how many) script arrays | ready ms',
  );
  for (const r of rows)
    console.log(
      `${(r.address || 'title').slice(0, 26).padEnd(27)} ${r.build.padEnd(5)} visit ${r.visit} ${inMB(r.renderer)} ${inMB(r.gpu)}   | ${inMB(r.used)}  ${inMB(r.arrays)}  ${inMB(r.workers)}   ${inMB(r.card)} (${inMB(r.cardAt.buffers)} ${inMB(r.cardAt.textures)} ${inMB(r.cardAt.targets)})       | ${inMB(r.after[0])} ${inMB(r.after[1])}   | ${r.collected.slice(0, 2).map(inMB).join('')}, (${r.workerCount})${r.collected.slice(2).map(inMB).join('')}  | ${r.ready}`,
    );
  return rows;
}

// What the page and its workers still hold once their garbage is gone: [script, arrays, workers' script, workers' arrays].
async function stillHeld(cdp, workers, askWorker) {
  for (let i = 0; i < 2; i++) await cdp.send('HeapProfiler.collectGarbage');
  const page = await cdp.send('Runtime.getHeapUsage'),
    sum = [page.usedSize, page.backingStorageSize ?? 0, 0, 0];
  for (const [sessionId, waiting] of workers) {
    await askWorker(sessionId, waiting, 'HeapProfiler.collectGarbage');
    const u = await askWorker(sessionId, waiting);
    sum[2] += u?.usedSize ?? 0;
    sum[3] += u?.backingStorageSize ?? 0;
  }
  return sum;
}

async function watchVisit(driver, browserPid, context, address, { base, seconds, who, steps, stepText }) {
  const page = await context.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
  const cdp = await context.newCDPSession(page);
  const workers = new Map(),
    names = new Map(), // each worker's number
    makersOf = new Map(); // and who made what it held at its worst
  cdp.on('Target.attachedToTarget', ({ sessionId, targetInfo }) => {
    if (targetInfo.type !== 'worker') return;
    workers.set(sessionId, new Map());
    names.set(sessionId, names.size + 1);
    if (!who) return;
    tellWorker(sessionId, 'HeapProfiler.startSampling', { samplingInterval: 65536 });
  });
  cdp.on('Target.detachedFromTarget', ({ sessionId }) => workers.delete(sessionId));
  let id = 0;
  cdp.on('Target.receivedMessageFromTarget', ({ sessionId, message }) => {
    const answer = JSON.parse(message);
    workers.get(sessionId)?.get(answer.id)?.(answer.result);
    workers.get(sessionId)?.delete(answer.id);
  });
  await cdp.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: false });
  function tellWorker(sessionId, method, params = {}) {
    cdp.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id: ++id, method, params }) }).catch(() => {});
    return id;
  }
  const askWorker = (sessionId, waiting, method = 'Runtime.getHeapUsage', params) =>
    new Promise(keep => {
      waiting.set(tellWorker(sessionId, method, params), keep);
      setTimeout(keep, 1500, null); // a worker at a long job answers when it is done: its last figure stands meanwhile
    });
  const feet = spawn('python3', ['-c', FOOTPRINTS, String(browserPid)], { stdio: ['ignore', 'pipe', 'inherit'] });
  const most = { renderer: 0, gpu: 0, used: 0, arrays: 0, workers: 0, card: 0, cardAt: {} },
    byStep = new Map(),
    last = {},
    trace = [];
  let step = '',
    foot = [0, 0];
  const noteStep = () => {
    const at = byStep.get(step) ?? { renderer: 0, gpu: 0, arrays: 0, used: 0, workers: 0, card: 0, count: 0 };
    byStep.set(step, at);
    for (const key of ['renderer', 'gpu', 'arrays', 'used', 'workers', 'card']) at[key] = Math.max(at[key], last[key] ?? 0);
    at.count = Math.max(at.count, workers.size);
  };
  feet.stdout.on('data', data => {
    for (const line of String(data).trim().split('\n')) {
      const [at, renderer, gpu] = line.split(' ').map(Number);
      foot = [renderer, gpu];
      Object.assign(last, { renderer, gpu });
      most.renderer = Math.max(most.renderer, renderer);
      most.gpu = Math.max(most.gpu, gpu);
      trace.push([at, renderer, gpu]);
      noteStep();
    }
  });
  const held = new Map(),
    jobMost = new Map(); // by job, the most a worker held while it was at it: [script, arrays]
  async function noteJob(sessionId, { usedSize, backingStorageSize = 0 }) {
    const job = await page.evaluate(n => window.__memory.asked[n]?.[0], names.get(sessionId) - 1).catch(() => null),
      was = jobMost.get(job ?? 'at rest') ?? [0, 0];
    jobMost.set(job ?? 'at rest', [Math.max(was[0], usedSize), Math.max(was[1], backingStorageSize)]);
  }
  let watching = true;
  const looking = (async () => {
    while (watching) {
      const [heap, own] = await Promise.all([
        cdp.send('Runtime.getHeapUsage').catch(() => null),
        page.evaluate(([selector]) => ({ ...window.__memory?.card, most: window.__memory?.cardMost, step: document.querySelector(selector)?.textContent ?? '' }), [stepText]).catch(() => null), // prettier-ignore
        ...[...workers].map(async ([sessionId, waiting]) => {
          const u = await askWorker(sessionId, waiting);
          if (!u) return;
          const bytes = (u.usedSize ?? 0) + (u.backingStorageSize ?? 0),
            before = makersOf.get(sessionId);
          held.set(sessionId, bytes);
          if (who) await noteJob(sessionId, u);
          if (!who || bytes < (before?.bytes ?? 0) * 1.1 || bytes < 40 * MEGABYTE) return;
          const jobs = await page.evaluate(n => window.__memory.jobs[n]?.slice(-4), names.get(sessionId) - 1).catch(() => null),
            sampled = await askWorker(sessionId, waiting, 'HeapProfiler.getSamplingProfile');
          makersOf.set(sessionId, { bytes, used: u.usedSize, arrays: u.backingStorageSize ?? 0, step, jobs, objects: sampled?.profile ? summarizeSamplingProfile(sampled.profile) : (before?.objects ?? []) }); // prettier-ignore
        }),
      ]);
      for (const sessionId of held.keys()) if (!workers.has(sessionId)) held.delete(sessionId);
      last.workers = [...held.values()].reduce((sum, bytes) => sum + bytes, 0);
      most.workers = Math.max(most.workers, last.workers);
      if (heap) {
        last.used = heap.usedSize;
        last.arrays = heap.backingStorageSize ?? 0;
        most.used = Math.max(most.used, last.used);
        most.arrays = Math.max(most.arrays, last.arrays);
      }
      if (own) {
        step = own.step;
        last.card = (own.buffers ?? 0) + (own.textures ?? 0) + (own.targets ?? 0);
        if (last.card > most.card) most.cardAt = own;
        most.card = Math.max(most.card, last.card, own.most ?? 0);
      }
      noteStep();
      await new Promise(done => setTimeout(done, 120));
    }
  })();
  const began = Date.now();
  const troubles = [];
  page.on('pageerror', error => troubles.push(error.message));
  page.on('console', message => /^(error|warning)$/.test(message.type()) && troubles.push(message.text()));
  await driver.enter(page, driver.routeUrl(address, { base })).catch(async error => {
    // a page that never plays says where it stands: its step, what each worker was asked and has not answered, and what it said
    const unanswered = await page.evaluate(() => window.__memory.asked).catch(() => null);
    watching = false;
    feet.kill();
    await page.close().catch(() => {});
    throw new Error(
      `${address}: ${error.message.split('\n')[0]} at "${step}"; not answered: ${JSON.stringify(unanswered)}; said: ${troubles.slice(-8).join(' | ')}`,
    );
  });
  const ready = Date.now() - began;
  await page.waitForTimeout(seconds * 1000);
  watching = false;
  await looking;
  const after = foot,
    collected = await stillHeld(cdp, workers, askWorker);
  if (steps) {
    console.log(`\n${address || 'title'}: the most of each step, MB: page, graphics | script, arrays, workers (how many) | card`);
    for (const [name, s] of byStep) console.log(`  ${(name || '(none)').slice(0, 44).padEnd(45)} ${inMB(s.renderer)} ${inMB(s.gpu)} | ${inMB(s.used)} ${inMB(s.arrays)} ${inMB(s.workers)} (${s.count}) | ${inMB(s.card)}`); // prettier-ignore
  }
  if (who) {
    const [bytes, makers] = await page.evaluate(() => [window.__memory.arrays.most, window.__memory.arrays.atMost]);
    console.log(`\n${address || 'title'}: arrays not yet collected at the worst moment, ${inMB(bytes)} MB, by maker`);
    for (const [maker, size] of makers) console.log(`  ${(size / MEGABYTE).toFixed(1).padStart(6)}  ${maker.slice(0, 260)}`);
    await page.waitForTimeout(400); // the collected are struck off a moment later
    console.log(`\n${address || 'title'}: arrays held once the garbage is gone, by maker`);
    for (const [maker, size] of (await page.evaluate(() => window.__memory.arrays.now())).slice(0, 40)) console.log(`  ${(size / MEGABYTE).toFixed(1).padStart(6)}  ${maker.slice(0, 200)}`); // prettier-ignore
    console.log('\nthe most a worker held while at each job, MB: script, arrays');
    for (const [job, [script, arrays]] of [...jobMost].sort((a, b) => b[1][1] - a[1][1]).slice(0, 25)) console.log(`  ${inMB(script)} ${inMB(arrays)}  ${job}`); // prettier-ignore
    for (const [sessionId, { bytes, used, arrays, step: at, jobs, objects }] of makersOf) {
      console.log(
        `\nworker ${names.get(sessionId)}: ${inMB(bytes)} MB at most (script ${inMB(used)}, arrays ${inMB(arrays)}) at "${at}", its last jobs: ${jobs?.join(', ')}`,
      );
      for (const [maker, size] of objects.slice(0, 6)) console.log(`  ${(size / MEGABYTE).toFixed(1).padStart(6)}  ${maker.slice(0, 220)}`);
    }
  }
  feet.kill();
  await page.close();
  return { ...most, after, ready, collected, workerCount: workers.size };
}

module.exports = { runMemoryPeak };
