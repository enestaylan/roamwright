/**
 * Reusable orbit and showcase camera controller with ground clearance clamping, adaptive portrait
 * field of view, keyboard orbit/zoom bindings, and named viewpoint switching.
 *
 * ```js
 * const release = bindKeyboardOrbit({ canvas, camera, controls: { target: new THREE.Vector3(), update() {} } });
 * ```
 *
 * @level world
 * @need a camera turned round one thing with the mouse, a finger or the arrow keys
 * @module
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/**
 * Attaches keyboard arrow-key orbit and `+`/`=`/`-` zoom controls to `canvas` matching pointer
 * `OrbitControls`, returning an unbind callback that removes the listener.
 *
 * @param {object} config
 * @param {EventTarget} config.canvas Focusable canvas element receiving `keydown` events.
 * @param {THREE.Camera} config.camera Camera driven by `controls`.
 * @param {{ target: THREE.Vector3, update: () => void }} config.controls Orbit controls instance.
 * @param {number} [config.minDistance=0] Minimum orbit distance from target (metres).
 * @param {number} [config.maxDistance=Infinity] Maximum orbit distance from target (metres).
 * @param {number} [config.yawStep=0.1] Azimuth increment per left/right key press (radians).
 * @param {number} [config.pitchStep=0.08] Polar angle increment per up/down key press (radians).
 * @param {number} [config.zoomFactor=0.88] Radius multiplier per `+` zoom step (`1 / zoomFactor` for `-`).
 * @returns {() => void} Cleanup function removing the `keydown` listener.
 */
export function bindKeyboardOrbit({
  canvas,
  camera,
  controls,
  minDistance = 0,
  maxDistance = Infinity,
  yawStep = 0.1,
  pitchStep = 0.08,
  zoomFactor = 0.88,
}) {
  const offset = new THREE.Vector3();
  const orbit = new THREE.Spherical();

  function onKeyDown(event) {
    if (controls.enabled === false) return;
    offset.copy(camera.position).sub(controls.target);
    orbit.setFromVector3(offset);
    switch (event.key) {
      case 'ArrowLeft':
        orbit.theta -= yawStep;
        break;
      case 'ArrowRight':
        orbit.theta += yawStep;
        break;
      case 'ArrowUp':
        orbit.phi -= pitchStep;
        break;
      case 'ArrowDown':
        orbit.phi += pitchStep;
        break;
      case '+':
      case '=':
        orbit.radius = Math.max(minDistance, orbit.radius * zoomFactor);
        break;
      case '-':
        orbit.radius = Math.min(maxDistance, orbit.radius / zoomFactor);
        break;
      default:
        return;
    }
    event.preventDefault();
    camera.position.setFromSpherical(orbit.makeSafe()).add(controls.target);
    controls.update();
  }

  canvas.addEventListener('keydown', onKeyDown);
  return () => canvas.removeEventListener('keydown', onKeyDown);
}

/**
 * Sets up `OrbitControls` with ground-clearance clamping, adaptive portrait FOV on resize,
 * keyboard orbit/zoom, and optional named viewpoint buttons (`[data-view]`).
 *
 * @param {object} config
 * @param {THREE.PerspectiveCamera} config.camera Perspective camera to control.
 * @param {HTMLCanvasElement} config.canvas Target rendering canvas.
 * @param {THREE.WebGLRenderer} config.renderer Renderer resized with the canvas.
 * @param {THREE.Scene} config.scene Scene drawn on view changes when `onDraw` is omitted.
 * @param {Record<string, { eye: [number, number, number], target: [number, number, number] }>} [config.views={}] Named viewpoints.
 * @param {string} [config.initialView] Initial viewpoint key; defaults to the first key of `views`.
 * @param {(x: number, z: number) => number} [config.groundAt] Ground height sampler (metres) for clearance clamping.
 * @param {((camera: THREE.Camera) => void)|null} [config.guardCamera=null] Custom camera clamp overriding `groundAt` + `minClearance`.
 * @param {number} [config.minClearance=1.0] Minimum height above `groundAt(x, z)` (metres).
 * @param {number} [config.minDistance=4] Minimum orbit distance (metres).
 * @param {number} [config.maxDistance=180] Maximum orbit distance (metres).
 * @param {number} [config.baseFov=42] Landscape vertical FOV in degrees.
 * @param {number} [config.maxFov=68] Maximum vertical FOV on narrow portrait viewports in degrees.
 * @param {number} [config.maxPolarAngle=Math.PI * 0.485] Maximum polar angle from zenith (radians).
 * @param {number} [config.far=2500] Camera far clipping plane (metres).
 * @param {number} [config.maxPixelRatio=2] Upper bound on renderer pixel ratio.
 * @param {boolean} [config.enableDamping=false] Enables OrbitControls damping.
 * @param {boolean} [config.enablePan=false] Enables OrbitControls panning.
 * @param {string|Iterable<Element>|false} [config.viewButtons='[data-view]'] CSS selector or element list for viewpoint buttons, or `false` to skip DOM binding.
 * @param {(() => void)|null} [config.onDraw=null] Custom render callback (pass `() => {}` when an animation loop drives rendering).
 * @returns {{ controls: OrbitControls, selectView: (name: string) => void, resize: () => void, clampCamera: () => void, dispose: () => void }}
 */
export function createOrbitCamera({
  camera,
  canvas,
  renderer,
  scene,
  views = {},
  initialView,
  groundAt = () => 0,
  guardCamera = null,
  minClearance = 1.0,
  minDistance = 4,
  maxDistance = 180,
  baseFov = 42,
  maxFov = 68,
  maxPolarAngle = Math.PI * 0.485,
  far = 2500,
  maxPixelRatio = 2,
  enableDamping = false,
  enablePan = false,
  viewButtons = '[data-view]',
  onDraw = null,
}) {
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = enableDamping;
  controls.enablePan = enablePan;
  controls.maxPolarAngle = maxPolarAngle;
  controls.minDistance = minDistance;
  controls.maxDistance = maxDistance;
  camera.far = far;

  const buttons =
    viewButtons === false || viewButtons === null
      ? []
      : typeof viewButtons === 'string'
        ? typeof document !== 'undefined'
          ? Array.from(document.querySelectorAll(viewButtons))
          : []
        : Array.from(viewButtons);

  function clampCamera() {
    if (guardCamera) {
      guardCamera(camera);
      return;
    }
    const floor = groundAt(camera.position.x, camera.position.z);
    if (Number.isFinite(floor) && camera.position.y < floor + minClearance) {
      camera.position.y = floor + minClearance;
    }
  }

  function render() {
    clampCamera();
    camera.lookAt(controls.target);
    if (onDraw) onDraw();
    else renderer.render(scene, camera);
  }

  function onControlsChange() {
    clampCamera();
    camera.lookAt(controls.target);
    if (!onDraw) renderer.render(scene, camera);
  }
  controls.addEventListener('change', onControlsChange);

  function selectView(name) {
    const spec = views[name];
    if (!spec) return;
    controls.target.fromArray(spec.target);
    camera.position.fromArray(spec.eye);
    clampCamera();
    controls.update();
    camera.lookAt(controls.target);
    for (const btn of buttons) {
      if (btn.dataset?.view in views) {
        btn.setAttribute('aria-pressed', String(btn.dataset.view === name));
      }
    }
    if (!onDraw) renderer.render(scene, camera);
  }

  const buttonListeners = [];
  for (const btn of buttons) {
    if (btn.dataset?.view in views) {
      const onClick = () => selectView(btn.dataset.view);
      btn.addEventListener('click', onClick);
      buttonListeners.push([btn, onClick]);
    }
  }

  const unbindKeys = bindKeyboardOrbit({ canvas, camera, controls, minDistance, maxDistance });

  function resize() {
    const dpr = typeof devicePixelRatio === 'number' ? devicePixelRatio : 1;
    renderer.setPixelRatio(Math.min(dpr, maxPixelRatio));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    camera.fov = THREE.MathUtils.clamp(baseFov / Math.min(camera.aspect, 1), baseFov, maxFov);
    camera.updateProjectionMatrix();
    render();
  }

  const hasWindow = typeof window !== 'undefined' && typeof window.addEventListener === 'function';
  if (hasWindow) window.addEventListener('resize', resize);
  const first = initialView ?? Object.keys(views)[0];
  if (first) selectView(first);
  resize();

  function dispose() {
    if (hasWindow) window.removeEventListener('resize', resize);
    controls.removeEventListener('change', onControlsChange);
    for (const [btn, onClick] of buttonListeners) btn.removeEventListener('click', onClick);
    unbindKeys();
    controls.dispose();
  }

  return { controls, selectView, resize, clampCamera, dispose };
}
