// Generic figure motion bench built on a Roamwright page driver: plays short synthetic scenarios
// (walk, run, turn, bow, handover, combat, poses) through the world's scene director on open ground,
// stepped at a fixed frame interval with the render loop held, and writes labelled contact sheets.
//
//   const { createStandardScenarios, runMotionLab } = require('roamwright/tools/motion-lab.cjs');
//   await runMotionLab(driver, { scenarios: createStandardScenarios({ primary: 'scout', partner: 'guard' }), args });
'use strict';
const { createHorseScenarios } = require('./motion-lab-horse.cjs');

const DEFAULT_VIEWS = Object.freeze({
  SIDE: { from: [0, 1.0, 5.2], look: [0, 0.95, 0], fov: 30 },
  FRONT: { from: [5.2, 1.0, 0], look: [0, 0.95, 0], fov: 30 },
  THREE_QUARTER: { from: [-1.2, 1.35, 4.3], look: [0, 1.0, 0], fov: 30 },
  PAIR: { from: [0.75, 1.25, 4.2], look: [0.75, 1.05, 0], fov: 30 },
  WIDE_TILE: { cols: 4, tile: [450, 450] },
});

/**
 * Builds the standard motion-bench scenario table parameterized by two cast actor ids and optional prop ids.
 *
 * @param {object} [options]
 * @param {string} [options.primary='actorA'] Primary figure id.
 * @param {string} [options.partner='actorB'] Partner figure id for two-person scenarios.
 * @param {string} [options.handoverProp='note'] Prop id used in the `give` handover scenario.
 * @param {string|null} [options.carryProp=null] Optional prop id held during the `carry` pose in the `poses` scenario.
 * @returns {Record<string, object>} Scenarios, each with `cast`, `steps`, `dur` and a `view`: `follow` (an actor's id, or a
 *   point from the scene's anchor) or an actor's `bone` (then `from` and `look` lie in the bone's own frame), `from`, `look`, `fov`.
 */
function createStandardScenarios({ primary = 'actorA', partner = 'actorB', handoverProp = 'note', carryProp = null } = {}) {
  const { SIDE, FRONT, THREE_QUARTER, PAIR, WIDE_TILE } = DEFAULT_VIEWS;
  const two = { [primary]: { p: [0, 0], face: [5, 0] }, [partner]: { p: [1.5, 0], face: [-5, 0] } };
  const duelPair = { [primary]: { p: [-1.2, 0], face: [5, 0] }, [partner]: { p: [1.2, 0], face: [-5, 0] } };
  const closePair = { [primary]: { p: [-0.9, 0], face: [5, 0] }, [partner]: { p: [0.9, 0], face: [-5, 0] } };
  const poseList = [
    'talk',
    'point',
    'reach',
    'kneel',
    'cower',
    'crouch',
    'sit',
    'sittalk',
    'carry',
    'guard',
    'strike',
    'cast',
    'search',
    'rest',
    'idle',
  ];
  const poseSteps = poseList.map((pose, i) => [0.2 + i * 2.2, 'pose', primary, pose]);
  const carryIndex = poseList.indexOf('carry');
  if (carryProp && carryIndex >= 0) {
    poseSteps.push([0.2 + carryIndex * 2.2, 'prop', carryProp, 'hand', primary]);
    poseSteps.push([0.2 + (carryIndex + 1) * 2.2, 'prop', carryProp, 'hide']);
  }
  return {
    walk: {
      cast: { [primary]: { p: [-6, 0], face: [5, 0] } },
      steps: [[0.2, 'move', primary, 6, 0, 8.6]],
      dur: 9,
      view: { follow: primary, ...SIDE },
      every: 0.1,
      from: 3,
      to: 5.3,
    },
    walkfront: {
      cast: { [primary]: { p: [-6, 0], face: [5, 0] } },
      steps: [[0.2, 'move', primary, 6, 0, 8.6]],
      dur: 9,
      view: { follow: primary, ...FRONT },
      every: 0.1,
      from: 3,
      to: 5.3,
    },
    start: {
      cast: { [primary]: { p: [-2, 0], face: [0, 5] } },
      steps: [[0.5, 'move', primary, 3, 0, 4.2]],
      dur: 6,
      view: { follow: primary, ...SIDE },
      every: 0.2,
      from: 0.2,
      to: 5.6,
    },
    run: {
      cast: { [primary]: { p: [-12, 0], face: [5, 0] } },
      steps: [[0.2, 'move', primary, 12, 0, 5.4]],
      dur: 6,
      view: { follow: primary, ...SIDE },
      every: 0.05,
      from: 2.5,
      to: 3.65,
    },
    turn: {
      cast: { [primary]: { p: [-3, 0], face: [5, 0] } },
      steps: [
        [0.2, 'move', primary, 1.5, 0, 3.4],
        [3.8, 'move', primary, -3, 0.4, 3.6],
      ],
      dur: 8,
      view: { follow: [0, 0, 0], from: [0, 1.6, 7], look: [0, 0.9, 0], fov: 34 },
      every: 0.25,
      from: 2.5,
      to: 8,
    },
    bow: {
      ...WIDE_TILE,
      cast: two,
      steps: [[0.5, 'act', primary, 'bow', partner]],
      dur: 3.6,
      view: { follow: primary, ...PAIR },
      every: 0.15,
      from: 0.4,
      to: 3.2,
    },
    give: {
      ...WIDE_TILE,
      cast: two,
      steps: [
        [0.1, 'prop', handoverProp, 'hand', primary],
        [1, 'act', primary, 'give', partner],
        [1.9, 'prop', handoverProp, 'hand', partner, undefined, 0.3],
      ],
      dur: 4.4,
      view: { follow: primary, ...PAIR },
      every: 0.15,
      from: 0.8,
      to: 4,
    },
    punch: {
      ...WIDE_TILE,
      cast: two,
      steps: [[0.6, 'act', primary, 'punch', partner]],
      dur: 3,
      view: { follow: primary, ...PAIR },
      every: 0.08,
      from: 0.5,
      to: 2.3,
    },
    draw: {
      cast: { [primary]: { p: [0, 0], face: [1.5, 4] } },
      steps: [
        [0.5, 'act', primary, 'draw'],
        [2.6, 'act', primary, 'sheathe'],
      ],
      dur: 4.4,
      view: { follow: primary, ...THREE_QUARTER },
      every: 0.15,
      from: 0.4,
      to: 4.2,
    },
    duel: {
      ...WIDE_TILE,
      cast: duelPair,
      steps: [
        [0.3, 'act', primary, 'draw'],
        [0.3, 'act', partner, 'draw'],
        [1.6, 'duel', primary, partner, 6],
      ],
      dur: 8.4,
      view: { follow: [0, 0, 0], from: [0, 1.4, 5.4], look: [0, 1.0, 0], fov: 32 },
      every: 0.15,
      from: 1.5,
      to: 5.0,
    },
    parry: {
      ...WIDE_TILE,
      cast: closePair,
      steps: [
        [0.3, 'act', primary, 'draw'],
        [0.3, 'act', partner, 'draw'],
        [2, 'attack', primary, partner, 'parry'],
      ],
      dur: 5,
      view: { follow: [0, 0, 0], from: [0, 1.3, 4.6], look: [0, 1.0, 0], fov: 32 },
      every: 0.1,
      from: 1.7,
      to: 4.0,
    },
    slay: {
      ...WIDE_TILE,
      cast: closePair,
      steps: [
        [0.3, 'act', primary, 'draw'],
        [0.3, 'act', partner, 'draw'],
        [2, 'attack', partner, primary, 'kill'],
      ],
      dur: 7.5,
      view: { follow: [0, 0, 0], from: [0, 1.3, 4.9], look: [0, 0.9, 0], fov: 32 },
      every: 0.15,
      from: 1.85,
      to: 5.3,
    },
    kill: {
      ...WIDE_TILE,
      cast: duelPair,
      steps: [
        [0.3, 'act', primary, 'draw'],
        [0.3, 'act', partner, 'draw'],
        [1.6, 'duel', partner, primary, 2.4, 'kill'],
      ],
      dur: 7,
      view: { follow: [0, 0, 0], from: [0, 1.4, 5.4], look: [0, 0.9, 0], fov: 32 },
      every: 0.15,
      from: 2.6,
      to: 6.1,
    },
    poses: {
      cast: { [primary]: { p: [0, 0], face: [1.5, 4] } },
      steps: poseSteps,
      dur: 33.5,
      view: { follow: primary, ...THREE_QUARTER },
      every: 1.1,
      from: 1.2,
      to: 33.2,
    },
    hands: {
      cast: { [primary]: { p: [0, 0], face: [0, 5] } },
      steps: [
        [0.2, 'pose', primary, 'point'],
        [2.2, 'pose', primary, 'idle'],
        [2.6, 'act', primary, 'stay'],
        [6.2, 'pose', primary, 'idle'],
        [6.6, 'act', primary, 'behold'],
        [9.4, 'pose', primary, 'idle'],
        [9.8, 'pose', primary, 'cast'],
      ],
      dur: 12.6,
      // on the right hand's bone, from the back of the hand and its thumb side (the bone's own frame)
      view: { follow: primary, bone: 'handR', from: [0.3, -0.18, 0.16], look: [0, -0.1, 0], fov: 32 },
      every: 0.6,
      from: 1.2,
      to: 12.0,
      cols: 6,
      tile: [320, 320],
    },
    talk: {
      cast: { [primary]: { p: [0, 0], face: [1.5, 4] } },
      steps: [
        [0.4, 'pose', primary, 'talk'],
        [6.4, 'pose', primary, 'point'],
        [9.4, 'pose', primary, 'idle'],
      ],
      dur: 11,
      view: { follow: primary, ...THREE_QUARTER },
      every: 0.45,
      from: 0.3,
      to: 10.7,
    },
    kneel: {
      cast: { [primary]: { p: [0, 0], face: [1.5, 4] } },
      steps: [
        [0.4, 'pose', primary, 'kneel'],
        [3.4, 'pose', primary, 'idle'],
      ],
      dur: 6,
      view: { follow: primary, ...THREE_QUARTER },
      every: 0.2,
      from: 0.3,
      to: 5.9,
    },
  };
}

/**
 * Parses CLI arguments for the motion bench (`--list`, `--trace`, named scenarios, or inline JSON).
 *
 * @param {string[]} argv Raw CLI arguments (excluding `node` and script path).
 * @param {Record<string, object>} scenarios Named scenario map.
 * @returns {{ list: boolean, trace: boolean, asked: Array<[string, object]>, missing: string[] }}
 */
function parseMotionLabArgs(argv, scenarios) {
  const trace = argv.includes('--trace');
  const raw = argv.filter(a => a !== '--trace');
  const list = raw.includes('--list');
  if (list) return { list: true, trace, asked: [], missing: [] };
  const asked = raw.map(a => {
    if (!a.trim().startsWith('{')) return [a, scenarios[a]];
    const scenario = JSON.parse(a);
    return [scenario.name || 'own', scenario];
  });
  const missing = asked.filter(([, s]) => !s).map(([name]) => name);
  return { list: false, trace, asked, missing };
}

/**
 * Runs one or more motion-bench scenarios in a headless browser and saves labelled JPEG contact sheets.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {Record<string, object>} options.scenarios Named scenario map.
 * @param {string[]} [options.argv=[]] CLI arguments.
 * @param {{ space?: string, at?: string, off?: [number, number], time?: number }} [options.defaultAnchor] Default open-ground anchor.
 * @param {number} [options.step=1/60] Fixed simulation step size in seconds.
 * @param {number} [options.tilesPerSheet=24] Maximum tiles per JPEG sheet.
 * @param {{ width: number, height: number }} [options.viewport] Capture viewport size.
 * @param {string} [options.perfId='perf'] Performance HUD element id to hide during capture.
 * @param {string} [options.sceneOverlayId='scene'] Scene caption overlay element id to hide during capture.
 * @returns {Promise<number>} Process exit status (`0` OK, `1` page errors, `2` usage error).
 */
async function runMotionLab(
  driver,
  {
    scenarios,
    argv = [],
    defaultAnchor = { space: 'world', at: '', off: [0, 0], time: 0.5 },
    step = 1 / 60,
    tilesPerSheet = 24,
    viewport = { width: 1440, height: 900 },
    perfId = 'perf',
    sceneOverlayId = 'scene',
  } = {},
) {
  const { list, trace, asked, missing } = parseMotionLabArgs(argv, scenarios);
  if (list) {
    console.log(Object.keys(scenarios).join(' '));
    return 0;
  }
  if (!asked.length || missing.length) {
    console.error(
      missing.length ? 'no scenario called ' + missing.join(', ') : 'usage: node motion-lab.cjs <scenario | JSON> [...]',
      '\n',
      Object.keys(scenarios).join(' '),
    );
    return 2;
  }

  const { chromium, shell, BASE, OUT, GPU, contract: debug, enter, routeUrl, applyStorage, closeBrowser } = driver;
  const browser = await chromium.launch({ executablePath: shell, ...GPU });
  try {
    const ctx = await browser.newContext({ viewport });
    await applyStorage(ctx, { quality: 'high', muted: '1' });
    const page = await ctx.newPage();
    const sheet = await ctx.newPage();
    const errors = new Set();
    page.on('pageerror', e => errors.add('PAGE ' + (e.stack || e.message).slice(0, 1200)));
    page.on('console', m => m.type() === 'error' && errors.add('console ' + m.text().slice(0, 300)));
    let address = null;
    for (const [name, scenario] of asked) {
      const next = scenario.address || '';
      if (address !== next) {
        // Synthetic scenes need their land built before they can use an anchor there.
        await enter(page, next ? routeUrl(next) : BASE + '?v=' + Date.now(), { titledMs: 180000 });
        await page.waitForTimeout(2000);
        address = next;
      }
      const { cols = 6, tile = [300, 400], every = 0.1, from = 0, to = scenario.dur } = scenario;
      await page.evaluate(
        ({ s, d, anchor, pId }) => {
          const app = window[d];
          const perf = document.getElementById(pId);
          if (perf) perf.hidden = true;
          app.state.debug = false;
          app.startScene(
            {
              id: 'lab',
              n: 1,
              title: '',
              where: '',
              space: s.space || anchor.space || 'world',
              at: s.at || anchor.at || '',
              off: s.off || anchor.off || [0, 0],
              time: s.time ?? anchor.time ?? 0.5,
              dur: s.dur + 5,
              plates: 0,
              narration: [''],
              cast: s.cast,
              steps: [[0, 'master', s.dur + 5], ...s.steps].sort((a, b) => a[0] - b[0]),
              cam: [
                [0, 0, 1.6, 6, 0, 1, 0],
                [s.dur + 5, 0, 1.6, 6, 0, 1, 0],
              ],
            },
            true,
          );
        },
        { s: scenario, d: debug, anchor: defaultAnchor, pId: perfId },
      );
      await page.waitForFunction(
        d => {
          const dir = window[d].director;
          return (dir.ev && dir.ready) || (!dir.ev && !dir.preparing);
        },
        debug,
        { timeout: 180000 },
      );
      if (!(await page.evaluate(d => Boolean(window[d].director.ev && window[d].director.ready), debug)))
        throw new Error(name + ': the bench could not be set up');
      await page.evaluate(
        ({ d, ovId }) => {
          window[d].state.measuring = true;
          const overlay = document.getElementById(ovId);
          if (overlay) overlay.hidden = true;
          window.labFastest = {};
          window.labProbe = { hipLow: 9, hipHigh: 0, slope: 0 };
        },
        { d: debug, ovId: sceneOverlayId },
      );

      const tiles = [];
      for (let t = from; t <= to + 1e-6; t += every) {
        const read = await page.evaluate(
          ({ until, dt, view, d }) => {
            const app = window[d];
            const dir = app.director;
            const cam = app.camera;
            const who0 = typeof view.follow === 'string' ? app.actors[view.follow] : null;
            while (dir.ev && dir.t < until - 1e-6) {
              app.step(Math.min(dt, until - dir.t));
              for (const id in dir.ev.cast) window.labFastest[id] = Math.max(window.labFastest[id] || 0, app.actors[id].speed);
              if (who0) {
                const p = window.labProbe;
                p.hipLow = Math.min(p.hipLow, who0.hip);
                p.hipHigh = Math.max(p.hipHigh, who0.hip);
                p.slope = Math.max(p.slope, Math.abs(who0.slope));
              }
            }
            const who = typeof view.follow === 'string' ? app.actors[view.follow] : null;
            const bone = who && view.bone && who[view.bone];
            if (bone) {
              // a view that follows a bone is placed in the bone's own frame (a hand's x runs from the back of the hand to
              // the palm, its fingers along -y), so it holds the hand the same way whatever the arm does
              bone.updateWorldMatrix(true, false);
              const l = view.look,
                f = view.from;
              cam.position.set(l[0], l[1], l[2]).applyMatrix4(bone.matrixWorld);
              const lx = cam.position.x,
                ly = cam.position.y,
                lz = cam.position.z;
              cam.position.set(f[0], f[1], f[2]).applyMatrix4(bone.matrixWorld);
              cam.lookAt(lx, ly, lz);
            } else {
              const horse = view.mount && who && (who.beside || who.loose || who.mount),
                detached = horse && horse !== who.mount;
              const x = detached ? horse.x : who ? who.x : dir.A.x + view.follow[0];
              const y = detached ? horse.H.mesh.position.y : who ? who.y : dir.A.y + view.follow[1];
              const z = detached ? horse.z : who ? who.z : dir.A.z + view.follow[2];
              cam.position.set(x + view.from[0], y + view.from[1], z + view.from[2]);
              cam.lookAt(x + view.look[0], y + view.look[1], z + view.look[2]);
            }
            cam.fov = view.fov;
            cam.updateProjectionMatrix();
            cam.updateMatrixWorld();
            for (let i = 0; i < 8; i++) app.draw(); // settle temporal accumulation with no ghost of the last pose
            const f = who && who.feet;
            return who
              ? [who.speed, who.hip, f ? f[0] : 0, f ? f[1] : 0, f ? f[4] : 0, f ? f[5] : 0, who.x - dir.A.x, who.z - dir.A.z].map(
                  v => +v.toFixed(3),
                )
              : null;
          },
          { until: t, dt: step, view: scenario.view, d: debug },
        );
        const clip = {
          x: (viewport.width - tile[0] * 2) / 2,
          y: (viewport.height - tile[1] * 2) / 2,
          width: tile[0] * 2,
          height: tile[1] * 2,
        };
        if (read && trace)
          console.log(
            `  ${t.toFixed(2)} s: ${read[0]} m/s, hips ${read[1]}, feet ahead ${read[2]} ${read[3]}, lifted ${read[4]} ${read[5]}, at ${read[6]} ${read[7]}`,
          );
        tiles.push([t, (await page.screenshot({ type: 'jpeg', quality: 88, clip })).toString('base64')]);
      }

      const fastest = await page.evaluate(d => {
        const app = window[d];
        const out = Object.entries(window.labFastest).map(([id, v]) => `${id} ${v.toFixed(2)} m/s`);
        const p = window.labProbe;
        if (p.hipHigh)
          out.push(`hips ${p.hipLow.toFixed(3)} to ${p.hipHigh.toFixed(3)} of a figure 1.8 high, steepest ground ${p.slope.toFixed(2)}`);
        app.state.measuring = false;
        app.endScene();
        return out.join(', ');
      }, debug);
      await page.waitForFunction(d => window[d].state.mode === 'play' && !window[d].director.ev, debug, { timeout: 60000 });

      const sheets = Math.ceil(tiles.length / tilesPerSheet);
      for (let k = 0; k < sheets; k++) {
        const part = tiles.slice(k * tilesPerSheet, (k + 1) * tilesPerSheet);
        const tileHeight = tile[1];
        await sheet.setViewportSize({ width: tile[0] * cols, height: tileHeight * Math.ceil(part.length / cols) });
        await sheet.setContent(
          `<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(${cols},${tile[0]}px)">` +
            part
              .map(
                ([t, jpg]) =>
                  `<div style="position:relative;height:${tileHeight}px"><img src="data:image/jpeg;base64,${jpg}" style="width:${tile[0]}px;height:${tileHeight}px;display:block"><b style="position:absolute;left:5px;top:3px;color:#fff;font:13px sans-serif;text-shadow:0 0 3px #000">${name} ${t.toFixed(2)}</b></div>`,
              )
              .join('') +
            '</body>',
        );
        await sheet.waitForTimeout(250);
        await sheet.screenshot({ path: `${OUT}/lab-${name}${sheets > 1 ? '-' + (k + 1) : ''}.jpg`, type: 'jpeg', quality: 86 });
      }
      console.log(`${name}: ${tiles.length} stills on ${sheets} sheet${sheets > 1 ? 's' : ''}; fastest ${fastest}`);
    }

    if (errors.size) console.log([...errors].join('\n'));
    return errors.size ? 1 : 0;
  } finally {
    await closeBrowser(browser);
  }
}

/**
 * The bench as a world runs it by name (tool-table.cjs): the standard scenarios with the world's own people and things, and those of a horse where it names a rider.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string[]} options.argv The words.
 * @param {string} options.primary Who moves, as in {@link createStandardScenarios}, like `partner`, `handoverProp` and `carryProp`.
 * @param {string} [options.rider] Someone with a mount.
 * @param {{ address?: string, space?: string, at?: string, off?: [number, number], time?: number }} [options.stage] The open ground they stand on.
 */
function runLab(driver, { argv, rider, stage, ...people }) {
  const scenarios = { ...createStandardScenarios(people), ...(rider && createHorseScenarios({ rider, leader: people.primary })) };
  if (stage) for (const scenario of Object.values(scenarios)) Object.assign(scenario, stage);
  return runMotionLab(driver, { scenarios, argv, ...(stage && { defaultAnchor: stage }) });
}

module.exports = { DEFAULT_VIEWS, createStandardScenarios, parseMotionLabArgs, runLab, runMotionLab };
