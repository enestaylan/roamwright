/**
 * Hair by itself: a head of hair, a beard, brows and lashes for any head, one mesh a world sets where it likes. With nothing passed it is
 * short brown hair on the engine's own head. A person of the engine (createFigureBuilder, geometry/people/figure-body.js) has theirs already.
 *
 * It is the hair people wear near by: locks along the growth of the head, each drawn as strands, as many as the picture can show
 * (rendering/materials/person-strands.js). From farther off fewer locks are drawn by themselves.
 *
 * ```js
 * const hair = createHair({ cut: 'cropped', beardCut: 'short', hairColour: 0x7a4a34, grey: 0.25 });
 * scene.add(hair.mesh);
 * ```
 *
 * @level part
 * @need hair, a beard, brows and lashes on any head
 * @module
 */
import * as THREE from 'three';
import { fitHead } from '../../geometry/people/head-fit.js';
import { headMesh } from '../../geometry/people/head-mesh.js';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { lidShare } from '../../geometry/people/person-eyes.js';
import { rootsOf } from '../../geometry/people/hair-shade.js';
import { growPersonHair } from '../../geometry/people/person-hair.js';
import { C } from '../../geometry/builder/primitives.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { showHair } from './figure-near-skins.js';
import { createSurfaceMaterialFactory } from '../materials/surface-material.js';

const OWN_HEAD = {
    unit: 0.001,
    origin: [0, 0, 0],
    warp(p, out) {
      for (let k = 0; k < 3; k++) out[k] = p[k];
      return out;
    },
  },
  COLOURS = ['colour', 'beardColour', 'moustacheColour', 'browColour', 'lashColour'],
  SCALP = 0.55; // how dark the skin is under hair, beside the hair
const _at = new THREE.Vector3(),
  _size = new THREE.Vector4();

let shared = null;
// The material of all hair that is given none, made with the first.
function ownMaterial() {
  if (shared) return shared;
  // where dust and blood would lie on it (`uActorWear`): evenly, on hair that is clean
  const clean = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  clean.needsUpdate = true;
  shared = createSurfaceMaterialFactory({ shadowedTranslucency: false }).surfaceMaterial({
    kind: 'tri',
    skin: true,
    person: 'strands',
    vc: true,
    tex: null,
    folds: [null, clean],
    relief: false,
    side: THREE.DoubleSide,
  });
  return shared;
}

// The mesh's locks for how large the head stands in this picture.
function shownAsSeen(renderer, scene, camera, geometry, material) {
  const deep = -_at.setFromMatrixPosition(this.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z,
    pixels = (camera.projectionMatrix.elements[5] * renderer.getCurrentViewport(_size).w) / (2 * Math.max(0.05, deep));
  showHair(geometry, material, pixels * this.matrixWorld.getMaxScaleOnAxis());
}

/**
 * Makes a head of hair.
 *
 * @param {object} [options]
 * @param {string | object} [options.cut='short'] A cut of `CUTS` (geometry/people/hair-cuts.js: cropped, short, parted, curly, bob, long, braids …),
 *   or a row like theirs; null for none.
 * @param {string | object} [options.beardCut] A beard of `BEARDS` (full, long, short, goatee, moustache, broad, pointed, spade, chin), or a row like theirs.
 * @param {string | object} [options.moustacheCut] A moustache of `MOUSTACHES` (natural, chevron, walrus, handlebar, thin), or a row like theirs.
 * @param {object} [options.fade] How the sides and the nape are clipped (geometry/people/hair-choice.js, Fade).
 * @param {number} [options.hairColour=0x3a2616] The hair's colour, 0xrrggbb; `beardColour`, `moustacheColour`, `browColour` and `lashColour` where they differ.
 * @param {number} [options.grey=0] The share of it gone grey, 0 to 1.
 * @param {number} [options.length=1] How long it is beside the cut's own; `beardLength` the beard's, `volume` how far it stands off.
 * @param {number} [options.brow=1] How thick the brows are, 0 for none.
 * @param {boolean} [options.lashes=true]
 * @param {number} [options.seed=1] Which head of hair of that cut it is.
 * @param {{ position: ArrayLike<number>, index?: ArrayLike<number>, eyes: number[] }} [options.head] The head it stands
 *   on, facing z, y up: its points and corners, and the middle between its pupils (geometry/people/head-fit.js). Without one the engine's own.
 * @param {THREE.Material} [options.material] A `surfaceMaterial` of `person: 'strands'` of the world's own, lit as its people are.
 * @returns {{ mesh: THREE.Mesh, scalpAt: function(number[]): number, shadeScalp: function(Float32Array, ArrayLike<number>): Float32Array, dispose: function(): void }}
 *   The mesh, in the measure and from the origin of `head`, to be added beside it (without one: metres, from the middle of the head at the
 *   height of its pupils); `scalpAt` how thick hair stands over a point of the engine's head (millimetres);
 *   `shadeScalp` tints the colours of a head (three linear numbers a point) where hair stands on it, so that no bare skin shows between
 *   the locks; `dispose` lets its arrays go.
 */
export function createHair({
  cut = 'short',
  beardCut: beard,
  moustacheCut: moustache,
  hairColour: colour = 0x3a2616,
  seed = 1,
  head = null,
  material = ownMaterial(),
  brow = 1,
  ...rest
} = {}) {
  const look = { cut, beard, moustache, colour, brow, ...rest };
  for (const name of COLOURS) if (look[name] !== undefined) look[name] = C(look[name]);
  const { warp, unit, origin } = head ? fitHead(head) : OWN_HEAD,
    grown = growPersonHair(
      look,
      { mesh: headMesh(), warp, lidShare },
      (p, out) => {
        for (let k = 0; k < 3; k++) out[k] = p[k] * unit + origin[k];
        return out;
      },
      mulberry32(seed),
    ),
    parts = grown.parts(),
    seen = parts.index.length,
    index = new parts.index.constructor(seen + grown.shade.length);
  index.set(parts.index);
  index.set(grown.shade, seen);
  delete parts.skinIndex;
  delete parts.skinWeight;
  const geometry = geometryOf({ ...parts, index });
  Object.assign(geometry.userData, { always: grown.always, kept: 1, shade: seen });
  geometry.setDrawRange(0, seen);
  const mesh = new THREE.Mesh(geometry, material),
    thick = rootsOf(look);
  mesh.name = 'hair';
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.onBeforeRender = shownAsSeen;
  return {
    mesh,
    scalpAt: ([x, y, z]) => thick(x, y, z),
    shadeScalp(colours, position) {
      for (let i = 0; i < colours.length / 3; i++) {
        const under = thick(...[0, 1, 2].map(k => (position[i * 3 + k] - origin[k]) / unit));
        for (let k = 0; k < 3; k++) colours[i * 3 + k] += (look.colour[k] * SCALP - colours[i * 3 + k]) * under;
      }
      return colours;
    },
    dispose: () => geometry.dispose(),
  };
}
