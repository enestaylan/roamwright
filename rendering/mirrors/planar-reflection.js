/**
 * Screen-budgeted planar water reflection pass with multi-body ownership, terrain line-of-sight
 * checks, hysteresis, scene cut locking and mist-floor hooks.
 *
 * ```js
 * const mirror = createPlanarReflection({ renderer, scene, camera, now: () => ({ space: 'world', enabled: true, frame: 0 }) });
 * ```
 *
 * @level world
 * @need water that mirrors what stands about it
 * @module
 */

import * as THREE from 'three';
import { hasVisibleChild, normalizePairArray, resolvePlanarReflectionOptions } from './planar-reflection-options.js';
import { createMatchedRenderTarget } from '../gpu/target-format.js';
import { createWaterCellClipper } from './water-cell-clip.js';
import { createWaterFit } from './planar-water-fit.js';
import { createWaterRegistry } from './planar-water-registry.js';

const MOST_CELLS = 4096; // cells of water a mirror cuts its picture to; with more in view it draws the whole of it

const IN_FRONT = 0.05; // clip-space W plane in front of the camera
const MASK_FIRST = -1e9; // the mask's place in the drawing order: before everything else
const TILES_X = 64, // the mask as a coarse grid over the part, for asking whether a rectangle touches it
  TILES_Y = 36;

/**
 * Create a single shared planar reflection pass that can either be driven directly for one water
 * plane or arbitrate among multiple registered water bodies by visible screen coverage.
 *
 * The pass draws only what visible water can look up: each visible water cell's rectangle, padded for lookups bent by
 * waves. `bendAt(distance)` gives the share of that padding a cell `distance` metres from the eye still needs (the water
 * shader bends less with distance; water-material.js exports its own as reflectionBendAt), and `smear` the vertical
 * padding that does not shrink with distance (REFLECTION_SMEAR). Without them every cell is padded in full.
 * See `DEFAULT_PLANAR_REFLECTION_OPTIONS` (`rendering/mirrors/planar-reflection-options.js`) for all options and defaults.
 */
export function createPlanarReflection(options) {
  const opts = resolvePlanarReflectionOptions(options);
  const {
    camera,
    renderer,
    scene,
    fxScene,
    drawnSize,
    waterCells,
    cellSize,
    scale,
    minSize,
    hiddenInterval,
    levelSpan,
    maskLayer,
    extraLayer,
    mirrorOnlyLayer,
    aroundRender,
    hideMaterials,
    bendAt,
    smear,
  } = opts;
  const mirror = {
    rt: null,
    cam: new THREE.PerspectiveCamera(),
    on: false,
    off: false,
    ownerId: null,
    owner: null,
    coverage: 0,
    cells: null,
    plane: new THREE.Plane(),
    clip: new THREE.Vector4(),
    q: new THREE.Vector4(),
    frustum: new THREE.Frustum(),
    n: new THREE.Vector3(0, 1, 0),
    o: new THREE.Vector3(),
    a: new THREE.Vector3(),
    b: new THREE.Vector3(),
    rot: new THREE.Matrix4(),
    m: new THREE.Matrix4(),
  };

  const bodies = [];
  const matchedRT = createMatchedRenderTarget(opts.matchTarget);
  const savedColor = new THREE.Color();
  const projectCell = createWaterCellClipper(IN_FRONT);
  const forward = new THREE.Vector3();
  const part = { x0: 0, x1: 0, y0: 0, y1: 0 };
  const fitted = { x0: -1, x1: 1, y0: -1, y1: 1 }; // the part on whole pixels of the mirror's picture, as it was drawn
  // Where water can show in the mirror's picture: a rectangle for every visible cell, padded as the part is for wave-bent
  // lookups (x0, y0, x1, y1 in the view's own coordinates, -1 to 1).
  const cellRects = new Float32Array(4 * MOST_CELLS);
  const { findWaterPart, partPixels, fitToPart, sizeMirror, sphereShows, objectShows, boxStands, clearTarget, resetDirtyRect, rectCount } =
    createWaterFit({
      camera,
      mirror,
      projectCell,
      cellRects,
      part,
      fitted,
      drawnSize,
      minSize,
      scale,
      bendAt,
      smear,
    });
  const { ensureBodyCells, registerWater, unregisterWater, unregisterSpaceWaters, clearWaters, selectWaterOwner } = createWaterRegistry({
    opts,
    bodies,
    mirror,
    camera,
    forward,
  });
  const mask = createWaterMask();
  const maskTiles = new Uint8Array(TILES_X * TILES_Y);
  let maskLaid = false; // whether this frame's mirror pass is drawn through the mask
  const culled = []; // the objects left out of this frame's mirror pass, to be shown again after it
  const clipMatrix = new THREE.Matrix4();

  /**
   * Whether anything inside a rectangle of the mirror's picture can be looked up by visible water: (x0, y0) to (x1, y1) in
   * the mirror camera's own clip coordinates, -1 to 1. While the mask is drawn, whatever lies wholly outside it is rejected
   * pixel by pixel, so a batch or an object may leave such pieces out of the mirror's pass and change nothing.
   */
  mirror.cam.shows = (x0, y0, x1, y1) => {
    if (!maskLaid) return true;
    if (x1 < -1 || x0 > 1 || y1 < -1 || y0 > 1) return false;
    const tx0 = Math.max(0, Math.floor((x0 + 1) * 0.5 * TILES_X)),
      tx1 = Math.min(TILES_X - 1, Math.floor((x1 + 1) * 0.5 * TILES_X)),
      ty0 = Math.max(0, Math.floor((y0 + 1) * 0.5 * TILES_Y)),
      ty1 = Math.min(TILES_Y - 1, Math.floor((y1 + 1) * 0.5 * TILES_Y));
    for (let ty = ty0; ty <= ty1; ty++) {
      const row = ty * TILES_X;
      for (let tx = tx0; tx <= tx1; tx++) if (maskTiles[row + tx]) return true;
    }
    return false;
  };
  // Hides, for the mirror's pass alone, depth-first prepass meshes (colorWrite off: they add no colour and double vertex
  // submissions in a half-resolution reflection) and, while the water mask is laid (`viewProjection` given), every drawn
  // object whose bounds lie wholly outside it or below the water plane. A dynamic batch that is never culled may give its
  // world-space bounds as a Sphere at `userData.mirrorBounds` (a negative radius: unbounded), or local-space bounds as a Box3
  // at `userData.mirrorBox`, to be judged too. A batch marked `userData.eyeOnly` is always hidden, and one with
  // `userData.packForMirror` packs what the water shows and stands in for it (`instance-pack.js`).
  function cullForMirror(viewProjection, waterLevel) {
    const shows = viewProjection ? box => boxStands(box, viewProjection, waterLevel) : box => box.max.y > waterLevel;
    scene.traverseVisible(object => {
      if (!(object.isMesh || object.isPoints || object.isLine) || object === mask.mesh) return;
      const material = object.material;
      if (!(material && !Array.isArray(material) && material.colorWrite === false)) {
        const { eyeOnly, packForMirror } = object.userData;
        if (packForMirror && packForMirror(shows)) return;
        if (!eyeOnly && !packForMirror) {
          if (!viewProjection) return;
          const sphere = object.userData?.mirrorBounds;
          if (sphere) {
            if (sphere.radius < 0 || sphereShows(viewProjection.elements, sphere.center.x, sphere.center.y, sphere.center.z, sphere.radius))
              return;
          } else {
            if (!object.frustumCulled && !object.userData?.mirrorBox) return;
            if (objectShows(object, viewProjection, waterLevel)) return;
          }
        }
      }
      object.visible = false;
      culled.push(object);
    });
  }
  function showCulled() {
    for (let i = 0; i < culled.length; i++) culled[i].visible = true;
    culled.length = 0;
  }

  // The mirror draws the whole scene a second time, yet only what stands behind visible water can be looked up. Before
  // anything else of the mirror's pass, the mask writes the nearest depth over the whole part and the farthest over each
  // visible cell's rectangle, so every pixel no water can show fails its depth test and costs no shading: seen from the
  // air over a harbour town the sea is a twentieth of the view, and the mirror's part was most of its picture.
  function createWaterMask() {
    const positions = new THREE.BufferAttribute(new Float32Array(3 * 6 * (MOST_CELLS + 1)), 3);
    positions.setUsage(THREE.DynamicDrawUsage);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', positions);
    geometry.setDrawRange(0, 0);
    const material = new THREE.ShaderMaterial({
      colorWrite: false,
      depthFunc: THREE.AlwaysDepth,
      fog: false,
      vertexShader: /* glsl */ `void main() { gl_Position = vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `void main() { gl_FragColor = vec4(0.0); }`,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'mirror water mask';
    mesh.frustumCulled = false;
    mesh.renderOrder = MASK_FIRST;
    mesh.layers.set(maskLayer);
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, positions };
  }
  // Writes one rectangle of the mask at depth z (-1 the nearest, 1 the farthest) as two triangles from vertex `at`.
  function maskRect(at, x0, y0, x1, y1, z) {
    const a = mask.positions.array;
    let i = at * 3;
    a[i++] = x0;
    a[i++] = y0;
    a[i++] = z;
    a[i++] = x1;
    a[i++] = y0;
    a[i++] = z;
    a[i++] = x1;
    a[i++] = y1;
    a[i++] = z;
    a[i++] = x0;
    a[i++] = y0;
    a[i++] = z;
    a[i++] = x1;
    a[i++] = y1;
    a[i++] = z;
    a[i++] = x0;
    a[i++] = y1;
    a[i] = z;
  }
  // Lays the mask out for the part the mirror's picture was fitted to (fitted: its edges in the view's coordinates): each
  // cell's rectangle carried into the part's own coordinates. Returns whether the mask is drawn this frame.
  function layMask(fitted) {
    if (!rectCount() || rectCount() > MOST_CELLS) return false;
    const sx = 2 / (fitted.x1 - fitted.x0),
      sy = 2 / (fitted.y1 - fitted.y0);
    maskRect(0, -1, -1, 1, 1, -1);
    maskTiles.fill(0);
    for (let i = 0; i < rectCount(); i++) {
      const rectAt = i * 4,
        x0 = Math.max(-1, (cellRects[rectAt] - fitted.x0) * sx - 1),
        y0 = Math.max(-1, (cellRects[rectAt + 1] - fitted.y0) * sy - 1),
        x1 = Math.min(1, (cellRects[rectAt + 2] - fitted.x0) * sx - 1),
        y1 = Math.min(1, (cellRects[rectAt + 3] - fitted.y0) * sy - 1);
      maskRect(6 * (i + 1), x0, y0, x1, y1, 1);
      if (x1 < x0 || y1 < y0) continue;
      const tx1 = Math.min(TILES_X - 1, Math.floor((x1 + 1) * 0.5 * TILES_X)),
        ty1 = Math.min(TILES_Y - 1, Math.floor((y1 + 1) * 0.5 * TILES_Y));
      for (let ty = Math.floor((y0 + 1) * 0.5 * TILES_Y); ty <= ty1; ty++)
        for (let tx = Math.floor((x0 + 1) * 0.5 * TILES_X); tx <= tx1; tx++) maskTiles[ty * TILES_X + tx] = 1;
    }
    const vertices = 6 * (rectCount() + 1);
    mask.positions.clearUpdateRanges();
    mask.positions.addUpdateRange(0, vertices * 3);
    mask.positions.needsUpdate = true;
    mask.mesh.geometry.setDrawRange(0, vertices);
    return true;
  }
  const hiddenList = [];
  const hiddenWasVisible = [];

  function pushHiddenMaterials(list) {
    if (!list) return;
    for (let i = 0; i < list.length; i++) {
      const mat = list[i];
      if (!mat || mat._mirrorHidden) continue;
      mat._mirrorHidden = true;
      hiddenList.push(mat);
      hiddenWasVisible.push(mat.visible);
      mat.visible = false;
    }
  }

  function popHiddenMaterials() {
    for (let i = 0; i < hiddenList.length; i++) {
      const mat = hiddenList[i];
      mat.visible = hiddenWasVisible[i];
      mat._mirrorHidden = false;
    }
    hiddenList.length = 0;
    hiddenWasVisible.length = 0;
  }

  function drawReflectionTarget({
    uniforms,
    waterLevel,
    levelSpan: bodyLevelSpan,
    strength,
    unseen,
    frame,
    cells,
    sizeOfCell,
    maxCellDistance: bodyMaxCellDistance,
    reflectExtraLayer,
    reflectFx,
    bodyMaterials,
    callAroundRender,
  }) {
    const reflection = mirror,
      eye = camera.position;
    const effectiveStrength = reflection.off ? 0 : strength;
    uniforms.uReflOn.value = effectiveStrength;
    if (uniforms.uReflPart) uniforms.uReflPart.value.set(0, 0, 1, 1);
    if (uniforms.uReflLevel) uniforms.uReflLevel.value = waterLevel;
    if (uniforms.uReflSpan) uniforms.uReflSpan.value = bodyLevelSpan;
    reflection.on = effectiveStrength > 0.01;
    if (!reflection.on) {
      if (uniforms.uRefl) uniforms.uRefl.value = null;
      return;
    }
    if (matchedRT.sync()) {
      reflection.rt = matchedRT.target;
      sizeMirror();
      resetDirtyRect();
    } else if (unseen && frame % hiddenInterval) {
      uniforms.uRefl.value = reflection.rt.texture;
      return;
    }

    const reflectionCamera = reflection.cam,
      origin = reflection.o.set(0, waterLevel, 0);
    reflection.a.subVectors(origin, eye).reflect(reflection.n).negate().add(origin);
    reflectionCamera.position.copy(reflection.a);
    reflection.rot.extractRotation(camera.matrixWorld);
    reflection.b.set(0, 0, -1).applyMatrix4(reflection.rot).add(eye);
    reflection.a.subVectors(origin, reflection.b).reflect(reflection.n).negate().add(origin);
    reflectionCamera.up.set(0, 1, 0).applyMatrix4(reflection.rot).reflect(reflection.n);
    reflectionCamera.lookAt(reflection.a);
    reflectionCamera.near = camera.near;
    reflectionCamera.far = camera.far;
    reflectionCamera.updateMatrixWorld();
    reflectionCamera.projectionMatrix.copy(camera.projectionMatrix);
    uniforms.uReflM.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(reflectionCamera.projectionMatrix)
      .multiply(reflectionCamera.matrixWorldInverse);

    const whole = !findWaterPart(
      reflection.m.multiplyMatrices(reflectionCamera.projectionMatrix, reflectionCamera.matrixWorldInverse),
      waterLevel,
      cells,
      sizeOfCell,
      bodyMaxCellDistance,
    );
    // None of the water meets the frame by a pixel: nothing on screen can look its reflection up, so the pass is not drawn.
    if (!whole && !partPixels(reflection.rt)) {
      reflection.on = false;
      uniforms.uReflOn.value = 0;
      if (uniforms.uRefl) uniforms.uRefl.value = null;
      return;
    }

    // Oblique near-plane clip on the water surface so submerged geometry never leaks into the mirror.
    reflection.plane
      .setFromNormalAndCoplanarPoint(reflection.n, reflection.o.set(0, waterLevel - 0.05, 0))
      .applyMatrix4(reflectionCamera.matrixWorldInverse);
    const clip = reflection.clip.set(
        reflection.plane.normal.x,
        reflection.plane.normal.y,
        reflection.plane.normal.z,
        reflection.plane.constant,
      ),
      projection = reflectionCamera.projectionMatrix.elements,
      corner = reflection.q;
    corner.x = (Math.sign(clip.x) + projection[8]) / projection[0];
    corner.y = (Math.sign(clip.y) + projection[9]) / projection[5];
    corner.z = -1;
    corner.w = (1 + projection[10]) / projection[14];
    clip.multiplyScalar(2 / clip.dot(corner));
    projection[2] = clip.x;
    projection[6] = clip.y;
    projection[10] = clip.z + 1;
    projection[14] = clip.w;

    const shadowAutoUpdate = renderer.shadowMap.autoUpdate,
      clearAlpha = renderer.getClearAlpha(),
      previousTarget = renderer.getRenderTarget(),
      previousFace = renderer.getActiveCubeFace(),
      previousMip = renderer.getActiveMipmapLevel(),
      previousLayerMask = reflectionCamera.layers.mask;
    renderer.getClearColor(savedColor);
    renderer.shadowMap.autoUpdate = false;

    // Detach the reflection texture and hide water surfaces while M.rt is bound to prevent self-reflection or feedback loops.
    uniforms.uRefl.value = null;
    pushHiddenMaterials(hideMaterials);
    pushHiddenMaterials(bodyMaterials);
    for (let i = 0; i < bodies.length; i++) pushHiddenMaterials(bodies[i].materials);
    if (reflectExtraLayer) reflectionCamera.layers.enable(extraLayer);
    reflectionCamera.layers.enable(mirrorOnlyLayer);

    try {
      reflectionCamera.waterLevel = waterLevel;
      const fittedPart = !whole && fitToPart(reflectionCamera.projectionMatrix, reflection.rt);
      if (fittedPart && uniforms.uReflPart)
        uniforms.uReflPart.value.set((fitted.x0 + 1) * 0.5, (fitted.y0 + 1) * 0.5, (fitted.x1 + 1) * 0.5, (fitted.y1 + 1) * 0.5);
      clearTarget(renderer, reflection.rt, matchedRT.sentinelColor, savedColor, clearAlpha, fittedPart);
      if (fittedPart) {
        renderer.setRenderTarget(reflection.rt);
        maskLaid = mask.mesh.visible = layMask(fitted);
        if (maskLaid) reflectionCamera.layers.enable(maskLayer); // put back with the camera's other layers below
      }
      if (uniforms.uReflMaxDist) uniforms.uReflMaxDist.value = maskLaid && bodyMaxCellDistance > 0 ? bodyMaxCellDistance : 0;
      cullForMirror(
        maskLaid ? clipMatrix.multiplyMatrices(reflectionCamera.projectionMatrix, reflectionCamera.matrixWorldInverse) : null,
        waterLevel,
      );
      const cameraHeightAboveWater = Math.max(0, eye.y - waterLevel);
      const executeRender = () => {
        renderer.render(scene, reflectionCamera);
        if (reflectFx && fxScene && hasVisibleChild(fxScene)) {
          const prevAutoClear = renderer.autoClear;
          renderer.autoClear = false;
          try {
            renderer.render(fxScene, reflectionCamera);
          } finally {
            renderer.autoClear = prevAutoClear;
          }
        }
      };
      const hook = callAroundRender ?? aroundRender;
      if (hook) hook(cameraHeightAboveWater, executeRender);
      else executeRender();
    } finally {
      reflectionCamera.waterLevel = undefined;
      showCulled();
      maskLaid = mask.mesh.visible = false;
      reflectionCamera.layers.mask = previousLayerMask;
      popHiddenMaterials();
      renderer.setClearColor(savedColor, clearAlpha);
      renderer.setRenderTarget(previousTarget, previousFace, previousMip);
      renderer.shadowMap.autoUpdate = shadowAutoUpdate;
      uniforms.uRefl.value = reflection.rt.texture;
    }
  }

  /**
   * Draws the reflection in one flat sheet of water that is not registered here: its own uniforms, how high it lies (metres),
   * how strongly it reflects (0–1), whether it is out of sight, and the frame's number.
   */
  function renderPlane(uniforms, waterLevel, strength, unseen = false, frame = 0) {
    drawReflectionTarget({
      uniforms,
      waterLevel,
      levelSpan,
      strength,
      unseen,
      frame,
      cells: waterCells ? (mirror.cells ??= normalizePairArray(waterCells())) : null,
      sizeOfCell: cellSize,
      maxCellDistance: 0,
      reflectExtraLayer: false,
      reflectFx: false,
      bodyMaterials: null,
      callAroundRender: null,
    });
  }

  /** Draws the reflection in the registered water that shows most from here, and returns that water. */
  function renderMirror({
    activeSpace = null,
    enabled = true,
    frame: currentFrame = 0,
    inScene = false,
    preferInScene = true,
    skipLowGroundFade = inScene,
    boostPriority = inScene && preferInScene,
    reflectExtraLayer = inScene,
    reflectFx = inScene,
    allowSwitch = true,
    aroundRender: frameAroundRender = null,
  } = {}) {
    for (let i = 0; i < bodies.length; i++) {
      bodies[i].uniforms.uReflOn.value = 0;
      if (bodies[i].uniforms.uRefl) bodies[i].uniforms.uRefl.value = null;
    }

    if (!enabled || mirror.off || !bodies.length) {
      mirror.on = false;
      mirror.coverage = 0;
      return null;
    }

    const owner = selectWaterOwner({ activeSpace, skipLowGroundFade, boostPriority, allowSwitch });
    if (!owner || owner._lastStrength <= 0.01) {
      mirror.on = false;
      return owner;
    }

    drawReflectionTarget({
      uniforms: owner.uniforms,
      waterLevel: owner._lastLevel,
      levelSpan: owner.levelSpan,
      strength: owner._lastStrength,
      unseen: Boolean(owner.hidden && owner.hidden()),
      frame: currentFrame,
      cells: ensureBodyCells(owner),
      sizeOfCell: owner.cellSize,
      maxCellDistance: owner.maxCellDistance,
      reflectExtraLayer,
      reflectFx,
      bodyMaterials: owner.materials,
      callAroundRender: frameAroundRender,
    });
    return owner;
  }

  function dispose() {
    clearWaters();
    scene.remove(mask.mesh);
    mask.mesh.geometry.dispose();
    mask.mesh.material.dispose();
    matchedRT.dispose();
    resetDirtyRect();
    mirror.rt = mirror.cells = null;
    mirror.on = false;
  }

  return {
    mirror,
    sizeMirror,
    renderMirror,
    renderPlane,
    registerWater,
    unregisterWater,
    unregisterSpaceWaters,
    clearWaters,
    selectWaterOwner,
    dispose,
  };
}
