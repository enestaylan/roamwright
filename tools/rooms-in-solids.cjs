// Which large solids of a land have room inside where nobody should be: a flyer inside one sees its faces from behind. Upright lines, a
// grid of them, are run through every large still mesh; where a line is within the mesh for long over the ground, and many beside it
// are, there is a solid with room inside. The buildings of a town are a mesh together, and are told by their size.
//
//   listRoomsInSolids(driver, { addresses: ['location/harbour'], without: ['WORLD.moon.group'] })     over the built page
//   roomsInSolids({ scene, space, solids })                                                            over a scene under Node
'use strict';

/**
 * Finds the solids with room inside. Passed to a page as text; must remain self-contained.
 *
 * @param {{ scene: object, space: object, solids?: object }} world The scene, the space it is in (`id`, `ground(x, z)`, `flight`), and the
 *   keep-out of its solids. The page contract has all three.
 * @param {object} [options]
 * @param {object[]} [options.without] Objects of the scene that are not looked through, nor what hangs on them: the moon, a far view.
 * @param {number} [options.step=4] Metres between two lines.
 * @param {number} [options.high=9] Metres of a line within a mesh, over the ground, for there to be room.
 * @param {number} [options.many=14] Lines side by side (at 4 m some 220 square metres).
 * @param {number} [options.clearance=2.5] Metres the keep-out holds a flyer off a face.
 * @returns {{ land: string, looked: number, list: { name: string, ground: number, high: number, where: number[], kept: boolean }[] }} How many
 *   meshes were large enough, and each solid's name, square metres, metres of height, a point in its room, and whether the keep-out holds it.
 */
function roomsInSolids(world, { without = [], step: STEP = 4, high: HIGH = 9, many: MANY = 14, clearance: CLEARANCE = 2.5 } = {}) {
  const { scene, space, solids } = world,
    leftOut = m => {
      for (let p = m; p; p = p.parent) if (without.includes(p)) return true;
      return false;
    },
    // what belongs to another time or scene stands in the land unseen; what is only far off is hidden in itself, not in a parent
    unseen = m => {
      for (let p = m.parent; p; p = p.parent) if (!p.visible) return true;
      return false;
    },
    list = [];
  let looked = 0;
  scene.updateMatrixWorld(true);
  scene.traverse(mesh => {
    const position = mesh.geometry?.attributes?.position;
    if (
      !mesh.isMesh ||
      mesh.isInstancedMesh ||
      !position?.array ||
      position.count < 12 ||
      mesh.material.transparent ||
      /impostor/i.test(mesh.material.name) ||
      leftOut(mesh) ||
      unseen(mesh)
    )
      return;
    const n = position.count,
      at = new Float32Array(n * 3),
      e = mesh.matrixWorld.elements,
      low = [Infinity, Infinity, Infinity],
      high = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < n; i++) {
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i);
      for (let k = 0; k < 3; k++) {
        const v = e[k] * x + e[4 + k] * y + e[8 + k] * z + e[12 + k];
        at[i * 3 + k] = v;
        if (v < low[k]) low[k] = v;
        if (v > high[k]) high[k] = v;
      }
    }
    const size = high.map((v, k) => v - low[k]);
    if (size[1] < HIGH || Math.min(size[0], size[2]) < 10 || Math.max(size[0], size[2]) > 6000) return;
    looked++;
    const index = mesh.geometry.index,
      corners = index ? index.count : n,
      lines = new Map();
    for (let t = 0; t + 2 < corners; t += 3) {
      const [a, second, third] = [0, 1, 2].map(k => 3 * (index ? index.getX(t + k) : t + k)),
        ux = at[second] - at[a],
        uz = at[second + 2] - at[a + 2],
        vx = at[third] - at[a],
        vz = at[third + 2] - at[a + 2],
        area = uz * vx - ux * vz;
      if (Math.abs(area) < 1e-6) continue;
      const i0 = Math.ceil((at[a] + Math.min(0, ux, vx)) / STEP),
        i1 = Math.floor((at[a] + Math.max(0, ux, vx)) / STEP),
        k0 = Math.ceil((at[a + 2] + Math.min(0, uz, vz)) / STEP),
        k1 = Math.floor((at[a + 2] + Math.max(0, uz, vz)) / STEP);
      for (let i = i0; i <= i1; i++)
        for (let k = k0; k <= k1; k++) {
          const dx = i * STEP - at[a],
            dz = k * STEP - at[a + 2],
            u = (dz * vx - dx * vz) / area,
            v = (uz * dx - ux * dz) / area;
          if (u < 0 || v < 0 || u + v >= 1) continue;
          const key = i * 65536 + k;
          if (!lines.has(key)) lines.set(key, []);
          lines.get(key).push([at[a + 1] + u * (at[second + 1] - at[a + 1]) + v * (at[third + 1] - at[a + 1]), area > 0 ? 1 : -1]);
        }
    }
    const room = new Map();
    for (const [key, hits] of lines) {
      hits.sort((p, q) => q[0] - p[0]);
      const i = Math.round(key / 65536),
        k = key - i * 65536,
        x = i * STEP,
        z = k * STEP,
        fly = space.flight, // a flyer is held over its own floor, which may be higher than what is walked on, and within its bounds
        ground = Math.max(space.ground(x, z), fly?.ground?.(x, z) ?? -Infinity),
        floor = Number.isFinite(ground) ? ground : -Infinity;
      if (fly && (Math.abs(x - fly.cx) > fly.bx || Math.abs(z - fly.cz) > fly.bz)) continue;
      let depth = 0,
        best = 0,
        y = 0;
      for (let h = 0; h < hits.length; h++) {
        depth += hits[h][1];
        if (depth <= 0) continue;
        const top = hits[h][0],
          foot = Math.max(floor, h + 1 < hits.length ? hits[h + 1][0] : floor); // open below: down to the ground
        if (foot > -Infinity && top - foot > best) {
          best = top - foot;
          y = (top + foot) / 2;
        }
      }
      if (best >= HIGH) room.set(key, [i, k, best, y]);
    }
    while (room.size) {
      const [first] = room.values(),
        heap = [first],
        part = [];
      room.delete(first[0] * 65536 + first[1]);
      while (heap.length) {
        const cell = heap.pop();
        part.push(cell);
        for (const [di, dk] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const key = (cell[0] + di) * 65536 + cell[1] + dk,
            next = room.get(key);
          if (next) {
            heap.push(next);
            room.delete(key);
          }
        }
      }
      if (part.length < MANY) continue;
      const mid = part.reduce((p, q) => (q[2] > p[2] ? q : p)),
        where = [mid[0] * STEP, Math.round(mid[3]), mid[1] * STEP];
      let name = '';
      for (let p = mesh; p && !name; p = p.parent) name = p.name;
      list.push({
        name: name || mesh.material.name || mesh.material.type,
        ground: part.length * STEP * STEP,
        high: Math.round(mid[2]),
        where,
        kept: solids
          ? solids.distance(...where) < CLEARANCE || solids.solids.some(s => (!s.active || s.active()) && s.shutIn?.(...where) > -Infinity)
          : false,
      });
    }
  });
  return {
    land: space.id,
    looked,
    list: list.sort((a, b) => b.ground * b.high - a.ground * a.high),
  };
}

/**
 * Lists the solids of a built page's lands that can be entered from outside where nothing should be. What the keep-out of solids holds
 * already is marked `kept out`, the others `OPEN`; stand-ins of far towns are left out, as nobody is near one.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string[]} options.addresses A land each, by a place of it.
 * @param {string[]} [options.without=[]] What of the page is left out, by where it holds it: `'WORLD.moon.group'` for `window.WORLD.moon.group`.
 * @param {number} [options.settle=6] Seconds for what is near by to be raised.
 * @returns {Promise<object[]>} What {@link roomsInSolids} gave for each land.
 */
async function listRoomsInSolids(driver, { addresses, without = [], settle = 6 }) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU }),
    lands = [];
  // the page lets a mesh's arrays go once the card has them: here they are kept, to be read
  const keepArrays = async route => {
    const answer = await route.fetch(),
      text = await answer.text();
    await route.fulfill({ response: answer, body: text.replace(/onUpload\((\w+)\)\s*\{[^{}]*\}/g, 'onUpload($1){return this}') });
  };
  try {
    for (const address of addresses) {
      const { context, page } = await driver.openWorld(browser, { address, prepare: (_, opened) => opened.route('**/*.js*', keepArrays) });
      await page.waitForTimeout(settle * 1000);
      const found = await page.evaluate(
        ([contract, find, places]) => {
          const held = places.map(place => place.split('.').reduce((at, key) => at?.[key], window));
          return (0, eval)(`(${find})`)(window[contract], { without: held.filter(Boolean) });
        },
        [driver.contract, roomsInSolids.toString(), without],
      );
      console.log(`\n${found.land}: ${found.looked} large meshes looked through, ${found.list.length} solids with room inside`);
      for (const { name, ground, high, where, kept } of found.list)
        console.log(`  ${name} | ${ground} m2, ${high} m high | at ${where} | ${kept ? 'kept out' : 'OPEN'}`);
      lands.push(found);
      await context.close();
    }
  } finally {
    await driver.closeBrowser(browser);
  }
  return lands;
}

module.exports = { listRoomsInSolids, roomsInSolids };
