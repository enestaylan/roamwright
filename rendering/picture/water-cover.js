/**
 * Keeps ambient occlusion off what lies under water. Water is see-through and leaves the scene's depth to the bed, so the occlusion
 * worked out from that depth would darken the creases of a drowned boulder over the water's own light, as blurred lines on its face.
 *
 * ```js
 * const water = coversBed(new THREE.MeshStandardMaterial({ transparent: true }));
 * ```
 *
 * @level part
 * @need clear water without dark smudges on its bed
 * @module
 */
import * as THREE from 'three';
import { OCCLUSION_REACH } from './post-shaders.js';

// Metres of water the eye looks through, from none of the occlusion taken away to all of it: a wet edge keeps its contact.
const THIN = 0.02,
  THICK = 0.25;

// Red is no occlusion and green the depth already there, so blending by the cover changes the occlusion alone. The bed is read at
// the texel the occlusion was worked out at (AO_FS).
const COVER_FS = `/* glsl */ precision highp float; precision highp sampler2D; uniform sampler2D tDepth; uniform vec2 uNF, uPx, uHp; varying float vFar;
  void main() {
    vec2 uv = (floor(gl_FragCoord.xy * uHp / uPx) + 0.5) * uPx;
    float bed = -uNF.x * uNF.y / ((uNF.y - uNF.x) * texture2D(tDepth, uv).x - uNF.y);
    gl_FragColor = vec4(1.0, bed, 0.0, smoothstep(${THIN}, ${THICK}, bed - vFar));
  }`;
const COVER_VS = `/* glsl */ precision highp float; uniform mat4 modelViewMatrix, projectionMatrix; attribute vec3 position; varying float vFar;
  void main() { vec4 seen = modelViewMatrix * vec4(position, 1.0); vFar = -seen.z; gl_Position = projectionMatrix * seen; }`;

const NOTHING = new THREE.BufferGeometry(); // what a stand without a sheet holds, so a land left behind is let go
const seenBox = new THREE.Box3(),
  seenBall = new THREE.Sphere(),
  toEye = new THREE.Matrix4();
let watching = null; // the cover whose scene is being drawn, if any

/**
 * Makes a material's meshes count as water: each is noted as it is drawn, while a {@link createWaterCover} watches.
 * @template {THREE.Material} T
 * @param {T} material The water's. A clone has to be told again.
 * @returns {T} The same.
 */
export function coversBed(material) {
  material.onBeforeRender = noteSheet;
  return material;
}

function noteSheet(renderer, scene, camera, geometry, object) {
  if (watching?.camera === camera) watching.note(object);
}

// Whether any of a sheet lies near enough for the bed under it to be darkened at all. Its corners may be on the card alone by now, so
// only the bounds it already has are asked: its box, or the ball the renderer sorted it out by.
function withinOcclusion({ geometry: { boundingBox, boundingSphere }, matrixWorld }, camera) {
  toEye.multiplyMatrices(camera.matrixWorldInverse, matrixWorld);
  if (boundingBox) return -seenBox.copy(boundingBox).applyMatrix4(toEye).max.z < OCCLUSION_REACH;
  if (!boundingSphere) return true;
  const { center, radius } = seenBall.copy(boundingSphere).applyMatrix4(toEye);
  return -center.z - radius < OCCLUSION_REACH;
}

/**
 * The pass that takes the occlusion off the bed wherever a sheet of water was drawn in front of it. It costs nothing in a frame that
 * shows no water nearer than the occlusion reaches.
 * @param {THREE.Camera} camera The camera the scene is seen by.
 * @param {THREE.Texture} depthTexture The scene's depth.
 * @returns {{ material: THREE.ShaderMaterial, watch: (draw: () => void) => void, draw: (renderer: THREE.WebGLRenderer, target:
 *   THREE.WebGLRenderTarget, pixel: THREE.Vector2) => void, dispose: () => void }} `watch` runs the scene's draw and notes its water;
 *   `draw` lays that water over the occlusion in `target`, `pixel` being the share of the picture one pixel of the scene takes.
 */
export function createWaterCover(camera, depthTexture) {
  // Raw, so that it is one program whatever sheet it draws: three makes a plain one anew for a geometry with other attributes than the
  // quad it was warmed on (a sheet has no normals), in the first frame that shows water.
  const material = new THREE.RawShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      vertexShader: COVER_VS,
      fragmentShader: COVER_FS,
      uniforms: {
        tDepth: { value: depthTexture },
        uNF: { value: new THREE.Vector2(camera.near, camera.far) },
        uPx: { value: new THREE.Vector2(0.001, 0.001) },
        uHp: { value: new THREE.Vector2(0.002, 0.002) },
      },
    }),
    scene = new THREE.Scene(),
    stands = []; // meshes that stand for the sheets noted, kept from frame to frame
  scene.matrixWorldAutoUpdate = false;
  let count = 0,
    before = 0; // sheets of this frame, and of the one before
  const cover = {
    camera,
    note(sheet) {
      if (!withinOcclusion(sheet, camera)) return;
      let stand = stands[count];
      if (!stand) {
        stand = stands[count] = new THREE.Mesh(sheet.geometry, material);
        stand.frustumCulled = false; // the scene's draw has already seen to it
        scene.add(stand);
      }
      stand.geometry = sheet.geometry;
      stand.matrixWorld = sheet.matrixWorld;
      stand.visible = true;
      count++;
    },
  };
  return {
    material,
    watch(draw) {
      before = count;
      count = 0;
      watching = cover;
      try {
        draw();
      } finally {
        watching = null;
        for (let i = count; i < before; i++) {
          stands[i].visible = false;
          stands[i].geometry = NOTHING;
        }
      }
    },
    draw(renderer, target, pixel) {
      if (!count) return;
      material.uniforms.uPx.value.copy(pixel);
      material.uniforms.uHp.value.set(1 / target.width, 1 / target.height);
      const clears = renderer.autoClear;
      renderer.autoClear = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.autoClear = clears;
    },
    dispose: () => material.dispose(),
  };
}
