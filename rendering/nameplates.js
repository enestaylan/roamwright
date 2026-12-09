/**
 * Distance-faded, collision-free floating nameplates for cast actors and named crowd groups:
 * wraps long subtitles onto two lines, renders crisp canvas textures at a paced per-frame
 * budget, defers `renderer.initTexture` uploads by one frame to avoid GPU stalls, avoids HUD
 * regions and neighbouring labels (with shoulder fallback), and smoothly fades opacity.
 * @module
 */
import * as THREE from 'three';
import { clamp, sstep } from '../math/scalar.js';
import { createLabelLayout } from './label-layout.js';

/** Default title and subtitle canvas font strings. */
export const DEFAULT_PLATE_FONTS = Object.freeze({
  name: '600 44px "Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif',
  sub: '500 36px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif',
});

/** Default radial backdrop gradient stops behind plate lettering. */
export const DEFAULT_PLATE_BACKDROP = Object.freeze([
  [0, 'rgba(4,9,11,.78)'],
  [0.55, 'rgba(4,9,11,.44)'],
  [1, 'rgba(4,9,11,0)'],
]);

const DEFAULT_PLATES_PER_FRAME = 2;
const DEFAULT_PLATE_SCREEN = 0.031; // plate height as a fraction of viewport height
const DEFAULT_PLATE_MIN_PX = 36; // minimum plate height in CSS pixels for phone legibility
const DEFAULT_FIGURE_TO_PLATE = Object.freeze([0.9, 1.6]); // figure-height / plate-height fade range
const PLATE_CANVAS_WIDTH = 512;
const PLATE_CANVAS_WIDE = 4; // canvas width in plate-height units
const LETTER_MARGIN = 0.3; // horizontal padding around measured lettering, in plate heights
const TEXT_MOST = 3.9; // estimated text width in plate heights before canvas measurement
const DEFAULT_HEAD_CLEARANCE = 0.35, // metres above actor/group top at standing reading distance
  MIN_HEAD_CLEARANCE = 0.005, // metres above a posed head up close (canvas already carries ~20-26% bottom margin)
  HEAD_CLEARANCE_START = 1.2, // distance (metres) below which overhead clearance stays at MIN_HEAD_CLEARANCE
  HEAD_CLEARANCE_PER_M = 0.035, // overhead clearance ramp per metre past HEAD_CLEARANCE_START, capped at headClearance
  DEFAULT_SHOULDER_RATIO = 0.76, // fraction of actor height for side-of-shoulder fallback: 1.37 m up a figure of full size
  HEAD_CENTRE_LOCAL = 0.14, // head centre above the neck bone in figure units (NECK 1.53 -> 1.67)
  HEAD_RADIUS = 0.13, // crown above the head centre in figure units (1.67 + 0.13 = 1.80)
  FIGURE_BOX_DROP = 0.42, // metres from crown to upper shoulders for neighbour-overlap rejection
  FIGURE_BOX_HALF_W = 0.28, // half-width (metres at w=1) of an actor's upper-body exclusion box
  FIGURE_BOX_RANGE_MIN = 24, // minimum distance (metres) within which visible actors still register occlusion boxes
  FIGURE_BOX_RANGE_MUL = 2.5; // multiplier on an actor's nameplate range for occlusion-box registration
const _v = new THREE.Vector3(), // module scratch for synchronous screen projection
  _anchor = new THREE.Vector3(), // module scratch for posed head/shoulder world anchors
  _headWorld = new THREE.Vector3(), // module scratch for non-human rigged head bones
  creatureHeadBones = new WeakMap(); // SkinnedMesh -> cached head Bone | null (zero per-frame lookup)

function creatureHeadBone(actor) {
  const mesh = actor.hi;
  if (!mesh || !mesh.skeleton || !Array.isArray(mesh.skeleton.bones)) return null;
  if (creatureHeadBones.has(mesh)) return creatureHeadBones.get(mesh);
  let found = null;
  const bones = mesh.skeleton.bones;
  for (let i = 0; i < bones.length; i++) {
    if (bones[i] && bones[i].name === 'head') {
      found = bones[i];
      break;
    }
  }
  creatureHeadBones.set(mesh, found);
  return found;
}

/**
 * Computes the world-space anchor for an actor's or group's nameplate.
 * For rigged human figures carrying a `head` bone (`Object3D`), transforms the head centre into
 * world space so standing, seated, kneeling, mounted, carried, and lying postures all anchor on
 * the posed head rather than standing height over the actor's origin. Falls back to standing
 * `(x, y + height, z)` for stand-ins, non-human creatures, test stubs, and crowd groups.
 *
 * @param {object} actor - Cast actor or shared group anchor record.
 * @param {boolean} [beside=false] - When true, returns the side-of-shoulder fallback height.
 * @param {THREE.Vector3} [out=_anchor] - Destination vector overwritten in place (zero allocation).
 * @param {object} [options]
 * @param {number} [options.headClearance=DEFAULT_HEAD_CLEARANCE] - Vertical offset above the crown (metres).
 * @param {number} [options.shoulderRatio=DEFAULT_SHOULDER_RATIO] - Standing shoulder height as a fraction of `actor.height`.
 * @param {boolean} [options.refreshMatrix=true] - Whether to update `actor.head`'s world matrix chain before reading it.
 * @returns {THREE.Vector3} `out` containing the world anchor.
 */
export function actorPlateAnchor(
  actor,
  beside = false,
  out = _anchor,
  { headClearance = DEFAULT_HEAD_CLEARANCE, shoulderRatio = DEFAULT_SHOULDER_RATIO, refreshMatrix = true } = {},
) {
  if (actor.head && typeof actor.head.updateWorldMatrix === 'function' && (!actor.kind || actor.kind === 'human')) {
    if (refreshMatrix) actor.head.updateWorldMatrix(true, false);
    const scaleY = actor.group?.scale?.y || 1;
    out.set(0, HEAD_CENTRE_LOCAL, 0).applyMatrix4(actor.head.matrixWorld);
    const crownY = out.y + HEAD_RADIUS * scaleY;
    if (!beside) out.y = crownY + headClearance;
    else {
      // Keep a posed fallback label beside the head/upper shoulders so it stays clear of chair backs and tabletops.
      const drop = Math.min((1 - shoulderRatio) * actor.height, 0.18 * actor.height);
      out.y = Math.max(Math.min(actor.y, out.y) + HEAD_RADIUS * scaleY, crownY - drop);
    }
    return out;
  }
  return out.set(actor.x, beside ? actor.y + actor.height * shoulderRatio : actor.y + actor.height + headClearance, actor.z);
}

/**
 * Splits a long subtitle onto two balanced lines at the space closest to its midpoint,
 * stripping a trailing or leading separator token (`'·'` by default) at the break point.
 *
 * @param {string} subtitle - Subtitle string.
 * @param {(text: string) => number} measureWidth - Returns pixel width of a line in the subtitle font.
 * @param {number} [maxWidth=480] - Maximum single-line width (canvas pixels) before wrapping.
 * @param {string} [separator='·'] - Inline separator stripped at line breaks when present.
 * @returns {[string, string]} Primary line and optional second line (`''` when unwrapped).
 */
export function wrapSubtitle(subtitle, measureWidth, maxWidth = 480, separator = '·') {
  let l1 = subtitle,
    l2 = '';
  if (measureWidth(subtitle) > maxWidth) {
    let best = -1,
      bestWidth = 1e9;
    for (let i = subtitle.indexOf(' '); i > 0; i = subtitle.indexOf(' ', i + 1)) {
      const w = Math.max(measureWidth(subtitle.slice(0, i)), measureWidth(subtitle.slice(i + 1)));
      if (w < bestWidth) {
        bestWidth = w;
        best = i;
      }
    }
    if (best > 0) {
      l1 = subtitle.slice(0, best);
      l2 = subtitle.slice(best + 1);
      if (separator) {
        const trail = ' ' + separator;
        const lead = separator + ' ';
        if (l1.endsWith(trail)) l1 = l1.slice(0, -trail.length);
        if (l2.startsWith(lead)) l2 = l2.slice(lead.length);
      }
    }
  }
  return [l1, l2];
}

/**
 * Renders a two-tier nameplate (title and one- or two-line subtitle over a soft radial
 * backdrop) onto a canvas and reports its aspect ratio and measured lettering width.
 *
 * @param {string} name - Primary title text.
 * @param {string} subtitle - Secondary descriptor text.
 * @param {string} subColor - CSS colour string for the subtitle line(s).
 * @param {object} [options]
 * @param {{ name: string, sub: string }} [options.fonts=DEFAULT_PLATE_FONTS] - Canvas font strings.
 * @param {string} [options.nameColor='#f3ecd9'] - CSS colour string for the title text.
 * @param {ReadonlyArray<[number, string]>} [options.backdropStops=DEFAULT_PLATE_BACKDROP] - Radial gradient colour stops.
 * @param {string} [options.shadowColor='rgba(0,0,0,.95)'] - Text drop shadow colour.
 * @param {number} [options.shadowBlur=7] - Text drop shadow blur radius (canvas pixels).
 * @param {string} [options.separator='·'] - Separator stripped at wrap boundaries.
 * @param {() => HTMLCanvasElement} [options.createCanvas] - Canvas factory (defaults to `document.createElement('canvas')`).
 * @returns {{ canvas: HTMLCanvasElement, plateH: number, plateWide: number }}
 */
export function renderNameplateCanvas(
  name,
  subtitle,
  subColor,
  {
    fonts = DEFAULT_PLATE_FONTS,
    nameColor = '#f3ecd9',
    backdropStops = DEFAULT_PLATE_BACKDROP,
    shadowColor = 'rgba(0,0,0,.95)',
    shadowBlur = 7,
    separator = '·',
    createCanvas = () => document.createElement('canvas'),
  } = {},
) {
  const canvas = createCanvas(),
    g = canvas.getContext('2d');
  g.font = fonts.sub;
  const [l1, l2] = wrapSubtitle(subtitle, text => g.measureText(text).width, 480, separator);
  const heightPx = l2 ? 164 : 128;
  canvas.width = PLATE_CANVAS_WIDTH;
  canvas.height = heightPx;
  const grd = g.createRadialGradient(256, heightPx / 2, 8, 256, heightPx / 2, 250);
  for (let i = 0; i < backdropStops.length; i++) grd.addColorStop(backdropStops[i][0], backdropStops[i][1]);
  g.save();
  g.translate(0, heightPx / 2);
  g.scale(1, heightPx / PLATE_CANVAS_WIDTH);
  g.translate(0, -heightPx / 2);
  g.fillStyle = grd;
  g.fillRect(0, heightPx / 2 - 256, PLATE_CANVAS_WIDTH, PLATE_CANVAS_WIDTH);
  g.restore();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = shadowColor;
  g.shadowBlur = shadowBlur;
  let widest = 0;
  const fit = (text, font, y, color, max) => {
    g.font = font;
    const w = g.measureText(text).width;
    widest = Math.max(widest, Math.min(w, max));
    g.save();
    g.translate(256, y);
    if (w > max) g.scale(max / w, 1);
    g.fillStyle = color;
    g.fillText(text, 0, 0);
    g.fillText(text, 0, 0);
    g.restore();
  };
  fit(name, fonts.name, 42, nameColor, 490);
  fit(l1, fonts.sub, 95, subColor, 496);
  if (l2) fit(l2, fonts.sub, 131, subColor, 496);
  return {
    canvas,
    plateH: heightPx / 128,
    plateWide: (widest / canvas.width) * PLATE_CANVAS_WIDE,
  };
}

/**
 * Creates a zero-allocation per-frame nameplate controller managing sprite creation,
 * deferred GPU texture initialization, screen-space deconfliction, and smooth opacity fading
 * for cast actors and shared group anchors.
 *
 * @param {object} config
 * @param {THREE.PerspectiveCamera} config.camera - Active camera.
 * @param {{ initTexture: (texture: THREE.Texture) => void }} config.renderer - Renderer used to upload canvas textures on the following frame.
 * @param {{ far: number, opacity: (distance: number, limit?: number) => number }} config.labelRange - Label distance fade curve (`createLabelRange`).
 * @param {object[]} config.actors - Dense cast actor array.
 * @param {object[]} [config.groups=[]] - Dense group nameplate anchor array (`createNameplateGroups().groupList`).
 * @param {() => number} config.getViewportWidth - Returns viewport width in CSS pixels.
 * @param {() => number} config.getViewportHeight - Returns viewport height in CSS pixels.
 * @param {() => number} config.getFrame - Returns current frame counter.
 * @param {() => boolean} [config.isActive] - Returns true when nameplates should be shown (e.g. not on title screen).
 * @param {(left: number, top: number, right: number, bottom: number) => boolean} [config.blocked] - Returns true when a screen box overlaps HUD controls.
 * @param {(sprite: THREE.Sprite) => void} [config.onSpriteCreated] - Called once per newly created nameplate sprite (e.g. to place it in a full-res overlay pass).
 * @param {(actor: object) => any} [config.getActorKey] - Deduplication key for actors sharing a name.
 * @param {(actor: object) => [string, string, string]} [config.getActorPlate] - Returns `[name, subtitle, subColor]` when creating an actor's plate canvas.
 * @param {(actor: object) => boolean} [config.isActorEligible] - Returns true when an actor may carry a plate this frame.
 * @param {(group: object) => any} [config.getGroupKey] - Deduplication key for shared group anchors.
 * @param {(group: object) => [string, string, string]} [config.getGroupPlate] - Returns `[name, subtitle, subColor]` when creating a group's plate canvas.
 * @param {(group: object) => number} [config.getGroupScale] - Scale multiplier for a group's plate height.
 * @param {{ name: string, sub: string }} [config.fonts=DEFAULT_PLATE_FONTS] - Canvas font strings.
 * @param {string} [config.nameColor='#f3ecd9'] - Title CSS colour.
 * @param {ReadonlyArray<[number, string]>} [config.backdropStops=DEFAULT_PLATE_BACKDROP] - Backdrop gradient stops.
 * @param {string} [config.separator='·'] - Subtitle wrap separator.
 * @param {number} [config.platesPerFrame=2] - Maximum new plate canvases rendered in one frame.
 * @param {number} [config.capacity=64] - Maximum simultaneous placed plates in layout.
 * @param {number} [config.margin=6] - Viewport edge margin (CSS pixels).
 * @param {number} [config.screenShare=0.031] - Plate height as a fraction of viewport height.
 * @param {number} [config.minPx=36] - Minimum plate height (CSS pixels).
 * @param {readonly [number, number]} [config.figureToPlate=[0.9, 1.6]] - Figure-to-plate height ratio fade band.
 * @param {number} [config.headClearance=0.35] - Vertical offset above head (metres).
 * @param {number} [config.shoulderRatio=0.76] - Vertical fraction of actor height for side-shoulder fallback.
 * @param {number} [config.renderOrder=20] - Sprite `renderOrder`.
 * @param {number} [config.anisotropy=4] - Canvas texture anisotropy.
 * @param {number} [config.fadeRate=8] - Opacity ease rate (1/s).
 * @param {() => HTMLCanvasElement} [config.createCanvas] - Optional canvas factory for headless tests.
 * @returns {{ onPlates: (left: number, top: number, right: number, bottom: number) => boolean, updatePlates: (dt: number) => void }}
 */
export function createNameplates({
  camera,
  renderer,
  labelRange,
  actors,
  groups = [],
  getViewportWidth,
  getViewportHeight,
  getFrame,
  isActive = () => true,
  blocked = () => false,
  onSpriteCreated = null,
  getActorKey = a => a.def.name,
  getActorPlate = a => [a.def.name, a.def.sub || '', '#d8c8a8'],
  isActorEligible = a => a.group.visible && a.pose !== 'dead',
  getGroupKey = b => b.bodyDef,
  getGroupPlate = b => [b.bodyDef.name, b.bodyDef.sub, b.bodyDef.color],
  getGroupScale = b => b.bodyDef.plateScale ?? 1,
  fonts = DEFAULT_PLATE_FONTS,
  nameColor = '#f3ecd9',
  backdropStops = DEFAULT_PLATE_BACKDROP,
  separator = '·',
  platesPerFrame = DEFAULT_PLATES_PER_FRAME,
  capacity = 64,
  margin = 6,
  screenShare = DEFAULT_PLATE_SCREEN,
  minPx = DEFAULT_PLATE_MIN_PX,
  figureToPlate = DEFAULT_FIGURE_TO_PLATE,
  headClearance = DEFAULT_HEAD_CLEARANCE,
  shoulderRatio = DEFAULT_SHOULDER_RATIO,
  renderOrder = 20,
  anisotropy = 4,
  fadeRate = 8,
  createCanvas = () => document.createElement('canvas'),
}) {
  const drawnLast = [],
    placements = createLabelLayout({ capacity, margin, blocked }),
    plateOrder = [],
    named = new Set(),
    figureBoxes = new Float64Array(capacity * 4),
    figureActors = [],
    view = { on: false, H: 0, W: 0, proj: 0, platePx: 0 },
    canvasStyle = { fonts, nameColor, backdropStops, separator, createCanvas };
  let figureCount = 0;

  const hasPosedHead = a => !!(a.head && typeof a.head.updateWorldMatrix === 'function' && (!a.kind || a.kind === 'human'));
  const anchorOpts = { headClearance: 0, shoulderRatio, refreshMatrix: false };

  function resolveAnchor(a, beside, refresh, out) {
    if (!hasPosedHead(a)) return out.set(a.x, beside ? a.y + a.height * shoulderRatio : a.y + a.height + headClearance, a.z);
    anchorOpts.headClearance = 0;
    anchorOpts.refreshMatrix = refresh;
    actorPlateAnchor(a, beside, out, anchorOpts);
    if (!beside) {
      out.y += clamp((camera.position.distanceTo(out) - HEAD_CLEARANCE_START) * HEAD_CLEARANCE_PER_M, MIN_HEAD_CLEARANCE, headClearance);
    }
    return out;
  }

  function recordFigureBox(a, refresh = false) {
    if (figureCount >= capacity) return;
    if (a.kind && a.kind !== 'human') {
      const h = a.height || 1.8;
      const headBone = creatureHeadBone(a);
      if (headBone && typeof headBone.updateWorldMatrix === 'function') {
        if (refresh) headBone.updateWorldMatrix(true, false);
        _headWorld.setFromMatrixPosition(headBone.matrixWorld);
        _anchor.copy(_headWorld);
        _anchor.y += h * 0.18;
      } else {
        _anchor.set(a.x, a.y + h, a.z);
      }
      const deep = -_v.copy(_anchor).applyMatrix4(camera.matrixWorldInverse).z;
      if (!(deep > 0.05)) return;
      _v.copy(_anchor).project(camera);
      if (!(_v.z > -1 && _v.z < 1 && _v.x > -1.3 && _v.x < 1.3 && _v.y > -1.3 && _v.y < 1.3)) return;
      const cx = (_v.x * 0.5 + 0.5) * view.W,
        topY = (-_v.y * 0.5 + 0.5) * view.H,
        hw = Math.max(14, (Math.max(FIGURE_BOX_HALF_W, h * 0.36) * view.proj) / deep);
      _anchor.y = headBone ? Math.min(_headWorld.y - h * 0.45, a.y + h * 0.35) : a.y + h * 0.35;
      _v.copy(_anchor).project(camera);
      const botY = (-_v.y * 0.5 + 0.5) * view.H,
        k = figureCount * 4;
      figureBoxes[k] = cx - hw;
      figureBoxes[k + 1] = Math.min(topY, botY) - 10;
      figureBoxes[k + 2] = cx + hw;
      figureBoxes[k + 3] = Math.max(topY, botY);
      figureActors[figureCount++] = a;
      return;
    }
    anchorOpts.headClearance = 0;
    anchorOpts.refreshMatrix = refresh;
    actorPlateAnchor(a, false, _anchor, anchorOpts);
    const deep = -_v.copy(_anchor).applyMatrix4(camera.matrixWorldInverse).z;
    if (!(deep > 0.05)) return;
    _v.copy(_anchor).project(camera);
    if (!(_v.z > -1 && _v.z < 1 && _v.x > -1.2 && _v.x < 1.2 && _v.y > -1.2 && _v.y < 1.2)) return;
    const cx = (_v.x * 0.5 + 0.5) * view.W,
      topY = (-_v.y * 0.5 + 0.5) * view.H,
      scaleY = a.group?.scale?.y || a.height / 1.8 || 1,
      hw = Math.max(10, (FIGURE_BOX_HALF_W * (a.def?.look?.w || 1) * scaleY * view.proj) / deep);
    _anchor.y -= FIGURE_BOX_DROP * scaleY;
    _v.copy(_anchor).project(camera);
    const botY = (-_v.y * 0.5 + 0.5) * view.H,
      k = figureCount * 4;
    figureBoxes[k] = cx - hw;
    figureBoxes[k + 1] = Math.min(topY, botY) - 10;
    figureBoxes[k + 2] = cx + hw;
    figureBoxes[k + 3] = Math.max(topY, botY);
    figureActors[figureCount++] = a;
  }

  function overlapsOtherFigure(self, left, top, right, bottom) {
    for (let i = 0; i < figureCount; i++) {
      if (figureActors[i] === self) continue;
      const k = i * 4;
      if (right > figureBoxes[k] && left < figureBoxes[k + 2] && bottom > figureBoxes[k + 1] && top < figureBoxes[k + 3]) return true;
    }
    return false;
  }

  function makePlate(a, name, sub, color) {
    const { canvas, plateH, plateWide } = renderNameplateCanvas(name, sub, color, canvasStyle);
    a.plateH = plateH;
    a.plateWide = plateWide;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = anisotropy;
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: true, fog: false, opacity: 0 }),
    );
    sp.renderOrder = renderOrder;
    sp.visible = false;
    if (onSpriteCreated) onSpriteCreated(sp);
    a.plate = sp;
    drawnLast.push(a);
  }

  function toCard() {
    for (let i = 0; i < drawnLast.length; i++) {
      const a = drawnLast[i];
      renderer.initTexture(a.plate.material.map);
      a.plateOnCard = true;
    }
    drawnLast.length = 0;
  }

  function onScreen(a, pos) {
    a.deep = Math.max(-_v.copy(pos).applyMatrix4(camera.matrixWorldInverse).z, 0.01);
    _v.copy(pos).project(camera);
    if (!(_v.z > -1 && _v.z < 1 && _v.x > -1.15 && _v.x < 1.15 && _v.y > -1.1 && _v.y < 1.2)) return false;
    a.sx = (_v.x * 0.5 + 0.5) * view.W;
    a.sy = (-_v.y * 0.5 + 0.5) * view.H;
    return true;
  }

  function wantActors() {
    const { platePx, proj } = view;
    figureCount = 0;
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      let want = 0;
      if (view.on && isActorEligible(a)) {
        if (
          a.dist < a.range &&
          (onScreen(a, resolveAnchor(a, false, true, _anchor)) || onScreen(a, resolveAnchor(a, true, false, _anchor)))
        ) {
          recordFigureBox(a, false);
          const figurePx = (a.height / a.dist) * proj;
          a.ph = clamp((a.deep * platePx) / proj, 0.02, 3.6);
          want = labelRange.opacity(a.dist, a.range) * sstep(figureToPlate[0], figureToPlate[1], figurePx / platePx);
          if (want > 0.01) plateOrder.push(a);
        } else if (a.dist < Math.max(a.range * FIGURE_BOX_RANGE_MUL, FIGURE_BOX_RANGE_MIN)) {
          recordFigureBox(a, true);
        }
      }
      a.want = want;
    }
  }

  function wantGroups() {
    const frame = getFrame();
    for (let i = 0; i < groups.length; i++) {
      const b = groups[i];
      b.dist = b.selection.distance(frame);
      b.want = 0;
      if (!view.on || b.dist >= b.range || !onScreen(b, resolveAnchor(b, false, false, _anchor))) continue;
      b.ph = ((b.deep * view.platePx) / view.proj) * getGroupScale(b);
      b.want = labelRange.opacity(b.dist);
      if (b.want > 0.01) plateOrder.push(b);
    }
  }

  function placePlate(a, isGroup) {
    const hpx = (a.ph / a.deep) * view.proj,
      tall = hpx * (a.plateH || 1),
      width = hpx * ((a.plateWide ?? TEXT_MOST) + LETTER_MARGIN);
    let dx = 0,
      beside = false,
      bottom = NaN;
    const overheadOn = onScreen(a, resolveAnchor(a, false, false, _anchor));
    const figureHit = !isGroup && overheadOn && overlapsOtherFigure(a, a.sx - width / 2, a.sy - tall, a.sx + width / 2, a.sy);
    if (overheadOn && !figureHit) bottom = placements.place(a.sx, a.sy, width, tall, tall * 2.5, hpx * 0.08);
    if (!Number.isFinite(bottom)) {
      // Never step a colliding label sideways onto a neighbour: when two labels collide and cannot stack cleanly over their own
      // heads, fade/drop the farther one. Only fall back beside the shoulders when overhead was blocked by HUD, edge, or another
      // figure's head/body, and never over another visible figure.
      const labelHit = overheadOn && !figureHit && placements.overlaps(a.sx - width / 2, a.sy - tall, a.sx + width / 2, a.sy);
      if (isGroup || labelHit || !onScreen(a, resolveAnchor(a, true, false, _anchor))) return false;
      beside = true;
      const clearance = Math.max(8, (a.height * 0.18 * view.proj) / a.deep),
        foot = a.sy + tall / 2;
      for (let side = 1; side >= -1; side -= 2) {
        dx = side * (width / 2 + clearance);
        if (!overlapsOtherFigure(a, a.sx + dx - width / 2, foot - tall, a.sx + dx + width / 2, foot)) {
          bottom = placements.place(a.sx + dx, foot, width, tall);
          if (Number.isFinite(bottom)) break;
        }
      }
      if (!Number.isFinite(bottom)) return false;
    }
    a.plateBeside = beside;
    a.ph = (hpx * a.deep) / view.proj;
    if (a.plate) a.plate.center.set(0.5 - dx / (hpx * PLATE_CANVAS_WIDE), (bottom - a.sy) / tall);
    return true;
  }

  function showPlate(a, k) {
    if (!a.plate) return;
    a.plateA = a.dist >= a.range ? 0 : a.plateA + ((a.want || 0) - a.plateA) * k;
    if (a.plateA < 0.015) {
      if (a.plate.visible) a.plate.visible = false;
      return;
    }
    const sp = a.plate,
      hk = a.plateH || 1;
    sp.visible = true;
    sp.material.opacity = a.plateA;
    sp.position.copy(resolveAnchor(a, a.plateBeside, !(a.want > 0.01), _anchor));
    sp.scale.set(a.ph * PLATE_CANVAS_WIDE, a.ph * hk, 1);
  }

  function updatePlates(dt) {
    const H = getViewportHeight();
    view.on = isActive();
    view.H = H;
    view.W = getViewportWidth();
    view.proj = H / (2 * Math.tan((camera.fov * Math.PI) / 360));
    view.platePx = Math.max(screenShare * H, minPx);
    placements.reset(view.W, H);
    toCard();
    plateOrder.length = 0;
    wantActors();
    wantGroups();
    for (let i = 1; i < plateOrder.length; i++) {
      const a = plateOrder[i];
      let j = i - 1;
      while (j >= 0 && plateOrder[j].dist > a.dist) {
        plateOrder[j + 1] = plateOrder[j];
        j--;
      }
      plateOrder[j + 1] = a;
    }
    let made = 0;
    named.clear();
    for (let i = 0; i < plateOrder.length; i++) {
      const a = plateOrder[i],
        isGroup = !!a.bodyDef,
        key = isGroup ? getGroupKey(a) : getActorKey(a);
      if (named.has(key)) {
        a.want = 0;
        continue;
      }
      if (!a.plate && made < platesPerFrame) {
        const [name, sub, color] = isGroup ? getGroupPlate(a) : getActorPlate(a);
        makePlate(a, name, sub, color);
        made++;
      }
      if (placePlate(a, isGroup)) {
        named.add(key);
        if (!a.plateOnCard) a.want = 0;
      } else a.want = 0;
    }
    const k = Math.min(1, dt * fadeRate);
    for (let i = 0; i < actors.length; i++) showPlate(actors[i], k);
    for (let i = 0; i < groups.length; i++) showPlate(groups[i], k);
  }

  return { onPlates: placements.overlaps, updatePlates };
}
