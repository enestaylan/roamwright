/**
 * What each part of a view costs, told in frames shown a second: the page's own full measurement (`?probe`). Each part is left out and put
 * back by turns, so that the numbers are of one page and one minute.
 *
 * @level world
 * @module
 */
import * as THREE from 'three';
import {
  measureAnisotropicReads,
  measureDimmedLights,
  measureGroundParts,
  measureMirror,
  measurePostPasses,
  measureScriptShares,
  measureWithMoreCalls,
} from './perf-probe-passes.js';
import { visibleParts } from './perf-probe-meshes.js';
import { setObjectsDrawn } from './perf-probe-cuts.js';

/**
 * Measures the view the page shows and writes it into the log, part by part.
 *
 * @param {object} options What `runSelfProbe` was given, with its defaults filled in, and the two that it makes.
 * @param {object} options.sampler What `createFrameSampler` gave.
 * @param {{ mode: string, quality: string, measuring?: boolean }} options.state Live engine state.
 * @param {() => number} options.getFrame Counts drawn frames, excluding simulation steps during a seek.
 * @param {THREE.Scene} options.scene Active world scene.
 * @param {THREE.Camera} options.camera Active view camera.
 * @param {THREE.WebGLRenderer} options.renderer Active renderer.
 * @param {object} options.post Post-processing state (`on`, `samples`, `taa`, `scale`, `bloom`, `aoScene`).
 * @param {(on: boolean, samples: number, taa: boolean) => void} options.setPost Rebuilds the post-processing pipeline.
 * @param {object} options.mirror Planar reflection state (`off`, `cam`, `rt`).
 * @param {Record<string, unknown>} options.quality Active preset figures (`mirror`, `worldLeast`).
 * @param {() => number | null} options.cardTime Returns last GPU frame time from quality fit (ms) or `null`.
 * @param {(w: number, h?: number, pr?: number) => void} options.holdSize Locks or releases viewport size.
 * @param {() => void} options.resize Applies viewport / post-processing sizing.
 * @param {() => number} options.viewportWidth Current viewport width in CSS pixels.
 * @param {() => number} options.viewportHeight Current viewport height in CSS pixels.
 * @param {(kind: string, text: string) => void} options.noteLog Diagnostic log writer.
 * @param {() => HTMLElement | null} [options.hudElement] Returns the HUD root element toggled during the full probe.
 * @param {(frames?: number) => Promise<{ ms: number, cpu: number, update: number, draw: number, calls: number, tris: number, px: string }>} options.bench Back-to-back GPU-fenced frame benchmark.
 * @param {Array<[string, string, string]>} [options.groundDefineCuts=[]] Optional `[defineName, cacheKey, label]` tuples for ground shader breakdown.
 * @param {(ms: number) => Promise<void>} [options.wait] Async sleep helper in milliseconds.
 * @param {() => number} [options.clock] Monotonic clock in milliseconds.
 * @param {number} [options.rebuiltMs=2000] Settle wait after rebuilding a shader/pipeline in milliseconds.
 * @param {number} [options.fitSeconds=8] Seconds to sample `cardTime` alongside displayed FPS at the end of the full probe.
 * @param {() => void} options.release Ends what is held for a measurement.
 * @returns {Promise<void>}
 */
export async function measureWholeView(options) {
  const {
    sampler,
    state,
    getFrame,
    scene,
    camera,
    renderer,
    post,
    setPost,
    mirror,
    quality,
    cardTime,
    holdSize,
    resize,
    viewportWidth,
    viewportHeight,
    noteLog,
    hudElement,
    bench,
    groundDefineCuts,
    wait,
    clock,
    rebuiltMs,
    fitSeconds,
    release,
  } = options;
  const { shown, shownWithout, byTurns } = sampler;
  await bench(6);
  const whole = await bench(20),
    frames = await shown(),
    shadows = renderer.shadowMap,
    { drawn, meshes } = visibleParts(scene),
    savedLayers = new Map(),
    show = on => setObjectsDrawn(drawn, on, savedLayers);
  const shares = await measureScriptShares({ renderer, scene, camera, getFrame, wait, clock });
  const ground = scene.getObjectsByProperty('name', 'ground'),
    showGround = on => setObjectsDrawn(ground, on, savedLayers),
    showKind = (kind, on) => setObjectsDrawn(meshes[kind], on, savedLayers),
    hud = hudElement();
  const without = {
    shadowRedraw: await shownWithout(
      () => (shadows.autoUpdate = false),
      () => (shadows.autoUpdate = true),
    ),
    bloom: post.on
      ? await shownWithout(
          () => (post.bloom.enabled = false),
          () => (post.bloom.enabled = true),
        )
      : frames,
    hud: hud
      ? await shownWithout(
          () => (hud.hidden = true),
          () => (hud.hidden = false),
        )
      : frames,
    instanced: await shownWithout(
      () => showKind('instanced', false),
      () => showKind('instanced', true),
    ),
    single: await shownWithout(
      () => showKind('single', false),
      () => showKind('single', true),
    ),
    scene: await shownWithout(
      () => show(false),
      () => show(true),
    ),
    ground: await shownWithout(
      () => showGround(false),
      () => showGround(true),
    ),
  };
  const calls = [
    await measureWithMoreCalls(sampler, { scene, camera, count: 100, wait, rebuiltMs }),
    await measureWithMoreCalls(sampler, { scene, camera, count: 200, wait, rebuiltMs }),
  ];
  holdSize(viewportWidth(), viewportHeight(), renderer.domElement.width / viewportWidth() / 2);
  const halfSize = await shown();
  holdSize(0);
  const flat = new THREE.MeshBasicMaterial({ color: 0x6b6a4a }),
    worn = ground.map(piece => piece.material);
  const groundFlat = await byTurns(
    () => ground.forEach(piece => (piece.material = flat)),
    () => ground.forEach((piece, at) => (piece.material = worn[at])),
  );
  flat.dispose();
  const groundLight = await measureGroundParts(sampler, {
    renderer,
    ground,
    worn,
    wait,
    rebuiltMs,
    defineCuts: groundDefineCuts,
  });
  const reads = await measureAnisotropicReads(sampler, { renderer, scene });
  const worlds = [],
    ownScale = post.scale;
  if (post.on) {
    for (const share of new Set([quality.worldLeast ?? ownScale, 1])) {
      if (share === ownScale) continue;
      const drawnAs = to => () => {
        post.scale = to;
        resize();
      };
      worlds.push(`at ${share} of each side ${await byTurns(drawnAs(share), drawnAs(ownScale))}`);
    }
  }
  const lights = await measureDimmedLights(sampler, { scene });
  const occlusion = post.on
    ? `the occlusion pass left empty ${await byTurns(
        () => (post.aoScene.visible = false),
        () => (post.aoScene.visible = true),
      )}`
    : 'no occlusion pass under this preset';
  const grounds = `the ground in one flat colour ${groundFlat}; ${groundLight}`,
    upscaled = `the world, drawn at ${ownScale} of each side: ${worlds.join('; ') || 'at no other size under this preset'}`;
  const mirrored = await measureMirror(sampler, { quality, mirror });
  const passes = await measurePostPasses(sampler, { post, setPost, resize, frames, wait, rebuiltMs });
  release(); // the quality fits itself again, which is what the last lines time
  const told = [
    `${frames} frames shown a second; handed over back to back a frame is ${whole.ms} ms (script ${whole.cpu}: update ${whole.update}, ` +
      `draw ${whole.draw}), ${whole.calls} calls, ${whole.tris} triangles`,
    `frames shown without the shadows' redraw ${without.shadowRedraw}, the bloom ${without.bloom}, the HUD ${without.hud}, the instanced ` +
      `meshes ${without.instanced}, the single meshes ${without.single}, the ground ${without.ground}, anything in the scene ${without.scene}; ` +
      `with a hundred draw calls more ${calls[0]}, with two hundred ${calls[1]}`,
    `at half the picture's size ${halfSize}`,
    grounds,
    `${lights}; ${occlusion}`,
    reads,
    upscaled,
    `${mirrored}; ${passes}`,
    `the script's time in a frame's passes: ${shares}`,
  ];
  for (const [at, part] of told.entries()) noteLog('note', `probe ${at + 1} at ${state.quality}, ${whole.px}: ${part}`);

  const timed = [];
  for (let second = 0; second < fitSeconds; second++) {
    const from = getFrame();
    await wait(1000);
    timed.push(`${cardTime()?.toFixed(1) ?? '?'} ms at ${getFrame() - from}`);
  }
  noteLog(
    'note',
    `probe, the fit's timing of the card's frame in each of ${fitSeconds} seconds, with the frames shown in it: ${timed.join(', ')}`,
  );
}
