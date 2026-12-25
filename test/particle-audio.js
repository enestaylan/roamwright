import * as THREE from 'three';
import { createEnergyStreamPool } from 'roamwright/rendering/effects/energy-stream.js';
import { createParticleSystem } from 'roamwright/rendering/effects/particles.js';
import { createNoiseLoop, createSpatialPanner, placeListener } from 'roamwright/runtime/sound/spatial-audio.js';

export async function run(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas });
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 10);
  camera.position.z = 3;
  try {
    renderer.setSize(96, 96, false);
    const scene = new THREE.Scene();
    let time = 0,
      indoors = false;
    const texture = new THREE.DataTexture(new Uint8Array([160, 128, 128, 180]), 1, 1);
    texture.needsUpdate = true;
    const particles = createParticleSystem({
      scene,
      pointScale: { value: 100 },
      elapsed: () => time,
      noiseTexture: () => texture,
      sceneDepth: { uDepth: { value: null }, uDepthPx: { value: new THREE.Vector2(1, 1) }, uSoft: { value: 0 } },
      random: () => 0.25,
      verticalBounds(particle, out) {
        out.set(-0.15, 0.15);
        return indoors;
      },
    });
    const pools = [];
    for (const additive of [false, true]) {
      const pool = particles.makeParticles(4, additive);
      Object.assign(particles.spawn, { x: additive ? 0.1 : -0.1, r: 0.9, g: 0.6, b: 0.4, life: 2, size: 0.6 });
      particles.pSpawn(pool);
      particles.pFlush(pool);
      pools.push(pool);
    }
    time = particles.fxU.uTime.value = 0.5;
    particles.fxU.uSunC.value.setRGB(1, 1, 1);
    particles.fxU.uSkyC.value.setRGB(1, 1, 1);
    const target = new THREE.WebGLRenderTarget(96, 96);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    const pixels = new Uint8Array(96 * 96 * 4);
    renderer.readRenderTargetPixels(target, 0, 0, 96, 96, pixels);
    if (renderer.info.render.calls !== 2 || !pixels.some((x, i) => i % 4 !== 3 && x > 0) || renderer.getContext().getError()) {
      throw new Error('Expected two visible particle draws');
    }
    if (pools.some(pool => pool.pts.geometry.instanceCount !== 1)) throw Error('Unused slots were submitted');
    for (const pool of pools) pool.pts.geometry.instanceCount = pool.cap;
    renderer.render(scene, camera);
    const reference = new Uint8Array(pixels.length);
    renderer.readRenderTargetPixels(target, 0, 0, 96, 96, reference);
    if (!pixels.every((value, i) => value === reference[i])) throw Error('Clipping unused slots changed particles');
    for (const pool of pools) {
      // Fill the ring and start a new lap with a particle that outlives the old lap.
      particles.spawn.life = 1;
      for (let i = 1; i < pool.cap; i++) particles.pSpawn(pool);
      particles.spawn.life = 5;
      particles.pSpawn(pool);
      particles.pFlush(pool);
      if (pool.pts.geometry.instanceCount !== pool.cap) throw Error('Live particles lost at wrap');
    }
    time = particles.fxU.uTime.value = 2.5;
    for (const pool of pools) {
      particles.pFlush(pool);
      if (!pool.pts.visible || pool.pts.geometry.instanceCount !== 1) throw Error('Expired tail still submitted');
    }
    for (const pool of pools) pool.pts.visible = false;
    indoors = true;
    for (const additive of [false, true]) {
      const pool = particles.makeParticles(1, additive);
      Object.assign(particles.spawn, { x: 0, y: 0, vy: 0.4, life: 2, size: 1, e2: additive ? 1 : 0 });
      particles.pSpawn(pool);
      time += 0.5;
      particles.fxU.uTime.value = time;
      particles.pFlush(pool);
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, 96, 96, pixels);
      let lit = 0;
      for (let y = 0; y < 96; y++)
        for (let x = 0; x < 96; x++) {
          if (!pixels[4 * (96 * y + x)]) continue;
          // At this lens and distance, a 0.3 m interval spans about ten pixels.
          if (Math.abs(y + 0.5 - 48) > 5.5) throw Error('Indoor particle crossed its vertical interval');
          lit++;
        }
      if (!lit) throw Error('Bounded particles disappeared on contact');
      pool.pts.visible = false;
    }
    const streams = createEnergyStreamPool({ capacity: 1 });
    const ribbon = streams.acquire();
    const ribbonScene = new THREE.Scene();
    ribbonScene.add(streams.group);
    await renderer.compileAsync(ribbonScene, camera);
    ribbon.update((u, out) => out.set(2 * u - 1, 0, 0), 0, 1, 0.2, time);
    renderer.render(ribbonScene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, 96, 96, pixels);
    for (let x = 22; x < 74; x++) if (!pixels[4 * (48 * 96 + x)]) throw Error('A gap in the continuous ribbon');
    ribbon.release();
    renderer.render(ribbonScene, camera);
    if (renderer.info.render.calls) throw Error('A released ribbon was drawn');
    streams.dispose();
    target.dispose();
    texture.dispose();
  } finally {
    renderer.dispose();
  }

  const audio = new OfflineAudioContext(2, 2048, 8000);
  const source = audio.createBufferSource();
  let seed = 1;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  source.buffer = createNoiseLoop(audio, { seconds: 0.25, crossfade: 0.025, random });
  camera.updateMatrixWorld();
  placeListener(audio.listener, camera.matrixWorld);
  const pan = createSpatialPanner(audio, 2, 0, 0);
  source.connect(pan).connect(audio.destination);
  source.start();
  const result = await audio.startRendering();
  const energy = channel => result.getChannelData(channel).reduce((sum, x) => sum + x * x, 0);
  if (!(energy(1) > energy(0) && energy(0) > 0)) throw new Error('Audio should be louder on the right');
  return 'PASS additive and alpha draws, and spatial audio';
}
