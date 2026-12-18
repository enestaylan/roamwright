import * as THREE from 'three';

// A renderer that records what each render draws (meshes, their draw ranges, lights, target) and does no drawing.
export function mockRenderer() {
  let currentTarget = null;
  let face = 0;
  let mip = 0;
  const viewport = new THREE.Vector4(0, 0, 800, 600);
  const scissor = new THREE.Vector4(0, 0, 800, 600);
  let scissorTest = false;
  return {
    autoClear: true,
    shadowMap: { autoUpdate: true, needsUpdate: true },
    initedTextures: [],
    renders: [],
    getRenderTarget: () => currentTarget,
    setRenderTarget(next, nextFace = 0, nextMip = 0) {
      currentTarget = next;
      face = nextFace;
      mip = nextMip;
    },
    getActiveCubeFace: () => face,
    getActiveMipmapLevel: () => mip,
    getViewport: out => out.copy(viewport),
    setViewport(x, y, w, h) {
      if (typeof x === 'number') viewport.set(x, y, w, h);
      else viewport.copy(x);
    },
    getScissor: out => out.copy(scissor),
    setScissor(x, y, w, h) {
      if (typeof x === 'number') scissor.set(x, y, w, h);
      else scissor.copy(x);
    },
    getScissorTest: () => scissorTest,
    setScissorTest(v) {
      scissorTest = v;
    },
    initTexture(tex) {
      this.initedTextures.push(tex);
      tex.onUpdate?.();
    },
    render(scene, camera) {
      const drawn = [];
      const lights = [];
      scene.traverseVisible(object => {
        if (!object.layers.test(camera.layers)) return;
        if (object.isMesh) {
          drawn.push({
            mesh: object,
            drawStart: object.geometry.drawRange.start,
            drawCount: object.geometry.drawRange.count,
            castShadow: object.castShadow,
            frustumCulled: object.frustumCulled,
          });
        }
        if (object.isLight) lights.push(object);
      });
      this.renders.push({
        drawn,
        lights,
        target: currentTarget,
        autoClear: this.autoClear,
        shadowAuto: this.shadowMap.autoUpdate,
        shadowNeeds: this.shadowMap.needsUpdate,
      });
    },
  };
}
