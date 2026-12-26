/*
  The museum's real floor plan, for the Visual guide (guide.html).

  Traced from the National Palace Museum's own Exhibition Floor Plan for
  Exhibition Hall I (npm.gov.tw → Visit → Exhibition Floor Plan, the 1F, 2F
  and 3F plans), checked December 2026. Each floor is a grid of cells
  about 12 plan pixels square, all three floors on the same grid so they
  line up the way the building does. A cell holds a room number, "hall"
  (the corridors and entrance hall you walk through) or "svc" (stairs,
  lifts, toilets and staff areas), or nothing (outside).

  The rows are run-length coded: "12d" is twelve cells of room key d.
  Neighbouring rooms painted the same colour on the museum's plan
  (305 and 307, 306 and 308, the 2F yellows) were split along the lines
  the plan draws between them.

  Room shapes and places are the museum's. Where each case stands inside a
  room is not published, so the map marks rooms only, never a spot inside
  one.
*/
(function (root) {
  const PLAN = {"w":123,"h":82,"floors":{"1F":{"key":{"a":"101","b":"102","c":"103","d":"104","e":"105","f":"106","g":"107","h":"108","i":"hall","j":"svc"},"rows":["123.","36.14d22.13c38.","36.14d22.13c38.","36.14d22.13c38.","36.14d22.13c38.","36.14d22.13c38.","28.22d22.13c38.","27.23d22.13c38.","27.23d22.13c38.","27.23d22.13c38.","27.23d22.13c38.","27.23d22.22c29.","27.23d22.23c28.","27.23d21j.23c28.","27.23d22j23c28.","27.23d22j23c28.","27.23d22j23c28.","27.23d22j23c28.","27.23d22j23c28.","27.23d22j23c28.","27.7d54i7c28.","27.7d54i7c28.","27.7d54i7c28.","28.5d.54i6c29.","34.15i3b20i3a13i8j27.","34.4i17b12i13a8i8j27.","34.4i17b12i13a8i8j27.","34.4i17b12i13a8i8j27.","34.4i17b12i14a7i5j.2j27.","26.j3.8i17b12i15a10ij30.","26.j3.8i17b12i15a10i31.","26.j3.8i17b12i15a10i31.","26.3j.8i17b12i15a10ij2.j27.","30.8i17b12i15a10i4j27.","34f4i17b12i14a7i34e.","34f4i17b12i13a8i34e.","34f4i17b12i13a8i34e.","34f4i17b12i13a8i34e.","34f54i34e.","34f54i34e.","34f54i34e.","34f54i34e.","35f14h23i50e.","35f14h23i15g35e.","35f14h23i15g35e.","35f14h23i15g35e.","35f14h23i15g35e.","35f14h23i15g35e.","35f14h23i15g35e.","35f14h23i15g35e.","35f14h23i15g35e.","35f14h23i15g35e.","3.33j13h23i13g19i13e6.","3.33j13h23i13g19i13e6.","3.33j13h23i13g19i13e6.","3.33ji12h23i13g19i13e6.","3.33j68i13e6.","3.33j66i16e5.","3.33j66i16e5.","3.33j66i16e5.","3.33j66i16e5.","3.33j66i16e5.","3.33j66i16e5.","3.33j66i16e5.","3.33j66i16e5.","3.33j66i16e5.","3.33j66i16e5.","3.33j66i16e5.","3.33j66i16e5.","3.33j66i16e5.","3.33j66i16e5.","3.33j.65i16e5.","3.33j50.16i16e5.","3.33j50.16i16e5.","3.33j50.16i16e5.","5.13j86.13e6.","5.13j86.13e6.","5.13j86.13e6.","5.13j86.13e6.","5.13j86.13e6.","5.13j86.13e6.","5.13j86.13e6."]},"2F":{"key":{"a":"201","b":"202","c":"203","d":"204","e":"205","f":"206","g":"207","h":"208","i":"210","j":"212","k":"hall","l":"svc"},"rows":["38.13d22.13c37.","37.14d21.14c37.","37.14d21.14c37.","37.14d21.14c37.","37.14d21.14c37.","37.14d21.14c37.","28.9f14d21.14c37.","28.9f14d21.14c37.","28.9f14d21.14c37.","28.9f14d21.14c37.","28.9f14d21.14c37.","28.9f14d21.23c28.","28.9f14d21.23c28.","28.9f14d21l23c28.","28.9f14d21l23c28.","28.9f14d21l23c28.","28.9f14d21l23c28.","28.9f14d21l23c28.","28.9f14d21l23c28.","28.9f14d21l23c28.","28.7f53k7c28.","28.7f54k6c28.","28.7f54k6c28.","35.54k34.","35.9k7b22k7a9k34.","35.9k7b22k7a9k34.","35.9k7b22k7a9k34.","35.9k7b22k7a9k34.","31.13k7b22k7a13k30.","31.19kb22ka19k30.","31.30kl31k30.","31.62kl.l27.","31.13k7b22k6a14k30.","31.13k7b22k7a12k31.",".24i10h9k7b22k7a9k33e.",".24i10h9k7b22k7a9k33e.",".24i10h9k7b22k7a9k33e.",".24i10h54k33e.",".24i10h54k33e.",".24i10h54k33e.",".24i10h54k33e.",".24i10h53k34e.",".24i10h2i14j21.14g36e.",".36i14j21.14g36e.",".36i14j21.14g36e.",".36i14j21.14g36e.",".36i14j21.14g36e.",".36i14j21.14g36e.",".36i14j21.14g36e.",".36i14j21.14g36e.",".36i14j21.14g36e.","6.13i19.13j21.14g18.13e6.","6.13i18.14j21.14g18.13e6.","6.13i18.14j21.14g18.13e6.","6.13i18.14j21.14g18.13e6.","6.13i85.13e6.","6.13i85.13e6.","4.17i81.17e4.","4.17i81.17e4.","4.17i81.17e4.","4.17i81.17e4.","4.17i81.17e4.","4.17i81.17e4.","4.17i81.17e4.","4.17i81.17e4.","4.17i81.17e4.","4.17i81.17e4.","5.16i81.17e4.","4.17i81.17e4.","4.17i81.17e4.","4.17i81.17e4.","4.17i81.17e4.","4.17i81.17e4.","4.17i81.17e4.","5.16i82.15e5.","6.13i85.13e6.","6.13i85.13e6.","6.13i85.13e6.","6.13i85.13e6.","6.13i85.13e6.","6.13i85.13e6.","123."]},"3F":{"key":{"a":"300","b":"301","c":"302","d":"303","e":"304","f":"305","g":"306","h":"307","i":"308","j":"hall","k":"svc"},"rows":["123.","37.14e22.13d37.","37.14e22.13d37.","37.14e22.13d37.","37.14e22.13d37.","37.14e22.13d37.","29.22e22.13d37.","28.23e22.13d37.","28.23e22.13d37.","28.23e22.13d37.","28.23e22.13d37.","28.23e22.22d28.","28.23e22.22d28.","28.23e.20k.22d28.","28.23e22k22d28.","28.23e22k22d28.","28.23e22k22d28.","28.23e22k22d28.","28.23e22k22d28.","28.23e22k22d28.","28.7e38j22d28.","28.7e54j6d28.","28.7e54j6d28.","29.5e.54j6d28.","35.54j34.","35.8j8c22j7b9j34.","35.6j10c22j9b7j34.","35.6j10c22j10b6j34.","35.5j11c5j12k5j10b10j30.","27.k3.9j11c5j12k5j10b10j30.","27.k3.9j11c5j12k5j11b9j.2k27.","27.k3.9j11c5j12k5j11b9j.2k27.","27.k3.9j11c5j12k5j11b9j30.","31.9j11c5j12k5j11b9j30.",".34g5j11c5j12k5j10b6j34f",".34g6j10c5j12k5j10b6j34f",".34g6j10c7j8k7j10b6j34f",".34g7j9c7j8k7j9b7j34f",".34g54j34f",".34g54j34f",".34g54j34f",".34g54j34f",".36g14i22a13h37f",".36g14i22a13h37f",".36g14i22a13h37f",".36g14i22a13h37f",".36g14i22a13h37f",".36g14i22a13h37f",".36g14i22a13h37f",".36g14i22.13h37f",".36g14i22.13h37f","6.14g17.14i22.13h18.14f5.","6.13g18.14i22.13h18.13f6.","6.13g18.14i22.13h18.13f6.","6.13g18.14i22.13h18.13f6.","6.13g85.13f6.","6.13g85.13f6.","4.17g81.17f4.","4.17g81.17f4.","4.17g81.17f4.","4.17g81.17f4.","4.17g81.17f4.","4.17g81.17f4.","4.17g81.17f4.","4.17g81.17f4.","4.17g81.17f4.","4.17g81.17f4.","4.17g81.17f4.","4.17g81.17f4.","4.17g81.17f4.","4.17g81.17f4.","4.17g81.17f4.","4.17g81.17f4.","4.17g81.17f4.","4.17g81.17f4.","6.13g85.13f6.","6.13g85.13f6.","6.13g85.13f6.","6.13g85.13f6.","6.13g85.13f6.","6.13g85.13f6.","6.13g86.12f6."]}}};

  const W = PLAN.w, H = PLAN.h;
  const FLOORS = [3, 2, 1];
  const isRoom = id => /^\d{3}$/.test(id || "");

  // "12d3." → [d × 12, null × 3], with d looked up in the floor's key
  function decodeRow(row, key) {
    const out = [];
    for (const [, n, ch] of row.matchAll(/(\d*)(.)/g)) {
      const v = ch === "." ? null : key[ch];
      for (let i = 0; i < (n ? Number(n) : 1); i++) out.push(v);
    }
    return out;
  }

  const SPECK = 10;   // a patch smaller than this many cells is a tracing speck, not a place

  const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  // drops the specks the tracing left (bits of icons and lines on the plan)
  function withoutSpecks(rows) {
    const h = rows.length, w = rows[0].length;
    const seen = rows.map(r => r.map(() => false));
    const out = rows.map(r => r.slice());
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (seen[y][x] || !rows[y][x]) continue;
      const id = rows[y][x], patch = [[x, y]];
      seen[y][x] = true;
      for (let i = 0; i < patch.length; i++) {
        const [px, py] = patch[i];
        for (const [dx, dy] of NEIGHBOURS) {
          const nx = px + dx, ny = py + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[ny][nx] || rows[ny][nx] !== id) continue;
          seen[ny][nx] = true;
          patch.push([nx, ny]);
        }
      }
      if (patch.length < SPECK) for (const [px, py] of patch) out[py][px] = null;
    }
    return out;
  }

  /*
    The narrow towers at each end of the halls, with the stairs and lifts
    between 1F and 3F. Their icons filled most of them, so the tracing lost
    them; these are their outlines read off the same plans, in cells
    (x0, y0, x1, y1, inclusive), filled in only where the tracing left nothing.
  */
  const TOWERS = [[26, 24, 34, 33], [88, 24, 96, 33]];

  function withTowers(rows) {
    const out = rows.map(r => r.slice());
    for (const [x0, y0, x1, y1] of TOWERS) {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!out[y][x]) out[y][x] = "svc";
    }
    return out;
  }

  const grids = {};
  function grid(floor) {
    const f = PLAN.floors[`${floor}F`];
    if (!f) return null;
    if (!grids[floor]) grids[floor] = Object.freeze(withTowers(withoutSpecks(f.rows.map(r => decodeRow(r, f.key)))).map(r => Object.freeze(r)));
    return grids[floor];
  }

  /*
    Landmarks: what the museum's plan marks outside the rooms, at the spot
    it draws each one, in cells. Only what the plan shows: its stairs, lifts
    (with the floors each one reaches, as the plan labels them), toilets,
    and on 1F the Entrance Hall, the information desk, the way down to B1F
    and the café; on 2F the two gift shops.
  */
  const LIFT_4F = ["Accessible lift, 1F to 4F", "無障礙電梯，1樓至4樓"];
  const LIFT_3F = ["Lift, 1F to 3F", "電梯，1樓至3樓"];
  const STAIRS = ["Stairs", "樓梯"];
  const TOILETS = ["Toilets", "廁所"];
  const WOMEN = ["Women's toilets and baby changing", "女廁、尿布台"];
  const mark = (kind, x, y, [en, zh]) => Object.freeze({ kind, x, y, en, zh });
  // both ends of the halls, on every floor: stairs and a 1F–3F lift in each tower
  const towers = (eastToilets) => [
    mark("stairs", 27.5, 26, STAIRS), mark("lift", 27.5, 30.5, LIFT_3F),
    mark("wc", 90.5, 25.5, eastToilets), mark("stairs", 94.5, 25.5, STAIRS), mark("lift", 94.5, 30.5, LIFT_3F)
  ];
  const LANDMARKS = {
    1: [
      mark("entrance", 61, 62.5, ["Entrance Hall", "入口大廳"]),
      mark("info", 52, 52.5, ["Information", "服務台"]),
      mark("stairs", 61.5, 31.5, ["Stairs, 1F to 2F", "樓梯，1樓至2樓"]),
      mark("stairs", 55.5, 70.5, ["Stairs, 1F to B1F", "樓梯，1樓至B1"]),
      mark("escalator", 66.5, 70.5, ["Escalator, 1F to B1F", "電扶梯，1樓至B1"]),
      mark("lift", 39, 65.5, ["Accessible lifts, 1F to B1F", "無障礙電梯，1樓至B1"]),
      mark("cafe", 96.5, 68.5, ["Café", "咖啡廳"]),
      mark("lift", 54.5, 16.5, LIFT_4F), mark("stairs", 59.5, 18.5, STAIRS),
      mark("wc", 64.5, 17, ["Toilets and baby changing", "廁所、尿布台"]),
      ...towers(["Toilets and an accessible toilet", "廁所、無障礙廁所"])
    ],
    2: [
      mark("stairs", 61.5, 32.5, ["Stairs, 2F to 1F", "樓梯，2樓至1樓"]),
      mark("stairs", 53.5, 25.5, ["Stairs, 2F to 3F", "樓梯，2樓至3樓"]),
      mark("stairs", 70.5, 25.5, ["Stairs, 2F to 3F", "樓梯，2樓至3樓"]),
      mark("shop", 53.5, 36, ["Gift shop", "禮品店"]), mark("shop", 70, 36, ["Gift shop", "禮品店"]),
      mark("lift", 55.5, 16.5, LIFT_4F), mark("stairs", 60, 18, STAIRS), mark("wc", 65.5, 17.5, WOMEN),
      ...towers(TOILETS)
    ],
    3: [
      mark("stairs", 53.5, 37, ["Stairs, 3F to 2F", "樓梯，3樓至2樓"]),
      mark("stairs", 70.5, 37, ["Stairs, 3F to 2F", "樓梯，3樓至2樓"]),
      mark("lift", 55.5, 17, LIFT_4F), mark("stairs", 60, 18.5, STAIRS), mark("wc", 65.5, 17.5, WOMEN),
      ...towers(TOILETS)
    ]
  };
  const landmarks = floor => LANDMARKS[floor] || [];

  // every area on a floor: its cells, bounding box and where its number goes
  const areaCache = {};
  function areas(floor) {
    if (areaCache[floor]) return areaCache[floor];
    const g = grid(floor);
    if (!g) return {};
    const acc = {};
    g.forEach((row, y) => row.forEach((v, x) => {
      if (!v) return;
      const a = acc[v] || (acc[v] = { cells: [], x0: x, x1: x, y0: y, y1: y });
      a.cells.push([x, y]);
      a.x0 = Math.min(a.x0, x); a.x1 = Math.max(a.x1, x);
      a.y0 = Math.min(a.y0, y); a.y1 = Math.max(a.y1, y);
    }));
    const done = {};
    for (const [id, a] of Object.entries(acc)) {
      done[id] = Object.freeze({ id, cells: a.cells, x0: a.x0, x1: a.x1, y0: a.y0, y1: a.y1, label: labelSpot(g, id, a.cells) });
    }
    return (areaCache[floor] = Object.freeze(done));
  }

  /*
    Where a room's number goes: the cell deepest inside the room (farthest
    from its walls), so the words sit in its widest part, never in a narrow
    neck or the bend of an L. Ties go to the cell nearest the middle.
  */
  function labelSpot(g, id, cells) {
    const h = g.length, w = g[0].length;
    const depth = g.map(r => r.map(() => Infinity));
    const queue = [];
    for (const [x, y] of cells) {
      const edge = NEIGHBOURS.some(([dx, dy]) => (g[y + dy] || [])[x + dx] !== id);
      if (edge) { depth[y][x] = 0; queue.push([x, y]); }
    }
    for (let i = 0; i < queue.length; i++) {
      const [x, y] = queue[i];
      for (const [dx, dy] of NEIGHBOURS) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || g[ny][nx] !== id || depth[ny][nx] <= depth[y][x] + 1) continue;
        depth[ny][nx] = depth[y][x] + 1;
        queue.push([nx, ny]);
      }
    }
    const most = Math.max(...cells.map(([x, y]) => depth[y][x]));
    const deepest = cells.filter(([x, y]) => depth[y][x] === most);
    const mx = cells.reduce((s, c) => s + c[0], 0) / cells.length;
    const my = cells.reduce((s, c) => s + c[1], 0) / cells.length;
    return nearest(deepest, mx, my);
  }

  function nearest(cells, x, y) {
    let best = cells[0], d = Infinity;
    for (const c of cells) {
      const dd = (c[0] - x) ** 2 + (c[1] - y) ** 2;
      if (dd < d) { d = dd; best = c; }
    }
    return { x: best[0], y: best[1] };
  }

  const roomsOn = floor => Object.keys(areas(floor)).filter(isRoom).sort();

  // a gallery's rooms, whether kept as a list or as "305 · 307"
  const roomsOf = g => Array.isArray(g.rooms) ? g.rooms : String(g.rooms).split(/\s*·\s*/).filter(Boolean);

  // the rooms this guide covers on a floor: the permanent exhibitions' rooms
  function openRooms(floor, galleries) {
    return new Set(galleries.filter(g => g.floor === floor).flatMap(roomsOf));
  }

  /*
    The biggest plain rectangle of a room around the spot where its number
    goes, grown a cell at a time in turn on each side while the whole new
    edge is still that room: room for the stop numbers on the route map,
    clear of the room's walls and any bend in it.
  */
  function freeRect(floor, room) {
    const g = grid(floor);
    const a = areas(floor)[room];
    if (!a) return null;
    let { x: x0, y: y0 } = a.label;
    let x1 = x0, y1 = y0;
    const is = (x, y) => (g[y] || [])[x] === room;
    const col = (x, ya, yb) => { for (let y = ya; y <= yb; y++) if (!is(x, y)) return false; return true; };
    const row = (y, xa, xb) => { for (let x = xa; x <= xb; x++) if (!is(x, y)) return false; return true; };
    for (let grew = true; grew;) {
      grew = false;
      if (col(x0 - 1, y0, y1)) { x0--; grew = true; }
      if (col(x1 + 1, y0, y1)) { x1++; grew = true; }
      if (row(y0 - 1, x0, x1)) { y0--; grew = true; }
      if (row(y1 + 1, x0, x1)) { y1++; grew = true; }
    }
    return Object.freeze({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 });
  }

  const api = { W, H, FLOORS, isRoom, grid, areas, roomsOn, roomsOf, openRooms, decodeRow, landmarks, freeRect };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.FloorPlan = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
