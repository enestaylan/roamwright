import * as THREE from 'three';
import {
  createAtlasRelief,
  createHudRoom,
  createMapLabelSet,
  createMapPanel,
  createMapState,
  createPlaceNames,
  createPortraitStudio,
  createRenderContext,
  createSceneFlash,
  createTitleBackdrop,
  drawMapCompass,
  drawMapGlyph,
  drawMapScaleBar,
  frameMapSheet,
  paintMapPick,
  paintLandSheet,
  paintMapVisitor,
  paintTerrainSheet,
  pickScreenActor,
  pickScreenTag,
} from 'roamwright';

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

export async function run(webglCanvas, mapCanvas) {
  // 1. Canvas 2D map kit: atlas relief, terrain sheet, glyphs, labels, signs, scale bar, compass.
  const relief = createAtlasRelief({
    sheetWidth: 600,
    sheetHeight: 400,
    seed: 19,
    lands: [
      {
        poly: [
          [120, 90],
          [480, 90],
          [500, 310],
          [110, 320],
        ],
      },
    ],
    relief: [
      {
        k: 'range',
        pts: [
          [180, 160],
          [380, 210],
        ],
        w: 18,
      },
      { k: 'forest', at: [260, 240], r: [45, 35] },
      { k: 'desert', at: [390, 150], r: [40, 28] },
    ],
    routes: [
      {
        pts: [
          [40, 200],
          [90, 250],
          [140, 240],
        ],
      },
    ],
  });
  const view = {};
  frameMapSheet(view, {
    cx: 300,
    cz: 200,
    zoom: 1,
    originX: 0,
    originZ: 0,
    sheetWidth: 600,
    sheetHeight: 400,
    canvasWidth: mapCanvas.width,
    canvasHeight: mapCanvas.height,
    dpr: 1,
    whole: true,
  });
  const ctx = mapCanvas.getContext('2d');
  ctx.drawImage(relief.getCanvas(view), 0, 0);
  drawMapGlyph(ctx, 'cities', 240, 160, 1.2);
  drawMapGlyph(ctx, 'enter', 180, 190, 1.1);
  const labels = createMapLabelSet(ctx, mapCanvas.width, mapCanvas.height, 1);
  assert(labels.beside('Northport', 240, 160, 14, { must: true }) !== null, 'label must be placed');
  labels.flush();
  paintMapVisitor(ctx, 200, 170, 1, 0.3, { now: 1.0 });
  paintMapPick(ctx, 240, 160, 1, 'Northport', { now: 1.0 });
  drawMapScaleBar(ctx, { w: mapCanvas.width, h: mapCanvas.height, k: 0.4, u: 1 });
  drawMapCompass(ctx, mapCanvas.width - 30, mapCanvas.height - 30, 1);
  const mapPixels = ctx.getImageData(0, 0, mapCanvas.width, mapCanvas.height).data;
  let nonZero = 0;
  for (let i = 0; i < mapPixels.length; i += 4) if (mapPixels[i] + mapPixels[i + 1] + mapPixels[i + 2] > 20) nonZero++;
  assert(nonZero > 40000, 'map canvas should have substantial rendered pixels');

  const sheet = paintTerrainSheet(
    {
      stride: 16,
      colors: new Uint8Array(16 * 16 * 3).fill(150),
      normal: (_, out) => {
        out[0] = 0;
        out[1] = 1;
        out[2] = 0;
        return out;
      },
      depth: k => (k < 32 ? 2 : -4),
    },
    true,
  );
  assert(sheet.width === 16 && sheet.height === 16, 'terrain sheet dimensions');

  // 1b. The map panel on real canvases: the land's sheet painted, a place picked by a tap, then the mini-map while shut.
  const land = {
    id: 'isle',
    x0: -500,
    z0: -500,
    size: 1000,
    base: sheet,
    rivers: [],
    roads: [],
    locations: [{ kind: 'city', name: 'Northport', x: 0, z: 0 }],
  };
  const panelCanvas = document.createElement('canvas'),
    miniCanvas = document.createElement('canvas');
  panelCanvas.width = panelCanvas.height = 300;
  miniCanvas.style.cssText = 'width:118px;height:118px;display:block';
  document.body.appendChild(miniCanvas);
  const layers = { terrain: true, cities: true, player: true };
  const paintRegion = (g, v) => paintLandSheet(g, v, { layers, hits: panel.state.hits, visitor: { x: 40, z: 40, yaw: 0 } });
  let open = true;
  const panel = createMapPanel({ state: createMapState({ view: 'region', land }) });
  panel.attach(
    { canvas: panelCanvas, mini: miniCanvas },
    {
      isOpen: () => open,
      measure: () => ({ w: 300, h: 300, dpr: 1 }),
      paintRegion,
      hereLand: () => land,
      visitor: () => ({ x: 40, z: 40, yaw: 0 }),
      selectionOf: hit => ({ name: hit.loc.name, kind: 'City' }),
    },
  );
  panel.fit();
  panel.update(0.016);
  const city = panel.state.hits.find(h => h.loc);
  assert(city, 'the land sheet should leave a hit for its city');
  panel.tap(city.x, city.y);
  assert(panel.state.sel?.name === 'Northport', 'a tap on the city should pick it');
  panel.tap(5, 5);
  assert(panel.state.sel === null, 'a tap on bare ground, with no spot to offer, picks nothing');
  open = false;
  panel.update(1);
  const miniData = miniCanvas.getContext('2d').getImageData(0, 0, miniCanvas.width, miniCanvas.height).data;
  // The land's own sheet is counted where the pixel is painted (alpha) and is not the ground a sheet is cleared with.
  let miniDrawn = 0;
  for (let i = 0; i < miniData.length; i += 4)
    if (miniData[i + 3] && Math.abs(miniData[i] - 0x0b) + Math.abs(miniData[i + 1] - 0x11) + Math.abs(miniData[i + 2] - 0x14) > 12)
      miniDrawn++;
  assert(miniCanvas.width === 236, "the mini-map should take twice its CSS width at the screen's density");
  assert(miniDrawn > miniData.length / 8, 'the mini-map should paint the land round the visitor, not its bare ground');
  panel.dispose();
  miniCanvas.remove();

  // 2. WebGL: portrait studio + place-names sprites + screen picking.
  const { renderer, scene, camera } = createRenderContext(webglCanvas);
  renderer.setSize(256, 256, false);
  camera.aspect = 1;
  camera.position.set(0, 2, 0);
  camera.lookAt(0, 2, -20);
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix();

  const figure = new THREE.Group();
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), new THREE.MeshStandardMaterial({ color: 0xd8a882 }));
  head.position.set(0, 1.6, 0);
  figure.add(head);
  const actor = { id: 'traveller', group: figure, head, x: 0, y: 1.1, z: -12, dist: 12, height: 1.8 };
  const studio = createPortraitStudio({ renderer, size: 64, samples: 1 });
  const dataUrl = studio.getCached('traveller', actor);
  assert(dataUrl.startsWith('data:image/'), 'portrait studio should render a data URL');
  studio.clearCache();
  const asyncUrl = await studio.getCachedAsync('traveller', actor);
  assert(asyncUrl.startsWith('data:image/'), 'the asynchronous studio should render a data URL');
  assert(studio.getCached('traveller', null) === asyncUrl, 'the same cache should serve both paths');
  studio.dispose();

  const space = { id: 'isle', flyable: true, ground: () => 0, origin: { x: 0, z: 0 } };
  const placeNames = createPlaceNames({
    camera,
    renderer,
    getLocations: () => [{ id: 'port', space: 'isle', kind: 'city', name: 'Northport', x: 0, z: -300 }],
    getSpace: () => space,
    getSpaces: () => ({ isle: space }),
    isBuilt: () => true,
    isShown: () => true,
    getViewport: () => ({ width: 256, height: 256 }),
    getHudBounds: () => ({ top: 20, rightLeft: 240, rightBottom: 20 }),
    onSpriteCreated: sp => scene.add(sp),
    defaultSpaceId: 'isle',
  });
  placeNames.update(0.1);
  assert(placeNames.pending(), 'place name sprite should report pending before texture upload');
  for (let i = 0; i < 5; i++) placeNames.update(0.1);
  assert(!placeNames.pending(), 'place name sprite should clear pending once uploaded');
  assert(placeNames.tags.length === 1 && placeNames.tags[0].onCard, 'place name sprite should draw and upload');
  assert(
    pickScreenActor([actor], camera, { px: 128, py: 128, viewportWidth: 256, viewportHeight: 256 })?.id === 'traveller',
    'screen actor picker',
  );
  placeNames.tags[0].x = 0;
  placeNames.tags[0].y = 2;
  placeNames.tags[0].z = -20;
  placeNames.tags[0].a = 1;
  placeNames.tags[0].sp.visible = true;
  assert(
    pickScreenTag(placeNames.tags, camera, { px: 128, py: 125, viewportWidth: 256, viewportHeight: 256 })?.loc.id === 'port',
    'screen tag picker',
  );
  let nameTexturesReleased = 0;
  placeNames.tags[0].sp.material.map.addEventListener('dispose', () => nameTexturesReleased++);
  assert(
    placeNames.releaseSpace('isle') === 1 && placeNames.tags.length === 0 && nameTexturesReleased === 1,
    'a released space takes its names and their textures with it',
  );
  assert(placeNames.releaseSpace('isle') === 0, 'nothing is left to take the second time');

  // 3. Scene flash exposure pulse on live WebGLRenderer, DOM HUD room, and 2D title backdrop.
  let bloomBoost = 0;
  const flash = createSceneFlash({
    renderer,
    setBloomBoost: v => {
      bloomBoost = v;
    },
  });
  const baseExposure = renderer.toneMappingExposure;
  flash.trigger(0xffbb66, 0.4, { x: 0, y: 1, z: -4 });
  assert(renderer.toneMappingExposure > baseExposure && bloomBoost > 0, 'scene flash should lift exposure and bloom');
  flash.clear();
  assert(renderer.toneMappingExposure === baseExposure && bloomBoost === 0, 'scene flash clear should restore exposure');

  const hudRoom = createHudRoom({ rightColumn: ['webgl'], extra: ['map2d'] });
  hudRoom.read();
  assert(hudRoom.room.count >= 2 && hudRoom.room.right.bottom > 0, 'HUD room should measure live DOM boxes');

  const skyCanvas = document.createElement('canvas');
  skyCanvas.style.cssText = 'width:320px;height:180px;display:block';
  document.body.appendChild(skyCanvas);
  const backdrop = createTitleBackdrop(skyCanvas, {
    seed: 11,
    held: true,
    layers: [{ kind: 'sky' }, { kind: 'range' }, { kind: 'clouds', count: 3 }],
  });
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  assert(skyCanvas.width === 320 && skyCanvas.height === 180, 'title backdrop should size to canvas');
  const skyData = skyCanvas.getContext('2d').getImageData(0, 0, 320, 180).data;
  let skyLit = 0;
  for (let i = 0; i < skyData.length; i += 4) if (skyData[i] + skyData[i + 1] + skyData[i + 2] > 40) skyLit++;
  assert(skyLit > 40000, 'title backdrop should paint sky, mountains and clouds');
  backdrop.stop();
  skyCanvas.remove();

  placeNames.dispose();
  head.geometry.dispose();
  head.material.dispose();
  renderer.dispose();
  return `PASS mapPixels=${nonZero} miniDrawn=${miniDrawn} portraitBytes=${dataUrl.length} skyLit=${skyLit}`;
}
