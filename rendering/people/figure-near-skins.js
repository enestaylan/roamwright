/**
 * The skins of a figure's near body: the body's own, and for a known person (geometry/people/figure-person.js) the flesh of their head and
 * hands and their hair, each a mesh on the same skeleton under the near one, in a material of its own (surface-material.js, `person`).
 * They are given and taken together, so whoever raises a near body late or lets it go (cast-stage.js) minds only the one mesh.
 *
 * The nearer the eye the more of the hair's locks are drawn, the broader the fewer (person-strands.js, hairShown): a head seen
 * from across a room costs a tenth of one that fills the frame, with no second mesh to keep.
 *
 * ```js
 * const near = new THREE.SkinnedMesh(NO_SKIN, material);
 * giveNearSkins(near, geometry); // as the camera comes near
 * dropNearSkins(near); // and as it goes
 * ```
 *
 * @level part
 * @need a person's fine skin and hair fetched only as the camera comes near
 * @module
 */
import * as THREE from 'three';
import { HEAD } from '../../geometry/bodies/figure-bones.js';
import { hairShown } from '../materials/person-strands.js';
import { marksTexture } from '../materials/person-textures.js';
import { standUnderHead } from '../materials/under-head.js';

/** A near mesh's geometry until its body has come: no skin of its own, so that it draws nothing. */
const NO_SKIN = new THREE.BufferGeometry();
const SKINS = ['flesh', 'hair'],
  LIVELY = 0.05, // metres round a head's bounds for what its bones do within it
  CORNERS = 3;
const _at = new THREE.Vector3(),
  _toMesh = new THREE.Matrix4(),
  _port = new THREE.Vector4(),
  _shown = [1, 1];

// The first part of a hair's corners to draw for a share of its locks, of which a crowd's head has only some (`kept`).
function drawShare(geometry, share) {
  if (!geometry.drawRange.count) return; // held back while its arrays go to the card (cast-stage.js)
  const { always, kept, shade: all } = geometry.userData;
  geometry.drawRange.start = 0;
  geometry.drawRange.count = always + Math.round(((all - always) * Math.min(1, share / kept)) / CORNERS) * CORNERS;
}

/**
 * Draws as many of a head's locks as can be told apart where a metre of it covers so many pixels, each the broader the fewer they are.
 * @param {THREE.BufferGeometry} geometry - The hair's: its `userData` holds `always`, `kept` and `shade` (person-hair.js).
 * @param {THREE.Material} material - Of `person: 'strands'`.
 * @param {number} pixels
 * @returns {number} The share of the locks that is drawn.
 */
function showHair(geometry, material, pixels) {
  hairShown(pixels, _shown, geometry.userData.kept);
  drawShare(geometry, _shown[0]);
  if (material.userData.uBroader) {
    material.userData.uBroader.value = _shown[1];
    material.userData.uPixel.value = 1 / pixels;
  }
  return _shown[0];
}

// What casts the shade, kept after the corners the eye sees: some of the locks and none of the brows and lashes (person-hair.js), as large a
// share of them as is drawn, and the flesh by its own coarser corners (shade-index.js).
function drawShade(geometry, share) {
  if (!geometry.drawRange.count) return;
  const { shade } = geometry.userData;
  geometry.drawRange.start = shade;
  // never none: that is what holds a skin back, and whoever has only brows would lose them with their first shadow
  geometry.drawRange.count = Math.max(CORNERS, Math.round(((geometry.index.count - shade) * share) / CORNERS) * CORNERS);
}

// The flesh as the eye sees it, without the corners of its shade.
function drawFlesh(geometry) {
  if (!geometry.drawRange.count) return;
  geometry.drawRange.start = 0;
  geometry.drawRange.count = geometry.userData.shade;
}

/**
 * Hangs the head's skins under a figure's near mesh, bound to its skeleton, without their arrays (giveNearSkins).
 * @param {THREE.SkinnedMesh} near - Bound already.
 * @param {{ flesh: THREE.Material, hair: THREE.Material }} materials
 * @returns {THREE.SkinnedMesh[]}
 */
function hangHeadSkins(near, materials) {
  return SKINS.map(name => {
    const mesh = new THREE.SkinnedMesh(NO_SKIN, materials[name]),
      bone = near.skeleton.bones[HEAD],
      walk = mesh.updateMatrixWorld;
    mesh.name = name;
    mesh.bind(near.skeleton, near.bindMatrix);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.layers.set(1);
    mesh.visible = false;
    mesh.boundingSphere = new THREE.Sphere();
    // a head keeps its shape, and hands go no further from it than arms are long: both are bounded about its bone, not from their
    // points (as posed-bounds.js bounds a body)
    mesh.updateMatrixWorld = function walkAndBound(force) {
      walk.call(this, force);
      const { bound } = this.geometry.userData;
      if (!bound) return;
      this.boundingSphere.center.set(0, bound.up, 0).applyMatrix4(bone.matrixWorld);
      this.boundingSphere.center.applyMatrix4(_toMesh.copy(this.matrixWorld).invert());
      this.boundingSphere.radius = bound.reach * bone.scale.y + LIVELY;
    };
    mesh.onBeforeRender = function wearAndShow(renderer, scene, camera, geometry, material) {
      this.userData.wear?.(renderer, scene, camera, geometry, material);
      if (name === 'flesh' && material.userData.uFacePaint) {
        const { marks } = geometry.userData;
        material.userData.uFaceMarks.value = marks?.texture ?? null;
        if (marks) material.userData.uFacePaint.value.copy(marks.paint);
        else material.userData.uFacePaint.value.w = 0;
        if (this.userData.iris) material.userData.uIris.value.fromArray(this.userData.iris);
        else material.userData.uIris.value.w = 0;
        standUnderHead(material.userData, bone.matrixWorld, camera);
      }
      if (!geometry.index) return;
      if (name === 'flesh') {
        drawFlesh(geometry);
        return;
      }
      const deep = -_at.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z,
        pixels = (camera.projectionMatrix.elements[5] * renderer.getCurrentViewport(_port).w) / (2 * Math.max(0.05, deep));
      this.userData.shown = showHair(geometry, material, pixels);
    };
    mesh.onBeforeShadow = function castSome(renderer, object, camera, lamp, geometry) {
      if (geometry.index) drawShade(geometry, name === 'hair' ? (this.userData.shown ?? 1) : 1);
    };
    near.add(mesh);
    return mesh;
  });
}

/**
 * Gives a near mesh the arrays of its body, and its head's skins theirs.
 * @param {THREE.SkinnedMesh} near
 * @param {THREE.BufferGeometry} body - Its `userData.head`: `{ flesh, hair }`, for a known person (nearGeometry).
 */
function giveNearSkins(near, body) {
  near.geometry = body;
  for (const child of near.children) {
    if (!SKINS.includes(child.name)) continue;
    child.geometry = body.userData.head?.[child.name] ?? NO_SKIN;
    child.visible = child.geometry !== NO_SKIN;
  }
}

/** Lets a near mesh's arrays go, and its head's; `empty` is what it is left with. */
function dropNearSkins(near, empty = NO_SKIN) {
  const { head } = near.geometry.userData;
  if (near.geometry !== empty) near.geometry.dispose();
  for (const name of SKINS) head?.[name].dispose();
  giveNearSkins(near, empty);
}

// A skin's arrays with the corners of its shade after its own.
function withShade(skin, shade) {
  const index = new skin.index.constructor(skin.index.length + shade.length);
  index.set(skin.index);
  index.set(shade, skin.index.length);
  return { ...skin, index };
}

/**
 * The geometry of a near body and of its head's skins, from what a figure builder made (figure-body.js, buildBody), as
 * giveNearSkins takes it.
 * @param {{ parts: object, head: ?object }} built
 * @param {function(object): THREE.BufferGeometry} geometryOf - Makes a geometry of arrays, and lets go of them as its owner does.
 * @returns {THREE.BufferGeometry}
 */
function nearGeometry({ parts, head }, geometryOf) {
  const body = geometryOf(parts);
  if (!head) return body;
  body.userData.head = {
    flesh: geometryOf(withShade(head.flesh, head.shade)),
    hair: geometryOf(withShade(head.hair, head.hairShade)),
  };
  for (const name of SKINS) body.userData.head[name].userData.bound = { up: head.up, reach: head.reach[name] };
  for (const name of SKINS) {
    const skin = body.userData.head[name];
    skin.userData.shade = head[name].index.length;
    skin.setDrawRange(0, skin.userData.shade);
  }
  const { flesh, hair } = body.userData.head;
  hair.userData.always = head.always;
  hair.userData.kept = head.kept ?? 1;
  if (head.marks) {
    const texture = marksTexture(head.marks.data);
    flesh.userData.marks = { texture, paint: new THREE.Vector4(...head.marks.colour, head.marks.raw ? 2 : 1) };
    flesh.addEventListener('dispose', () => texture.dispose());
  }
  return body;
}

export { NO_SKIN, dropNearSkins, giveNearSkins, hangHeadSkins, nearGeometry, showHair };
