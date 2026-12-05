// Page-side measurement for frame-parts. The stencil byte counts the actual geometry,
// including instancing, vertex deformation, alpha tests and after-render multi-draws.
'use strict';

/**
 * Capture two single-sample histograms of opaque, colour- and depth-writing fragments.
 * Index 0 counts uncovered pixels and index 255 includes all counts of 255 or greater.
 * Uses the scene's own materials and unjittered camera. Does not support stencil-masked views.
 */
function captureOverdraw({ THREE, renderer, scene, camera }, width, height) {
  const gl = renderer.getContext();
  const previousTarget = renderer.getRenderTarget(),
    previousFace = renderer.getActiveCubeFace(),
    previousLevel = renderer.getActiveMipmapLevel(),
    previousColor = renderer.getClearColor(new THREE.Color()),
    previousAlpha = renderer.getClearAlpha(),
    previousAutoClear = renderer.autoClear,
    shadowRender = renderer.shadowMap.render,
    setMaterial = renderer.state.setMaterial;
  const target = new THREE.WebGLRenderTarget(width, height, { stencilBuffer: true, depthBuffer: true });
  const plane = new THREE.PlaneGeometry(2, 2);
  const bitMaterial = new THREE.ShaderMaterial({
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'uniform float bitValue; void main() { gl_FragColor = vec4(bitValue,0.,0.,1.); }',
    uniforms: { bitValue: { value: 0 } },
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    depthTest: false,
    depthWrite: false,
    stencilWrite: true,
    stencilWriteMask: 0,
    stencilFunc: THREE.EqualStencilFunc,
  });
  const bits = new THREE.Scene(),
    quad = new THREE.Mesh(plane, bitMaterial),
    lens = new THREE.OrthographicCamera();
  quad.frustumCulled = false;
  bits.add(quad);
  const rows = Math.min(128, height),
    strip = new Uint8Array(4 * width * rows);
  function distribution(testDepth) {
    const { stencil, color, depth } = renderer.state.buffers;
    stencil.setMask(255);
    depth.setMask(true);
    renderer.clear(true, true, true);
    renderer.state.setMaterial = function (material, clockwise) {
      setMaterial.call(this, material, clockwise);
      if (material.stencilWrite) throw new Error('Overdraw needs a view without a stencil mask');
      const opaque = !material.transparent && material.colorWrite && material.depthTest && material.depthWrite;
      color.setMask(false);
      if (!testDepth) depth.setTest(false);
      stencil.setTest(opaque);
      if (opaque) {
        stencil.setMask(255);
        stencil.setFunc(gl.ALWAYS, 0, 255);
        stencil.setOp(gl.KEEP, gl.KEEP, gl.INCR);
      }
    };
    renderer.render(scene, camera);
    renderer.state.setMaterial = setMaterial;
    // WebGL can read a colour target directly. Reconstruct its stencil bytes into red
    // with eight fullscreen draws so a single read per strip captures all counts.
    color.setMask(true);
    renderer.setClearColor(0, 1);
    renderer.clear(true, false, false);
    for (let bit = 1; bit < 256; bit *= 2) {
      bitMaterial.stencilFuncMask = bitMaterial.stencilRef = bit;
      bitMaterial.uniforms.bitValue.value = bit / 255;
      renderer.render(bits, lens);
    }
    const histogram = new Array(256).fill(0);
    for (let y = 0; y < height; y += rows) {
      const lines = Math.min(rows, height - y);
      renderer.readRenderTargetPixels(target, 0, y, width, lines, strip);
      for (let i = 0; i < width * lines * 4; i += 4) histogram[strip[i]]++;
    }
    while (histogram.length > 1 && !histogram.at(-1)) histogram.pop();
    return histogram;
  }
  try {
    renderer.setRenderTarget(target);
    renderer.autoClear = false;
    renderer.shadowMap.render = () => {};
    const submitted = distribution(false),
      passed = distribution(true);
    return { width, height, submitted, passed };
  } finally {
    renderer.shadowMap.render = shadowRender;
    renderer.state.setMaterial = setMaterial;
    renderer.autoClear = previousAutoClear;
    renderer.setClearColor(previousColor, previousAlpha);
    renderer.setRenderTarget(previousTarget, previousFace, previousLevel);
    bitMaterial.dispose();
    plane.dispose();
    target.dispose();
  }
}

module.exports = { captureOverdraw };
