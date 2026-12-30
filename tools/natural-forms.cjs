// Finds by measure what looks geometric near the visitor of a world: reads every mesh the page draws within some metres of the eye, and lists by
// the thing it belongs to the edges nobody wore, the round things with too few sides, the flat facets and the lines that turn at a point
// (`form-faults.cjs` says how each is told). The worst come first, by the pixels of a picture 2160 high that they spoil.
//
//   npx roamwright tool natural-forms 'place/harbour;place/market' [--hour=0.4] [--name=before]
//
// For a page of one's own: `await page.addInitScript(keepArraysInPage)` before it opens, then `measureForms(page, { scene, eye })`.
'use strict';
const { writeFileSync } = require('node:fs');
const path = require('path');
const { FORM_FAULTS, FORM_LIMITS } = require('./form-faults.cjs');
const { keepArraysInPage } = require('./geometry-hash.cjs');

/**
 * Reads what the scene draws near the eye and gives its faults. Runs in the page, where the functions of `FORM_FAULTS` stand beside it.
 *
 * @param {{ handle: string, eye?: number[], limits: object, most: number }} arg `handle`, the window's name of an object with `scene` and
 *   `camera`; `eye`, else the camera's; `most`, the triangles of one mesh that are read: of more, some of its copies stand for all.
 * @returns {{ table: object[], unread: string[], triangles: number, eye: number[] }}
 */
function formsInPage({ handle, eye: given, limits, most }) {
  const { scene, camera } = window[handle];
  camera.updateMatrixWorld();
  const eye = given ?? camera.matrixWorld.elements.slice(12, 15),
    unread = new Set(),
    soups = [];
  let triangles = 0;
  const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array },
    gl =
      window[handle].renderer?.getContext() ?? [...document.querySelectorAll('canvas')].map(one => one.getContext('webgl2')).find(Boolean),
    readBack = new Map(); // by buffer: a batch's pieces share theirs
  // the numbers under an attribute: held by the page, kept as they were let go of, or read back from the card
  function heldBy(attribute) {
    const store = attribute.isInterleavedBufferAttribute ? attribute.data : attribute,
      held = window.arrayOf?.(store) ?? store.array;
    if (held?.length || !store.isGLBufferAttribute || !gl) return held;
    if (!readBack.has(store.buffer)) {
      gl.bindBuffer(gl.COPY_READ_BUFFER, store.buffer);
      const Type = TYPES[store.type],
        array = new Type(gl.getBufferParameter(gl.COPY_READ_BUFFER, gl.BUFFER_SIZE) / Type.BYTES_PER_ELEMENT);
      gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, array);
      gl.bindBuffer(gl.COPY_READ_BUFFER, null);
      readBack.set(store.buffer, array);
    }
    return readBack.get(store.buffer);
  }
  // an attribute as plain numbers, `size` to a vertex, whether it is stored in bytes or in a row with others
  function numbersOf(attribute, size = 3) {
    const held = heldBy(attribute);
    if (!held?.length) return null;
    const { itemSize, count } = attribute,
      stride = attribute.data?.stride ?? attribute.data?.itemSize ?? itemSize,
      offset = attribute.offset ?? 0,
      most = attribute.normalized ? { Int8Array: 127, Uint8Array: 255, Int16Array: 32767, Uint16Array: 65535 }[held.constructor.name] : 1, // prettier-ignore
      out = new Float32Array(count * size);
    for (let i = 0; i < count; i++) for (let k = 0; k < size; k++) out[i * size + k] = held[i * stride + offset + k] / most;
    return out;
  }
  // the corners of a mesh's triangles in the order they are drawn, of the pieces shown where it is a batch of many
  function cornersOf({ geometry, pieces, quadFaces }) {
    if (!Array.isArray(pieces)) {
      const order = geometry.index && heldBy(geometry.index),
        total = order ? order.length : geometry.attributes.position.count,
        { start, count } = geometry.drawRange;
      if (geometry.index && !order?.length) return null;
      return Uint32Array.from({ length: Math.min(total, start + count) - start }, (_, i) => (order ? order[start + i] : start + i));
    }
    const near = pieces.filter(piece => piece?.shown !== false && piece && Math.hypot(piece.sphere.center.x - eye[0], piece.sphere.center.y - eye[1], piece.sphere.center.z - eye[2]) - piece.sphere.radius < limits.reach), // prettier-ignore
      order = !quadFaces && geometry.index && heldBy(geometry.index),
      corners = [];
    for (const { vertexStart, vertexCount, start, count } of near)
      if (quadFaces) for (let v = vertexStart; v < vertexStart + vertexCount; v += 4) corners.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      else for (let i = start; i < start + count; i++) corners.push(order ? order[i] : i);
    return corners;
  }
  const times = (m, x, y, z, w) => [
    m[0] * x + m[4] * y + m[8] * z + m[12] * w,
    m[1] * x + m[5] * y + m[9] * z + m[13] * w,
    m[2] * x + m[6] * y + m[10] * z + m[14] * w,
  ];
  const product = (a, b) => [0, 1, 2, 3].flatMap(c => [...times(a, b[c * 4], b[c * 4 + 1], b[c * 4 + 2], b[c * 4 + 3]), c === 3 ? 1 : 0]);
  // the name of the thing: its own, or that of the nearest one it hangs in
  function nameOf(object) {
    const names = [];
    for (let at = object; at && at !== scene; at = at.parent) if (at.name) names.push(at.name.replace(/[-_ ]?\d[\d.,:x-]*/g, '#'));
    return names.slice(0, 2).join(' < ') || object.type;
  }
  function readMesh(object, material) {
    const { geometry } = object,
      { position, normal, aKind } = geometry.attributes,
      name = `${nameOf(object)} [${material.name || material.type}]`;
    if (!position || !normal) return;
    const places = numbersOf(position),
      lights = numbersOf(normal),
      { surfaces, surfaceCount } = material.userData, // what the numbers of a mesh of many stuffs are called
      kindNames = surfaces && Object.fromEntries(Object.entries(surfaces).map(([title, number]) => [number, title])),
      kinds = aKind && surfaces && numbersOf(aKind, 1),
      order = cornersOf(object),
      own = object.matrixWorld.elements,
      copies = object.isInstancedMesh ? heldBy(object.instanceMatrix) : null;
    if (!places || !lights || !order || (object.isInstancedMesh && !copies?.length)) return void unread.add(name);
    let matrices = [own];
    if (copies) {
      let span = 0; // how far the shape reaches from its origin
      for (let i = 0; i < places.length; i += 3) span = Math.max(span, Math.hypot(places[i], places[i + 1], places[i + 2]));
      matrices = [];
      for (let i = 0; i < object.count; i++) {
        const m = product(own, copies.subarray(i * 16, i * 16 + 16)),
          size = Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10]));
        if (size > 1e-4 && Math.hypot(m[12] - eye[0], m[13] - eye[1], m[14] - eye[2]) - span * size < limits.reach) matrices.push(m);
      }
    }
    if (!matrices.length) return;
    // which sides of a triangle its material wears round, by what its corners say (`wornSides`): the first side counts 1, the second 2, the third 4
    const told = material.userData.wornMarks,
      marked = corner =>
        told === 'aKind'
          ? Math.floor(kinds[corner] / surfaceCount)
          : Math.round((1 - Math.hypot(lights[corner * 3], lights[corner * 3 + 1], lights[corner * 3 + 2])) / 0.08),
      along = (a, b) => (((a ^ b) & 3) === 1 ? 1 : ((a ^ b) & 3) === 2 ? 2 : 0), // a level side joins 0 and 1 or 2 and 3, an upright one 0 and 2 or 1 and 3
      isWorn = (a, b) => (marked(a) & marked(b) & along(a, b)) > 0,
      wornIn = (a, b, c) => (told ? isWorn(a, b) + 2 * isWorn(b, c) + 4 * isWorn(c, a) : 0);
    const allowed = Math.max(1, Math.floor((most * 3) / Math.max(3, order.length))),
      step = Math.max(1, Math.ceil(matrices.length / allowed)),
      byKind = new Map();
    for (let i = 0; i < matrices.length; i += step) {
      const m = matrices[i],
        // normals go by the matrix of the cofactors, which serves a stretched copy too
        n = [m[5] * m[10] - m[6] * m[9], m[6] * m[8] - m[4] * m[10], m[4] * m[9] - m[5] * m[8], 0, m[2] * m[9] - m[1] * m[10], m[0] * m[10] - m[2] * m[8], m[1] * m[8] - m[0] * m[9], 0, m[1] * m[6] - m[2] * m[5], m[2] * m[4] - m[0] * m[6], m[0] * m[5] - m[1] * m[4], 0, 0, 0, 0, 1]; // prettier-ignore
      for (let t = 0; t + 2 < order.length; t += 3) {
        const at = [order[t] * 3, order[t + 1] * 3, order[t + 2] * 3],
          spots = at.map(o => times(m, places[o], places[o + 1], places[o + 2], 1));
        if (Math.min(...spots.map(([x, y, z]) => Math.hypot(x - eye[0], y - eye[1], z - eye[2]))) > limits.reach) continue;
        const kind = kinds ? kindNames[kinds[order[t]] % surfaceCount] : '';
        let soup = byKind.get(kind);
        if (!soup) byKind.set(kind, (soup = { position: [], normal: [], worn: [] }));
        soup.worn.push(wornIn(order[t], order[t + 1], order[t + 2]));
        for (let k = 0; k < 3; k++) {
          const [x, y, z] = times(n, lights[at[k]], lights[at[k] + 1], lights[at[k] + 2], 0),
            long = Math.hypot(x, y, z) || 1;
          soup.position.push(...spots[k]);
          soup.normal.push(x / long, y / long, z / long);
        }
      }
    }
    for (const [kind, soup] of byKind) {
      triangles += (soup.position.length / 9) * step;
      soups.push({ name: kind === '' ? name : `${name} ${kind}`, position: Float32Array.from(soup.position), normal: Float32Array.from(soup.normal), worn: soup.worn, weight: step, isLeaf: material.alphaTest > 0 }); // prettier-ignore
    }
  }
  scene.traverseVisible(object => {
    if (!object.isMesh || object.userData.shadowOnly || !object.layers.test(camera.layers)) return;
    const material = Array.isArray(object.material) ? object.material[0] : object.material;
    if (!material?.visible || material.colorWrite === false || (material.transparent && material.depthWrite === false)) return;
    if (object.isBatchedMesh || (object.geometry.isInstancedBufferGeometry && !object.isInstancedMesh))
      return void unread.add(nameOf(object));
    readMesh(object, material);
  });
  const sight = createSightSphere(eye); // eslint-disable-line no-undef -- stands beside this one in the page
  for (const { position, isLeaf } of soups) if (!isLeaf) sight.draw(position);
  const rows = soups.map(soup => ({ name: soup.name, faults: faultsOf(soup, eye, sight.isSeen, limits) })); // eslint-disable-line no-undef
  return { table: faultTable(rows), unread: [...unread], triangles, eye: [...eye] }; // eslint-disable-line no-undef
}

/**
 * Measures the forms near the eye on an open page whose arrays were kept (`keepArraysInPage`).
 *
 * @param {object} page Playwright's.
 * @param {object} [options]
 * @param {string} [options.handle='world'] The window's name of an object with the page's `scene` and `camera`.
 * @param {number[]} [options.eye] Where the visitor's eye is; the camera's place otherwise.
 * @param {number} [options.most=600000] Triangles read of one mesh.
 * @param {Partial<typeof FORM_LIMITS>} [options.limits]
 * @returns {Promise<{ table: object[], unread: string[], triangles: number, eye: number[] }>}
 */
async function measureForms(page, { handle = 'world', eye, most = 600000, limits = {} } = {}) {
  const arg = JSON.stringify({ handle, eye, most, limits: { ...FORM_LIMITS, ...limits } });
  return page.evaluate(`(() => { ${FORM_FAULTS.map(String).join('\n')}\nreturn (${formsInPage})(${arg}); })()`);
}

const KINDS = ['edge', 'round', 'facet', 'kink'];

/** What a measured table comes to: thousands of spoiled pixels by kind. */
const sumsOf = table =>
  Object.fromEntries(KINDS.map(kind => [kind, Math.round(table.reduce((sum, row) => sum + row[kind].seen, 0) / 1000)]));

/** A measured table as lines of text, the worst first: thousands of spoiled pixels by kind, and where the worst of them lies. */
function formLines({ table, unread, triangles }, { rows = 24 } = {}) {
  const sums = Object.fromEntries(KINDS.map(kind => [kind, table.reduce((sum, row) => sum + row[kind].seen, 0)])),
    shown = value => (value / 1000).toFixed(1).padStart(8),
    line = (name, of) => `${KINDS.map(kind => shown(of(kind))).join('')}  ${name}`;
  return [
    `${KINDS.map(kind => kind.padStart(8)).join('')}  thousands of pixels, by thing (${(triangles / 1e6).toFixed(2)} million triangles read)`,
    line('ALL', kind => sums[kind]),
    ...table.slice(0, rows).map(row => {
      const kind = KINDS.reduce((a, b) => (row[b].seen > row[a].seen ? b : a)),
        worst = row[kind].worst;
      return (
        line(row.name, each => row[each].seen) +
        (worst ? `  | ${kind} ${row[kind].count} x, worst ${worst.length.toFixed(2)} m by ${(worst.across * 1000).toFixed(0)} mm, ${worst.angle.toFixed(0)} deg, at ${worst.at.map(v => v.toFixed(1)).join(',')}, ${worst.far.toFixed(1)} m off` : '') // prettier-ignore
      );
    }),
    ...(unread.length ? [`not read: ${unread.join(', ')}`] : []),
  ];
}

/**
 * Measures the forms at places of a world and writes `<OUT>/<name>.json` with a still of each place.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string[]} options.addresses The places, by their addresses.
 * @param {number} [options.hour] The hour of the still, 0 to 1.
 * @param {string} [options.name='natural-forms']
 * @param {number} [options.settleMs=6000] Milliseconds for what is streamed in to stand.
 * @returns {Promise<object[]>} What {@link measureForms} gives, with each `address`.
 */
async function runNaturalForms(driver, { addresses = [''], hour, name = 'natural-forms', settleMs = 6000 } = {}) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU }),
    found = [];
  for (const [i, address] of addresses.entries()) {
    const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
    await driver.applyStorage(context, { quality: 'high', muted: '1' });
    const page = await context.newPage();
    await page.addInitScript(keepArraysInPage);
    page.on('pageerror', error => console.log('PAGE ERROR', error.message.slice(0, 200)));
    await driver.enter(page, driver.routeUrl(address), { titledMs: 180000 });
    if (hour !== undefined)
      await page.evaluate(([handle, at]) => void Object.assign(window[handle].env, { time: at, override: at, ovTarget: at, goal: at }), [driver.contract, +hour]); // prettier-ignore
    await page.waitForTimeout(settleMs);
    await page.screenshot({ path: path.join(driver.OUT, `${name}-${i + 1}.jpg`), type: 'jpeg', quality: 86 });
    const measured = await measureForms(page, { handle: driver.contract });
    console.log([`== ${address || 'the first place'}`, ...formLines(measured)].join('\n'));
    found.push({ address, ...measured });
    await context.close();
  }
  await browser.close();
  writeFileSync(path.join(driver.OUT, `${name}.json`), JSON.stringify(found));
  return found;
}

module.exports = { KINDS, sumsOf, formLines, measureForms, runNaturalForms };
