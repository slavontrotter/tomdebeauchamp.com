"use strict";

const viewport = document.querySelector("#viewport");
const page = document.querySelector("#page");
const overview = document.querySelector("#overview");
const printCanvas = document.querySelector("#print");
const text = document.querySelector("#text");
const zoom = document.querySelector("#zoom");
const fit = document.querySelector("#fit");
const plus = document.querySelector("#in");
const minus = document.querySelector("#out");
const shuffle = document.querySelector("#shuffle");
const controls = document.querySelector(".controls");
const popup = document.querySelector("#source");
const sourceTitle = document.querySelector("#source-title");
const sourceSection = document.querySelector("#source-section");
const status = document.querySelector("#status");
const readingSize = 12;
const readingThreshold = 7;
const maxCell = 19;
let layout, cell, minimum, active, frame, lastTap;
const visible = new Map();

// At full view even a single letter is smaller than a screen pixel. Measure
// the coverage of each glyph once for subpixel rendering.
// A space deposits no ink. The painting controls the pressure, not the text.
function glyphCoverage(ctx, advance) {
  const glyphs = new Map();
  const swatch = document.createElement("canvas");
  swatch.width = Math.round(advance);
  swatch.height = 24;
  const pen = swatch.getContext("2d", { willReadFrequently: true });
  pen.font = ctx.font;
  for (const letter of new Set(paper.join(""))) {
    pen.clearRect(0, 0, swatch.width, 24);
    pen.fillText(letter, 0, 17);
    const bitmap = pen.getImageData(0, 0, swatch.width, 24).data;
    let amount = 0;
    for (let i = 3; i < bitmap.length; i += 4) amount += bitmap[i];
    glyphs.set(letter, Math.sqrt(Math.min(1.45, amount / (255 * swatch.width * 4.2))));
  }
  return glyphs;
}

let coverage;
function proof() {
  printCanvas.width = columns * 3;
  printCanvas.height = rows * 6;
  const ctx = printCanvas.getContext("2d");
  ctx.font = '700 20px "Courier Prime", monospace';
  ctx.fontKerning = "none";
  const advance = ctx.measureText("M").width;
  coverage ??= glyphCoverage(ctx, advance);
  ctx.scale(3 / advance, .25);

  overview.width = columns;
  overview.height = rows;
  const small = overview.getContext("2d");
  const pixels = small.createImageData(columns, rows);
  const data = pixels.data;

  for (const [y, line] of layout.lines.entries()) {
    for (const { piece, x, text } of line) {
      ctx.fillStyle = piece.ink;
      ctx.globalAlpha = .32 + .68 * Math.sqrt(piece.tone);
      ctx.fillText(text, x * advance, y * 24 + 17);
      for (let j = 0; j < text.length; j++) {
        const k = sample(x + j, y);
        const r = samples[k], g = samples[k + 1], b = samples[k + 2];
        const density = Math.max(0, .25 * r + .65 * g + .1 * b - 12) * piece.pressure;
        const i = 4 * (y * columns + x + j);
        data[i] = piece.tint[0];
        data[i + 1] = piece.tint[1];
        data[i + 2] = piece.tint[2];
        data[i + 3] = coverage.get(text[j]) * density * 255;
      }
    }
    // A screen pixel can span several adjacent letters.
    const start = y * columns * 4 + 3;
    let previous = data[start];
    for (let i = start; i < start + (columns - 1) * 4; i += 4) {
      const current = data[i];
      data[i] = (previous + 2 * current + data[i + 4]) / 4;
      previous = current;
    }
  }
  small.putImageData(pixels, 0, 0);
}

function clearLines() {
  visible.clear();
  text.replaceChildren();
  active = null;
}

// At reading sizes use live type. Only lines near the viewport need DOM nodes.
function renderLines() {
  if (text.hidden) return;
  const first = Math.max(0, Math.floor((viewport.scrollTop - page.offsetTop) / (2 * cell)) - 6);
  const last = Math.min(rows, first + Math.ceil(viewport.clientHeight / (2 * cell)) + 14);
  for (const [y, el] of visible) {
    if (y < first || y >= last) {
      el.remove();
      visible.delete(y);
    }
  }
  for (let y = first; y < last; y++) {
    if (visible.has(y)) continue;
    const line = document.createElement("div");
    line.style.top = 100 * y / rows + "%";
    for (const { x, piece, text: content } of layout.lines[y]) {
      const span = document.createElement("span");
      span.dataset.piece = piece.id;
      span.style.left = 100 * x / columns + "%";
      span.style.width = 100 * content.length / columns + "%";
      span.style.setProperty("--ink", piece.ink);
      span.textContent = content;
      line.append(span);
    }
    visible.set(y, line);
    // Preserve reading order when scrolling back up by several lines.
    const previous = visible.get(y - 1);
    text.insertBefore(line, previous ? previous.nextSibling : text.firstChild);
  }
}

function highlight(id) {
  if (active === id) return;
  text.querySelectorAll(".active").forEach(el => el.classList.remove("active"));
  active = id;
  if (id !== undefined) {
    text.querySelectorAll('[data-piece="' + id + '"]').forEach(el => el.classList.add("active"));
  }
}

function dismissSource() {
  lastTap = null;
  if (popup.matches(":popover-open")) popup.hidePopover();
}

popup.onbeforetoggle = event => {
  if (event.newState === "closed") highlight();
};

function showSource(id, x) {
  if (cell < readingThreshold || id == null || popup.matches(":popover-open")) return;
  const { title, section } = writings[layout.pieces[id].book];
  sourceTitle.textContent = title;
  sourceSection.textContent = section || "";
  highlight(id);
  popup.showPopover();

  // Anchor the label beyond the entire cut, including its other lines.
  const runs = text.querySelectorAll(".active");
  const top = runs[0].getBoundingClientRect().top;
  const bottom = runs[runs.length - 1].getBoundingClientRect().bottom;
  const gap = 12;
  const { width, height } = popup.getBoundingClientRect();
  const limit = controls.getBoundingClientRect().top - gap;
  const below = bottom + gap;
  const above = top - gap - height;
  const y = below + height <= limit || limit - bottom > top ? below : above;
  popup.style.left = Math.max(gap, Math.min(x - width / 2, viewport.clientWidth - width - gap)) + "px";
  popup.style.top = Math.max(gap, Math.min(y, limit - height)) + "px";
}

function focusAt(x = viewport.clientWidth / 2, y = viewport.clientHeight / 2) {
  const box = page.getBoundingClientRect();
  return { x, y, u: (x - box.left) / box.width, v: (y - box.top) / box.height };
}

function setCell(size, focus = cell && focusAt()) {
  if (!layout) return;
  dismissSource();
  cell = Math.max(minimum, Math.min(size, maxCell));
  const w = columns * cell, h = rows * 2 * cell;
  page.style.width = w + "px";
  page.style.height = h + "px";
  page.style.marginTop = Math.max(0, (viewport.clientHeight - h) / 2) + "px";
  page.classList.toggle("pan", cell >= readingThreshold);
  const detail = Math.max(0, Math.min(1, (cell - Math.max(minimum, .64)) / 1.72));
  overview.hidden = detail >= 1;
  overview.style.opacity = 1 - detail;
  printCanvas.hidden = detail === 0 || cell >= 4;
  printCanvas.style.opacity = detail;
  text.hidden = cell < 4;
  text.style.fontSize = cell / .62 + "px";
  text.style.letterSpacing = cell * (1 - .6 / .62) + "px";
  text.style.setProperty("--line", 2 * cell + "px");
  if (focus) {
    viewport.scrollLeft = focus.u * w - focus.x;
    viewport.scrollTop = focus.v * h - focus.y;
  }
  zoom.value = 100 * Math.log(cell / minimum) / Math.log(maxCell / minimum);
  zoom.style.setProperty("--level", zoom.value + "%");
  zoom.setAttribute("aria-valuetext", (cell / minimum).toFixed(1) + " times full portrait");
  minus.disabled = cell <= minimum;
  fit.disabled = cell <= minimum;
  plus.disabled = cell >= maxCell;
  if (text.hidden) clearLines();
  else renderLines();
}

function resize() {
  const atFit = cell === minimum;
  const w = viewport.clientWidth, h = viewport.clientHeight;
  minimum = Math.max(.01, Math.min(w / columns, h / (2 * rows)));
  if (!cell) setCell(readingSize, { x: w / 2, y: h / 2, u: .5, v: .5 });
  else setCell(atFit ? minimum : cell);
}

function recut() {
  dismissSource();
  layout = cutPage();
  clearLines();
  proof();
  if (cell) renderLines();
  else resize();
  status.textContent = layout.pieces.length.toLocaleString() + " new cut-ups";
}

viewport.addEventListener("scroll", () => {
  dismissSource();
  if (!text.hidden && !frame) frame = requestAnimationFrame(() => {
    frame = 0;
    renderLines();
  });
});
zoom.oninput = () => setCell(minimum * (maxCell / minimum) ** (zoom.value / 100));
plus.onclick = () => setCell(cell * 2);
minus.onclick = () => setCell(cell / 2);
fit.onclick = () => setCell(minimum);
shuffle.onclick = () => {
  recut();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    page.animate([{ opacity: .6 }, { opacity: 1 }], { duration: 240, easing: "ease-out" });
  }
};

document.addEventListener("keydown", event => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  switch (event.key.toLowerCase()) {
    case "enter":
      if (event.target === viewport) {
        event.preventDefault();
        const x = viewport.clientWidth / 2;
        showSource(document.elementFromPoint(x, viewport.clientHeight / 2)?.dataset.piece, x);
      }
      break;
    case "+": case "=": plus.click(); break;
    case "-": minus.click(); break;
    case "0": fit.click(); break;
    case "s": if (!event.repeat) shuffle.click(); break;
  }
});

viewport.addEventListener("wheel", event => {
  if (!event.ctrlKey) return;
  event.preventDefault();
  setCell(cell * Math.exp(-event.deltaY * .012), focusAt(event.clientX, event.clientY));
}, { passive: false });

let drag, clickedToZoom;
page.onpointerdown = event => {
  if (event.button || event.pointerType !== "mouse" || event.shiftKey) return;
  event.preventDefault();
  drag = { x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop };
};
page.onpointermove = event => {
  if (!drag) {
    if (event.pointerType === "mouse" && !popup.matches(":popover-open")) highlight(event.target.dataset.piece);
    return;
  }
  const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
  if (Math.hypot(dx, dy) > 4 && !drag.moved) {
    drag.moved = true;
    page.setPointerCapture(event.pointerId);
    page.classList.add("dragging");
    highlight();
  }
  if (drag.moved) viewport.scrollTo(drag.left - dx, drag.top - dy);
};
page.onpointerleave = () => {
  if (!popup.matches(":popover-open")) highlight();
};
page.ondblclick = event => {
  if (!clickedToZoom && !drag?.moved && !event.shiftKey) showSource(event.target.dataset.piece, event.clientX);
};
page.onclick = event => {
  if (drag?.moved || event.shiftKey) return;
  // The first click can zoom in and place a different cut under the pointer.
  if (event.detail === 1) clickedToZoom = cell < readingThreshold;
  if (cell < readingThreshold) {
    const focus = focusAt(event.clientX, event.clientY);
    focus.x = viewport.clientWidth / 2;
    focus.y = viewport.clientHeight / 2;
    setCell(readingSize, focus);
    const row = layout.lines[Math.min(rows - 1, Math.floor(focus.v * rows))];
    const cut = row.find(run => run.x + run.text.length > focus.u * columns);
    if (cut) highlight(String(cut.piece.id));
  } else if (event.pointerType !== "mouse") {
    const id = event.target.dataset.piece;
    if (lastTap && lastTap.id === id && event.timeStamp - lastTap.time < 350) {
      lastTap = null;
      showSource(id, event.clientX);
    } else {
      lastTap = { id, time: event.timeStamp };
      highlight(active === id ? undefined : id);
    }
  }
};
window.addEventListener("pointerup", () => {
  page.classList.remove("dragging");
  setTimeout(() => { drag = null; }, 0);
});
let pinch;
function fingers(touches) {
  const [a, b] = touches;
  return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2,
    distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) };
}
viewport.addEventListener("touchstart", event => {
  if (event.touches.length !== 2) return;
  const p = fingers(event.touches);
  pinch = { focus: focusAt(p.x, p.y), scale: cell / p.distance };
}, { passive: true });
viewport.addEventListener("touchmove", event => {
  if (!pinch || event.touches.length !== 2) return;
  event.preventDefault();
  const p = fingers(event.touches);
  setCell(pinch.scale * p.distance, { ...pinch.focus, x: p.x, y: p.y });
}, { passive: false });

Promise.allSettled([document.fonts.load('700 20px "Courier Prime"'), document.fonts.load('20px "Courier Prime"')]).then(() => {
  recut();
  new ResizeObserver(resize).observe(viewport);
});
