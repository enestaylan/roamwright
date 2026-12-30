// Whether a town's near blocks come out the same whatever the machine: each run opens the place in a new browser with its own number of
// processors, slowness and wait, stands where the first run stood, waits for every quarter to finish its blocks, and prints a fingerprint
// of each: its houses' specs, and each built block's kinds, triangles and lean shell.
//
//   runQuarterSame(driver, { name, address, runs: parseRuns('17,5,5x4') })
'use strict';
const path = require('node:path');
const { INFO_CARD_PARTS } = require('../runtime/pages/info-card.js');

const LOOKS = 40, // looks at the quarters at most, for them to be done
  LOOK_MS = 1500; // from one to the next

/**
 * Reads the runs from one word.
 *
 * @param {string} [text='17,5,5x4'] Runs with commas between, each `<processors>[x<times slower>][w<seconds of wait>]`.
 * @returns {{ tag: string, cores: number, throttle: number, wait: number }[]}
 */
const parseRuns = (text = '17,5,5x4') =>
  text.split(',').map(tag => {
    const [machine, wait = '3'] = tag.split('w'),
      [cores, throttle = '1'] = machine.split('x');
    return { tag, cores: +cores, throttle: +throttle, wait: +wait };
  });

// In the page: a hash of every quarter's specs and built blocks, and whether any quarter is still building.
function fingerprint(contract) {
  const app = window[contract],
    HASH_BEGINS = 2166136261, // FNV-1a
    fnv = (text, h = HASH_BEGINS) => {
      for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
      return h;
    },
    plain = (_, v) => (typeof v === 'function' ? undefined : typeof v === 'number' ? +v.toFixed(4) : v);
  const quarters = app.quarters.map((quarter, index) => {
    const cells = [...quarter.cells.values()].sort((a, b) => a.x - b.x || a.z - b.z),
      held = {};
    let specs = HASH_BEGINS,
      built = HASH_BEGINS,
      blocks = 0,
      bytes = 0;
    for (const c of cells) {
      specs = fnv(JSON.stringify(c.specs, plain), specs);
      if (!c.pieces.length) continue;
      blocks++;
      bytes += c.bytes;
      held[`${c.x},${c.z}`] = `${c.held}${c.lean ? ' lean' : ''} ${Math.round(c.d)} m`;
      built = fnv(`${c.x},${c.z},${c.held},${c.lean}:` + c.pieces.map(p => `${p[2]}/${p[3]}/${p[4]}`).join(';'), built);
    }
    return {
      qi: index,
      cells: cells.length,
      blocks,
      bytes,
      specs: specs.toString(16),
      built: built.toString(16),
      busy: !!quarter.job,
      held,
    };
  });
  return { quarters, quality: app.state.quality, fps: app.frameStats?.fps, workers: navigator.hardwareConcurrency };
}

// In the page: noon held, and the camera put at `view`, or `ahead` metres on from where the visitor arrived. Returns where it stands.
function standAt([contract, view, hold, ahead]) {
  const { camera, env, holdQuality, state } = window[contract];
  if (hold) holdQuality(true);
  env.flow = false;
  env.time = env.override = env.ovTarget = env.goal = 0.5;
  state.mode = 'inspect';
  if (view) {
    camera.position.fromArray(view.p);
    camera.quaternion.fromArray(view.q);
  } else if (ahead) {
    const way = camera.getWorldDirection(camera.position.clone()),
      length = Math.hypot(way.x, way.z) || 1;
    camera.position.x += (way.x / length) * ahead;
    camera.position.z += (way.z / length) * ahead;
  }
  return { p: camera.position.toArray(), q: camera.quaternion.toArray(), quality: state.quality };
}

async function visit(driver, run, { name, address, view, quality, ahead, viewport, hide }) {
  const { contract } = driver,
    fits = quality === 'auto',
    browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  try {
    const { page } = await driver.openWorld(browser, {
      address,
      viewport,
      storage: fits ? { muted: '1' } : { quality, muted: '1' },
      async prepare(context, opened) {
        await context.addInitScript(cores => {
          Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => cores });
          globalThis.roamwrightCores = cores; // whatever the runner said
        }, run.cores);
        if (run.throttle > 1) await (await context.newCDPSession(opened)).send('Emulation.setCPUThrottlingRate', { rate: run.throttle });
      },
    });
    await page.waitForTimeout(run.wait * 1000);
    const camera = await page.evaluate(standAt, [contract, view, !fits, ahead]);
    await page.addStyleTag({ content: `${[INFO_CARD_PARTS.card, ...hide].join(', ')} { display: none !important; }` });
    let last = '',
      print = null;
    for (let i = 0; i < LOOKS; i++) {
      await page.waitForTimeout(LOOK_MS);
      // an arrival still under way moves the camera back: stand at the run's camera again
      await page.evaluate(
        ([d, { p, q }]) => {
          window[d].camera.position.fromArray(p);
          window[d].camera.quaternion.fromArray(q);
        },
        [contract, camera],
      );
      print = await page.evaluate(fingerprint, contract);
      const seen = JSON.stringify([print.quarters, print.quality]);
      if (seen === last && !print.quarters.some(quarter => quarter.busy)) break;
      last = seen;
    }
    await page.screenshot({ path: path.join(driver.OUT, `${name}-${run.tag}.jpg`), type: 'jpeg', quality: 90 });
    return { camera, print };
  } finally {
    await driver.closeBrowser(browser);
  }
}

/**
 * Makes the runs one after another, prints each run's fingerprints and the blocks it holds otherwise than the first, and saves a still
 * of each (`<out>/<name>-<run>.jpg`; look-compare.cjs compares them).
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string} options.name What the stills are called.
 * @param {string} options.address The town's address.
 * @param {ReturnType<typeof parseRuns>} [options.runs]
 * @param {string} [options.quality='low'] The preset held; `auto` leaves it to the page's own fit.
 * @param {number} [options.ahead=0] Metres forward along the ground from where the visitor arrives.
 * @param {{ width: number, height: number }} [options.viewport]
 * @param {string[]} [options.hide=[]] Selectors of what else of the page is hidden for the stills.
 * @returns {Promise<boolean>} Whether every run gave the first one's fingerprints.
 */
async function runQuarterSame(
  driver,
  { name, address, runs = parseRuns(), quality = 'low', ahead = 0, viewport = { width: 1728, height: 1117 }, hide = [] },
) {
  let view = null,
    first = null,
    same = true;
  for (const run of runs) {
    const { camera, print } = await visit(driver, run, { name, address, view, quality, ahead, viewport, hide }),
      { quarters } = print,
      key = JSON.stringify(quarters.map(({ busy: _busy, held: _held, ...told }) => told));
    view ??= camera;
    first ??= { key, quarters };
    if (key !== first.key) same = false;
    console.log(
      run.tag,
      `quality ${camera.quality} -> ${print.quality}`,
      key === first.key ? 'same' : 'DIFFERS',
      JSON.stringify({ ...print, quarters: quarters.map(({ held: _held, ...told }) => told) }),
    );
    // where a block is held otherwise than in the first run, and what each run holds: its kinds' bits, lean, metres from the viewer
    for (const { qi, held } of quarters) {
      const was = first.quarters[qi].held;
      for (const at of new Set([...Object.keys(was), ...Object.keys(held)]))
        if (was[at] !== held[at]) console.log(`  quarter ${qi} block ${at}: ${was[at] ?? 'none'} -> ${held[at] ?? 'none'}`);
    }
  }
  console.log(same ? 'all runs the same' : 'runs differ');
  return same;
}

module.exports = { parseRuns, runQuarterSame };
