/**
 * Marks a visitor can walk up to: a shaft of light with a ring on the ground and a title.
 *
 * ```js
 * const labelRange = { far: 80, opacity: metres => 1 - metres / 80 };
 * const marks = createSceneMarkers({ camera, defaultParent: scene, labelRange, getViewport: () => ({ width: 1280, height: 720 }) });
 * const arrow = projectWaypoint({ x: 40, y: 0, z: -80 }, camera, { width: 1280, height: 720 }); // where on the screen it points
 * ```
 *
 * @level world
 * @need shafts of light that show where something is to be seen
 * @module
 */

import * as THREE from 'three';
import { circleClearances } from '../../math/plane/circle-clearances.js';
import { clamp, sstep } from '../../math/numbers/scalar.js';

const SIGN = { wide: 512, high: 72, middle: 256, line: 36, text: 460 }; // a marker's canvas, its middle, the height of its text and the most room for it, pixels

const LABEL_ASPECT = 72 / 512;
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _ringColor = new THREE.Color();
const _bounds = new THREE.Box3();

/** Default HDR marker colours for light shafts, ground rings, and hovering gems. */
export const DEFAULT_MARKER_COLORS = {
  beam: new THREE.Color(1.5, 0.7, 0.16),
  beamSeen: new THREE.Color(0.16, 0.5, 0.42),
  pending: new THREE.Color(3.2, 1.7, 0.5),
  seen: new THREE.Color(0.2, 0.7, 0.6),
  pendingInside: new THREE.Color(3.2, 1.7, 0.5).multiplyScalar(0.38),
};

/**
 * Paint a pill-backed title sprite to float on a scene marker's light shaft.
 *
 * @param {string} text
 * @param {object} [options]
 * @param {string} [options.font]
 * @param {string} [options.textColor]
 * @param {string} [options.bgColor]
 * @param {number} [options.labelWidth]
 * @param {number} [options.renderOrder]
 * @param {number} [options.anisotropy]
 * @returns {THREE.Sprite}
 */
export function createShaftLabel(text, options = {}) {
  const {
    font = '500 34px sans-serif',
    textColor = '#ffe3b0',
    bgColor = 'rgba(12,14,16,.62)',
    labelWidth = 6,
    renderOrder = 9,
    anisotropy = 4,
  } = options;
  const canvas = document.createElement('canvas');
  canvas.width = SIGN.wide;
  canvas.height = SIGN.high;
  const context = canvas.getContext('2d');
  context.font = font;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.shadowColor = 'rgba(0,0,0,.9)';
  context.shadowBlur = 8;
  const width = context.measureText(text).width;
  const bandWidth = Math.min(width, SIGN.text) + 40;
  context.fillStyle = bgColor;
  context.beginPath();
  context.roundRect(SIGN.middle - bandWidth / 2, 6, bandWidth, 60, 30);
  context.fill();
  if (width > SIGN.text) {
    context.translate(SIGN.middle, SIGN.line);
    context.scale(SIGN.text / width, 1);
    context.translate(-SIGN.middle, -SIGN.line);
  }
  context.shadowBlur = 4;
  context.fillStyle = textColor;
  context.fillText(text, SIGN.middle, SIGN.line);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  sprite.center.set(0.5, 0);
  sprite.userData.bandWidth = bandWidth / canvas.width;
  sprite.scale.set(labelWidth, labelWidth * LABEL_ASPECT, 1);
  sprite.renderOrder = renderOrder;
  return sprite;
}

/**
 * Project a world target into clamped screen coordinates for an on-screen waypoint indicator.
 *
 * @param {{ x: number, y: number, z: number }} target
 * @param {THREE.Camera} camera
 * @param {{ width: number, height: number }} viewport
 * @param {object} [options]
 * @param {number} [options.yOffset]
 * @param {number} [options.clearLeft]
 * @param {number} [options.edgeGap]
 * @param {number} [options.topMargin]
 * @param {number} [options.bottomMargin]
 * @param {object} [out]
 * @returns {{ x: number, y: number, off: boolean, behind: boolean }}
 */
export function projectWaypoint(target, camera, viewport, options = {}, out = null) {
  const { yOffset = 3.2, clearLeft = 34, edgeGap = 34, topMargin = 96, bottomMargin = 60 } = options;
  _v.set(target.x, target.y + yOffset, target.z).project(camera);
  const width = viewport.width;
  const height = viewport.height;
  const behind = _v.z > 1;
  let sx = (_v.x * 0.5 + 0.5) * width;
  let sy = (-_v.y * 0.5 + 0.5) * height;
  if (behind) {
    sx = width - sx;
    sy = height * 0.9;
  }
  const off = behind || sx < clearLeft || sx > width - edgeGap || sy < topMargin || sy > height - bottomMargin;
  sx = Math.round(clamp(sx, clearLeft, width - edgeGap));
  sy = Math.round(clamp(sy, topMargin, height - bottomMargin));
  const res = out || { x: 0, y: 0, off: false, behind: false };
  res.x = sx;
  res.y = sy;
  res.off = off;
  res.behind = behind;
  return res;
}

/**
 * Create a manager for instanced scene markers (ground rings, bobbing gems, light shafts,
 * overlap-culled title sprites, and walk/fly trigger reach with rearm hysteresis).
 *
 * @param {object} options
 * @param {THREE.PerspectiveCamera} options.camera
 * @param {THREE.Object3D} [options.defaultParent]
 * @param {() => { width: number, height: number }} options.getViewport
 * @param {{ far: number, opacity: (d: number) => number }} options.labelRange
 * @param {(color: THREE.Color, roof: number | null) => THREE.Object3D} [options.createBeam]
 * @param {(beam: THREE.Object3D) => void} [options.releaseBeam] - Told of each beam of a space `releaseSpace` lets go, for a
 *   world whose beams are made one to a marker; a shared beam needs nothing.
 * @param {(color: THREE.Color) => THREE.Material} [options.beamMaterial]
 * @param {string} [options.labelFont]
 * @param {(ev: object) => string} [options.labelText]
 * @param {(sprite: THREE.Sprite) => void} [options.warmLabel]
 * @param {() => number} [options.hudTopBand]
 * @param {(left: number, top: number, right: number, bottom: number) => boolean} [options.labelOccluded]
 * @param {number} [options.eyeHeight]
 * @param {Partial<typeof DEFAULT_MARKER_COLORS>} [options.colors]
 * @param {number} [options.ringRadius]
 * @param {number} [options.ringTube]
 * @param {number} [options.seenRingScale]
 * @param {number} [options.gemRadius]
 * @param {number} [options.ringUp]
 * @param {number} [options.gemUp]
 * @param {[number, number]} [options.gemNear]
 * @param {number} [options.labelWidth]
 * @param {number} [options.labelUp]
 * @param {number} [options.labelMinPx]
 * @param {number} [options.labelMaxPx]
 * @param {number} [options.labelPaintPad]
 * @param {number} [options.rearmFactor]
 * @param {number} [options.walkReachSq]
 * @param {number} [options.flyReachSq]
 * @param {number} [options.walkHeightRange]
 * @param {number} [options.flyHeightRange]
 * @returns {{
 *   markers: Array<object>,
 *   addMarkers: (entries: Array<object>) => Array<object>,
 *   refresh: (state: object) => void,
 *   update: (frame: object) => { triggered: object | null, roomEvent: object | null },
 *   disarmAll: () => void,
 *   releaseSpace: (spaceId: string) => number,
 * }}
 */
export function createSceneMarkers(options) {
  const {
    camera,
    defaultParent = null,
    getViewport,
    labelRange,
    createBeam = null,
    releaseBeam = null,
    beamMaterial = null,
    labelFont = '500 34px sans-serif',
    labelText = ev => ev.title || '',
    warmLabel = null,
    hudTopBand = () => 0,
    labelOccluded = () => false,
    eyeHeight = 1.65,
    ringRadius = 2.3,
    ringTube = 0.1,
    seenRingScale = 0.2,
    gemRadius = 0.55,
    ringUp = 0.25,
    gemUp = 2.6,
    gemNear = [1.5, 5],
    labelWidth = 6,
    labelUp = 3.8,
    labelMinPx = 28,
    labelMaxPx = 40,
    labelPaintPad = 2,
    rearmFactor = 1.5,
    walkReachSq = 17,
    flyReachSq = 30,
    walkHeightRange = 7,
    flyHeightRange = 34,
  } = options;
  const colors = { ...DEFAULT_MARKER_COLORS, ...(options.colors || {}) };
  const roomReach = ringRadius * 0.8;
  const labelPaint = labelRange.far + labelPaintPad;

  const markers = [];
  const labelled = [];
  let kit = null;

  function ensureKit() {
    if (kit) return kit;
    kit = {
      ringGeo: new THREE.TorusGeometry(ringRadius, ringTube, 6, 36).rotateX(Math.PI / 2),
      gemGeo: new THREE.OctahedronGeometry(gemRadius),
      solid: new THREE.MeshBasicMaterial(),
    };
    return kit;
  }

  function markerSolids(list, parent) {
    _bounds.makeEmpty();
    for (const m of list) _bounds.expandByPoint(_v.set(m.x, m.y, m.z));
    const sphere = _bounds.getBoundingSphere(new THREE.Sphere());
    sphere.radius += 4;
    const makeInstanced = geometry => {
      const mesh = new THREE.InstancedMesh(geometry, kit.solid, list.length);
      for (let i = 0; i < list.length; i++) {
        mesh.setMatrixAt(i, HIDDEN);
        mesh.setColorAt(i, colors.pending);
      }
      mesh.boundingSphere = sphere;
      mesh.matrixAutoUpdate = false;
      parent.add(mesh);
      return mesh;
    };
    const rings = makeInstanced(kit.ringGeo);
    const gems = makeInstanced(kit.gemGeo);
    const clearances = circleClearances(list, 0.1);
    for (let i = 0; i < list.length; i++) {
      const marker = list[i];
      const limit = clearances[i];
      const ringScale = Math.min(marker.roomScale, limit / (ringRadius + ringTube));
      const reach = marker.inRoom ? roomReach * ringScale : limit;
      marker.rings = rings;
      marker.gems = gems;
      marker.i = i;
      marker.ringScale = ringScale;
      marker.reachSq = reach * reach;
    }
  }

  function addMarkers(entries) {
    ensureKit();
    const added = [];
    const bySpace = new Map();
    for (const entry of entries) {
      const parent = entry.parent || defaultParent;
      const { ev: scene, x, y, z, roof = null, spaceId, inside = false } = entry;
      const context = new THREE.Group();
      context.position.set(x, y, z);
      const inRoom = roof !== null && roof !== undefined;
      const beam = createBeam ? createBeam(colors.beam, roof) : null;
      if (beam) context.add(beam);
      parent.add(context);
      const marker = {
        ev: scene,
        g: context,
        beam,
        label: null,
        labelY: roof == null ? labelUp : Math.min(labelUp, roof * 0.55),
        inRoom,
        roomScale: inRoom ? clamp(roof * 0.2, 0.6, 1.25) / ringRadius : 1,
        ringColor: colors.pending,
        ringIntensity: 1,
        x,
        y,
        z,
        space: spaceId,
        inside: Boolean(inside),
        gemShown: false,
      };
      markers.push(marker);
      added.push(marker);
      const key = spaceId ?? parent;
      let group = bySpace.get(key);
      if (!group) {
        group = { parent, list: [] };
        bySpace.set(key, group);
      }
      group.list.push(marker);
    }
    for (const { parent, list } of bySpace.values()) markerSolids(list, parent);
    return added;
  }

  function refresh({ shown = true, isDone, isEligible, isInReach = () => true }) {
    for (const marker of markers) {
      if (!shown && marker.label) marker.label.visible = false;
      const done = isDone(marker.ev);
      const reachable = isInReach(marker.ev);
      const eligible = isEligible(marker.ev) && reachable;
      marker.rings.visible = marker.gems.visible = shown;
      marker.g.visible = shown && reachable && (done || eligible);
      if (marker.beam) {
        marker.beam.visible = marker.g.visible;
        if (beamMaterial) marker.beam.material = beamMaterial(done ? colors.beamSeen : colors.beam);
      }
      marker.gemShown = eligible;
      const completionScale = done ? seenRingScale : 1;
      const radius = marker.ringScale * completionScale;
      const thickness = (marker.inRoom ? marker.ringScale : 1) * completionScale;
      const ringY = marker.inRoom ? ringTube * thickness + 0.025 : ringUp;
      marker.rings.setMatrixAt(
        marker.i,
        marker.g.visible ? _m.makeScale(radius, thickness, radius).setPosition(marker.x, marker.y + ringY, marker.z) : HIDDEN,
      );
      marker.ringColor = done ? colors.seen : marker.inside ? colors.pendingInside : colors.pending;
      marker.ringIntensity = 1;
      marker.rings.setColorAt(marker.i, marker.ringColor);
      marker.gems.setColorAt(marker.i, marker.inside ? colors.pendingInside : colors.pending);
      marker.rings.instanceMatrix.needsUpdate = marker.rings.instanceColor.needsUpdate = marker.gems.instanceColor.needsUpdate = true;
      if (!eligible) {
        marker.gems.setMatrixAt(marker.i, HIDDEN);
        marker.gems.instanceMatrix.needsUpdate = true;
      }
    }
  }

  function labelBox(marker, proj, up, width, height) {
    _v.set(marker.x, marker.y + up, marker.z).applyMatrix4(camera.matrixWorldInverse);
    const depth = -_v.z;
    if (depth <= camera.near || depth >= camera.far) return false;
    _v.applyMatrix4(camera.projectionMatrix);
    const sx = (_v.x * 0.5 + 0.5) * width;
    const bottom = (0.5 - _v.y * 0.5) * height;
    const tall = clamp((labelWidth * LABEL_ASPECT * proj) / depth, labelMinPx, labelMaxPx);
    const half = (tall * marker.label.userData.bandWidth) / (2 * LABEL_ASPECT);
    const top = bottom - tall;
    if (bottom > height || sx + half < 0 || sx - half > width || top <= hudTopBand() || labelOccluded(sx - half, top, sx + half, bottom))
      return false;
    const worldHeight = (tall * depth) / proj;
    marker.label.scale.set(worldHeight / LABEL_ASPECT, worldHeight, 1);
    marker.label.position.y = up;
    if (!marker.box) marker.box = [0, 0, 0, 0];
    marker.box[0] = sx - half;
    marker.box[1] = top;
    marker.box[2] = sx + half;
    marker.box[3] = bottom;
    return true;
  }

  function placeLabels() {
    for (let i = 1; i < labelled.length; i++) {
      const marker = labelled[i];
      let j = i - 1;
      while (j >= 0 && labelled[j].labelD > marker.labelD) {
        labelled[j + 1] = labelled[j];
        j--;
      }
      labelled[j + 1] = marker;
    }
    for (let i = 0; i < labelled.length; i++) {
      const a = labelled[i].box;
      let clear = true;
      for (let k = 0; k < i && clear; k++) {
        const b = labelled[k].box;
        if (labelled[k].label.visible && a[2] > b[0] && a[0] < b[2] && a[3] > b[1] && a[1] < b[3]) clear = false;
      }
      labelled[i].label.visible = clear;
    }
  }

  function update({ time, spaceId, canTrigger = false, player = null, flying = false, isEligible = () => false, onTrigger = null }) {
    const viewport = getViewport();
    const proj = viewport.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    labelled.length = 0;
    let roomEvent = null;
    let roomDistance = labelRange.far;
    for (let i = 0; i < markers.length; i++) {
      const marker = markers[i];
      if (!marker.g.visible || marker.space !== spaceId) continue;
      const distance = _v.set(marker.x, marker.y + gemUp, marker.z).distanceTo(camera.position);
      if (distance < labelPaint && !marker.label) {
        marker.label = createShaftLabel(labelText(marker.ev), { font: labelFont, labelWidth });
        marker.g.add(marker.label);
        marker.label.visible = false;
        if (warmLabel) warmLabel(marker.label);
      }
      const titleOpacity = distance < labelRange.far ? labelRange.opacity(distance) : 0;
      if (marker.inRoom) {
        const intensity = 1 - 0.72 * titleOpacity;
        if (intensity !== marker.ringIntensity) {
          marker.ringIntensity = intensity;
          marker.rings.setColorAt(marker.i, _ringColor.copy(marker.ringColor).multiplyScalar(intensity));
          marker.rings.instanceColor.needsUpdate = true;
        }
      }
      if (titleOpacity > 0) {
        marker.label.material.opacity = titleOpacity;
        marker.label.visible = false;
        marker.labelD = distance;
        if (
          labelBox(marker, proj, marker.labelY, viewport.width, viewport.height) ||
          labelBox(marker, proj, Math.min(marker.labelY, eyeHeight), viewport.width, viewport.height)
        )
          labelled.push(marker);
        if (marker.inRoom && marker.gemShown && distance < roomDistance) {
          roomEvent = marker;
          roomDistance = distance;
        }
      } else if (marker.label) marker.label.visible = false;
      if (marker.gemShown) {
        const near = sstep(gemNear[0], gemNear[1], Math.hypot(camera.position.x - marker.x, camera.position.z - marker.z));
        _m.makeRotationY(time * 1.4).scale(_v.setScalar(near * marker.roomScale));
        marker.gems.setMatrixAt(marker.i, _m.setPosition(marker.x, marker.y + gemUp + Math.sin(time * 1.8 + i) * 0.25, marker.z));
        marker.gems.instanceMatrix.needsUpdate = true;
      }
      if (canTrigger && player && isEligible(marker.ev)) {
        const dx = player.x - marker.x;
        const dz = player.z - marker.z;
        const reach = Math.min(marker.reachSq, flying ? flyReachSq : walkReachSq);
        const within = dx * dx + dz * dz < reach && Math.abs(player.y - eyeHeight - marker.y) < (flying ? flyHeightRange : walkHeightRange);
        if (!within && dx * dx + dz * dz > reach * rearmFactor) marker.armed = true;
        else if (within && marker.armed) {
          if (onTrigger) onTrigger(marker.ev, marker);
          return { triggered: marker, roomEvent };
        }
      }
    }
    placeLabels();
    return { triggered: null, roomEvent };
  }

  function disarmAll() {
    for (const m of markers) m.armed = false;
  }

  /**
   * Let a space go (a place the viewer has left, built again on return): its markers are forgotten and what is theirs leaves
   * the scene. Each marker's group and beam go (`releaseBeam` is told of the beam, which is the world's), the space's instanced
   * rings and gems give up their instance buffers, and each label its texture and material. The kit's geometry and material stay
   * for the markers left. Markers added for that space again stand as they did the first time.
   *
   * @param {string} spaceId The space released.
   * @returns {number} How many markers went.
   */
  function releaseSpace(spaceId) {
    const solids = new Set();
    let removed = 0;
    for (let i = markers.length - 1; i >= 0; i--) {
      const marker = markers[i];
      if (marker.space !== spaceId) continue;
      marker.g.removeFromParent();
      if (marker.beam && releaseBeam) releaseBeam(marker.beam);
      if (marker.label) {
        marker.label.material.map.dispose();
        marker.label.material.dispose();
      }
      solids.add(marker.rings);
      solids.add(marker.gems);
      markers.splice(i, 1);
      removed++;
    }
    for (const mesh of solids) {
      mesh.removeFromParent();
      mesh.dispose();
    }
    return removed;
  }

  return { markers, addMarkers, refresh, update, disarmAll, releaseSpace };
}
