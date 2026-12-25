import * as THREE from 'three';
import { createShipKit } from 'roamwright/geometry/ships/ship-kit.js';
import { SHIP_PRESETS } from 'roamwright/geometry/ships/ship-presets.js';
import { createShipMeshes } from 'roamwright/rendering/ships/ship-meshes.js';

// A cargo boat near and far, and a galley's oars pulled through a stroke, drawn side on: each covers the middle of the picture,
// the far hull with far fewer triangles, and the oars move between two phases.
export function run(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas });
  const target = new THREE.WebGLRenderTarget(96, 64);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xffffff);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 2));
  const camera = new THREE.OrthographicCamera(-12, 12, 8, -8, 0.1, 200);
  camera.position.set(60, 0.3, 0);
  camera.lookAt(0, 0.3, 0);
  const meshes = createShipMeshes({ kit: createShipKit() });
  const pixel = new Uint8Array(4);
  const draw = group => {
    scene.add(group);
    renderer.info.reset();
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 48, 32, 1, 1, pixel);
    scene.remove(group);
    return { covered: pixel[0] < 250, triangles: renderer.info.render.triangles };
  };
  try {
    renderer.info.autoReset = false;
    const near = draw(meshes.buildShip(SHIP_PRESETS.cog).group),
      far = draw(meshes.buildShip(SHIP_PRESETS.cog, { far: true }).group);
    if (!near.covered || !far.covered) throw Error('the hull did not cover the middle: ' + [near.covered, far.covered]);
    if (!(far.triangles * 3 < near.triangles)) throw Error('the far hull is not light: ' + [far.triangles, near.triangles]);
    const galley = meshes.buildShip(SHIP_PRESETS.galley, { moving: true }),
      oars = meshes.raiseOars(galley.group, SHIP_PRESETS.galley, galley.lines),
      shafts = galley.group.children.find(child => child.isInstancedMesh),
      before = new THREE.Matrix4(),
      after = new THREE.Matrix4();
    oars.pull(0);
    shafts.getMatrixAt(0, before);
    oars.pull(Math.PI);
    shafts.getMatrixAt(0, after);
    if (before.equals(after)) throw Error('the oars did not move through a stroke');
    if (!draw(galley.group).covered) throw Error('the galley did not cover the middle');
    return 'PASS near and far hulls, ' + near.triangles + ' and ' + far.triangles + ' triangles, oars pulled';
  } finally {
    target.dispose();
    renderer.dispose();
  }
}
