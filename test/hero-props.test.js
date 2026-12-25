import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from 'roamwright';
import { catenaryCanvas, contactShadowPad, contactShadowSkirt } from 'roamwright/geometry/cloth/catenary-canvas.js';
import { buildCardEmblem, CARD_SIGILS } from 'roamwright/geometry/rooms/card-emblem.js';

function assertOutwardWinding(parts, label) {
  const { position, normal } = parts;
  for (let i = 0; i < position.length; i += 9) {
    const ux = position[i + 3] - position[i];
    const uy = position[i + 4] - position[i + 1];
    const uz = position[i + 5] - position[i + 2];
    const vx = position[i + 6] - position[i];
    const vy = position[i + 7] - position[i + 1];
    const vz = position[i + 8] - position[i + 2];
    const cx = uy * vz - uz * vy;
    const cy = uz * vx - ux * vz;
    const cz = ux * vy - uy * vx;
    const area2 = Math.hypot(cx, cy, cz);
    if (area2 < 1e-10) continue;
    const dot = cx * normal[i] + cy * normal[i + 1] + cz * normal[i + 2];
    assert.ok(dot > 0, `${label}: triangle at vertex ${i / 3} has inverted winding (dot=${dot})`);
  }
}

test('catenaryCanvas sags naturally between corners, darkens panel seams, and supports low-poly LODs', () => {
  const corners = [
    [-2, 2.5, -1.5],
    [2, 2.5, -1.5],
    [2, 2.5, 1.5],
    [-2, 2.5, 1.5],
  ];
  const detailed = new GeometryBuilder();
  catenaryCanvas(detailed, corners, {
    columns: 8,
    rows: 6,
    sag: 0.24,
    scallopU: 0.06,
    scallopV: 0.05,
    panelsU: 4,
    seamDarken: 0.22,
    reefBands: [0.5],
    color: [0.7, 0.65, 0.55],
    back: true,
  });

  const parts = detailed.parts();
  // 8 * 6 cells * 2 triangles * 2 sides * 3 vertices = 576 vertices
  assert.equal(parts.position.length / 3, 8 * 6 * 2 * 2 * 3);

  let minY = Infinity;
  let minRed = Infinity;
  let maxRed = -Infinity;
  for (let i = 0; i < parts.position.length; i += 3) {
    assert.ok(Number.isFinite(parts.position[i]) && Number.isFinite(parts.position[i + 1]) && Number.isFinite(parts.position[i + 2]));
    const nLen = Math.hypot(parts.normal[i], parts.normal[i + 1], parts.normal[i + 2]);
    assert.ok(Math.abs(nLen - 1) < 1e-4, `expected unit normal, got ${nLen}`);
    if (parts.position[i + 1] < minY) minY = parts.position[i + 1];
    if (parts.color[i] < minRed) minRed = parts.color[i];
    if (parts.color[i] > maxRed) maxRed = parts.color[i];
  }

  // Gravity sag drops the interior noticeably below the 2.5 m corner anchors.
  assert.ok(minY < 2.28, `expected catenary sag below 2.28 m, got ${minY}`);
  // Seam and hem darkening produce measurable tonal contrast across vertex colours.
  assert.ok(maxRed - minRed > 0.12, `expected seam darkening contrast, got ${maxRed - minRed}`);

  // Verify wind belly displaces a vertical sail along the supplied bellyDir.
  const sail = new GeometryBuilder();
  catenaryCanvas(
    sail,
    [
      [-2, 5, 0],
      [2, 5, 0],
      [2, 1, 0],
      [-2, 1, 0],
    ],
    {
      columns: 6,
      rows: 4,
      sag: 0,
      belly: 0.6,
      bellyDir: [0, 0, -1],
      color: [0.8, 0.78, 0.72],
    },
  );
  let minZ = Infinity;
  const sailPos = sail.parts().position;
  for (let i = 2; i < sailPos.length; i += 3) {
    if (sailPos[i] < minZ) minZ = sailPos[i];
  }
  assert.ok(minZ < -0.5, `expected wind belly forward past -0.5 m, got ${minZ}`);

  const far = new GeometryBuilder();
  catenaryCanvas(far, corners, {
    columns: 2,
    rows: 2,
    sag: 0.15,
    color: [0.7, 0.65, 0.55],
    back: false,
  });
  assert.equal(far.parts().position.length / 3, 2 * 2 * 2 * 3);

  assert.throws(() => catenaryCanvas(far, [corners[0], corners[1]], { color: [0.5, 0.5, 0.5] }), RangeError);
});

test('contactShadowSkirt darkens the ground seam and contactShadowPad emits clean UV and shaded pads', () => {
  const skirt = new GeometryBuilder();
  contactShadowSkirt(skirt, {
    shape: 'round',
    radiusX: 0.35,
    radiusZ: 0.35,
    height: 0.1,
    flare: 0.02,
    segments: 8,
    color: [0.6, 0.5, 0.4],
    bottomFactor: 0.4,
  });
  const skirtParts = skirt.parts();
  assert.equal(skirtParts.position.length / 3, 8 * 6);
  assertOutwardWinding(skirtParts, 'round skirt');
  let footLum = 0;
  let topLum = 0;
  let footCount = 0;
  let topCount = 0;
  for (let i = 0; i < skirtParts.position.length; i += 3) {
    const y = skirtParts.position[i + 1];
    const lum = skirtParts.color[i] + skirtParts.color[i + 1] + skirtParts.color[i + 2];
    if (y < 0.05) {
      footLum += lum;
      footCount++;
    } else {
      topLum += lum;
      topCount++;
    }
  }
  assert.ok(footLum / footCount < (topLum / topCount) * 0.6, 'skirt base must be noticeably darker than upper rim');

  const rectSkirt = new GeometryBuilder();
  contactShadowSkirt(rectSkirt, { shape: 'rect', width: 1.2, depth: 0.8, height: 0.08, color: [0.5, 0.4, 0.3] });
  const rectSkirtParts = rectSkirt.parts();
  assert.equal(rectSkirtParts.position.length / 3, 4 * 6);
  assertOutwardWinding(rectSkirtParts, 'rect skirt');

  const uvPad = new GeometryBuilder();
  contactShadowPad(uvPad, { x: 1, y: 0.02, z: -2, width: 2, depth: 1.5, mode: 'uv', pattern: 1 });
  const uvParts = uvPad.parts();
  assert.equal(uvParts.position.length / 3, 6);
  assertOutwardWinding(uvParts, 'uv pad');
  for (let i = 0; i < uvParts.normal.length; i += 3) {
    assert.deepEqual([uvParts.normal[i], uvParts.normal[i + 1], uvParts.normal[i + 2]], [0, 1, 0]);
    assert.equal(uvParts.color[i + 2], 1);
  }

  const shadedPad = new GeometryBuilder();
  contactShadowPad(shadedPad, { width: 1.4, depth: 1.2, mode: 'shaded', segments: 10 });
  const shadedParts = shadedPad.parts();
  assert.equal(shadedParts.position.length / 3, 10 * 3);
  assertOutwardWinding(shadedParts, 'shaded pad');
});

test('buildCardEmblem generates valid layered geometry for every preset sigil in flat and upright orientations', () => {
  assert.ok(Object.keys(CARD_SIGILS).length >= 6);
  const vertexCounts = new Set();

  for (const [motif, sigil] of Object.entries(CARD_SIGILS)) {
    const flat = new GeometryBuilder();
    buildCardEmblem(flat, {
      sigil,
      width: 0.18,
      length: 0.28,
      thickness: 0.006,
      orientation: 'flat',
      includeBack: true,
    });
    const parts = flat.parts();
    const count = parts.position.length / 3;
    assert.ok(count > 90 && count < 600, `expected balanced vertex count for motif ${motif}, got ${count}`);
    assertOutwardWinding(parts, `flat card ${motif}`);
    vertexCounts.add(count);

    for (let i = 0; i < parts.position.length; i += 3) {
      assert.ok(Number.isFinite(parts.position[i]) && Number.isFinite(parts.position[i + 1]) && Number.isFinite(parts.position[i + 2]));
      const nLen = Math.hypot(parts.normal[i], parts.normal[i + 1], parts.normal[i + 2]);
      assert.ok(Math.abs(nLen - 1) < 1e-4, `expected unit normal for motif ${motif}, got ${nLen}`);
    }
  }
  assert.ok(vertexCounts.size >= 4, 'motifs should generate distinct heraldic silhouettes');

  // Verify upright orientation faces +Z and omitting the back reduces triangle count cleanly.
  const uprightFull = new GeometryBuilder();
  buildCardEmblem(uprightFull, {
    sigil: CARD_SIGILS.tower,
    orientation: 'upright',
    width: 0.42,
    length: 0.66,
    thickness: 0.02,
    includeBack: true,
  });
  const uprightFrontOnly = new GeometryBuilder();
  buildCardEmblem(uprightFrontOnly, {
    sigil: CARD_SIGILS.tower,
    orientation: 'upright',
    width: 0.42,
    length: 0.66,
    thickness: 0.02,
    includeBack: false,
  });
  assert.ok(uprightFull.parts().position.length > uprightFrontOnly.parts().position.length);

  const uprightParts = uprightFull.parts();
  assertOutwardWinding(uprightParts, 'upright card');
  let hasFrontZ = false;
  let hasBackZ = false;
  for (let i = 0; i < uprightParts.normal.length; i += 3) {
    if (uprightParts.normal[i + 2] > 0.9) hasFrontZ = true;
    if (uprightParts.normal[i + 2] < -0.9) hasBackZ = true;
  }
  assert.ok(hasFrontZ && hasBackZ, 'two-sided upright card should emit +Z and -Z faces');
});

test("buildCardEmblem draws a caller's own sigil with the card's helpers, palette and lifts", () => {
  const seen = {};
  const star = (draw, palette, centreV) => {
    Object.assign(seen, { lift: draw.lift, palette, centreV });
    draw.diamond(0, centreV, 0.3, 0.3, draw.lift.main, palette.sigil);
    draw.disc(0, centreV, 0.1, 0.1, 6, draw.lift.high, palette.highlight);
  };
  const plain = new GeometryBuilder();
  buildCardEmblem(plain, { sigil: () => {}, sigilColor: [0.2, 0.4, 0.6], thickness: 0.01 });
  const starred = new GeometryBuilder();
  buildCardEmblem(starred, { sigil: star, sigilColor: [0.2, 0.4, 0.6], thickness: 0.01 });
  // A lozenge is two triangles and a six-sided disc six more.
  assert.equal(starred.parts().position.length - plain.parts().position.length, (2 + 6) * 9);
  assert.deepEqual(seen.palette.sigil, [0.2, 0.4, 0.6]);
  assert.ok(seen.lift.back < seen.lift.main && seen.lift.main < seen.lift.high && seen.lift.step > 0);
  assert.ok(seen.centreV < 0 && seen.centreV > -0.2, 'the sigil sits a little above the middle of the card');

  // With no sigil, the seed picks one of the presets.
  const bySeed = new GeometryBuilder();
  buildCardEmblem(bySeed, { seed: 2 });
  const byPreset = new GeometryBuilder();
  buildCardEmblem(byPreset, { seed: 2, sigil: Object.values(CARD_SIGILS)[2] });
  assert.deepEqual(bySeed.parts().position, byPreset.parts().position);
});
