/**
 * Self-contained 2D cartographic atlas relief painter and one-shot `OffscreenCanvas` worker bootstrapper.
 * Both exports avoid module-scope references so they run identically on the main thread and inside a
 * minified Blob Worker.
 *
 * @level page
 * @module
 */

/**
 * Paints the complete cartographic atlas ground layer (sea gradient, grid, coastline glow, land fill,
 * clipped relief mottling/rivers/plateaus/dunes/trees/peaks/extra shapes, shore fades, coastlines,
 * dashed voyage routes, and ship icons) onto `ctx`.
 *
 * @param {CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D} ctx Target 2D context.
 * @param {object} params Serializable sheet metrics, marks, palette, route colours, and optional extra shapes.
 * @param {typeof Path2D} PathCtor `Path2D` constructor for building paths when `marks.lands` is not cached.
 */
export function paintAtlasLayer(ctx, params, PathCtor) {
  const TAU = Math.PI * 2;
  const FADE_STRIPS = 24;
  const { view, sheetWidth, sheetHeight, treesFrom, shipFrom, landColor, tintMap, colors, marks, routeColors, extraShapes } = params;
  const px = view.u / view.k;
  const sees = (x, y) => x > view.x0 - 12 && x < view.x0 + view.w / view.k + 12 && y > view.z0 - 12 && y < view.z0 + view.h / view.k + 12;

  let landPath = marks.lands;
  let shorePath = marks.shores;
  if (!landPath || !shorePath) {
    landPath = new PathCtor();
    shorePath = new PathCtor();
    for (let c = 0; c < marks.coasts.length; c++) {
      const coast = marks.coasts[c];
      const { fine, fade } = coast;
      for (let i = 0; i < fine.length; i++) {
        if (i) landPath.lineTo(fine[i][0], fine[i][1]);
        else landPath.moveTo(fine[i][0], fine[i][1]);
      }
      landPath.closePath();
      if (fade && !coast.own) {
        coast.own = new PathCtor();
        for (let i = 0; i < fine.length; i++) {
          if (i) coast.own.lineTo(fine[i][0], fine[i][1]);
          else coast.own.moveTo(fine[i][0], fine[i][1]);
        }
        coast.own.closePath();
      }
      let pen = false;
      const ring = fade ? fine : [...fine, fine[0]];
      for (let i = 0; i < ring.length; i++) {
        const point = ring[i];
        const cut = fade && point[1] > fade[2] + 30;
        if (pen && !cut) shorePath.lineTo(point[0], point[1]);
        else shorePath.moveTo(point[0], point[1]);
        pen = !cut;
      }
    }
  }

  function tracePoly(pts) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
  }

  function tracePatch(m) {
    ctx.beginPath();
    ctx.ellipse(m.at[0], m.at[1], m.r[0], m.r[1], m.turn || 0, 0, TAU);
  }

  function drawPeak(x, y, size) {
    ctx.fillStyle = 'rgba(238,228,196,.75)';
    tracePoly([x - size, y, x - 0.1 * size, y - 1.25 * size, x + 0.15 * size, y - 0.5 * size, x - 0.1 * size, y]);
    ctx.fill();
    ctx.fillStyle = 'rgba(74,56,34,.62)';
    tracePoly([x - 0.1 * size, y - 1.25 * size, x + size, y, x - 0.1 * size, y, x + 0.15 * size, y - 0.5 * size]);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - size, y);
    ctx.lineTo(x - 0.1 * size, y - 1.25 * size);
    ctx.lineTo(x + size, y);
    ctx.stroke();
  }

  function drawTree(x, y, size) {
    ctx.fillStyle = 'rgba(64,92,52,.9)';
    ctx.beginPath();
    ctx.arc(x, y - size, size, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(36,54,32,.55)';
    ctx.beginPath();
    ctx.arc(x, y - size, size, 0.15, Math.PI - 0.55);
    ctx.fill();
  }

  function drawDune(x, y, size) {
    ctx.beginPath();
    ctx.moveTo(x - size, y);
    ctx.quadraticCurveTo(x - 0.1 * size, y - 0.9 * size, x + size, y);
    ctx.stroke();
    ctx.fillRect(x - 0.2 * size, y + 0.3 * size, 0.14 * size, 0.14 * size);
    ctx.fillRect(x + 0.45 * size, y + 0.5 * size, 0.14 * size, 0.14 * size);
  }

  function drawRouteGlyph(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.lineJoin = 'round';
    ctx.fillStyle = colors.paper;
    ctx.strokeStyle = colors.ink;
    ctx.lineWidth = 1.2;
    tracePoly([-6, 1.5, 6, 1.5, 4, 5, -4, 5]);
    ctx.fill();
    ctx.stroke();
    tracePoly([-3.6, -6, 3.6, -6, 4.2, 0, -4.2, 0]);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function seaFill() {
    const sea = ctx.createRadialGradient(
      sheetWidth * 0.5,
      sheetHeight * (600 / 1300),
      sheetWidth * 0.1,
      sheetWidth * 0.5,
      sheetHeight * 0.5,
      sheetHeight,
    );
    sea.addColorStop(0, '#16303a');
    sea.addColorStop(1, '#0d1a20');
    return sea;
  }

  ctx.setTransform(view.k, 0, 0, view.k, -view.x0 * view.k, -view.z0 * view.k);
  ctx.fillStyle = seaFill();
  ctx.fillRect(-sheetWidth, -sheetWidth, sheetWidth * 3, sheetHeight + sheetWidth * 2);
  ctx.strokeStyle = 'rgba(255,255,255,.035)';
  ctx.lineWidth = px;
  ctx.beginPath();
  for (let column = 100; column < sheetWidth; column += 100) {
    ctx.moveTo(column, 0);
    ctx.lineTo(column, sheetHeight);
    if (column < sheetHeight) {
      ctx.moveTo(0, column);
      ctx.lineTo(sheetWidth, column);
    }
  }
  ctx.stroke();

  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(96,160,184,.09)';
  for (const width of [34, 20, 9]) {
    ctx.lineWidth = width;
    ctx.stroke(landPath);
  }
  ctx.fillStyle = landColor;
  ctx.fill(landPath);

  ctx.save();
  ctx.clip(landPath);
  for (let i = 0; i < marks.mottle.length; i++) {
    const mark = marks.mottle[i];
    ctx.fillStyle = mark.dark ? 'rgba(70,58,34,.06)' : 'rgba(236,224,180,.07)';
    ctx.beginPath();
    ctx.ellipse(mark.x, mark.y, mark.r * 1.6, mark.r, mark.turn, 0, TAU);
    ctx.fill();
  }
  for (const [width, alpha] of [
    [16, 0.16],
    [6, 0.2],
  ]) {
    ctx.strokeStyle = `rgba(52,40,20,${alpha})`;
    ctx.lineWidth = width;
    ctx.stroke(landPath);
  }
  for (let i = 0; i < marks.relief.length; i++) {
    const mark = marks.relief[i];
    if (tintMap[mark.k]) {
      tracePatch(mark);
      ctx.fillStyle = tintMap[mark.k];
      ctx.fill();
    }
  }
  ctx.strokeStyle = '#4f8fae';
  ctx.lineWidth = Math.max(1.1 * px, 0.9);
  for (let i = 0; i < marks.rivers.length; i++) {
    const r = marks.rivers[i];
    ctx.beginPath();
    for (let j = 0; j < r.length; j++) ctx.lineTo(r[j][0], r[j][1]);
    ctx.stroke();
  }
  ctx.strokeStyle = colors.reliefInk;
  ctx.lineWidth = Math.max(0.7 * px, 0.22);
  ctx.beginPath();
  for (let i = 0; i < marks.relief.length; i++) {
    const mark = marks.relief[i];
    if (mark.k !== 'plateau') continue;
    const cosTurn = Math.cos(mark.turn || 0);
    const sinTurn = Math.sin(mark.turn || 0);
    const n = Math.round((mark.r[0] + mark.r[1]) * 1.1);
    for (let j = 0; j < n; j++) {
      const a = (j / n) * TAU;
      const x = Math.cos(a) * mark.r[0];
      const y = Math.sin(a) * mark.r[1];
      const l = 1 + (j % 3 === 0 ? 4.4 : 2.8) / Math.hypot(x, y);
      ctx.moveTo(mark.at[0] + x * cosTurn - y * sinTurn, mark.at[1] + x * sinTurn + y * cosTurn);
      ctx.lineTo(mark.at[0] + (x * cosTurn - y * sinTurn) * l, mark.at[1] + (x * sinTurn + y * cosTurn) * l);
    }
  }
  ctx.stroke();
  for (let i = 0; i < marks.relief.length; i++) {
    const m = marks.relief[i];
    if (m.k === 'water') {
      tracePatch(m);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = ctx.fillStyle = colors.duneInk;
  for (let i = 0; i < marks.dunes.length; i++) {
    const d = marks.dunes[i];
    if (sees(d.x, d.y)) drawDune(d.x, d.y, d.s);
  }
  if (px < treesFrom) {
    for (let i = 0; i < marks.trees.length; i++) {
      const t = marks.trees[i];
      if (sees(t.x, t.y)) drawTree(t.x, t.y, t.s);
    }
  }
  ctx.strokeStyle = colors.reliefInk;
  ctx.lineWidth = Math.max(0.6 * px, 0.2);
  ctx.lineJoin = 'round';
  for (let i = 0; i < marks.peaks.length; i++) {
    const p = marks.peaks[i];
    if (sees(p.x, p.y)) drawPeak(p.x, p.y, p.s);
  }
  if (extraShapes) {
    for (let i = 0; i < extraShapes.length; i++) {
      const shape = extraShapes[i];
      if (shape.fill) ctx.fillStyle = shape.fill;
      ctx.beginPath();
      if (shape.kind === 'ellipse') ctx.ellipse(shape.x, shape.y, shape.rx, shape.ry, shape.rot || 0, 0, TAU);
      else for (let j = 0; j < shape.pts.length; j++) ctx.lineTo(shape.pts[j][0], shape.pts[j][1]);
      ctx.fill();
    }
  }
  if (params.drawExtraClipped) params.drawExtraClipped(ctx, marks, view);
  ctx.restore();

  ctx.fillStyle = seaFill();
  for (let c = 0; c < marks.coasts.length; c++) {
    const { fade, own } = marks.coasts[c];
    if (!fade) continue;
    const [x0, x1, y0, y1] = fade;
    const step = (y1 - y0) / FADE_STRIPS;
    ctx.save();
    ctx.clip(own);
    for (let i = 0; i < FADE_STRIPS; i++) {
      ctx.globalAlpha = (i + 1) / FADE_STRIPS;
      ctx.fillRect(x0, y0 + i * step, x1 - x0, i === FADE_STRIPS - 1 ? sheetHeight : step);
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = '#231d13';
  ctx.lineWidth = 1.2 * px;
  ctx.stroke(shorePath);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < marks.routes.length; i++) {
    const route = marks.routes[i];
    ctx.beginPath();
    ctx.moveTo(route.pts[0][0], route.pts[0][1]);
    for (let j = 1; j < route.pts.length - 1; j++) {
      const a = route.pts[j];
      const b = route.pts[j + 1];
      const end = j === route.pts.length - 2;
      ctx.quadraticCurveTo(a[0], a[1], end ? b[0] : (a[0] + b[0]) / 2, end ? b[1] : (a[1] + b[1]) / 2);
    }
    if (route.pts.length === 2) ctx.lineTo(route.pts[1][0], route.pts[1][1]);
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(8,18,22,.55)';
    ctx.lineWidth = 2.6 * px;
    ctx.stroke();
    ctx.setLineDash([5 * px, 4.5 * px]);
    ctx.strokeStyle = routeColors[i];
    ctx.lineWidth = 1.2 * px;
    ctx.stroke();
  }
  ctx.setLineDash([]);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < marks.routes.length; i++) {
    const r = marks.routes[i];
    if (r.len * view.k >= shipFrom * view.u) {
      drawRouteGlyph((r.mid[0] - view.x0) * view.k, (r.mid[1] - view.z0) * view.k, view.u * 0.8);
    }
  }
}

/**
 * Worker entry point serialized into a Blob Worker alongside `paintAtlasLayer`. Rasterizes the complex
 * clipped relief on a CPU-backed `OffscreenCanvas`, copies into a default GPU-backed `OffscreenCanvas`
 * on the worker's own IPC channel, and transfers the resulting `ImageBitmap`.
 *
 * @param {typeof paintAtlasLayer} paintFn Self-contained atlas layer painter passed in by the Blob wrapper.
 */
export function atlasWorkerMain(paintFn) {
  self.onmessage = event => {
    const { key, params } = event.data;
    try {
      const width = params.view.w;
      const height = params.view.h;
      const cpuCanvas = new OffscreenCanvas(width, height);
      const cpuCtx = cpuCanvas.getContext('2d', { willReadFrequently: true });
      if (!cpuCtx) {
        self.postMessage({ key, error: 'no 2d context' });
        return;
      }
      paintFn(cpuCtx, params, Path2D);
      let bitmap;
      try {
        const gpuCanvas = new OffscreenCanvas(width, height);
        const gpuCtx = gpuCanvas.getContext('2d');
        if (gpuCtx) {
          gpuCtx.drawImage(cpuCanvas, 0, 0);
          bitmap = gpuCanvas.transferToImageBitmap();
        }
      } catch {
        // fall back to transferring directly from the CPU canvas
      }
      if (!bitmap) bitmap = cpuCanvas.transferToImageBitmap();
      cpuCanvas.width = cpuCanvas.height = 0;
      self.postMessage({ key, bitmap }, [bitmap]);
    } catch (err) {
      self.postMessage({ key, error: String(err?.message || err) });
    }
  };
}
