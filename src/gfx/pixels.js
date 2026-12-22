// Text grid -> canvas (the demo's mk/paint idea). Art files are described in contracts.js item 5.

/** Parses one art file into blocks: { id, width, height, legend, rows }. */
export function parseArt(text, fileName = 'art') {
  const blocks = [];
  let block = null;
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd();
    if (line.startsWith('# id:')) {
      block = { id: line.slice(5).trim(), width: 16, height: 16, legend: {}, rows: [] };
      blocks.push(block);
    } else if (!line || !block) {
      continue;
    } else if (line.startsWith('# size:')) {
      [block.width, block.height] = line.slice(7).trim().split('x').map(Number);
    } else if (line.startsWith('# legend:')) {
      for (const pair of line.slice(9).trim().split(/\s+/)) {
        const at = pair.indexOf('=', 1);
        block.legend[pair.slice(0, at)] = pair.slice(at + 1);
      }
    } else {
      block.rows.push(line);
    }
  }
  for (const { id, width, height, rows, legend } of blocks) {
    const sized = rows.length === height && rows.every((row) => row.length === width);
    if (!sized) throw new Error(`${fileName}: ${id} does not match its size`);
    const unknown = [...rows.join('')].find((ch) => !(ch in legend));
    if (unknown) throw new Error(`${fileName}: ${id} uses '${unknown}', which is not in its legend`);
  }
  return blocks;
}

/**
 * Paints character rows. `colorOf(ch)` returns a colour, or anything falsy / 'none' to leave the
 * pixel clear.
 */
export function paint(rows, colorOf, flip = false) {
  const canvas = document.createElement('canvas');
  const width = rows[0].length;
  canvas.width = width;
  canvas.height = rows.length;
  const context = canvas.getContext('2d');
  rows.forEach((row, y) => {
    for (let x = 0; x < width; x += 1) {
      const color = colorOf(row[x]);
      if (!color || color === 'none') continue;
      context.fillStyle = color;
      context.fillRect(flip ? width - 1 - x : x, y, 1, 1);
    }
  });
  return canvas;
}
