import * as THREE from 'three';
import { createRenderContext } from 'roamwright/rendering/gpu/context.js';
import { estimateMemory } from 'roamwright/rendering/gpu/memory-estimate.js';
import { createPerfBox } from 'roamwright/rendering/measure/perf-box.js';
import { PERF_BOX_DEFAULTS, createPerfBoxRenderer } from 'roamwright/rendering/measure/perf-box-worker.js';
import { measureScriptShares } from 'roamwright/rendering/measure/perf-probe-passes.js';
import { readDevice } from 'roamwright/runtime/device/device.js';
import {
  choosePostPipeline,
  createDeviceQuality,
  groundRenderOrder,
  resolveDevicePresets,
} from 'roamwright/runtime/device/device-quality.js';
import { formatPerfBoxLines, createPerfBoxState } from 'roamwright/runtime/frames/perf-box-text.js';

export async function run(worldCanvas, perfCanvas, perfText) {
  worldCanvas.width = 256;
  worldCanvas.height = 144;
  const { renderer, scene, camera } = createRenderContext(worldCanvas);
  renderer.setSize(256, 144, false);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x5c8a66 }));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ color: 0x6b704e }));
  const device = readDevice(window);
  ground.renderOrder = groundRenderOrder(device);
  scene.add(mesh, ground, new THREE.DirectionalLight(0xffffff, 1));
  camera.position.set(2, 2, 3);
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);

  const { deviceQuality } = createDeviceQuality({ renderer, device });
  const initialPreset = deviceQuality();
  const presets = resolveDevicePresets(
    {
      low: { post: false, samples: 0, taa: false },
      medium: { post: true, samples: 0, taa: true },
      high: { post: true, samples: 0, taa: true },
    },
    device,
    { medium: { mirror: false } },
  );
  const pipeline = choosePostPipeline({ preset: presets[initialPreset], canvasSmooth: false, pixelRatio: devicePixelRatio || 1 });

  // Draw the performance box directly onto a 2D canvas and verify non-empty ink pixels.
  const drawCanvas = document.createElement('canvas');
  let resized = null;
  const painter = createPerfBoxRenderer({ canvas: drawCanvas, density: 2, onResize: s => (resized = s) });
  const lines = formatPerfBoxLines(createPerfBoxState(), {
    seconds: 0.5,
    frames: 30,
    scriptMs: 60,
    cardMs: 4.2,
    wide: 256,
    high: 144,
    memory: estimateMemory(scene),
    threads: 2,
  });
  painter.draw(lines);
  if (!resized || resized.wide !== PERF_BOX_DEFAULTS.widthPx || resized.high <= 40) throw new Error('Perf box failed to size 2D canvas');
  if (performance.memory?.usedJSHeapSize && !lines.some(line => line.startsWith('  heap & buffers ~')))
    throw new Error('Perf box missing heap & buffers label: ' + lines.join(' | '));
  const ctx = drawCanvas.getContext('2d');
  const pixels = ctx.getImageData(0, 0, drawCanvas.width, drawCanvas.height).data;
  let lit = 0;
  for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 40) lit++;
  if (lit < 50) throw new Error(`Perf box drew too few ink pixels (${lit})`);

  // Verify page-side text fallback when workerUrl is null.
  const box = createPerfBox({
    canvas: () => perfCanvas,
    textElement: () => perfText,
    workerUrl: () => null,
    measureMemory: () => estimateMemory(scene),
    workerCount: () => 0,
  });
  box.show({ seconds: 0.5, frames: 30, scriptMs: 50, cardMs: 3.1, wide: 256, high: 144 });
  if (!perfText.textContent.includes('256 x 144 px')) throw new Error('Perf box text fallback missing resolution');
  box.dispose();

  // Verify script share instrumentation restores renderer.render cleanly.
  let frame = 0;
  const sharesPromise = measureScriptShares({
    renderer,
    scene,
    camera,
    getFrame: () => frame,
    wait: () =>
      new Promise(resolve => {
        renderer.render(scene, camera);
        frame++;
        resolve();
      }),
    timedFrames: 4,
  });
  const shares = await sharesPromise;
  if (!shares.includes('the view')) throw new Error('Unexpected script share summary: ' + shares);

  renderer.dispose();
  return `PASS preset=${initialPreset} post=${pipeline.enabled} inkPx=${lit} shares="${shares}"`;
}
