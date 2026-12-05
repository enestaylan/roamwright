import * as THREE from 'three';
import { createFrameBurst } from './frame-burst.js';
import {
  DEFAULT_LOW_GROUPS,
  DEFAULT_PROBE_LEGS,
  createFrameSampler,
  measureScenePlayback,
  parseLowTrials,
  parseStandAt,
  summarizeRouteLeg,
} from '../runtime/perf-probe.js';
import {
  measureAnisotropicReads,
  measureDimmedLights,
  measureGroundParts,
  measureMirror,
  measurePassEveryOther,
  measurePostPasses,
  measureScriptShares,
  measureWithMoreCalls,
} from './perf-probe-passes.js';
import { measureMeshKinds, visibleParts } from './perf-probe-meshes.js';
import { partCosts } from './part-costs.js';
import { measureVisibleStalls } from './frame-stalls.js';

const SETTLE_MS = 12000,
  LOOP_MS = 3000,
  REBUILT_MS = 2000,
  TURNS = 4,
  FIT_SECONDS = 8,
  RECOMPILED_MS = 35000,
  LEG_MS = 12000,
  STALL_MS = 8000;

/**
 * Flies a four-leg route around the current camera position without holding quality or frame pacing,
 * recording inter-frame intervals and reporting hitch counts (>25 ms, >50 ms, >100 ms) per leg.
 *
 * @param {object} options
 * @param {THREE.Camera} options.camera Active view camera.
 * @param {(flying: boolean) => void} options.setFly Enables flight mode.
 * @param {(x: number, z: number, yaw: number) => void} options.placePlayer Places the player horizontally.
 * @param {{ y: number, pitch: number }} options.player Mutable player pose.
 * @param {(x: number, z: number) => number} options.ground Ground height sampler in metres.
 * @param {Array<[string, number, number, number, number]>} [options.legs=DEFAULT_PROBE_LEGS] Route leg definitions.
 * @param {number} [options.legMs=12000] Duration of each leg in milliseconds.
 * @param {(ms: number) => Promise<void>} [options.wait] Async sleep helper.
 * @param {() => Promise<number>} [options.nextFrame] Resolves on the next animation frame with timestamp in ms.
 * @returns {Promise<string[]>}
 */
export async function flyProbeRoute({
  camera,
  setFly,
  placePlayer,
  player,
  ground,
  legs = DEFAULT_PROBE_LEGS,
  legMs = LEG_MS,
  wait = ms => new Promise(resolve => setTimeout(resolve, ms)),
  nextFrame = () => new Promise(requestAnimationFrame),
}) {
  const x = camera.position.x,
    z = camera.position.z,
    told = [];
  setFly(true);
  for (const [name, up, speed, direction, pitch] of legs) {
    const half = (speed * legMs) / 2,
      move = along => {
        const at = x + direction * along;
        placePlayer(at, z, (-direction * Math.PI) / 2);
        player.y = ground(at, z) + up;
        player.pitch = pitch;
      };
    move(-half);
    await wait(1500); // let the leg's starting view settle before counting gaps
    const gaps = [],
      start = await nextFrame();
    let time = start,
      last = start;
    while (time - start < legMs) {
      move(-half + (time - start) * speed);
      time = await nextFrame();
      gaps.push(time - last);
      last = time;
    }
    told.push(summarizeRouteLeg(name, gaps, time - start));
  }
  return told;
}

/**
 * Self-measuring page probe for environments where external DevTools or Playwright scripts cannot
 * drive the browser (such as mobile simulators). Reads query parameters (`?probe[=mode]`, `at`, `sceneAt`, `still`, `held`, `then`, `set`),
 * isolates GPU, pass, shader, texture, light, mirror, and draw-call costs in displayed frames per second,
 * and writes every finding to `noteLog`. The modes beside the full probe are `route` (frame gaps on a flown
 * route), `ground` and `light` (the ground's shader), `passes` (the smoothing and the bloom), `count` (frames
 * shown as it is), `burst` (what precedes long frames), `lows` (each of a lower preset's figures tried alone),
 * `stalls` (what the time between frames is made of, and what each frame hands the card), `meshes` (what
 * the uninstanced meshes cost: triangles, draws, or the lit shaders), `parts` (what a shown frame gains without each part of
 * the scene, `rendering/part-costs.js`) and `scene` (a whole scene's frames shown, its slowest
 * window, and its preset and scale changes, without holding either fit; with `held`, at the preset and world scale it opened
 * with throughout, so each window tells what that preset costs at that beat).
 *
 * @param {object} options
 * @param {{ get: (name: string) => string | null }} options.query Opening URL query parameters (`URLSearchParams`).
 * @param {{ mode: string, quality: string, frame: number }} options.state Live engine state.
 * @param {THREE.Scene} options.scene Active world scene.
 * @param {THREE.Camera} options.camera Active view camera.
 * @param {THREE.WebGLRenderer} options.renderer Active renderer.
 * @param {object} options.post Post-processing state (`on`, `samples`, `taa`, `scale`, `bloom`, `aoScene`).
 * @param {(on: boolean, samples: number, taa: boolean) => void} options.setPost Rebuilds the post-processing pipeline.
 * @param {object} options.mirror Planar reflection state (`off`, `cam`, `rt`).
 * @param {Record<string, unknown>} options.quality Active preset figures (`mirror`, `worldLeast`).
 * @param {Record<string, Record<string, unknown>>} options.presets Preset definitions (`low`, `medium`, `high`).
 * @param {(name: string) => void} options.applyQuality Applies a named quality preset.
 * @param {(size: number) => void} [options.setFarShadow] Updates far shadow map resolution when `farShadow` is probed.
 * @param {() => number | null} options.cardTime Returns last GPU frame time from quality fit (ms) or `null`.
 * @param {(held: boolean) => void} options.holdQuality Locks or releases automatic quality fitting.
 * @param {(held: boolean) => void} options.holdPace Locks or releases adaptive frame pacing.
 * @param {(w: number, h?: number, pr?: number) => void} options.holdSize Locks or releases viewport size.
 * @param {() => void} options.resize Applies viewport / post-processing sizing.
 * @param {() => number} options.viewportWidth Current viewport width in CSS pixels.
 * @param {() => number} options.viewportHeight Current viewport height in CSS pixels.
 * @param {(kind: string, text: string) => void} options.noteLog Diagnostic log writer.
 * @param {() => HTMLElement | null} [options.hudElement] Returns the HUD root element toggled during the full probe.
 * @param {() => { player: { y: number, pitch: number }, space: { ground: (x: number, z: number) => number }, setFly: (on: boolean) => void, placePlayer: (x: number, z: number, yaw: number) => void }} options.getWorld Returns live player/space placement helpers.
 * @param {() => { id: string, seconds: number, active: boolean } | null} [options.getScene] Reads the live scene for `?probe=scene` and `sceneAt=<seconds>`.
 * @param {(seconds: number) => Promise<void>} [options.seekScene] Fast-steps the scene to a requested second while yielding to the page.
 * @param {(held: boolean) => void} [options.holdScene] Holds the scene at its beat, or lets it play on, for `sceneAt` with `still`.
 * @param {(observe: Function) => Function} [options.observeReplies] Subscribe to pool replies during the burst probe.
 * @param {(frames?: number) => Promise<{ ms: number, cpu: number, update: number, draw: number, calls: number, tris: number, px: string }>} options.bench Back-to-back GPU-fenced frame benchmark.
 * @param {Array<[string, string, string]>} [options.groundDefineCuts=[]] Optional `[defineName, cacheKey, label]` tuples for ground shader breakdown.
 * @param {string[][]} [options.lowGroups=DEFAULT_LOW_GROUPS] Preset key groups swapped during `?probe=lows`.
 * @param {Array<[string, number, number, number, number]>} [options.routeLegs=DEFAULT_PROBE_LEGS] Legs for `?probe=route`.
 * @param {(ms: number) => Promise<void>} [options.wait] Async sleep helper in milliseconds.
 * @param {() => number} [options.clock] Monotonic clock in milliseconds.
 * @param {() => Promise<number>} [options.nextFrame] Animation-frame awaiter.
 * @param {number} [options.settleMs=12000] Initial world settle wait in milliseconds.
 * @param {number} [options.loopMs=3000] Counting window per FPS sample in milliseconds.
 * @param {number} [options.rebuiltMs=2000] Settle wait after rebuilding a shader/pipeline in milliseconds.
 * @param {number} [options.recompiledMs=35000] Settle wait after recompiling all lit shaders in milliseconds.
 * @param {number} [options.turns=4] Turn-about pair count.
 * @param {number} [options.fitSeconds=8] Seconds to sample `cardTime` alongside displayed FPS at the end of the full probe.
 * @param {number} [options.stallMs=8000] Milliseconds of frames kept for each phase of the `stalls` mode.
 * @returns {Promise<void>}
 */
export async function runSelfProbe({
  query,
  state,
  scene,
  camera,
  renderer,
  post,
  setPost,
  mirror,
  quality,
  presets,
  applyQuality,
  setFarShadow,
  cardTime,
  holdQuality,
  holdPace,
  holdSize,
  resize,
  viewportWidth,
  viewportHeight,
  noteLog,
  hudElement = () => null,
  getWorld,
  getScene = () => null,
  seekScene = async () => {
    throw new Error('sceneAt was requested without a scene seeker');
  },
  holdScene = () => {
    throw new Error('still was requested without a scene holder');
  },
  observeReplies,
  bench,
  groundDefineCuts = [],
  lowGroups = DEFAULT_LOW_GROUPS,
  routeLegs = DEFAULT_PROBE_LEGS,
  wait = ms => new Promise(resolve => setTimeout(resolve, ms)),
  clock = () => performance.now(),
  nextFrame = () => new Promise(requestAnimationFrame),
  settleMs = SETTLE_MS,
  loopMs = LOOP_MS,
  rebuiltMs = REBUILT_MS,
  recompiledMs = RECOMPILED_MS,
  turns = TURNS,
  fitSeconds = FIT_SECONDS,
  stallMs = STALL_MS,
}) {
  const sampler = createFrameSampler({ getFrame: () => state.frame, wait, clock, loopMs, turns });
  const { shown, shownWithout, byTurns } = sampler,
    mode = query.get('probe');

  if (mode === 'scene') {
    // `held`: the preset and the world's scale are kept where the page opened, so each window shows what that preset costs at
    // that beat, not what the fit made of it
    const held = query.get('held') !== null;
    if (held) {
      holdQuality(true);
      holdPace(true);
    }
    try {
      await measureScenePlayback({
        getFrame: () => state.frame,
        getScene,
        getQuality: () => state.quality,
        getWorldScale: () => post.scale,
        noteLog,
        wait,
        clock,
      });
    } finally {
      if (held) {
        holdQuality(false);
        holdPace(false);
      }
    }
    return;
  }

  const sceneAtText = query.get('sceneAt'),
    sceneAt = sceneAtText === null ? null : Number(sceneAtText);
  if (sceneAt !== null && (!Number.isFinite(sceneAt) || sceneAt < 0)) throw new Error(`Invalid sceneAt: ${sceneAtText}`);
  if (sceneAt === null) {
    while (state.mode !== 'play') await wait(250);
  } else {
    while (!getScene()?.active) await wait(100);
  }

  if (mode === 'route') {
    await wait(settleMs);
    const world = getWorld();
    const legs = await flyProbeRoute({
      camera,
      setFly: world.setFly,
      placePlayer: world.placePlayer,
      player: world.player,
      ground: (x, z) => world.space.ground(x, z),
      legs: routeLegs,
      wait,
      nextFrame,
    });
    for (const leg of legs) noteLog('note', `probe at ${state.quality}, flown ${leg}`);
    return;
  }

  if (mode === 'burst') {
    createFrameBurst({ renderer, noteLog, observeReplies, measureFence: query.has('fence') });
  }

  holdQuality(true);
  holdPace(true);
  // `still`: the scene is held at `sceneAt` itself, so every turn sees the same beat; otherwise it plays on through the settling
  const still = sceneAt !== null && query.get('still') !== null;
  if (still) {
    await seekScene(sceneAt);
    holdScene(true);
  } else if (sceneAt !== null) await seekScene(Math.max(0, sceneAt - settleMs / 1000));
  const stand = parseStandAt(query.get('at'));
  if (stand) {
    const world = getWorld();
    world.setFly(true);
    world.placePlayer(stand.x, stand.z, stand.yaw);
    world.player.y = world.space.ground(stand.x, stand.z) + stand.up;
    world.player.pitch = stand.pitch;
  }

  await wait(settleMs);

  if (mode === 'ground' || mode === 'light') {
    const pieces = scene.getObjectsByProperty('name', 'ground'),
      told = await measureGroundParts(sampler, {
        renderer,
        ground: pieces,
        worn: pieces.map(piece => piece.material),
        lightAlone: mode === 'light',
        wait,
        rebuiltMs,
        defineCuts: groundDefineCuts,
      });
    for (const part of told.split('; ')) noteLog('note', `probe at ${state.quality}: ${part}`);
  } else if (mode === 'passes' && post.on) {
    const { samples, taa } = post,
      smoothed = on => () => {
        setPost(true, samples, on);
        resize();
      };
    noteLog(
      'note',
      `probe at ${state.quality}: without the smoothing over frames ${await byTurns(smoothed(false), smoothed(taa), rebuiltMs)}`,
    );
    noteLog(
      'note',
      `probe at ${state.quality}: without the bloom ${await byTurns(
        () => (post.bloom.enabled = false),
        () => (post.bloom.enabled = true),
      )}`,
    );
    if (post.bloom)
      noteLog(
        'note',
        `probe at ${state.quality}: its bloom drawn every other frame ${await measurePassEveryOther(sampler, { pass: post.bloom })}`,
      );
  } else if (mode === 'stalls') {
    const told = await measureVisibleStalls({
      scene,
      renderer,
      state,
      viewportWidth,
      viewportHeight,
      holdSize,
      noteLog,
      wait,
      stallMs,
      clock,
    });
    for (const part of told) noteLog('note', `probe at ${state.quality}: ${part}`);
  } else if (mode === 'meshes') {
    const told = await measureMeshKinds(sampler, {
      scene,
      camera,
      tell: part => noteLog('note', `probe at ${state.quality}: ${part}`),
      wait,
      rebuiltMs,
    });
    for (const part of told) noteLog('note', `probe at ${state.quality}, by turns: ${part}`);
  } else if (mode === 'parts') {
    // A shown frame's length stands for its cost here, since the card's own clock tells nothing on a phone. One count a part
    // sorts the parts; the dearest are then measured again by turns, as a single count moves by a few frames.
    const frameMs = async () => 1000 / Math.max(1, await shown()),
      { whole, parts, members } = await partCosts(scene, frameMs, { top: 12 }),
      at = `probe at ${state.quality}`;
    noteLog('note', `${at}: a shown frame is ${whole} ms, ${Math.round(1000 / whole)} shown a second`);
    for (const part of parts)
      noteLog('note', `${at}, without ${part.name} (${part.meshes} meshes, ${part.triangles} thousand triangles): ${part.gain} ms less`);
    for (const member of members) noteLog('note', `${at}, without ${member.what} of ${member.of}: ${member.gain} ms less`);
  } else if (mode === 'count' || mode === 'burst') {
    const counts = async () => [await shown(), await shown(), await shown()].join(' ');
    noteLog(
      'note',
      `probe at ${state.quality}, ${post.on ? 'through the passes' : 'drawn straight to the screen'}: ${await counts()} frames shown`,
    );
    const next = query.get('then');
    if (next) {
      applyQuality(next);
      await wait(settleMs);
      noteLog(
        'note',
        `probe, then at ${state.quality} within the visit, ${post.on ? 'through the passes' : 'drawn straight to the screen'}: ${await counts()} frames shown`,
      );
    }
  }

  if (mode === 'lows') {
    const counts = async () => [await shown(), await shown(), await shown()].join(' '),
      own = presets[state.quality],
      told = [`as it is ${await counts()}`],
      trials = parseLowTrials(query.get('set'), presets, lowGroups);
    for (const [keys, values] of trials) {
      const kept = keys.map(key => own[key]);
      keys.forEach((key, at) => (own[key] = values[at]));
      applyQuality(state.quality);
      if (keys[0] === 'farShadow' && setFarShadow) {
        setFarShadow(values[0]);
        await wait(recompiledMs);
      }
      await wait(settleMs);
      told.push(`with ${keys.map((key, at) => `${key} ${values[at]}`).join(', ')} ${await counts()}`);
      keys.forEach((key, at) => (own[key] = kept[at]));
    }
    applyQuality(state.quality);
    await wait(settleMs);
    told.push(`as it is again ${await counts()}`);
    for (const part of told) noteLog('note', `probe at ${state.quality}: ${part}`);
  }

  if (mode) {
    if (still) holdScene(false);
    holdQuality(false);
    holdPace(false);
    return;
  }

  await bench(6);
  const whole = await bench(20),
    frames = await shown(),
    shadows = renderer.shadowMap,
    { drawn, meshes } = visibleParts(scene),
    show = on => {
      for (const child of drawn) child.visible = on;
    };
  const shares = await measureScriptShares({ renderer, scene, camera, getFrame: () => state.frame, wait, clock });
  const ground = scene.getObjectsByProperty('name', 'ground'),
    showGround = on => {
      for (const piece of ground) piece.visible = on;
    },
    showKind = (kind, on) => {
      for (const mesh of meshes[kind]) mesh.visible = on;
    },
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
  if (still) holdScene(false);
  holdQuality(false);
  holdPace(false);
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
    const from = state.frame;
    await wait(1000);
    timed.push(`${cardTime()?.toFixed(1) ?? '?'} ms at ${state.frame - from}`);
  }
  noteLog(
    'note',
    `probe, the fit's timing of the card's frame in each of ${fitSeconds} seconds, with the frames shown in it: ${timed.join(', ')}`,
  );
}
