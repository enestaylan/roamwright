import * as THREE from 'three';
import { GB } from '../geometry/builder.js';
import {
  CORVID_LOOK,
  CORVID_NECK,
  CORVID_SHOULDER,
  CORVID_SIT,
  CORVID_TALL,
  corvidBody,
  corvidHead,
  corvidPalette,
} from '../geometry/flier-corvid-body.js';
import { foldedCorvidWing, spreadCorvidWing } from '../geometry/flier-corvid-wings.js';

// ════════════════════════════════════════════════════════════════════════
//  A large corvid as a figure of its own (a raven that hops, looks about and takes wing): the body in one mesh, the head and the
//  two wings on pivots of their own, which `corvidPose` moves. Each wing pivot holds the wing folded and the wing spread, one of
//  them shown at a time.
// ════════════════════════════════════════════════════════════════════════

// A mesh of what one builder drew, in the material given, its surfaces tagged (glossy plumage, horn, the eyes).
function meshOf(build, mat) {
  const b = new GB();
  b.tg = [];
  build(b);
  const m = new THREE.Mesh(b.build(true), mat);
  m.castShadow = true;
  return m;
}

/**
 * A corvid figure, nose to +z, its feet at the origin.
 *
 * @param {object} options
 * @param {typeof CORVID_LOOK} [options.look=CORVID_LOOK]
 * @param {THREE.Material} options.material A figure material that reads the vertices' colours and surface tags (no bones).
 * @returns {{ group: THREE.Group, armL: THREE.Group, armR: THREE.Group, head: THREE.Group, height: number }} `armL` and `armR`
 *   are the wings' pivots (each [folded, spread]), `head` the head's, and `height` the bird's in metres.
 */
export function createCorvidFigure({ look = CORVID_LOOK, material: mat }) {
  const { coat, horn, tip } = corvidPalette(look),
    g = new THREE.Group(),
    neck = new THREE.Group(),
    wings = [];
  g.add(meshOf(b => corvidBody(b, coat, horn, tip, null, true), mat));
  neck.position.set(CORVID_NECK[0], CORVID_NECK[1], CORVID_NECK[2]);
  neck.rotation.order = 'YXZ';
  neck.add(meshOf(b => corvidHead(b, coat, horn, tip), mat));
  g.add(neck);
  const toShoulder = new THREE.Matrix4();
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(),
      folded = meshOf(b => {
        b.M = toShoulder.makeTranslation(-s * CORVID_SHOULDER[0], -CORVID_SHOULDER[1] - CORVID_SIT, -CORVID_SHOULDER[2]);
        foldedCorvidWing(b, s, coat, tip);
        b.M = null;
      }, mat),
      spread = meshOf(b => spreadCorvidWing(b, s, coat, tip), mat);
    spread.visible = false;
    pivot.position.set(s * CORVID_SHOULDER[0], CORVID_SHOULDER[1], CORVID_SHOULDER[2]);
    pivot.add(folded, spread);
    g.add(pivot);
    wings.push(pivot);
  }
  g.scale.setScalar(look.height || 1);
  return { group: g, armL: wings[0], armR: wings[1], head: neck, height: CORVID_TALL * (look.height || 1) };
}
