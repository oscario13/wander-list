/*
  The map in "Your visit": the museum's real floor plan (js/floorplan.js,
  drawn by js/plan-draw.js), one floor at a time, with each stop's number
  in its room. The rooms you're going to are gold; the rest of the four
  exhibitions' rooms are a dim gold, and every other room is grey. Stairs,
  lifts, the escalator and the Entrance Hall are marked where the museum's
  plan marks them, for getting from one floor to the next.

  The numbers show the room, not where in it a piece stands: the museum
  doesn't publish where its cases are.

  It opens on the floor of your next stop, and follows you as you tick
  stops off, unless you've picked a floor yourself.
*/
(function (root) {
  const L = root.WanderLang;
  const F = root.FloorPlan;
  const D = root.PlanDraw;
  const GALLERIES = (root.Galleries && root.Galleries.GALLERIES) || [];
  if (!F || !D) return;

  const WAYS = new Set(["entrance", "stairs", "escalator", "lift"]);   // what you need to change floors
  const MARK_SCALE = 0.85;
  const pct = (v, of) => `${(v / of) * 100}%`;

  let chosen = null;          // a floor picked by hand, kept until the map is opened afresh

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function planSvg(floor, lit, done) {
    const { node, box } = D;
    const grid = F.grid(floor);
    const areas = F.areas(floor);
    const open = F.openRooms(floor, GALLERIES);
    const rooms = F.roomsOn(floor);
    const svg = node("svg", { viewBox: `${box.x} ${box.y} ${box.w} ${box.h}`, class: "fmap-svg rmap-svg", "aria-hidden": "true" });
    D.base(svg, grid, areas, rooms.filter(r => !open.has(r) && !lit.has(r)));
    for (const room of rooms.filter(r => open.has(r) || lit.has(r))) {
      const state = lit.has(room) ? (done.has(room) ? "lit done" : "lit") : "quiet";
      const g = node("g", { class: `rmap-room ${state}` });
      g.append(node("path", { d: D.areaPath(grid, room) }));
      if (!lit.has(room)) g.append(D.label(areas[room].label, room, "fmap-num"));
      svg.append(g);
    }
    for (const m of F.landmarks(floor).filter(m => WAYS.has(m.kind))) {
      const g = node("g", { class: `fmap-mark rmap-mark k-${m.kind}`, transform: `translate(${m.x} ${m.y}) scale(${MARK_SCALE})` });
      g.append(D.markIcon(m.kind));
      svg.append(g);
    }
    return svg;
  }

  // each lit room's number and its stops' seals, laid over the plan in its clear middle
  function pins(floor, stops, opts) {
    const { box } = D;
    const layer = el("div", "rmap-pins");
    const rooms = [...new Set(stops.map(s => s.piece.room))];
    for (const room of rooms) {
      const r = F.freeRect(floor, room);
      if (!r) continue;
      const pin = el("div", "rmap-pin");
      pin.style.left = pct(r.x + r.w / 2 - box.x, box.w);
      pin.style.top = pct(r.y + r.h / 2 - box.y, box.h);
      pin.style.setProperty("--w", pct(r.w, box.w));
      pin.append(el("span", "rmap-room-n", room));
      for (const s of stops.filter(st => st.piece.room === room)) {
        const id = s.piece.id;
        const seen = opts.isSeen(id);
        const b = el("button", `seal small rmap-seal${seen ? " seen" : ""}${id === opts.nextId ? " next" : ""}`, seen ? "✓" : String(s.n));
        b.type = "button";
        b.setAttribute("aria-label", L.t(`Stop ${s.n}: ${opts.name(s.piece)}, Room ${room}. Go to it in the list`, `第${s.n}站：${opts.name(s.piece)}，${L.room(room)}。跳到清單裡的這件`));
        b.title = opts.name(s.piece);
        b.addEventListener("click", () => opts.onSeal(id));
        pin.append(b);
      }
      layer.append(pin);
    }
    return layer;
  }

  function tabs(floors, floor, counts, repaint) {
    const row = el("div", "rmap-floors");
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", L.t("Floor", "樓層"));
    for (const f of floors) {
      const b = el("button", "rmap-floor");
      b.type = "button";
      b.append(el("span", "rmap-floor-name", L.floor(f)), el("span", "rmap-floor-n", String(counts.get(f))));
      b.setAttribute("aria-pressed", String(f === floor));
      b.setAttribute("aria-label", L.t(`${L.floor(f)}: ${counts.get(f)} stops`, `${L.floor(f)}：${counts.get(f)}站`));
      b.addEventListener("click", () => {
        chosen = f;
        repaint(f);
        const again = b.isConnected ? null : document.querySelector(".rmap-floor[aria-pressed=\"true\"]");
        if (again) again.focus();
      });
      row.append(b);
    }
    return row;
  }

  /*
    The figure for a plan (js/visit.js plan()), with progress() for the
    ticks. opts: isSeen(id), name(piece), onSeal(id) when a number is
    pressed.
  */
  function figure(plan, pr, opts) {
    const fig = el("figure", "route-map rmap");
    const floors = plan.floors.map(f => f.floor);
    const counts = new Map(plan.floors.map(f => [f.floor, f.stops.length]));
    const nextId = pr.seen && pr.next ? pr.next.piece.id : null;
    const follow = pr.next ? pr.next.piece.floor : floors[0];
    const start = floors.includes(chosen) ? chosen : (floors.includes(follow) ? follow : floors[0]);
    const done = new Set(pr.roomsDone);

    function paint(floor) {
      const stops = plan.stops.filter(s => s.piece.floor === floor);
      const lit = new Set(stops.map(s => s.piece.room));
      const where = el("div", "rmap-plan");
      where.append(planSvg(floor, lit, done), pins(floor, stops, { ...opts, nextId }));
      const note = el("figcaption", "map-note rmap-note");
      const link = el("a", "rmap-full", L.t("Full map, with toilets →", "完整地圖（含廁所）→"));
      link.href = L.href ? L.href(`guide.html?floor=${floor}`) : `guide.html?floor=${floor}`;
      note.append(L.t("The museum's floor plan. A number marks the room, not where in it the piece stands. ", "故宮的平面圖。數字標示的是陳列室，不是文物在室內的位置。"), link);
      fig.replaceChildren(tabs(floors, floor, counts, paint), where, note);
      fig.setAttribute("aria-label", L.t(`Your stops on the ${L.floor(floor)} floor plan`, `${L.floor(floor)}平面圖上的你的站`));
      // the numbers come in again on another floor, as they do when the panel opens
      fig.querySelectorAll(".rmap-seal").forEach((n, i) => n.style.setProperty("--n", String(i)));
    }
    paint(start);
    return fig;
  }

  // opened afresh: back to following your next stop
  const reset = () => { chosen = null; };

  root.RouteMap = Object.freeze({ figure, reset });
})(typeof globalThis !== "undefined" ? globalThis : this);
