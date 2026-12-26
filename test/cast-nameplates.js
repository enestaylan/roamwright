import * as THREE from 'three';
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
import { createCastManager } from 'roamwright/motion/films/cast-manager.js';
import { createCastStage } from 'roamwright/rendering/films/cast-stage.js';
import { createFigureAssembler } from 'roamwright/rendering/people/figure-skeleton.js';
import { createLabelRange } from 'roamwright/rendering/marks/label-range.js';
import { createNameplateGroups } from 'roamwright/rendering/marks/nameplate-groups.js';
import { createNameplates } from 'roamwright/rendering/marks/nameplates.js';

const WIDTH = 420,
  HEIGHT = 280;
const LOOK = { h: 1, w: 1, skin: 0xd0a888, hair: 0x2a2018, hairStyle: 'short', garb: 'tunic', c1: 0xc03030, c2: 0x302010 };

// Verifies that createCastManager + createCastStage raise and display a rigged actor and
// createNameplates + createNameplateGroups draw bright lettering sprites above both the
// actor and a named crowd anchor without WebGL errors.
export async function run(canvas) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, WIDTH / HEIGHT, 0.1, 100);
  camera.layers.enable(1);
  camera.position.set(0, 1.6, 5.2);
  camera.lookAt(0, 1.55, 0);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  const renderer = new THREE.WebGLRenderer({ canvas });
  renderer.setSize(WIDTH, HEIGHT, false);

  const { buildBody } = createFigureBuilder();
  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  const { assembleFigure } = createFigureAssembler({ material: () => material });
  const geo = body => ({ ...body, geo: geometryOf(body.parts) });

  const stage = createCastStage({
    scene,
    buildFigure: (look, seed, near) =>
      assembleFigure(look, 'human', geo(buildBody(look, seed, 1)), near ? geo(buildBody(look, seed, 0)) : null),
    buildNearBody: (look, seed) => geometryOf(buildBody(look, seed, 0).parts),
  });

  let elapsed = 0,
    frame = 1;
  const cast = createCastManager({
    stage,
    camera,
    getElapsed: () => elapsed,
    resolvePlace: () => ({ x: 0, z: 0 }),
    motion: {
      applyActorLinks: () => {},
      clearActorLinks: () => {},
      faceTo: () => {},
      newMove: () => null,
      poseActor: a => {
        a.group.position.set(a.x, a.y, a.z);
      },
      setAfoot: () => {},
      takePose: () => {},
      travel: () => {},
    },
  });

  cast.buildActors({
    warden: { name: 'Warden', sub: 'Gate Captain', look: LOOK, home: { at: 'gate', d: [-0.55, 0] } },
  });
  await cast.prepareCast(['warden']);
  cast.updateActors(0.016);

  const labelRange = createLabelRange(5, 12);
  const groups = createNameplateGroups({ labelRange, getCamera: () => camera, getFrame: () => frame });
  const company = groups.attachGroup({}, { name: 'Harbour Watch', sub: 'Third Company', color: '#88d0ff' });
  const plates = createNameplates({
    camera,
    renderer,
    labelRange,
    actors: cast.actorList,
    groups: groups.groupList,
    getViewportWidth: () => WIDTH,
    getViewportHeight: () => HEIGHT,
    getFrame: () => frame,
    onSpriteCreated: sp => scene.add(sp),
  });

  for (let i = 0; i < 4; i++) {
    frame = i + 1;
    elapsed += 0.1;
    cast.updateActors(0.1);
    groups.considerMember(company.bodyPlate, 0.7, 0, 0, 1.85);
    plates.updatePlates(0.25);
  }

  const target = new THREE.WebGLRenderTarget(WIDTH, HEIGHT);
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  const pixels = new Uint8Array(WIDTH * HEIGHT * 4);
  renderer.readRenderTargetPixels(target, 0, 0, WIDTH, HEIGHT, pixels);

  let figureRed = 0,
    plateCream = 0,
    groupBlue = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i],
      g = pixels[i + 1],
      b = pixels[i + 2];
    if (r > 120 && g < 70 && b < 70) figureRed++;
    if (r > 160 && g > 150 && b > 130) plateCream++;
    if (b > 130 && g > 100 && r < 150) groupBlue++;
  }
  if (figureRed < 80) throw new Error(`Raised actor not drawn: red=${figureRed}`);
  if (plateCream < 25) throw new Error(`Actor nameplate not drawn: cream=${plateCream}`);
  if (groupBlue < 15) throw new Error(`Group nameplate subtitle not drawn: blue=${groupBlue}`);
  return `PASS actor ${figureRed} px, title ${plateCream} px, group ${groupBlue} px`;
}
