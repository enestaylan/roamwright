// A world's land laid out in areas: what a world asks of its land it gives, with the pools and the rails of its steps, in the light of the world's sky.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { quadIndices } from '../geometry/meshes/quad-parts.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { facesInSquares } from '../geometry/builder/faces-in-squares.js';
import { sharedCorners } from '../geometry/builder/shared-corners.js';
import { beginLandTiles, landJobs, layCountry, takeLandTiles } from '../geometry/ground/laid-country.js';
import { layGround } from '../geometry/ground/laid-ground.js';
import { createNaturalCover } from '../geometry/land/natural-cover.js';
import { createEdgesAhead } from '../rendering/world/edges-ahead.js';
import { beginLand, createLaidLand } from '../rendering/world/laid-land.js';

test('a laid land gives a world its ground, its water and what bars the way', async () => {
  const parent = new THREE.Group(),
    square = [[-20, -20], [-20, 20], [20, 20], [20, -20]], // prettier-ignore
    land = await createLaidLand({
      parent,
      breathe: async () => {},
      size: 95,
      heightAt: x => x * 0.02,
      grades: [{ points: square, y: 0, blend: 10 }],
      areas: [{ points: square, y: 0, surface: 'setts', colour: 0x9a948a }],
      flights: [{ from: [-20, 0], to: [-23, 0], width: 5, steps: 4, y1: -0.6, rail: {} }],
      basins: [{ points: [[-5, -4], [-5, 4], [5, 4], [5, -4]], y: 0, rise: 0.4, jets: [{ x: 0, z: 0, high: 2 }] }], // prettier-ignore
    });
  assert.equal(land.size, 96);
  assert.equal(land.groundAt(15, 3), 0);
  assert.equal(land.surfaceAt(15, 3), 'setts');
  assert.ok(Math.abs(land.groundAt(4.9, 0) - 0.4) < 1e-6);
  assert.equal(land.solids.length, 2);
  assert.equal(land.strikes.length, 1);
  // once drawn its tiles are on the card alone, and it still knows its heights
  const [{ geometry }] = land.mesh.children;
  for (const attribute of [geometry.index, ...Object.values(geometry.attributes)]) {
    attribute.onUploadCallback.call(attribute);
    assert.equal(attribute.array, null);
  }
  assert.ok(geometry.boundingSphere.radius > 0);
  assert.equal(land.groundAt(15, 3), 0);
  land.update(4, { day: 0.25, wet: 0.5 });
  assert.deepEqual([land.uniforms.uNight.value, land.uniforms.uWet.value], [0.75, 0.5]);
  assert.equal(parent.children.length, 1);
  land.dispose();
  assert.equal(parent.children.length, 0);
});

test('a town on a hill by the sea is laid finely, the country round it in broad squares, and the water over all of it', async () => {
  const parent = new THREE.Group(),
    heightAt = (x, z) => 20 - z * 0.05,
    land = await createLaidLand({
      ...{ parent, heightAt, size: 128, seaLevel: 0, sea: { segs: 8 } },
      breathe: async () => {},
      base: { surface: 'granite', colour: 0x777777 },
      round: { size: 1024, cell: 32, base: { surface: 'gravel', colour: 0x888888 } },
    });
  assert.equal(land.size, 1024);
  assert.equal(land.bound, 57);
  assert.equal(land.surfaceAt(10, 10), 'granite');
  assert.equal(land.surfaceAt(200, 10), 'gravel');
  assert.ok(Math.abs(land.groundAt(200, 500) - heightAt(200, 500)) < 1e-6);
  land.dispose();
  await assert.rejects(createLaidLand({ parent, size: 96, breathe: async () => {}, round: { size: 1024, cell: 32 } }), /squares round it/);
});

test('a land may be an oblong that reaches from a hill to its shore', async () => {
  const parent = new THREE.Group(),
    heightAt = (x, z) => 20 - z * 0.05,
    land = await createLaidLand({
      ...{ parent, heightAt, rect: { x0: -64, z0: -64, x1: 64, z1: 128 } },
      breathe: async () => {},
      base: { surface: 'granite', colour: 0x777777 },
      round: { size: 1024, cell: 32, base: { surface: 'gravel', colour: 0x888888 } },
    });
  assert.equal(land.surfaceAt(10, 120), 'granite');
  assert.equal(land.surfaceAt(10, -90), 'gravel', 'it ends sooner on the other side');
  assert.equal(land.surfaceAt(90, 10), 'gravel');
  assert.ok(Math.abs(land.groundAt(10, 120) - heightAt(10, 120)) < 1e-6);
  land.dispose();
});

test('a house out in the country has the hole of its cellar there, as one near the middle has', () => {
  const holes = [0, 200].map(x => ({ points: [[x, 0], [x, 12], [x + 20, 12], [x + 20, 0]], y: -4, open: true })), // prettier-ignore
    country = layCountry({ size: 128, holes, round: { size: 512, cell: 16 } });
  for (const x of [10, 210]) assert.ok(Math.abs(country.heightAt(x, 6) + 4) < 1e-6, `${country.heightAt(x, 6)} m at ${x}`);
  assert.ok(Math.abs(country.heightAt(230, 6)) < 1e-6);
});

test('steps and a ramp of a house out in the country are laid there, with their rails', () => {
  const flights = [
      { from: [200, 0], to: [200, 3], y0: 0, y1: 0.5, width: 1.4, steps: 3, rail: {} },
      { from: [204, 0], to: [204, 8], y0: 0, y1: 0.5, width: 1.5, isRamp: true },
      { from: [10, 0], to: [10, 3], y0: 0, y1: 0.5, width: 1.4, steps: 3 },
    ],
    country = layCountry({ size: 128, flights, round: { size: 512, cell: 16 } });
  assert.ok(country.solids.length >= 2);
  assert.ok(Math.abs(country.heightAt(204, 4) - 0.25) < 0.03, `${country.heightAt(204, 4)}`);
  assert.ok(country.heightAt(200, 2.7) > 0.3);
  assert.ok(Math.abs(country.heightAt(204, 30)) < 1e-6);
  const drawn = country.tiles.flatMap((tile, i) => (Math.hypot(tile.x0 - 202, tile.z0) < 200 ? [...country.buildTile(i).position] : []));
  assert.ok(
    drawn.some((y, k) => k % 3 === 1 && Math.abs(y - 0.5) < 0.02 && drawn[k - 1] > 195 && drawn[k - 1] < 210),
    'they are drawn',
  );
});

test('no edge of the country round a land stands up within the land', () => {
  const strip = { points: [[-400, -10], [400, -10], [400, 10], [-400, 10]], y: 9, surface: 'granite', colour: 0x888888 }, // prettier-ignore
    country = layCountry({ size: 128, round: { size: 512, cell: 16, areas: [strip] } });
  country.tiles.forEach((_, i) => {
    const { position } = country.buildTile(i).parts();
    for (let k = 0; k < position.length; k += 12) {
      const [x, z] = [0, 2].map(axis => (position[k + axis] + position[k + 3 + axis]) / 2);
      if (Math.max(Math.abs(x), Math.abs(z)) < 60) assert.ok(position[k + 1] < 1 && position[k + 7] < 1, `${x}, ${z}`);
    }
  });
});

test('the country round a land may be an oblong of its own middle, with its roads where they run', () => {
  const rect = { x0: -128, z0: -384, x1: 256, z1: 128 },
    road = { surface: 'asphalt', colour: 0x333333, line: [[200, -400], [200, 200]], width: 8 }, // prettier-ignore
    country = layCountry({ size: 128, heightAt: (x, z) => x * 0.02 + z * 0.01, round: { rect, cell: 16, fine: 4, ways: [road] } }),
    drawn = country.tiles.flatMap((_, i) => Array.from(country.buildTile(i).parts().position)),
    [xs, zs] = [0, 2].map(axis => drawn.filter((_, i) => i % 3 === axis));
  assert.deepEqual(
    [xs, zs].flatMap(all => [all.reduce((a, b) => Math.min(a, b)), all.reduce((a, b) => Math.max(a, b))]),
    [-128, 256, -384, 128],
  );
  assert.equal(country.surfaceAt(200, -300), 'asphalt');
  assert.ok(Math.abs(country.heightAt(240, -370) - 1.1) < 1e-3);
  assert.throws(() => layCountry({ size: 128, round: { rect: { ...rect, x1: 250 }, cell: 16 } }), RangeError);
});

test('where broad squares meet the finer ones of a road, neither stands over the other', () => {
  const heightAt = (x, z) => 6 * Math.sin(x / 23) + 5 * Math.cos(z / 17),
    road = { line: [[-240, -250], [-90, 40], [30, 250]], width: 6, surface: 'asphalt', colour: 0x555555 }, // prettier-ignore
    country = layCountry({ size: 64, heightAt, round: { size: 512, cell: 16, fine: 4, ways: [road] } });
  let most = 0,
    seams = 0;
  for (let line = -240; line <= 240; line += 16)
    for (let at = -254; at < 254; at += 1)
      for (const [dx, dz] of [
        [1e-4, 0],
        [0, 1e-4],
      ]) {
        const [x, z] = dx ? [line, at] : [at, line];
        if (Math.max(Math.abs(x), Math.abs(z)) < 40) continue; // the land's own border
        const [a, b] = [country.heightAt(x - dx, z - dz), country.heightAt(x + dx, z + dz)];
        most = Math.max(most, Math.abs(a - b));
        seams++;
      }
  assert.ok(seams > 1000);
  assert.ok(most < 0.01, `${most} m`);
});

test('grass that is covered has the colour of its cover, from place to place', () => {
  const cover = createNaturalCover({ country: 'lawn', areas: [{ x: 0, z: 0, radius: 8, soft: 5, dry: 1, damp: 0, tones: { straw: 0xa04020 } }] }), // prettier-ignore
    redsOf = base => {
      const country = layCountry({ size: 64, cover, base: { surface: 'grass', colour: 0x5c7a3a, ...base } }),
        reds = new Set();
      country.tiles.forEach((_, i) => {
        const { faces, paint } = country.buildTile(i);
        for (let corner = 0; corner < faces * 4; corner++) reds.add(paint[corner * 4]);
      });
      return reds;
    };
  assert.equal(redsOf({}).size, 1);
  assert.ok(redsOf({ covered: true }).size > 12, 'no edge between the two');
});

test('the country round a land has a cover of its own', () => {
  const straw = { x: 120, z: 0, radius: 20, soft: 12, dry: 1, damp: 0, tones: { straw: 0xa04020 } },
    cover = createNaturalCover({ country: 'lawn', areas: [straw] }),
    grass = { surface: 'grass', colour: 0x5c7a3a, covered: true },
    colours = round => {
      const country = layCountry({ size: 64, base: grass, round: { size: 512, cell: 16, base: grass, ...round } }),
        found = new Set();
      country.tiles.forEach((_, i) => {
        const { faces, paint } = country.buildTile(i).parts();
        for (let k = 0; k < faces * 4; k++) found.add(paint[k * 4]);
      });
      return found.size;
    };
  assert.ok(colours({ cover }) > colours({}) + 5, 'no soft edge out in the country');
});

test('a land whose tiles workers build is the same land, and the page builds what no worker could', async () => {
  const options = { size: 128, heightAt: (x, z) => x * 0.03 + z * 0.01, round: { size: 512, cell: 16 } },
    jobs = landJobs(() => options),
    asked = [],
    pool = {
      pooled: () => true,
      run: async (job, input) => {
        asked.push(input.share);
        if (input.share === 1) throw new Error('worker gone');
        return jobs[job](input);
      },
    },
    trianglesOf = ({ mesh }) => mesh.children.reduce((sum, { geometry }) => sum + (geometry?.index?.count ?? 0), 0),
    own = await createLaidLand({ parent: new THREE.Group(), breathe: async () => {}, ...options }),
    shared = await createLaidLand({ parent: new THREE.Group(), breathe: async () => {}, ...options, builders: pool });
  assert.ok(asked.length > 1);
  assert.ok(trianglesOf(own) > 0);
  assert.equal(trianglesOf(shared), trianglesOf(own));
  assert.equal(shared.groundAt(200, 40), own.groundAt(200, 40));
});

test('the next shares are ordered once all that came meanwhile is heard, so that they are not all given to the first who seems free', async () => {
  let heard = 0;
  const seen = [],
    later = share => ({ share, tiles: new Promise(resolve => setTimeout(() => (heard++, resolve([])), 0)) }),
    work = { of: 3, isPlain: false, first: [0, 1, 2].map(later), ask: () => void seen.push(heard), takeLast: () => null };
  await takeLandTiles(work, () => {}, null).done;
  assert.deepEqual(seen, [3, 3, 3]);
});

test('a worker lets go of a land that no more tiles are asked of, and lays it again for the next', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let laid = 0;
  const jobs = landJobs(() => (laid++, { size: 64 })),
    { 'land tiles': build } = jobs,
    first = build({ share: 0, of: 4 });
  build({ share: 1, of: 4 });
  assert.equal(laid, 1, 'one land for all shares asked one after another');
  t.mock.timers.tick(10000);
  assert.deepEqual(build({ share: 0, of: 4 }), first);
  assert.equal(laid, 2);
});

test('a job of the world itself asks the land its worker has laid, once', async () => {
  let laid = 0;
  const jobs = landJobs(
    () => (laid++, { size: 64, heightAt: x => x * 0.1 }),
    land => ({ 'how high': ({ x, z }) => land().heightAt(x, z) }),
  );
  assert.ok(Math.abs(jobs['how high']({ x: 10, z: 0 }) - 1) < 0.01);
  jobs['how high']({ x: 4, z: 2 });
  await beginLandTiles({ run: async (job, input) => jobs[job](input) }, 1).first[0].tiles;
  assert.equal(laid, 1);
});

test('grass is worn where feet have trodden it, and blades grow on grass alone', async () => {
  const lawn = [[-20, -20], [-20, 20], [20, 20], [20, -20]], // prettier-ignore
    cover = createNaturalCover({ country: 'lawn', ways: [{ line: [[-20, 0], [20, 0]], width: 2 }] }), // prettier-ignore
    given = { size: 64, base: { surface: 'asphalt', colour: 0x555555 }, areas: [{ points: lawn, surface: 'grass', colour: 0x5c7a3a }] },
    parent = new THREE.Group(),
    land = await createLaidLand({ ...given, parent, breathe: async () => {}, cover });
  assert.equal(land.cover(), cover);
  assert.equal(land.growsAt(5, 9), true);
  assert.equal(land.growsAt(28, 9), false);
  land.dispose();
  // how worn each corner of the grass is drawn
  const wornBy = more => {
    const country = layCountry({ ...given, ...more }),
      seen = { on: [], off: [] };
    for (let i = 0; i < country.tiles.length; i++) {
      const { faces, position, kind } = country.buildTile(i);
      for (let corner = 0; corner < faces * 4; corner++) {
        const [x, , z] = position.subarray(corner * 3, corner * 3 + 3);
        if (Math.abs(x) > 18 || Math.abs(z) > 18) continue;
        if (Math.abs(z) < 0.5) seen.on.push(kind[corner * 4 + 2]);
        else if (Math.abs(z) > 6) seen.off.push(kind[corner * 4 + 2]);
      }
    }
    return seen;
  };
  const { on, off } = wornBy({ cover }),
    mean = all => all.reduce((sum, one) => sum + one, 0) / all.length;
  assert.ok(on.length && off.length, `${on.length} corners on the way, ${off.length} off it`);
  assert.ok(mean(on) > mean(off) + 60, `${mean(on)} on the way, ${mean(off)} off it`);
  assert.equal(Math.max(...wornBy({}).on), 0, 'without a cover no grass is worn');
});

test('the page and workers claim each share once, including a failed order and the plain ones that lie where roads wait', async () => {
  const country = { tiles: Array(39), first: 24, buildTile: i => ({ faces: 1, i }), buildPlain: i => ({ faces: 1, i }) },
    taken = [],
    requested = [],
    pool = {
      async run(_, { share, of, isPlain }) {
        requested.push([share, isPlain]);
        if (share === 1) throw new Error('worker gone');
        const built = [];
        for (let i = (isPlain ? country.first : 0) + share; i < (isPlain ? country.tiles.length : country.first); i += of)
          built.push({ ...country.buildTile(i), tile: i });
        return built;
      },
    };
  for (const isPlain of [false, true]) {
    await takeLandTiles(beginLandTiles(pool, 2, isPlain), tile => taken.push(tile.i), country).done;
    const end = isPlain ? country.tiles.length : country.first;
    assert.deepEqual(
      taken.sort((a, b) => a - b),
      Array.from({ length: end }, (_, i) => i),
    );
  }
  assert.ok(requested.some(([share]) => share === 1));
});

test('an exception taking a worker tile reaches the loading page', async () => {
  const work = beginLandTiles({ run: async () => [{}] }, 1);
  await assert.rejects(
    takeLandTiles(
      work,
      () => {
        throw new Error('bad tile');
      },
      { tiles: [], first: 0 },
    ).done,
    /bad tile/,
  );
});

test('a lake out in the country lies over the yard round it, and its shore keeps to the level it was worked to', () => {
  const lake = [[84, -20], [130, -26], [138, 8], [118, 30], [90, 14]], // prettier-ignore
    heightAt = x => (x - 100) * 0.12,
    country = layCountry({
      ...{ size: 64, heightAt, grades: [{ points: lake, blend: 16, y: 0 }] },
      basins: [{ points: lake, y: 0, rise: 0, depth: 1.6, rim: { width: 1 } }],
      round: { size: 512, cell: 16, fine: 4, ways: [{ points: [[70, -40], [150, -40], [150, 40], [70, 40]], surface: 'flags', colour: 0xbbbbbb }] }, // prettier-ignore
    });
  assert.ok(Math.abs(country.heightAt(110, 0) + 1.6) < 1e-6);
  lake.forEach(([ax, az], i) => {
    const [bx, bz] = lake[(i + 1) % lake.length],
      long = Math.hypot(bx - ax, bz - az),
      [x, z] = [(ax + bx) / 2 + ((bz - az) / long) * 1.5, (az + bz) / 2 - ((bx - ax) / long) * 1.5];
    assert.ok(
      Math.abs(country.heightAt(x, z) - country.worked(x, z)) < 0.5,
      `${i}: ${country.heightAt(x, z)}, worked ${country.worked(x, z)}`,
    );
  });
});

test('what lines cut out of paving is laid in few pieces of the same area, and its corners once', () => {
  const lines = [-4, -2, 0, 2, 4].map(z => ({ line: [[-9, z], [0, z + 0.7], [9, z]], width: 0.2, surface: 'marking', colour: 0xffffff })), // prettier-ignore
    ground = layGround({
      heightAt: () => 0,
      rect: { x0: -10, z0: -10, x1: 10, z1: 10 },
      areas: [{ points: [[-10, -10], [-10, 10], [10, 10], [10, -10]], surface: 'asphalt', colour: 0x555555 }, ...lines], // prettier-ignore
    }),
    parts = Array.from(ground.tiles(), ({ faces }) => faces.parts()),
    drawn = parts.map(part => sharedCorners(part));
  let area = 0;
  for (const { index, position } of drawn)
    for (let k = 0; k < index.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map(i => index[k + i] * 3);
      area +=
        ((position[b + 2] - position[a + 2]) * (position[c] - position[a]) -
          (position[b] - position[a]) * (position[c + 2] - position[a + 2])) /
        2;
    }
  assert.ok(Math.abs(area - 400) < 1e-3, `${area} m2`);
  assert.ok(drawn.reduce((sum, { faces }) => sum + faces, 0) < 700);
  assert.ok(drawn.reduce((sum, { position }) => sum + position.length / 3, 0) < parts.reduce((sum, { faces }) => sum + faces * 4, 0) * 0.7);
});

// Whether ground is drawn at a place, by some of its faces.
function isLaidAt(meshes, x, z) {
  const side = ([ax, az], [bx, bz]) => (bx - ax) * (z - az) - (bz - az) * (x - ax);
  return meshes.some(({ geometry }) => {
    const { position } = geometry?.attributes ?? {},
      index = geometry?.index?.array ?? [];
    for (let k = 0; k < index.length; k += 3) {
      const corners = [0, 1, 2].map(c => [position.array[index[k + c] * 3], position.array[index[k + c] * 3 + 2]]),
        sides = corners.map((corner, c) => side(corner, corners[(c + 1) % 3]));
      if ((sides.every(v => v >= 0) || sides.every(v => v <= 0)) && sides.some(v => v)) return true;
    }
    return false;
  });
}

test('far roads lie plainly till somebody comes near, the nearest are laid first, and before anybody is set down among them', async () => {
  const heightAt = (x, z) => 4 * Math.sin(x / 90) + 3 * Math.cos(z / 70),
    road = { line: [[-1000, 10], [1000, 40]], width: 9, surface: 'asphalt', colour: 0x555555, edge: { width: 0.2 } }, // prettier-ignore
    options = { size: 128, heightAt, round: { size: 2048, cell: 16, fine: 4, later: 200, ways: [road] } },
    jobs = landJobs(() => options),
    asked = [],
    pool = {
      pooled: () => true,
      async run(job, input) {
        if (job === 'land tile') asked.push(input.tile);
        return jobs[job](input);
      },
    },
    { tiles, first } = layCountry(options),
    land = await createLaidLand({ parent: new THREE.Group(), breathe: async () => {}, ...options, builders: pool }),
    wayTo = tile => Math.max(tiles[tile].x0, -tiles[tile].x1),
    rest = () => new Promise(resolve => setTimeout(resolve, 5));
  assert.ok(tiles.length - first > 8);
  for (let x = -1010; x < 1010; x += 37)
    for (const z of [-300, 9 + x * 0.015, 25 + x * 0.015, 700]) assert.ok(isLaidAt(land.mesh.children, x, z), `bare at ${x}, ${z}`);
  assert.deepEqual(asked, [], 'nobody is near');
  const shown = () => land.mesh.children.filter(({ visible }) => visible),
    laidIn = shown().length;
  for (let i = 0; i < 12; i++) {
    land.update(i, null, { x: 60, y: 10, z: 0 }, 0.02);
    await rest();
  }
  assert.ok(asked.length && asked.length < tiles.length - first, 'only those near');
  assert.ok(asked.every((tile, i) => !i || Math.abs(wayTo(tile)) >= Math.abs(wayTo(asked[i - 1])) - 128 * 2));
  assert.equal(shown().length, laidIn, 'each took the place of a plain one');
  const sent = asked.length,
    laying = land.laidBefore({ x: 900, z: 40 });
  assert.ok(laying);
  await laying;
  assert.equal(land.laidBefore({ x: 900, z: 40 }), null, 'all lies there now');
  assert.ok(asked.length > sent);
  land.update(1, null, { x: 60, y: 10, z: 0 }, 0.02);
  assert.equal(land.laidBefore({ x: 900, z: 40 }), null, 'they wait for whoever is about to be set down there');
  const all = land.mesh.children.length;
  land.update(1, null, { x: 900, y: 10, z: 40 }, 0.02);
  assert.ok(land.mesh.children.length < all, 'what is left far behind is let go of');
  assert.equal(shown().length, laidIn, 'and lies plainly again');
  for (let x = -1010; x < 1010; x += 37) assert.ok(isLaidAt(shown(), x, 9 + x * 0.015), `bare at ${x}`);
  land.follow({ reach: Infinity });
  for (let i = 0; i < 40; i++) {
    land.update(i, null, { x: 60, y: 10, z: 0 }, 0.02);
    await rest();
  }
  assert.equal(new Set(asked).size, tiles.length - first, 'the level that holds nothing back lays all of them');
  land.dispose();
});

test('grass tufts clear both flush and raised stonework, even across the edge of a cell', async () => {
  const cover = createNaturalCover({ country: 'lawn' });
  for (const rise of [0, 0.17]) {
    const land = await createLaidLand({
      parent: new THREE.Group(),
      breathe: async () => {},
      cover,
      size: 64,
      base: { surface: 'grass', colour: 0x446633 },
      areas: [
        {
          points: [
            [-6, -4],
            [-6, 4],
            [7.8, 4],
            [7.8, -4],
          ],
          surface: 'asphalt',
          colour: 0x555555,
          edge: { width: 0.18, rise },
        },
      ],
    });
    assert.equal(land.surfaceAt(8.1, 1), 'grass');
    assert.equal(land.growsAt(8.1, 1), false);
    assert.equal(land.growsAt(8.7, 1), true);
    assert.equal(land.growsAt(8.06, 4.2), false);
    assert.equal(land.growsAt(8.6, 4.8), true);
    land.dispose();
  }
});

test('tufts clear the ends and sides of unedged paving, including a lawn cut into it', () => {
  const land = layCountry({
    size: 64,
    areas: [
      {
        line: [
          [-6, 3],
          [7.9, 3],
        ],
        width: 2,
        surface: 'flags',
        edge: false,
      },
      {
        line: [
          [-2, 3],
          [2, 3],
        ],
        width: 3,
        surface: 'grass',
        edge: false,
      },
    ],
  });
  assert.equal(land.growsAt(8.2, 4.35, 0.5), false);
  assert.equal(land.growsAt(8.3, 4.4, 0.5), true);
  assert.equal(land.growsAt(4, 1.6, 0.5), false);
  assert.equal(land.growsAt(4, 1.6), true);
  assert.equal(land.growsAt(1.7, 3, 0.5), false);
  assert.equal(land.growsAt(2, 3, 0.5), false);
  assert.equal(land.growsAt(0, 3, 0.5), true);
  assert.equal(land.growsAt(0, 4.1, 0.5), true);
});

test('a path beside a road can have stones only along its far side', () => {
  for (const side of ['left', 'right']) {
    const path = {
        line: [
          [-5, 0],
          [5, 0],
        ],
        width: 2,
        surface: 'flags',
        colour: 0xababa9,
        rise: 0.15,
        edge: { side, width: 0.12, rise: 0.09 },
      },
      ground = layGround({ heightAt: () => 0, areas: [path], rect: { x0: -6, z0: -6, x1: 6, z1: 6 } }),
      direction = side === 'right' ? 1 : -1,
      stones = ground.edgesOf(path);
    assert.ok(stones.length && stones.every(({ from }) => from[1] === direction));
    assert.equal(ground.heightAt(0, 0.95 * direction), 0.24);
    assert.equal(ground.heightAt(0, -0.95 * direction), 0.15);
    assert.equal(ground.growsAt(0, 1.05 * direction, 0.08), false);
    assert.ok([...ground.tiles()].length);
  }
});

test('the kerbs round a visitor are worked out a few in a frame, and lie as they would have', () => {
  const line = at => Array.from({ length: 60 }, (_, i) => [-90 + i * 3, at + (i % 2)]),
    told = {
      ...{ rect: { x0: -96, z0: -96, x1: 96, z1: 96 }, heightAt: x => x * 0.02 },
      areas: [
        {
          line: line(0),
          width: 6,
          y: 1,
          surface: 'road',
          colour: 0x444444,
          edge: { width: 0.3, rise: 0.12, surface: 'granite', colour: 0x888888 },
        },
      ],
    },
    [ahead, asked] = [layGround(told), layGround(told)],
    here = { x: 10, y: 2, z: 0 };
  let clock = 0,
    most = 0,
    begun = 0;
  const count = { edgesAhead: (x, z) => ahead.edgesAhead(x, z) && (begun++, (clock += 1), true) },
    edges = createEdgesAhead(count, { reach: 60, now: () => clock });
  for (let frame = 0; frame < 40; frame++) {
    begun = 0;
    edges.follow(1 / 60, here);
    most = Math.max(most, begun);
  }
  assert.equal(most, 2, 'of a millisecond each');
  assert.equal(ahead.edgesAhead(here.x, here.z), false, 'nothing is left near by');
  for (let x = -30; x < 40; x += 0.7) for (const z of [-3, -2.9, 3, 3.1, 3.9]) assert.equal(ahead.heightAt(x, z), asked.heightAt(x, z));
});

test('shared ground corners keep every drawn triangle and its paint, on the page and in workers', async () => {
  const options = {
      size: 16,
      heightAt: (x, z) => x * z * 0.03,
      areas: [{ surface: 'flags', colour: 0x978168, points: [[-5,-4], [-1, 5], [6, 1]] }], // prettier-ignore
    },
    raw = layCountry(options).buildTile(0).parts(),
    [tile] = landJobs(() => options)['land tiles']({ share: 0, of: 1 }),
    land = await createLaidLand({ ...options, parent: new THREE.Group(), breathe: async () => {} }),
    [{ geometry }] = land.mesh.children,
    index = quadIndices(raw.faces);
  assert.deepEqual(geometry.index.array, tile.index);
  assert.deepEqual(tile.box, raw.box);
  assert.deepEqual(tile.sphere, raw.sphere);
  assert.ok(tile.position.length < raw.position.length);
  assert.ok(tile.index.length < index.length);
  const drawn = [];
  for (let i = 0; i < index.length; i += 3) {
    const triangle = index.slice(i, i + 3);
    const points = new Set(Array.from(triangle, v => raw.position.subarray(3 * v, 3 * v + 3).join(',')));
    if (points.size === 3) drawn.push(...triangle);
  }
  assert.equal(tile.index.length, drawn.length);
  for (const [name, attribute] of Object.entries({
    position: 'position',
    normal: 'normal',
    paint: 'aPaint',
    along: 'aAlong',
    kind: 'aKind',
  })) {
    const { array, itemSize } = geometry.attributes[attribute];
    assert.deepEqual(array, tile[name]);
    for (const [i, v] of drawn.entries()) {
      const start = tile.index[i] * itemSize;
      assert.deepEqual(array.subarray(start, start + itemSize), raw[name].subarray(v * itemSize, (v + 1) * itemSize));
    }
  }
  land.dispose();
});

test('a land lies only once the page has built the share it took itself, though the one worker was ready with its own long before', async () => {
  const country = layCountry({ size: 96, tile: 16, heightAt: () => 0, base: { surface: 'flags', colour: 0x888888 } }),
    work = beginLandTiles(
      {
        mostWorkers: () => 1,
        async run(_, { share, of }) {
          await null;
          return country.tiles.flatMap((_, tile) => (tile % of === share ? [{ tile }] : []));
        },
      },
      1,
    ),
    taken = [];
  let isIdle = false;
  const turns = () => new Promise(resolve => setTimeout(resolve, 2)),
    { done, help } = takeLandTiles(
      work,
      (_, tile) => taken.push(tile),
      country,
      turns,
      () => isIdle,
    );
  isIdle = true;
  void help(); // whoever is to draw it asks for it
  await done;
  assert.deepEqual(
    taken.sort((a, b) => a - b),
    country.tiles.map((_, tile) => tile),
  );
});

test('a land is handed over with its heights while its tiles are still built, and whoever draws it waits for them', async () => {
  let isIdle = false,
    begin = null;
  const options = { size: 128, tile: 32, heightAt: x => x * 0.01, base: { surface: 'flags', colour: 0x888888 } },
    country = layCountry(options),
    begun = new Promise(resolve => (begin = resolve)),
    pool = {
      pooled: () => true,
      mostWorkers: () => 2,
      async run(_, { share, of }) {
        await begun;
        return country.tiles
          .map((_, tile) => tile)
          .filter(tile => tile % of === share)
          .map(tile => ({ ...sharedCorners(country.buildTile(tile).parts(), { isOwn: true }), tile }));
      },
    },
    land = await createLaidLand({ parent: new THREE.Group(), ...options, builders: pool, breathe: async () => {}, isIdle: () => isIdle }),
    tended = [];
  assert.equal(land.mesh.children.length, 0);
  assert.ok(Math.abs(land.groundAt(20, 0) - 0.2) < 1e-6);
  land.eachTile(tile => tended.push(tile));
  isIdle = true;
  const stands = land.stands();
  begin();
  await stands;
  assert.equal(tended.length, country.tiles.length);
  assert.deepEqual(new Set(tended), new Set(land.mesh.children));
  land.dispose();
});

test('workers begin with a land the page does not know yet, and only those who have laid it cut the plain tiles far off', async () => {
  const road = z => ({ line: [[-300, z], [300, z]], width: 6, surface: 'asphalt', colour: 0x555555, edge: { width: 0.2 } }), // prettier-ignore
    options = { size: 64, heightAt: () => 0, round: { size: 768, cell: 16, fine: 2, ways: [road(0), road(300)], later: 100 } },
    country = layCountry(options),
    asked = [];
  let begin = null;
  const waits = new Promise(resolve => (begin = resolve)),
    pool = {
      pooled: () => true,
      mostWorkers: () => 3,
      async run(_, order) {
        asked.push(order.isPlain);
        await waits;
        const { share, of, isPlain } = order,
          built = [];
        for (let i = (isPlain ? country.first : 0) + share; i < (isPlain ? country.tiles.length : country.first); i += of)
          built.push({ ...sharedCorners((isPlain ? country.buildPlain(i) : country.buildTile(i)).parts(), { isOwn: true }), tile: i });
        return built.filter(({ index }) => index.length);
      },
    };
  const begun = await beginLand(pool, { hasLater: true });
  assert.deepEqual(asked, Array(6).fill(false), 'two workers, each with a few shares in hand');
  const laying = createLaidLand({ parent: new THREE.Group(), breathe: async () => {}, ...options, builders: pool, begun });
  begin();
  const land = await laying;
  assert.ok(asked.includes(true));
  const alone = await createLaidLand({ parent: new THREE.Group(), breathe: async () => {}, ...options });
  assert.equal(land.mesh.children.length, alone.mesh.children.length);
  for (const each of [land, alone]) each.dispose();
});

test('wide faces are taken apart by the squares they stand on, none lost and each within its own box', () => {
  const faces = new CityFaces();
  faces.use('asphalt', 0x888888);
  for (let x = 0; x < 400; x += 40) faces.ground([[x, 0, 10], [x + 2, 0, 10], [x, 1, 8], [x + 2, 1, 8]], [[0, 0], [1, 0], [0, 1], [1, 1]]); // prettier-ignore
  const parts = faces.parts(),
    squares = facesInSquares(parts, 120),
    places = ({ position }) => Array.from({ length: position.length / 3 }, (_, i) => position.subarray(i * 3, i * 3 + 3).join());
  assert.ok(squares.length > 2);
  assert.deepEqual(squares.flatMap(places).sort(), places(parts).sort());
  for (const { position, box, normal } of squares) {
    assert.equal(normal.length / 4, position.length / 3);
    assert.ok(position.every((value, i) => value >= box[i % 3] && value <= box[(i % 3) + 3]));
  }
});
