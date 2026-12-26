// Per-point frame cost breakdown: measures whole frame time, per-pass draw calls/triangles/makers, shader cuts
// switched on/off on one page, optional moving flight delta, and per-material hide gains.
'use strict';
const { captureOverdraw } = require('./frame-overdraw.cjs');
const { eyeFamily, measureFrameLayers } = require('./frame-layers.cjs');
const { createPassCapture } = require('./frame-passes.cjs');
const { phoneContextOptions } = require('./stills.cjs');
const { seekSceneInPage } = require('./scene-run.cjs');

// Executed inside the browser page to measure one camera point.
async function measurePointInPage([
  debugName,
  [x, z, up, yaw, pitch],
  [width, height, ratio],
  wholeOnly,
  cutCount,
  moving,
  capturePasses,
  overdraw,
  measureLayers,
  classify,
  sceneAt,
]) {
  const game = window[debugName],
    { renderer, scene, player, post, mirror, quarters, camera } = game;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  game.holdQuality(true);
  game.holdSize(width, height, ratio);
  if (x !== null) game.setFly(true);
  game.env.flow = false;
  if (sceneAt === null) game.env.time = 8 / 24;
  const place = (startX = x) => {
    if (x === null) return;
    game.placePlayer(startX, z, yaw);
    player.y = game.space.ground(startX, z) + up;
    player.pitch = pitch;
  };
  place();
  for (let i = 0; i < 60; i++) {
    await game.bench(3);
    await wait(90);
    place();
    if (i >= 12 && (!quarters || quarters.every(q => !q.job && !q.nearest(camera.position.x, camera.position.z)))) break;
  }
  const raster = (post.on && post.sceneRT) || renderer.domElement;
  let depth;
  try {
    if (overdraw) depth = overdraw(game, raster.width, raster.height);
  } catch (error) {
    game.holdSize(0);
    throw error;
  }
  const METRES_A_FRAME = 70 / 60,
    heading = -Math.sign(yaw) || 1,
    resetCounters = renderer.info.reset;
  let flying = false;
  renderer.info.reset = () => {
    resetCounters.call(renderer.info);
    if (!flying) return;
    player.x += heading * METRES_A_FRAME;
    player.y = game.space.ground(player.x, z) + up;
  };
  const stretch = async frames => {
    if (flying) place();
    return game.bench(frames);
  };
  const best = async () => {
    await stretch(6);
    let least = null;
    for (let i = 0; i < 2; i++) {
      const b = await stretch(14);
      if (!least || b.ms < least.ms) least = b;
    }
    return least;
  };
  const still = await best();
  flying = moving;
  if (flying) for (let i = 0; i < 3; i++) await best();
  if (flying && capturePasses) place();
  const { passFrames, drawers } = capturePasses ? await capturePasses() : { passFrames: [], drawers: {} };
  const whole = await best();
  let layerCosts;
  try {
    if (measureLayers) {
      const layerBench = frames => {
        // Centre the moving frames on the still control. bench advances one warm-up before its measured frames.
        if (flying) place(x - heading * METRES_A_FRAME * ((frames + 1) / 2));
        return game.bench(frames);
      };
      layerCosts = await measureLayers(game, classify(game), layerBench);
    }
  } catch (error) {
    renderer.info.reset = resetCounters;
    game.holdSize(0);
    throw error;
  }
  const loopFps = await new Promise(resolve => {
    let frames = 0;
    const began = performance.now();
    const count = now => {
      frames++;
      if (now - began >= 1500) resolve(+((frames * 1000) / (now - began)).toFixed(1));
      else requestAnimationFrame(count);
    };
    requestAnimationFrame(count);
  });
  const without = async (off, back) => {
    off();
    const b = await best();
    back();
    return +(whole.ms - b.ms).toFixed(2);
  };
  const cutGains = [];
  for (let i = 0; i < cutCount; i++) {
    const gains = [];
    for (let round = 0; round < 3; round++) {
      window.setCut(renderer.getContext(), renderer.info.programs, i, false);
      const off = await best();
      window.setCut(renderer.getContext(), renderer.info.programs, i, true);
      const on = await best();
      gains.push(+(off.ms - on.ms).toFixed(2));
    }
    window.setCut(renderer.getContext(), renderer.info.programs, i, false);
    cutGains.push(gains.sort((a, b) => a - b));
  }
  const parts = {};
  if (mirror)
    parts.mirror = await without(
      () => (mirror.off = true),
      () => (mirror.off = false),
    );
  if (mirror?.rt) {
    const { width: mirrorWidth, height: mirrorHeight } = mirror.rt;
    parts.mirrorPixels = await without(
      () => mirror.rt.setSize(Math.ceil(mirrorWidth / 4), Math.ceil(mirrorHeight / 4)),
      () => mirror.rt.setSize(mirrorWidth, mirrorHeight),
    );
  }
  parts.shadowRedraw = await without(
    () => (renderer.shadowMap.autoUpdate = false),
    () => (renderer.shadowMap.autoUpdate = true),
  );
  if (post.on && post.bloom)
    parts.bloom = await without(
      () => (post.bloom.enabled = false),
      () => (post.bloom.enabled = true),
    );
  const anisotropic = renderer.extensions.get('EXT_texture_filter_anisotropic'),
    filtered = new Set();
  scene.traverseVisible(object => {
    for (const material of [].concat(object.material || [])) {
      const uniforms = renderer.properties.get(material).uniforms || {};
      for (const name in uniforms) {
        const texture = uniforms[name]?.value;
        if (texture?.isTexture && texture.anisotropy > 1 && renderer.properties.get(texture).__webglTexture) filtered.add(texture);
      }
    }
  });
  const setAnisotropy = plain => {
    const gl = renderer.getContext();
    for (const texture of filtered) {
      // a texture is bound as the kind it was made as: the card refuses any other, and the value would go to another texture
      const target =
        texture.isDataArrayTexture || texture.isCompressedArrayTexture
          ? gl.TEXTURE_2D_ARRAY
          : texture.isData3DTexture
            ? gl.TEXTURE_3D
            : texture.isCubeTexture
              ? gl.TEXTURE_CUBE_MAP
              : gl.TEXTURE_2D;
      renderer.state.bindTexture(target, renderer.properties.get(texture).__webglTexture);
      gl.texParameterf(target, anisotropic.TEXTURE_MAX_ANISOTROPY_EXT, plain ? 1 : texture.anisotropy);
    }
  };
  if (anisotropic && filtered.size)
    parts[`anisotropyOf${filtered.size}Textures`] = await without(
      () => setAnisotropy(true),
      () => setAnisotropy(false),
    );
  parts.threeQuartersOfPixels = await without(
    () => game.holdSize(width / 2, height / 2, ratio),
    () => game.holdSize(width, height, ratio),
  );
  const byMaterial = new Map();
  scene.traverseVisible(object => {
    if (!object.isMesh && !object.isPoints && !object.isLine && !object.isSprite) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (!material || !material.visible) continue;
      const entry = byMaterial.get(material) || { material, objects: 0, sample: object };
      entry.objects++;
      byMaterial.set(material, entry);
    }
  });
  const materials = [];
  for (const { material, objects, sample } of wholeOnly ? [] : byMaterial.values()) {
    material.visible = false;
    const b = await best();
    material.visible = true;
    const gain = +(whole.ms - b.ms).toFixed(2);
    if (gain < 0.25) continue;
    let key = '';
    try {
      key = material.customProgramCacheKey ? String(material.customProgramCacheKey()).slice(0, 60) : '';
    } catch {}
    const kind = sample.isBatchedMesh ? 'batched' : sample.isInstancedMesh ? 'instanced' : sample.isSkinnedMesh ? 'skinned' : sample.type;
    materials.push({
      name: [material.name, material.type, key, kind, sample.name || sample.parent?.name].filter(Boolean).join(' | '),
      ms: gain,
      calls: whole.calls - b.calls,
      tris: whole.tris - b.tris,
      objects,
      discards: material.alphaTest > 0 || material.alphaToCoverage || material.transparent,
    });
  }
  materials.sort((a, b) => b.ms - a.ms);
  flying = false;
  renderer.info.reset = resetCounters;
  game.holdSize(0);
  return {
    ...(depth && { depth }),
    ...(layerCosts && { layerCosts }),
    passFrames,
    drawers,
    still,
    whole,
    loopFps,
    parts,
    materials,
    cutGains,
    drawn: post.drawn,
    quality: game.state.quality,
  };
}

/**
 * Parses CLI flags and point lists for `measureFrameParts`.
 *
 * @param {string[]} argv
 * @param {object} [options]
 * @param {Record<string, [number, number]>} [options.routes={}] Map of address -> `[x, z]` route centre.
 * @param {string} [options.envQuality='']
 * @param {string} [options.envSize='']
 * @returns {object}
 */
function parseFramePartsArgs(argv, { routes = {}, envQuality = '', envSize = '' } = {}) {
  const cuts = argv.filter(a => a.startsWith('--cut=')).map(a => a.slice(6).split('|')),
    wholeOnly = argv.includes('--whole'),
    moving = argv.includes('--moving'),
    listPasses = argv.includes('--passes'),
    everyMaker = argv.includes('--every'),
    phone = argv.includes('--phone'),
    quality = argv.find(a => a.startsWith('--quality='))?.slice(10) || envQuality || (phone ? 'medium' : 'high'),
    size = phone ? [932, 430, 3] : (envSize || '1920,1080,2').split(',').map(Number),
    sceneAtText = argv.find(a => a.startsWith('--scene-at='))?.slice(11),
    sceneAt = sceneAtText === undefined ? null : Number(sceneAtText);
  if (sceneAt !== null && (!Number.isFinite(sceneAt) || sceneAt < 0)) throw new Error(`Invalid --scene-at: ${sceneAtText}`);
  const [address = '', ...asked] = argv.filter(a => !a.startsWith('--'));
  const points =
    asked[0] === 'route' || !asked.length
      ? [
          [-300, -1],
          [100, -1],
          [300, 1],
        ].map(([offset, direction]) => [routes[address][0] + offset, routes[address][1], 65, (-direction * Math.PI) / 2, -0.35])
      : asked.map(text => (text === 'here' ? [null, null, null, null, null] : text.split(',').map(Number)));
  return {
    address,
    points,
    sceneAt,
    size,
    phone,
    quality,
    cuts,
    wholeOnly,
    moving,
    listPasses,
    everyMaker,
    ...(argv.includes('--overdraw') && { overdraw: true }),
    ...(argv.includes('--layers') && { layers: true }),
  };
}

/**
 * Measures frame part costs, passes, shader cuts, and per-material costs across one or more camera points.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options Parsed options from `parseFramePartsArgs`. `sceneAt` seeks a scene to that second before measuring and preserves its lighting. For layer timings, a world may supply a self-contained
 * `classifyLayer(game)`, or its text, returning `(object, material) => name` to group eye draws. The default tells ground, water, people,
 * plants, houses and effects apart (`eyeFamily`); `eyeFamiliesWith(place)` does so with the world's own house materials.
 */
async function measureFrameParts(
  driver,
  {
    address = '',
    points,
    sceneAt = null,
    size = [1920, 1080, 2],
    phone = false,
    quality = 'high',
    cuts = [],
    wholeOnly = false,
    moving = false,
    listPasses = false,
    everyMaker = false,
    overdraw = false,
    layers = false,
    classifyLayer = eyeFamily,
  },
) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const contextOptions = phone ? phoneContextOptions() : { viewport: { width: size[0], height: size[1] }, deviceScaleFactor: size[2] };
  const context = await browser.newContext(contextOptions);
  await driver.applyStorage(context, { quality, muted: '1' });
  if (cuts.length) await context.addInitScript(driver.installCuts, cuts);
  const page = await context.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
  page.on('console', m => /ERROR: |Shader Error|INVALID/.test(m.text()) && console.log('GL', m.text().slice(0, 400)));
  await driver.enter(page, driver.routeUrl(address), { titledMs: 180000 });
  await page.waitForTimeout(3000);
  if (sceneAt !== null) await page.evaluate(seekSceneInPage, { debug: driver.contract, targetSeconds: sceneAt, settleSeconds: 0 });
  if (cuts.length) {
    console.log(
      'cuts made in',
      JSON.stringify(await page.evaluate(() => window.cutsMade)),
      'fragment shaders:',
      cuts.map(c => c[0]).join(', '),
    );
  }
  const capturePasses = listPasses ? await page.evaluateHandle(createPassCapture, driver.contract) : null;
  const handles = [];
  const upload = async fn => {
    const handle = await page.evaluateHandle(source => (0, eval)('(' + source + ')'), fn.toString());
    handles.push(handle);
    return handle;
  };
  const depth = overdraw ? await upload(captureOverdraw) : null,
    layerCosts = layers ? await upload(measureFrameLayers) : null,
    classify = layers ? await upload(classifyLayer) : null;
  const results = [];
  for (const point of points) {
    const result = await page
      .evaluate(measurePointInPage, [
        driver.contract,
        point,
        size,
        wholeOnly,
        cuts.length,
        moving,
        capturePasses,
        depth,
        layerCosts,
        classify,
        sceneAt,
      ])
      .catch(e => ({ failed: e.message }));
    results.push(result);
    if (result.failed) {
      console.log('FAILED at', point.join(','), result.failed.slice(0, 300));
      continue;
    }
    const { whole, parts, materials } = result;
    console.log(
      `${point[0] === null ? 'here' : point.map(v => +v.toFixed(2)).join(',')}  ${whole.ms} ms (script ${whole.cpu}: update ${whole.update}, draw ${whole.draw})  calls ${whole.calls}  tris ${whole.tris}  ${whole.px} ${result.quality}, the page's loop ${result.loopFps} FPS`,
    );
    result.passFrames.forEach((passes, frame) => {
      const scenes = passes.filter(p => p.tris > 2);
      console.log(`   frame ${frame + 1}: ${passes.length - scenes.length} screen-filling passes, and`);
      for (const p of scenes)
        console.log(
          `      ${String(p.tris).padStart(8)} tris ${String(p.calls).padStart(4)} calls  into ${p.into}${p.lens ? ', ' + p.lens + ' lens' : ''}`,
        );
    });
    for (const [pass, makers] of Object.entries(result.drawers)) {
      const rows = Object.entries(makers).sort((a, b) => b[1][0] - a[1][0]),
        calls = rows.reduce((sum, row) => sum + row[1][0], 0);
      console.log(`   ${pass}: ${calls} calls from ${rows.length} makers; those of ${everyMaker ? 'one call' : 'three calls'} or more:`);
      for (const [who, [made, tris]] of rows.filter(row => row[1][0] >= (everyMaker ? 1 : 3)))
        console.log(`      ${String(made).padStart(4)} calls ${String(tris).padStart(8)} tris  ${who.slice(0, 110)}`);
    }
    if (result.depth) console.log('   opaque depth histogram ' + JSON.stringify(result.depth));
    if (result.layerCosts) console.log('   whole / omitted ms ' + JSON.stringify(result.layerCosts));
    if (moving)
      console.log(
        `   flying: the figures here are of the flight; standing still the frame is ${result.still.ms} ms, calls ${result.still.calls}, tris ${result.still.tris}`,
      );
    console.log('   parts ' + JSON.stringify(parts));
    result.cutGains.forEach((gains, i) =>
      console.log(`   cut ${i} gains ${gains[1]} ms (${gains[0]} to ${gains[2]})  ${cuts[i][2].slice(0, 90)}`),
    );
    for (const m of materials)
      console.log(
        `   ${String(m.ms).padStart(6)} ms  calls ${String(m.calls).padStart(4)}  tris ${String(m.tris).padStart(8)}  ${m.objects} obj${m.discards ? ', blends or discards' : ''}  ${m.name}`,
      );
  }
  for (const handle of handles) await handle.dispose();
  await capturePasses?.dispose();
  await browser.close();
  return results;
}

module.exports = { measureFrameParts, parseFramePartsArgs };
