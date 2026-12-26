/**
 * What a frame of a world costs, whatever the screen shows: frames handed over back to back and the graphics card waited for once at the
 * end; then the same with one part of the picture left out at a time; then from fixed views, by which a world's speed is told from one
 * build to the next. The three are the `bench`, `stageTimes` and `perfTest` that the tools ask a page for (`tools/README.md`).
 *
 * ```js
 * const { bench } = createFrameBench({
 *   page: { measuring: false },
 *   step: seconds => {},
 *   draw: () => renderer.render(scene, camera),
 *   renderer,
 *   cardDone: async () => ({ at: performance.now() }), // createGpuTiming's
 * });
 * const { ms, calls } = await bench(20); // 16.7 ms or less: sixty frames a second are within reach
 * ```
 *
 * @level world
 * @need what a frame costs, by script and by card, part by part and from fixed views
 * @module
 */

const STEP = 1 / 60, // seconds of each frame measured
  SETTLING_FRAMES = 6, // after a part is switched, before it is measured
  RUNS = 4, // of which the least is taken: the one other work on the computer disturbed least
  VIEW_LOOKS = { most: 60, least: 12, frames: 3, breathMs: 90 }; // while what streams in for a view is waited for

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const rounded = (value, digits = 2) => +value.toFixed(digits);

/**
 * @typedef {{ off: () => void, back: () => void }} Stage A part of the picture that can be left out and put back.
 */
/**
 * @typedef {object} BenchViews The fixed views of a world, and what brings its page to them and back.
 * @property {() => { name: string, hour: number, eye: { x: number, y: number, z: number }, target: { x: number, y: number, z: number } }[]} list
 *   Each view: the hour as a share of the day, where the camera stands and what it looks at, in metres.
 * @property {{ position: { x: number, y: number, z: number, copy: (at: object) => void }, lookAt: (x: number, y: number, z: number) => void }} camera
 * @property {{ x: number, z: number }} player The visitor, set down where the camera stands, for what is built round them.
 * @property {{ time: number, flow: boolean }} air The sky's figures: the hour, and whether it runs on.
 * @property {(isHeld: boolean) => void} holdQuality Keeps the page from fitting its quality meanwhile.
 * @property {(width: number, height?: number, pixelRatio?: number) => void} holdSize The picture's size; 0 gives it back to the page.
 * @property {() => Promise<any>} [ready] Kept once there is a world to look at.
 * @property {() => Promise<any>} [begin] Leaves whatever the visitor is in the middle of (a film, a room).
 * @property {() => boolean} [isBusy] Whether something still comes in for the view.
 * @property {() => object} [note] More to be told in a view's row.
 * @property {() => void} [end] Sets the visitor down again.
 */

/**
 * @param {object} options
 * @param {{ measuring?: boolean, mode?: string }} options.page The page's own state. `measuring` holds its loop meanwhile; the mode is
 *   `inspect` while the views are gone through.
 * @param {(seconds: number) => void} options.step Moves the world on.
 * @param {(seconds: number) => void} options.draw Draws a frame.
 * @param {THREE.WebGLRenderer} options.renderer
 * @param {() => Promise<{ at: number }>} options.cardDone Kept once the card has drawn all it was given (`createGpuTiming`).
 * @param {() => boolean} [options.isReady] Whether a world stands, so that there is a frame to measure.
 * @param {() => Record<string, Stage | null>} [options.stages] The parts `stageTimes` leaves out one at a time; null for one that is not on.
 * @param {BenchViews | null} [options.views=null] For `perfTest`.
 * @returns {{ bench: (frames?: number) => Promise<object>, stageTimes: () => Promise<object>, perfTest: (options?: object) => Promise<object[]> }}
 *   - `bench(20)`: `ms`, what a frame costs (the script's work or the card's, whichever takes longer), `fps`, and the script's share `cpu`,
 *     split into `update` and `draw` (handing over the calls); `calls`, `tris`, and the size in pixels `px`.
 *   - `stageTimes()`: `whole` and `script`, and for each part what the frame gains without it, in milliseconds: they need not add up.
 *   - `perfTest({ w, h, pr, only })`: a row for each view whose name holds `only`, at that size of screen (1728 x 1117 at 2).
 */
export function createFrameBench({ page, step, draw, renderer, cardDone, isReady = () => true, stages = () => ({}), views = null }) {
  async function bench(frames = 20) {
    if (!isReady()) throw new Error('bench: the world is still being built (perfTest() waits for it)');
    let updating = 0,
      drawing = 0;
    page.measuring = true;
    step(STEP);
    draw(STEP);
    const from = (await cardDone()).at;
    for (let i = 0; i < frames; i++) {
      const began = performance.now();
      step(STEP);
      const stepped = performance.now();
      draw(STEP);
      updating += stepped - began;
      drawing += performance.now() - stepped;
    }
    const ms = ((await cardDone()).at - from) / frames;
    page.measuring = false;
    const { render } = renderer.info,
      { width, height } = renderer.domElement;
    return {
      ms: rounded(ms),
      cpu: rounded((updating + drawing) / frames),
      update: rounded(updating / frames),
      draw: rounded(drawing / frames),
      fps: rounded(1000 / ms, 1),
      calls: render.calls,
      tris: render.triangles,
      px: `${width}x${height}`,
    };
  }

  async function leastOf(runs) {
    let least = null;
    for (let i = 0; i < runs; i++) {
      const run = await bench();
      if (!least || run.ms < least.ms) least = run;
    }
    return least;
  }

  async function stageTimes() {
    const best = async () => {
      await bench(SETTLING_FRAMES);
      return (await leastOf(RUNS)).ms;
    };
    const whole = await best(),
      told = { whole, script: (await bench()).cpu };
    for (const [name, stage] of Object.entries(stages())) {
      told[name] = 0;
      if (!stage) continue;
      stage.off();
      try {
        told[name] = rounded(whole - (await best()));
      } finally {
        stage.back();
      }
    }
    return told;
  }

  // Until what streams in for the view has come, or five seconds and more have gone by.
  async function settle(isBusy) {
    for (let look = 0; look < VIEW_LOOKS.most; look++) {
      await bench(VIEW_LOOKS.frames);
      await sleep(VIEW_LOOKS.breathMs);
      if (look >= VIEW_LOOKS.least && !isBusy()) return;
    }
  }

  async function measureView({ name, hour, eye, target }) {
    const { camera, player, air, isBusy = () => false, note = () => ({}) } = views;
    air.time = hour;
    player.x = eye.x;
    player.z = eye.z;
    camera.position.copy(eye);
    camera.lookAt(target.x, target.y, target.z);
    await settle(isBusy);
    const { ms, fps, cpu, update, draw: drawing, calls, tris } = await leastOf(RUNS);
    return { view: name, ms, fps, cpu, update, draw: drawing, calls, tris, ...note() };
  }

  async function perfTest({ w: wide = 1728, h: high = 1117, pr: pixelRatio = 2, only = '' } = {}) {
    if (!views) throw new Error('perfTest: this world has no fixed views');
    const { air, ready, begin, end, holdQuality, holdSize } = views;
    await ready?.();
    if (!isReady()) throw new Error('perfTest: the world failed to start (see the console)');
    const { flow, time } = air,
      { mode } = page,
      rows = [];
    holdQuality(true);
    await begin?.();
    air.flow = false;
    page.mode = 'inspect';
    holdSize(wide, high, pixelRatio);
    for (const view of views.list()) if (view.name.includes(only)) rows.push(await measureView(view));
    air.flow = flow;
    air.time = time;
    page.mode = mode === 'inspect' ? 'play' : mode;
    end?.();
    holdSize(0);
    holdQuality(false);
    rows.size = `${wide * pixelRatio}x${high * pixelRatio}`;
    console.table?.(rows);
    return rows;
  }

  return { bench, stageTimes, perfTest };
}
