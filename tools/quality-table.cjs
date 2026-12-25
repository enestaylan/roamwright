// What each part of a world's picture gains and what the eye loses by it, measured in the page and written as one table: what an
// order of what goes first on a slow device is made from.
//
// What it GAINS is measured where the device stands (its opening preset): each setting of each step is put on by itself, by turns with
// the start before and after it, over the views the world names. Measured are the card's time at two sizes of the picture (what grows
// with the size is work by the pixel, the rest by the shape), the page's own time and the memory. The start beside itself is the noise.
// A card lowers its clock when it has little to do, so its time is told by a piece of work that is always the same, timed beside each frame.
// What the eye LOSES is measured from the full picture: everything full, that one step put down, the same moment held
// (quality-loss.cjs). The full picture beside itself is the floor, and is taken off.
//
// The world's page contract gives `qualitySteps()`, or a promise of it: `{ steps: [{ name, settings }], start, full, use(place, share),
// people(), busy?(), settle?() }`. A place is `{ <step>: <index of its setting> }`, 0 the fullest; `use` draws with it from the next
// frame on, at that share of each side of the picture's own size; `people` lists who is near, `{ x, y, z, height }` in metres; `busy`
// says whether something is still being made for it; `settle` ends a fade at once, for in a world held still it would never end. And as
// every tool has them:
// `step(dt)`, `draw()`, `renderer`, `camera`, `memory()`, `state.measuring`.
//
//   const { runQualityTable } = require('roamwright/tools/quality-table.cjs');
//   await runQualityTable(driver, { views, open, argv }); // a file for each view into the driver's folder: quality-<view>.<what>.json
//   node roamwright/tools/quality-table.cjs <folder> [--title=<words>] [--note=<words>] > table.md   # all of them as one table
'use strict';
const files = require('fs'),
  path = require('path');
const { KINDS, WEIGHTS, installLoss } = require('./quality-loss.cjs');

const SMALL = 0.5, // the second size, as a share of the picture's sides
  BLOCK = 12, // frames whose mean is one figure: what is drawn only every so many frames is in each
  BLOCKS = 4,
  HITCH = 2, // a block that takes so many times the middle one is left out
  ROUNDS = 2, // at the full size; at the small one, which only parts the card's time, half as many
  BETWEEN = 2, // settings measured between two turns of the start
  TURNED = 8, // frames of the turning lens the flicker is taken from
  TIMES = ['pixels', 'shapes', 'script'],
  HELD = 1e-6, // seconds a step takes while pictures are compared: the world all but stands, so that every turn sees one moment
  A_FRAME = 1 / 60; // and while time is taken: what is worked out anew by the clock (clouds, a walk) costs what it does in life

const mean = list => (list.length ? list.reduce((sum, v) => sum + v, 0) / list.length : 0);
const middle = list => {
  const sorted = [...list].sort((a, b) => a - b);
  return (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2;
};

/**
 * Parts the card's time into what grows with the picture and what does not.
 *
 * @param {number} whole Milliseconds at the full size.
 * @param {number} small Milliseconds at `share` of its sides.
 * @param {number} [share=SMALL]
 * @returns {{ pixels: number, shapes: number }}
 */
function partCard(whole, small, share = SMALL) {
  const pixels = (whole - small) / (1 - share * share);
  return { pixels, shapes: whole - pixels };
}

/**
 * What a setting costs beside the start, from turns taken as start, `between` settings, start and so on to a last start: each beside
 * the mean of the two starts about it, so that a card that slows down or speeds up meanwhile counts for nothing.
 *
 * @param {number[]} starts
 * @param {number[]} mine
 * @param {number} [between=1]
 * @returns {number[]}
 */
function besideStart(starts, mine, between = 1) {
  return mine.map((v, i) => {
    const at = Math.floor(i / between);
    return v - (starts[at] + starts[at + 1]) / 2;
  });
}

/** How far one start lies from the mean of its neighbours: under this a figure says nothing. Two starts in three lie nearer. */
function noiseOf(starts) {
  const off = [];
  for (let i = 1; i < starts.length - 1; i++) off.push(Math.abs(starts[i] - (starts[i - 1] + starts[i + 1]) / 2));
  off.sort((a, b) => a - b);
  return off.length ? off[Math.floor(off.length * 0.67)] : 0;
}

/**
 * The table from what was measured in each view: for each step and each of its settings but the fullest what going there from the
 * setting before it gains, and what the eye loses, the mean of the views and the one where it is most.
 *
 * The card's time is the mean of the views. Which part of it goes by the pixel, and the script's time, are the middle of them: one hitch
 * in one view would tell in a mean. A step a view has no figures for is told by the others.
 *
 * @param {Array<object>} views What `runQualityTable` wrote, any number of files: `{ view, steps, start, costs, losses, noise, frame }`.
 */
function tableOf(views) {
  const { steps } = views[0],
    across = (from, name, read) => {
      const all = views.filter(view => view[from]?.[name]).map(view => ({ view: view.view, value: read(view) }));
      if (!all.length) return { mean: null, middle: null, most: null, where: null };
      const most = all.reduce((a, b) => (b.value > a.value ? b : a)),
        values = all.map(one => one.value);
      return { mean: mean(values), middle: middle(values), most: most.value, where: most.view };
    };
  const rows = [];
  for (const { name, settings } of steps)
    for (let i = 1; i < settings.length; i++) {
      const gain = (view, kind) => view.costs[name][i - 1][kind] - view.costs[name][i][kind],
        ofCard = view => gain(view, 'pixels') + gain(view, 'shapes'),
        gained = read => across('costs', name, read);
      rows.push({
        step: name,
        from: i - 1,
        to: i,
        settings: [settings[i - 1], settings[i]],
        card: gained(ofCard),
        share: gained(view => ofCard(view) / view.frame.card),
        ...Object.fromEntries([...TIMES, 'memory'].map(kind => [kind, gained(view => gain(view, kind))])),
        loss: across('losses', name, view => Math.max(0, view.losses[name][i].loss - view.losses[name][i - 1].loss)),
        lossFromFull: across('losses', name, view => view.losses[name][i].loss),
      });
    }
  const costed = views.filter(view => view.costs);
  return {
    rows,
    views: [...new Set(views.map(view => view.view))],
    costed: costed.map(view => view.view),
    frame: {
      card: mean(costed.map(v => v.frame.card)),
      script: mean(costed.map(v => v.frame.script)),
      memory: mean(costed.map(v => v.frame.memory)),
    },
    noise: {
      card: mean(costed.map(v => v.noise.card)),
      script: mean(costed.map(v => v.noise.script)),
      loss: mean(views.filter(v => v.losses).map(v => v.noise.loss)),
    },
  };
}

const LEAST_LOSS = 0.1; // a loss under this is not told from none, however small the noise
const settingWords = settings =>
  Object.entries(settings)
    .map(
      ([key, v]) =>
        `${key} ${v === null ? 'none' : typeof v === 'object' ? JSON.stringify(v).replace(/[{}"]/g, '').replace(/:/g, ' ') : v}`,
    )
    .join(', ')
    .replace(/Infinity/g, 'all');

/**
 * The table in words, what gains most for the least loss first; what gains nothing over the noise stands last. How much a step is worth:
 * milliseconds of the card and the script for each unit of loss, each of the two counted only where it is over its own noise.
 */
function formatTable({ rows, views, costed, frame, noise }, { title = 'What each step gains and loses', note = '' } = {}) {
  const cut = (v, n = 2) => (v === null || v === undefined ? 'not measured' : v.toFixed(n).replace(/^-(0\.?0*)$/, '$1')),
    least = { card: noise.card / Math.sqrt(costed.length), script: noise.script / Math.sqrt(costed.length) },
    over = (gain, limit) => (gain > limit ? gain : 0),
    gainOf = row => over(row.card.mean ?? 0, least.card) + over(row.script.middle ?? 0, least.script),
    leastLoss = Math.max(LEAST_LOSS, noise.loss / Math.sqrt(views.length)),
    told = row => gainOf(row) > 0,
    worthOf = row => gainOf(row) / Math.max(leastLoss, row.loss.mean ?? 0),
    sorted = [...rows].sort((a, b) => told(b) - told(a) || worthOf(b) - worthOf(a));
  const changed = (a, b) =>
    Object.fromEntries(Object.entries(b).filter(([key, v]) => JSON.stringify(v) !== JSON.stringify(a[key]) || a[key] !== v));
  return `### ${title}
${note ? `\n${note}\n` : ''}
| Step down | To | Card, ms (share of a frame) | Most, where | By pixel / by shape, ms | Script, ms | Memory, MB | Lost by the step (from full) | Most lost, where | Gain over loss |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
${sorted
  .map(row =>
    [
      '',
      `${row.step} ${row.from} to ${row.to}`,
      settingWords(changed(...row.settings)),
      `${cut(row.card.mean)} (${cut(row.share.mean * 100, 0)} %)`,
      `${cut(row.card.most)}, ${row.card.where}`,
      `${cut(row.pixels.middle)} / ${cut(row.shapes.middle)}`,
      cut(row.script.middle),
      cut(row.memory.mean, 1),
      `${cut(row.loss.mean)} (${cut(row.lossFromFull.mean)})`,
      `${cut(row.loss.most)}, ${row.loss.where}`,
      told(row) ? cut(worthOf(row), 2) : 'no gain told',
      '',
    ]
      .join(' | ')
      .trim(),
  )
  .join('\n')}

Losses from ${views.length} views: ${views.join(', ')}. Gains from ${costed.length} of them: ${costed.join(', ')}.
At the start a frame takes the card, at its full clock, ${cut(frame.card)} ms and the script ${cut(frame.script)} ms, and holds ${cut(frame.memory, 0)} MB.
Noise in one view: ${cut(noise.card, 3)} ms of the card, ${cut(noise.script)} ms of the script, ${cut(noise.loss)} of loss. Over the views a gain is told from nothing above ${cut(least.card)} ms of the card and ${cut(least.script)} ms of the script, a loss above ${cut(leastLoss)}.
`;
}

// Everything below runs in the page.
function installTable({ debug, turned, block, blocks, hitch, pace, held }) {
  const app = window[debug],
    gl = app.renderer.getContext(),
    timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'),
    UP = app.camera.up.clone().set(0, 1, 0);
  const IN_STEP = 48;
  const TOGETHER = 6; // frames between two looks at whether the picture still changes
  const YARD_SIDE = 512,
    YARD_MS = 3;
  let handle = null,
    yard = null,
    drawn = 0,
    last = null;
  // The next task, not the next refresh: a card that waits for the screen lowers its clock.
  const channel = new MessageChannel();
  let go = null;
  channel.port1.onmessage = () => go?.();
  const breathe = () => new Promise(resolve => ((go = resolve), channel.port2.postMessage(0)));
  const refresh = () => new Promise(resolve => requestAnimationFrame(resolve));
  async function cardDone() {
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    while (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) await breathe();
    gl.deleteSync(fence);
  }
  async function taken(query) {
    while (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) await breathe();
    const ms = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
    gl.deleteQuery(query);
    return ms;
  }
  // The work that is always the same: one triangle over a small picture of its own, reckoned long enough to hold the card's clock up.
  async function makeYard() {
    const program = gl.createProgram(),
      canvas = gl.createFramebuffer(),
      paint = gl.createRenderbuffer(),
      bare = gl.createVertexArray();
    for (const [type, text] of [
      [gl.VERTEX_SHADER, 'void main() { gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1., 0., 1.); }'],
      [
        gl.FRAGMENT_SHADER,
        'precision highp float; uniform int n; out vec4 c; void main() { float a = gl_FragCoord.x; for (int i = 0; i < n; i++) a = sin(a * 1.01 + float(i)); c = vec4(a); }',
      ],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, `#version 300 es\n${text}`);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, canvas);
    gl.bindRenderbuffer(gl.RENDERBUFFER, paint);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, YARD_SIDE, YARD_SIDE);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, paint);
    const turns = gl.getUniformLocation(program, 'n');
    let n = 64;
    const draw = () => {
      const query = gl.createQuery();
      gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
      gl.bindFramebuffer(gl.FRAMEBUFFER, canvas);
      for (const what of [gl.BLEND, gl.DEPTH_TEST, gl.SCISSOR_TEST, gl.CULL_FACE, gl.STENCIL_TEST]) gl.disable(what);
      gl.colorMask(true, true, true, true);
      gl.viewport(0, 0, YARD_SIDE, YARD_SIDE);
      gl.bindVertexArray(bare);
      gl.useProgram(program);
      gl.uniform1i(turns, n);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.endQuery(timer.TIME_ELAPSED_EXT);
      app.renderer.resetState();
      return query;
    };
    for (;;) {
      let ms = 0;
      for (let i = 0; i < 8; i++) ((ms = await taken(draw())), await cardDone());
      if (ms >= YARD_MS || n > 1e6) return { draw };
      n = Math.ceil(n * Math.min(8, (1.1 * YARD_MS) / Math.max(ms, 0.05)));
    }
  }
  function frame(turn = 0) {
    app.step(measuring.timing ? pace : held);
    if (turn) {
      app.camera.rotateOnWorldAxis(UP, turn);
      app.camera.updateMatrixWorld();
    }
    app.draw();
    drawn++;
  }
  async function frames(n) {
    for (let i = 0; i < n; i++) {
      frame();
      if (i % 3 === 2) await cardDone();
    }
  }
  const measuring = {
    timing: false,
    /** Draws with a place until what is drawn no longer changes: houses, people and leaves are made and handed over some a frame. */
    async use(place, share = 1) {
      const same = JSON.stringify([place, share]);
      if (same !== last) handle.use(place, share);
      last = same;
      let still = 0,
        before = 0;
      for (let i = 0; i < 40 && still < 3; i++) {
        if (!measuring.timing || pace === held) handle.settle?.();
        await frames(TOGETHER);
        await refresh();
        const now = app.renderer.info.render.triangles,
          busy = handle.busy?.();
        still = !busy && Math.abs(now - before) <= before * 0.002 ? still + 1 : 0;
        before = now;
      }
      return before;
    },
    // A card with little to do lowers its clock, and a small picture then takes it as long as a large one. So a piece of work that is
    // always the same is timed beside each frame, and the frame is told in that: `card` is a number of them, `yard` the time of one.
    async cost() {
      yard ??= await makeYard();
      const queries = [],
        yards = [],
        script = [];
      for (let b = 0; b < blocks; b++) {
        let spent = 0;
        for (let i = 0; i < block; i++) {
          const query = gl.createQuery(),
            began = performance.now();
          app.step(pace);
          gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
          app.draw();
          gl.endQuery(timer.TIME_ELAPSED_EXT);
          spent += performance.now() - began;
          queries.push(query);
          await cardDone(); // two pieces of work at once would each be told the other's time
          yards.push(yard.draw());
          await cardDone();
        }
        script.push(spent / block);
      }
      const card = [],
        ones = [];
      for (const query of queries) card.push(await taken(query));
      for (const query of yards) ones.push(await taken(query));
      // the mean of the blocks without those that held a hitch: what comes every so many frames is in it at its share
      const mid = list => {
          const most = hitch * [...list].sort((a, b) => a - b)[(list.length - 1) >> 1],
            kept = list.filter(v => v <= most);
          return kept.reduce((all, v) => all + v, 0) / kept.length;
        },
        sum = (list, b) => list.slice(b * block, (b + 1) * block).reduce((all, v) => all + v, 0),
        each = script.map((_, b) => sum(card, b) / sum(ones, b));
      return { card: mid(each), yard: mid(script.map((_, b) => sum(ones, b) / block)), script: mid(script) };
    },
    async memory() {
      const m = await app.memory();
      return (m.meshes + m.textures + m.targets) / 1048576; // the script's own heap goes up and down by itself
    },
    // The picture still, then as the lens turns by the same small angles.
    async film() {
      const out = [];
      // From the same place in every round of what turns by frames: the lens's sub-pixel steps, the shadows' and the glow's turns.
      await frames(IN_STEP - (drawn % IN_STEP));
      for (let i = 0; i < turned; i++) {
        frame(i * 0.002);
        out.push(window.__loss.take());
        if (i % 2) await cardDone();
      }
      return out;
    },
    async keepFull() {
      const { weight, faces, people } = window.__loss.mask(handle.people());
      window.__full = await this.film();
      window.__weight = weight;
      return { faces, people };
    },
    async loss() {
      return window.__loss.compare(window.__full, await this.film(), window.__weight);
    },
    still() {
      frame();
      return window.__loss.still();
    },
  };
  window.__table = measuring;
  return (async () => {
    handle = await app.qualitySteps();
    app.state.measuring = true;
    return {
      timed: !!timer,
      steps: handle.steps.map(({ name, settings }) => ({
        name,
        settings: settings.map(one => Object.fromEntries(Object.entries(one).map(([k, v]) => [k, v === Infinity ? 'all' : v]))),
      })),
      start: handle.start,
      full: handle.full,
    };
  })();
}

async function measureCosts(page, { steps, start }, rounds) {
  const use = (place, share) => page.evaluate(([p, s]) => window.__table.use(p, s), [place, share]),
    cost = () => page.evaluate(() => window.__table.cost()),
    settings = steps.flatMap(({ name, settings }) => settings.map((_, i) => ({ name, i })).filter(({ i }) => i !== start[name])),
    taken = { whole: { starts: [], mine: [] }, small: { starts: [], mine: [] } },
    memories = [];
  await page.evaluate(() => (window.__table.timing = true));
  await use(start, 1);
  const frame = { memory: await page.evaluate(() => window.__table.memory()) };
  // Once round before any time is taken: a setting drawn for the first time still builds its shaders.
  for (const { name, i } of settings) {
    await use({ ...start, [name]: i }, 1);
    memories.push((await page.evaluate(() => window.__table.memory())) - frame.memory);
  }
  for (let round = 0; round < rounds; round++)
    for (const [size, share] of [
      ['whole', 1],
      ['small', SMALL],
    ]) {
      if (size === 'small' && round % 2) continue;
      const starts = [],
        mine = [];
      for (const [at, { name, i }] of settings.entries()) {
        if (at % BETWEEN === 0) {
          await use(start, share);
          starts.push(await cost());
        }
        await use({ ...start, [name]: i }, share);
        mine.push(await cost());
      }
      await use(start, share);
      starts.push(await cost());
      taken[size].starts.push(starts);
      taken[size].mine.push(mine);
    }
  // From here on in milliseconds of a card at its full clock: the fastest the piece of work that is always the same was done in.
  await page.evaluate(() => (window.__table.timing = false));
  const every = Object.values(taken).flatMap(({ starts, mine }) => [...starts, ...mine].flat()),
    yard = Math.min(...every.map(one => one.yard));
  for (const one of every) one.card *= yard;
  frame.clock = yard / mean(every.map(one => one.yard));
  const beside = (size, kind) => {
    const each = taken[size].starts.map((starts, round) =>
      besideStart(
        starts.map(s => s[kind]),
        taken[size].mine[round].map(m => m[kind]),
        BETWEEN,
      ),
    );
    return settings.map((_, k) => middle(each.map(list => list[k])));
  };
  const whole = beside('whole', 'card'),
    small = beside('small', 'card'),
    script = beside('whole', 'script'),
    costs = Object.fromEntries(
      steps.map(({ name, settings }) => [name, settings.map(() => ({ pixels: 0, shapes: 0, script: 0, memory: 0 }))]),
    );
  settings.forEach(({ name, i }, k) => (costs[name][i] = { ...partCard(whole[k], small[k]), script: script[k], memory: memories[k] }));
  const all = kind => taken.whole.starts.map(starts => starts.map(s => s[kind]));
  frame.card = middle(all('card').flat());
  frame.script = middle(all('script').flat());
  return {
    costs,
    frame,
    noise: { card: mean(all('card').map(noiseOf)) / Math.sqrt(rounds), script: mean(all('script').map(noiseOf)) / Math.sqrt(rounds) },
  };
}

async function measureLosses(page, { steps, start, full }, keep) {
  const use = place => page.evaluate(p => window.__table.use(p), place),
    loss = () => page.evaluate(() => window.__table.loss()),
    still = async name => keep(name, Buffer.from(await page.evaluate(() => window.__table.still()), 'base64'));
  await use(full);
  const seen = await page.evaluate(() => window.__table.keepFull());
  await still('full');
  const floors = [],
    again = async () => {
      await use(full);
      floors.push(await loss());
    },
    losses = Object.fromEntries(steps.map(({ name, settings }) => [name, settings.map(() => null)]));
  await use(start);
  const startLoss = await loss();
  await still('start');
  await again();
  for (const { name, settings } of steps) {
    for (let i = 1; i < settings.length; i++) {
      await use({ ...full, [name]: i });
      losses[name][i] = await loss();
      await still(`${name}-${i}`);
    }
    if (floors.length < 4) await again();
  }
  const floor = Object.fromEntries(Object.keys(startLoss).map(kind => [kind, middle(floors.map(one => one[kind]))])),
    less = one => Object.fromEntries(Object.entries(one).map(([kind, v]) => [kind, Math.max(0, v - floor[kind])]));
  for (const list of Object.values(losses)) for (let i = 0; i < list.length; i++) list[i] = i ? less(list[i]) : less(floor);
  const spread = floors.map(one => one.loss);
  return { losses, startLoss: less(startLoss), floor, seen, noise: { loss: Math.max(...spread) - Math.min(...spread) } };
}

/**
 * Measures every step in each view and writes a file for it into the driver's folder; the stills of the losses beside it.
 *
 * @param {object} driver A page driver (tools/page-driver.cjs).
 * @param {object} options
 * @param {Array<{ name: string, held?: boolean }>} options.views With `held` the world stands while its time is taken too (a film would
 *   run to its end meanwhile): what is worked out anew by the clock then costs nothing.
 * @param {(view: object) => Promise<import('playwright').Page>} options.open Opens a view and stands in it, its fit held.
 * @param {number} [options.seen=1600] Width in pixels at which the picture is judged: what a phone held in the hand shows the eye.
 * @param {number} [options.blocks=4] Blocks of twelve frames a figure is made of; two do where a frame is long.
 * @param {string[]} [options.argv] `--what=cost|loss` (else both), `--views=a,b` by the start of their names, `--steps=a,b`, `--rounds=2`.
 */
async function runQualityTable(driver, { views, open, seen = 1600, blocks = BLOCKS, argv = [] }) {
  const flag = name => argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3),
    only = flag('steps')?.split(','),
    chosen = flag('views')?.split(','),
    what = flag('what')?.split(',') ?? ['cost', 'loss'],
    rounds = +(flag('rounds') ?? ROUNDS);
  for (const view of views.filter(v => !chosen || chosen.some(name => v.name.startsWith(name)))) {
    const page = await open(view),
      file = view.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase(),
      began = Date.now(),
      world = await page.evaluate(installTable, {
        debug: driver.contract,
        turned: TURNED,
        block: BLOCK,
        blocks,
        hitch: HITCH,
        held: HELD,
        pace: view.held ? HELD : A_FRAME,
      });
    if (only) world.steps = world.steps.filter(step => only.includes(step.name));
    const write = (part, made) => {
      files.writeFileSync(
        path.join(driver.OUT, `quality-${file}.${part}.json`),
        JSON.stringify({ view: view.name, ...world, ...made }, null, 1) + '\n',
      );
      console.log(
        `${view.name}: ${part} measured in ${Math.round((Date.now() - began) / 1000)} s`,
        JSON.stringify(made.frame ?? made.seen),
        'noise',
        JSON.stringify(made.noise),
      );
    };
    if (what.includes('loss')) {
      await page.evaluate(installLoss, { debug: driver.contract, seen, weights: WEIGHTS, kinds: KINDS });
      write(
        'loss',
        await measureLosses(page, world, (name, bytes) => files.writeFileSync(path.join(driver.OUT, `quality-${file}.${name}.jpg`), bytes)),
      );
    }
    if (what.includes('cost')) {
      if (!world.timed) throw new Error('this browser does not time the card');
      write('cost', await measureCosts(page, world, rounds));
    }
    await page.context().close();
  }
}

/** The table of every file `runQualityTable` left in a folder. */
function readTable(folder) {
  const names = files.readdirSync(folder).filter(name => /^quality-.*\.(cost|loss)\.json$/.test(name));
  if (!names.length) throw new Error(`no quality-*.json in ${folder}`);
  return tableOf(names.sort().map(name => JSON.parse(files.readFileSync(path.join(folder, name), 'utf8'))));
}

module.exports = { besideStart, formatTable, noiseOf, partCard, readTable, runQualityTable, tableOf };

if (require.main === module) {
  const [folder, ...argv] = process.argv.slice(2),
    flag = name => argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
  process.stdout.write(formatTable(readTable(folder), { title: flag('title'), note: flag('note') }));
}
