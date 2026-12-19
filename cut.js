"use strict";

// One sample covers three columns and two lines. Each character cell
// is twice as tall as it is wide, preserving the painting's proportions.
const columns = painting.width * 3;
const rows = painting.height * 2;
const samples = Uint8Array.from(atob(painting.samples), ch => ch.charCodeAt(0));
const colors = atob(painting.inks);
const paper = writings.map(({ text }) => text.replace(/\s+/g, " "));
const total = paper.reduce((size, book) => size + book.length, 0);

function integer(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function seamLimit(width) {
  return Math.floor(width * .42);
}

// Reserve both jagged edges before cutting. Even a short poem must contain
// the whole piece, with one fixed line width and a single source title.
function source(width, height) {
  const pad = seamLimit(width);
  const span = width + 2 * pad;
  let book;
  do {
    let index = integer(0, total - 1);
    book = 0;
    while (index >= paper[book].length) index -= paper[book++].length;
  } while (paper[book].length < span * height);
  const length = paper[book].length;
  const stride = Math.min(integer(54, 86), Math.floor((length - span) / (height - 1)));
  const start = integer(pad, length - (height - 1) * stride - width - pad);
  return { book, stride, start };
}

function sample(x, y) {
  return 3 * (Math.floor(y / 2) * painting.width + Math.floor(x / 3));
}

function cutPage() {
  const lines = Array.from({ length: rows }, () => []);
  const pieces = [];

  // Stagger the horizontal cuts. Splitting left before right keeps all the
  // fragments in reading order without requiring a second layout pass.
  function split(x, y, width, height) {
    if (height >= 6 && (width < 22 || height * 4 > width)) {
      const half = Math.max(3, Math.round(height * .36));
      const top = integer(half, height - half);
      split(x, y, width, top);
      split(x, y + top, width, height - top);
    } else if (width >= 18 && (height > 5 || width > integer(16, 30))) {
      const half = Math.max(8, Math.round(width * .34));
      const left = integer(half, width - half);
      split(x, y, left, height);
      split(x + left, y, width - left, height);
    } else {
      const piece = { id: pieces.length, x, y, width, ...source(width, height), neighbours: new Set(), r: 0, g: 0, b: 0, area: 0 };
      pieces.push(piece);
      for (let row = y; row < y + height; row++) lines[row].push({ piece });
    }
  }
  split(0, 0, columns, rows);

  // Move each shared seam just once. Both neighbours use it, and each
  // keeps a central strip in common with its own previous and next lines.
  lines.forEach((line, y) => {
    let x = 0;
    for (let i = 0; i < line.length; i++) {
      const cut = line[i];
      const p = cut.piece;
      const next = line[i + 1]?.piece;
      let end = columns;
      if (next) {
        const offset = seamLimit(Math.min(p.width, next.width));
        end = next.x + integer(-offset, offset);
        // Keep a step in the cut even when a random edge repeats.
        while (end === p.right || end === next.left) {
          end = end === next.x + offset ? next.x - offset : end + 1;
        }
        p.right = next.left = end;
      }
      const start = p.start + (y - p.y) * p.stride + x - p.x;
      cut.x = x;
      cut.text = paper[p.book].slice(start, start + end - x);
      if (i) p.neighbours.add(line[i - 1].piece);
      if (y === p.y && y > 0) {
        for (const above of lines[y - 1]) {
          if (above.x >= end) break;
          if (above.x + above.text.length > x) {
            if (p.id > above.piece.id) p.neighbours.add(above.piece);
            else above.piece.neighbours.add(p);
          }
        }
      }
      for (let j = x; j < end; j++) {
        const pixel = sample(j, y);
        p.r += samples[pixel];
        p.g += samples[pixel + 1];
        p.b += samples[pixel + 2];
      }
      p.area += end - x;
      x = end;
    }
  });

  // Assign real, distinct colours without replacement. Use warmer swatches
  // for the figure and cooler ones for shadows. Ink density carries the tone.
  const inks = Array.from({ length: colors.length / 3 }, (_, i) => i * 3);
  for (const p of pieces) {
    const r = p.r / p.area, g = p.g / p.area, b = p.b / p.area;
    const tone = Math.min(1, Math.max(.035, (.25*r + .65*g + .1*b - 11) / 146));
    const warmth = Math.max(0, Math.min(180, (r - b) * 1.65 + integer(-35, 54)));
    let best, distance = Infinity;
    for (let n = 0; n < 14; n++) {
      const choice = integer(0, inks.length - 1);
      const idx = inks[choice];
      const red = colors.charCodeAt(idx), green = colors.charCodeAt(idx + 1), blue = colors.charCodeAt(idx + 2);
      let delta = Math.abs(red - blue - warmth);
      // Adjacent pieces in similar parts of the painting still need a visible seam.
      for (const neighbour of p.neighbours) {
        const [nr, ng, nb] = neighbour.rgb;
        const contrast = Math.abs(red - nr) + Math.abs(green - ng) + Math.abs(blue - nb);
        delta += Math.max(0, 106 - contrast) * 2;
      }
      if (delta < distance) {
        best = choice;
        distance = delta;
      }
    }
    const ink = inks[best];
    inks[best] = inks[inks.length - 1];
    inks.pop();
    p.rgb = [0, 1, 2].map(c => colors.charCodeAt(ink + c));
    p.ink = 'rgb(' + p.rgb.join(',') + ')';
    p.tone = tone;
    // Tint the small print with the local pigment. Its lightness still
    // comes from the coverage of each letter.
    const brightness = .25 * p.rgb[0] + .65 * p.rgb[1] + .1 * p.rgb[2];
    const gain = brightness / Math.max(16, .25 * r + .65 * g + .1 * b);
    p.tint = [r, g, b].map((value, c) => .8 * value * gain + .2 * p.rgb[c]);
    p.pressure = 1.38 / brightness;
    p.neighbours.clear();
  }
  return { lines, pieces };
}
