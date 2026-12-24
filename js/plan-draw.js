/*
  Drawing the museum's floor plan (js/floorplan.js) as SVG, shared by the
  Visual guide (js/floor-map.js) and the map in "Your visit"
  (js/route-map.js), so both show the same building the same way.

  Everything is in the plan's own cells: one unit is one cell of the grid.
*/
(function (root) {
  const F = root.FloorPlan;
  const SVG = "http://www.w3.org/2000/svg";
  const PAD = 1;                    // cells of margin around the building
  const MARK_R = 1.8;               // a landmark's radius: neighbours on the plan stand 4 cells apart
  const GLYPH = 0.3;                // the glyphs are drawn on a 10 × 10 square around the middle

  function node(tag, attrs = {}) {
    const n = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  }

  // the frame all three floors share, so they line up
  const box = (() => {
    let x0 = F.W, x1 = 0, y0 = F.H, y1 = 0;
    for (const f of F.FLOORS) {
      F.grid(f).forEach((row, y) => row.forEach((v, x) => {
        if (!v) return;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }));
    }
    return Object.freeze({ x: x0 - PAD, y: y0 - PAD, w: x1 - x0 + 1 + PAD * 2, h: y1 - y0 + 1 + PAD * 2 });
  })();

  // one area as rows of filled runs, each run a rectangle in the path
  function areaPath(grid, id) {
    let d = "";
    grid.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] !== id) continue;
        let end = x;
        while (row[end + 1] === id) end++;
        d += `M${x} ${y}h${end - x + 1}v1h${-(end - x + 1)}z`;
        x = end;
      }
    });
    return d;
  }

  // the outline of one area: a line wherever it meets something else
  function outlinePath(grid, id) {
    let d = "";
    const at = (x, y) => (grid[y] || [])[x] ?? null;
    grid.forEach((row, y) => row.forEach((v, x) => {
      if (v !== id) return;
      if (at(x - 1, y) !== id) d += `M${x} ${y}v1`;
      if (at(x + 1, y) !== id) d += `M${x + 1} ${y}v1`;
      if (at(x, y - 1) !== id) d += `M${x} ${y}h1`;
      if (at(x, y + 1) !== id) d += `M${x} ${y + 1}h1`;
    }));
    return d;
  }

  // a line wherever two areas meet, or an area meets the outside
  function edgePath(grid) {
    let d = "";
    const at = (x, y) => (grid[y] || [])[x] ?? null;
    grid.forEach((row, y) => row.forEach((v, x) => {
      if (v !== at(x + 1, y) && (v || at(x + 1, y))) d += `M${x + 1} ${y}v1`;
      if (v !== at(x, y + 1) && (v || at(x, y + 1))) d += `M${x} ${y + 1}h1`;
    }));
    return d;
  }

  // `dy` nudges the line up or down by a share of its own height, so two lines never touch at any size
  function label(spot, text, cls, dy = 0) {
    const t = node("text", { x: spot.x + 0.5, y: spot.y + 0.5, dy: `${dy}em`, class: cls, "text-anchor": "middle", "dominant-baseline": "central" });
    t.textContent = text;
    return t;
  }

  // a landmark's picture: a simple line drawing on a 10 × 10 square
  function glyph(kind) {
    const g = node("g", { transform: `scale(${GLYPH})`, class: "fmap-glyph" });
    const line = d => node("path", { d });
    const word = (text, size) => {
      const t = node("text", { "text-anchor": "middle", "dominant-baseline": "central", "font-size": size, class: "fmap-glyph-word" });
      t.textContent = text;
      return t;
    };
    const parts = {
      entrance: () => [line("M0 4V-3.5M-3 -0.5L0 -3.5L3 -0.5")],
      info: () => [word("i", 7)],
      stairs: () => [line("M-4.5 3.5H-2V1.2H0.3V-1.1H2.6V-3.4H4.5")],
      escalator: () => [line("M-4.5 3.2H-2.2L2.2 -2.2H4.5")],
      lift: () => [node("rect", { x: -3, y: -4, width: 6, height: 8, rx: 0.6 }), node("path", { d: "M-1.6 -0.7L0 -2.6L1.6 -0.7ZM-1.6 0.7L0 2.6L1.6 0.7Z", class: "fmap-glyph-fill" })],
      wc: () => [word("WC", 4.6)],
      shop: () => [node("rect", { x: -3.4, y: -1.2, width: 6.8, height: 4.8 }), line("M-4 -1.2H4V-3H-4ZM0 -3V3.6")],
      cafe: () => [line("M-3.4 -1.4H2.2V0.8A2.8 2.8 0 0 1 -0.6 3.6A2.8 2.8 0 0 1 -3.4 0.8ZM2.2 -0.6H3.2A1.2 1.2 0 0 1 3.2 1.8H2")]
    };
    g.append(...(parts[kind] || parts.info)());
    return g;
  }

  // a dark disc with the drawing in it
  function markIcon(kind) {
    const g = node("g", { class: `fmap-mark-icon k-${kind}` });
    g.append(node("circle", { r: MARK_R }), glyph(kind));
    return g;
  }

  // the halls and service areas, the rooms in grey, and the lines between them
  function base(svg, grid, areas, rooms) {
    for (const id of ["hall", "svc"]) if (areas[id]) svg.append(node("path", { d: areaPath(grid, id), class: `fmap-${id}`, "aria-hidden": "true" }));
    for (const room of rooms) {
      const g = node("g", { class: "fmap-room other", "aria-hidden": "true" });
      g.append(node("path", { d: areaPath(grid, room) }), label(areas[room].label, room, "fmap-num"));
      svg.append(g);
    }
    svg.append(node("path", { d: edgePath(grid), class: "fmap-edges", "aria-hidden": "true" }));
  }

  root.PlanDraw = Object.freeze({ node, box, areaPath, outlinePath, edgePath, label, markIcon, base, MARK_R });
})(typeof globalThis !== "undefined" ? globalThis : this);
