import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";

// Exercise the exact browser scripts with no DOM or network dependency.
const scripts = ["assets/blake.js", "assets/palette.js", "cut.js"]
  .map(path => readFileSync(new URL("../" + path, import.meta.url), "utf8"));
const { cutPage, writings, paper, columns, rows, colors } = runInNewContext(
  scripts.join("\n") + "\n({ cutPage, writings, paper, columns, rows, colors })", { atob }
);

const inks = new Set();
for (let i = 0; i < colors.length; i += 3) inks.add(colors.slice(i, i + 3));

test("a title and optional collection or part identify every source", () => {
  const labels = new Set();
  for (const [index, { title, section, text }] of writings.entries()) {
    assert(title.trim() && text.trim());
    assert.equal(paper[index], text.replace(/\s+/g, " "));
    labels.add([title, section].join(" / "));
  }
  assert.equal(labels.size, writings.length);
  assert(labels.has("The Lamb / Songs of Innocence"));
  assert(labels.has("London / Songs of Experience"));
  assert(labels.has("Jerusalem / Chapter 4"));
  assert(labels.has("Vala, or The Four Zoas / Night 9"));
});

test("each shuffle cuts a complete, interlocking page from Blake", () => {
  let previous;
  for (let pass = 0; pass < 3; pass++) {
    const { lines, pieces } = cutPage();
    assert.equal(lines.length, rows);
    assert.equal(new Set(pieces.map(piece => piece.ink)).size, pieces.length);
    const shapes = pieces.map(() => []);
    for (const [y, line] of lines.entries()) {
      let column = 0;
      for (const { piece, x, text } of line) {
        assert.equal(x, column);
        assert(text.length > 0);
        const start = piece.start + (y - piece.y) * piece.stride + x - piece.x;
        assert(start >= 0 && start + text.length <= paper[piece.book].length);
        assert.equal(text, paper[piece.book].slice(start, start + text.length));
        column += text.length;
        shapes[piece.id].push([x, column]);
      }
      assert.equal(column, columns);
    }
    for (const piece of pieces) {
      const shape = shapes[piece.id];
      assert(inks.has(String.fromCharCode(...piece.rgb)));
      assert(shape.length >= 3 && shape.length <= 5);
      assert(new Set(shape.map(String)).size > 1);
      // Every partial line has a common vertical strip with all its siblings.
      const left = Math.max(...shape.map(([start]) => start));
      const right = Math.min(...shape.map(([, end]) => end));
      assert(left < right);
    }
    if (previous) {
      assert.notDeepEqual(shapes.slice(0, 10), previous.shapes);
      assert.notEqual(lines[0].map(cut => cut.text).join(""), previous.line);
    }
    previous = { shapes: shapes.slice(0, 10), line: lines[0].map(cut => cut.text).join("") };
  }
});
