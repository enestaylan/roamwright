// Stands-ins for the reflection's tests: a renderer that only notes what it is asked to do, the uniforms a water material
// carries for its reflection, and a grid of sample points over a pond.
import * as THREE from 'three';

export function createMockRenderer() {
  let activeTarget = null;
  let activeFace = 0;
  let activeMip = 0;
  let clearAlpha = 1;
  const clearColor = new THREE.Color(0.2, 0.3, 0.4);
  const calls = [];
  return {
    calls,
    shadowMap: { autoUpdate: true },
    autoClear: true,
    getRenderTarget: () => activeTarget,
    setRenderTarget(target, face = 0, mip = 0) {
      activeTarget = target;
      activeFace = face;
      activeMip = mip;
    },
    getActiveCubeFace: () => activeFace,
    getActiveMipmapLevel: () => activeMip,
    getClearColor: out => out.copy(clearColor),
    setClearColor(color, alpha = 1) {
      clearColor.copy(color);
      clearAlpha = alpha;
    },
    getClearAlpha: () => clearAlpha,
    clear() {
      calls.push({ kind: 'clear', target: activeTarget, r: clearColor.r });
    },
    render(renderedScene, renderedCamera) {
      calls.push({
        kind: 'render',
        scene: renderedScene,
        camera: renderedCamera,
        layersMask: renderedCamera.layers.mask,
        target: activeTarget,
      });
    },
  };
}

export function makeUniforms(level = 0) {
  return {
    uRefl: { value: null },
    uReflM: { value: new THREE.Matrix4() },
    uReflPart: { value: new THREE.Vector4(0, 0, 1, 1) },
    uReflOn: { value: 0 },
    uReflLevel: { value: level },
    uReflSpan: { value: 0.65 },
  };
}

export function gridSamples(x0, x1, z0, z1, step) {
  const pts = [];
  for (let x = x0; x <= x1; x += step) {
    for (let z = z0; z <= z1; z += step) pts.push(x, z);
  }
  return new Float32Array(pts);
}
