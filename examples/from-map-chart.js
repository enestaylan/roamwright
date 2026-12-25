/**
 * Draws map data as a map, the way it came: heights as shades with lines every ten metres, the shore, the water, the streets and
 * the plans, and a ring round each fault that was found.
 * @module
 */

const INK = { sea: '#a9c3c6', land: [214, 206, 180], hill: [150, 138, 108], line: '#8d7f62', shore: '#1f4f58', water: '#5d8f9b' };
INK.street = '#fbf7ea';
INK.kerb = '#6b6152';
INK.house = '#7c4634';
INK.fault = '#c0201c';

/**
 * Draw the data.
 * @param {HTMLCanvasElement} canvas - Where to; the map fills it.
 * @param {object} data - The data as it was given (`mapData`), before anything was mended.
 * @param {object[]} faults - What `mendMapData` found in it.
 */
export function drawChart(canvas, data, faults) {
  const { heights } = data,
    side = (heights.columns - 1) * heights.spacing,
    size = canvas.width,
    scale = size / side,
    pen = canvas.getContext('2d'),
    place = ([x, z]) => [(x - heights.x0) * scale, (z - heights.z0) * scale];
  const trace = (points, close = false) => {
    pen.beginPath();
    points.forEach((point, i) => pen[i ? 'lineTo' : 'moveTo'](...place(point)));
    if (close) pen.closePath();
  };

  // the raster itself, smoothed between its points, as a map prints it
  const measured = (i, j) => {
    const value = heights.values[Math.min(heights.rows - 1, j) * heights.columns + Math.min(heights.columns - 1, i)];
    return value === heights.missing || value > 500 ? 12 : value;
  };
  const between = (a, b, t) => a + (b - a) * t;
  const heightAt = (px, py) => {
    const u = (px / size) * (heights.columns - 1),
      v = (py / size) * (heights.rows - 1),
      [i, j] = [Math.floor(u), Math.floor(v)];
    return between(between(measured(i, j), measured(i + 1, j), u - i), between(measured(i, j + 1), measured(i + 1, j + 1), u - i), v - j);
  };
  const image = pen.createImageData(size, size),
    step = value => Math.floor(value / 10);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const height = heightAt(x, y),
        share = Math.min(1, Math.max(0, height / 70)),
        contour = height > 1 && (step(height) !== step(heightAt(x + 1, y)) || step(height) !== step(heightAt(x, y + 1)));
      for (let c = 0; c < 3; c++) image.data[(y * size + x) * 4 + c] = between(INK.land[c], INK.hill[c], share) * (contour ? 0.72 : 1);
      image.data[(y * size + x) * 4 + 3] = 255;
    }
  pen.putImageData(image, 0, 0);

  pen.lineJoin = pen.lineCap = 'round';
  const shore = (data.shores ?? []).flat(),
    past = side;
  trace([...shore, [heights.x0 + side + past, heights.z0 + side + past], [heights.x0 - past, heights.z0 + side + past]], true);
  pen.fillStyle = INK.sea;
  pen.fill();
  trace(shore);
  pen.strokeStyle = INK.shore;
  pen.lineWidth = 1.6;
  pen.stroke();
  pen.fillStyle = INK.water;
  for (const lake of data.lakes ?? []) {
    trace(lake.outline, true);
    pen.fill();
  }
  pen.strokeStyle = INK.water;
  for (const river of data.rivers ?? []) {
    trace(river.line);
    pen.lineWidth = river.width * scale;
    pen.stroke();
  }
  const widths = { main: 7.5, street: 5, lane: 3.6, track: 3, path: 1.6 };
  for (const [ink, more] of [
    [INK.kerb, 1.6],
    [INK.street, 0],
  ])
    for (const { line, kind } of data.streets ?? []) {
      if (line.length < 2) continue;
      trace(line);
      pen.setLineDash(kind === 'path' ? [4, 4] : []);
      pen.strokeStyle = ink;
      pen.lineWidth = Math.max(1, widths[kind] * scale) + more;
      pen.stroke();
    }
  pen.setLineDash([]);
  pen.strokeStyle = INK.shore;
  pen.lineWidth = Math.max(2, 4 * scale);
  for (const quay of data.quays ?? []) {
    trace(quay.line);
    pen.stroke();
  }
  pen.fillStyle = INK.house;
  for (const { outline, holes = [] } of data.footprints ?? []) {
    pen.beginPath();
    for (const ring of [outline, ...holes]) {
      ring.forEach((point, i) => pen[i ? 'lineTo' : 'moveTo'](...place(point)));
      pen.closePath();
    }
    pen.fill('evenodd');
  }
  pen.strokeStyle = INK.fault;
  pen.lineWidth = 1.8;
  for (const { at } of faults) {
    if (!at) continue;
    pen.beginPath();
    pen.arc(...place(at), Math.max(6, 13 * scale), 0, Math.PI * 2);
    pen.stroke();
  }
}
