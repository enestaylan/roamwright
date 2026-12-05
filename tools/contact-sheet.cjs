// Composes an array of captured frames into a labelled JPEG contact sheet on disk.
'use strict';
const fs = require('fs');

/**
 * Computes pixel dimensions for a contact sheet grid.
 *
 * @param {number} count Number of tiles.
 * @param {number} columns Tiles per row.
 * @param {object} [options]
 * @param {number} [options.cellWidth=760]
 * @param {number} [options.cellHeight=428]
 * @param {number} [options.labelHeight=26]
 * @param {number} [options.pad=8]
 * @returns {{ rows: number, width: number, height: number }}
 */
function sheetDimensions(count, columns, { cellWidth = 760, cellHeight = 428, labelHeight = 26, pad = 8 } = {}) {
  const rows = Math.ceil(count / columns);
  return {
    rows,
    width: pad + columns * (cellWidth + pad),
    height: pad + rows * (cellHeight + labelHeight + pad),
  };
}

/**
 * Composes tiles (`{ dataUrl | image, label | caption, warned }`) into a JPEG contact sheet on disk.
 *
 * @param {object} browser Playwright browser instance.
 * @param {Array<object>} tiles Each tile has `dataUrl` (or raw JPEG base64 `image`) and `label` (or `caption`).
 * @param {string} outPath Destination file path.
 * @param {object} [options]
 * @param {number} [options.columns=2]
 * @param {number} [options.cellWidth=600]
 * @param {number} [options.cellHeight=338]
 * @param {number} [options.labelHeight=30]
 * @param {number} [options.pad=12]
 * @param {number} [options.quality=0.86]
 * @param {string} [options.background='#0d1014']
 * @param {string} [options.font='600 12px ui-monospace, SFMono-Regular, Menlo, monospace']
 * @param {boolean} [options.labelBar=true] Draws a tinted bar behind each label (highlight warned tiles in red).
 * @param {'below'|'overlay'} [options.labelPosition='below']
 */
async function writeContactSheet(
  browser,
  tiles,
  outPath,
  {
    columns = 2,
    cellWidth = 600,
    cellHeight = 338,
    labelHeight = 30,
    pad = 12,
    quality = 0.86,
    background = '#0d1014',
    font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace',
    labelBar = true,
    labelPosition = 'below',
  } = {},
) {
  if (!tiles.length) return;
  const effectiveLabelH = labelPosition === 'below' ? labelHeight : 0;
  const { width, height } = sheetDimensions(tiles.length, columns, {
    cellWidth,
    cellHeight,
    labelHeight: effectiveLabelH,
    pad,
  });
  const items = tiles.map(tile => ({
    src: tile.dataUrl || 'data:image/jpeg;base64,' + tile.image,
    label: tile.caption ?? tile.label ?? '',
    warned: !!tile.warned,
  }));
  const page = await browser.newPage({ viewport: { width: Math.min(1480, Math.max(800, width)), height: 900 } });
  const jpgBase64 = await page.evaluate(
    async ({ list, cols, cw, ch, lh, p, w, h, q, bg, fontSpec, bar, pos }) => {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const g = canvas.getContext('2d');
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.font = fontSpec;
      for (let i = 0; i < list.length; i++) {
        const col = i % cols,
          row = Math.floor(i / cols),
          x = p + col * (cw + p),
          y = p + row * (ch + lh + p),
          item = list[i];
        const img = new Image();
        img.src = item.src;
        await img.decode();
        g.drawImage(img, x, y, cw, ch);
        if (pos === 'overlay') {
          g.save();
          g.font = 'bold 14px sans-serif';
          g.textBaseline = 'top';
          g.shadowColor = '#000';
          g.shadowBlur = 3;
          g.fillStyle = '#fff';
          g.fillText(item.label, x + 6, y + 4);
          g.restore();
        } else if (bar) {
          g.fillStyle = item.warned ? '#3b1d1d' : '#181d24';
          g.fillRect(x, y + ch, cw, lh);
          g.fillStyle = item.warned ? '#ff9b8a' : '#dce4ee';
          g.textBaseline = 'middle';
          g.fillText(item.label, x + 8, y + ch + lh / 2, cw - 16);
        } else {
          g.fillStyle = '#e8e8e8';
          g.textBaseline = 'alphabetic';
          g.fillText(item.label, x + 6, y + ch + 19);
        }
      }
      return canvas.toDataURL('image/jpeg', q).split(',')[1];
    },
    {
      list: items,
      cols: columns,
      cw: cellWidth,
      ch: cellHeight,
      lh: effectiveLabelH,
      p: pad,
      w: width,
      h: height,
      q: quality,
      bg: background,
      fontSpec: font,
      bar: labelBar,
      pos: labelPosition,
    },
  );
  fs.writeFileSync(outPath, Buffer.from(jpgBase64, 'base64'));
  await page.close();
}

module.exports = { sheetDimensions, writeContactSheet };
