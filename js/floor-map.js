/*
  The Visual guide: the museum's real floor plan (js/floorplan.js), drawn
  one floor at a time as SVG. The four permanent exhibitions' rooms are
  gold, and each is a link to its gallery's must-sees
  (discover.html?gallery=<id>). Every other room is grey: other
  exhibitions, which change, so this guide doesn't name them.

  guide.html?piece=<id> opens that piece's floor with its room marked;
  ?floor=<1|2|3> opens a floor. Switching floors keeps the choice in the
  address, so changing language (a reload) keeps it too.

  Rooms only: nothing is placed inside a room, because the museum doesn't
  publish where its cases stand. Outside the rooms, the stairs, lifts,
  toilets and the Entrance Hall are drawn where the museum's plan marks them.
*/
(function (root) {
  const L = root.WanderLang;
  const F = root.FloorPlan;
  const GALLERIES = root.Galleries.GALLERIES;
  const COLLECTION = root.COLLECTION;

  const floorsEl = document.getElementById("fmap-floors");
  const plan = document.getElementById("fmap-plan");
  const found = document.getElementById("fmap-found");
  const list = document.getElementById("fmap-list");
  const ways = document.getElementById("fmap-ways");
  const what = document.getElementById("fmap-what");
  if (!floorsEl || !plan) return;

  const D = root.PlanDraw;
  const { node, box, areaPath, outlinePath, label, markIcon, MARK_R } = D;
  const DEFAULT_FLOOR = 3;          // where two of the four exhibitions are

  // a short name on the map for each exhibition, in its biggest room
  const SHORT = {
    bronze: ["Bronzes", "銅器"],
    jade: ["Jade", "玉器"],
    clay: ["Ceramics", "陶瓷"],
    curio: ["Treasures", "珍玩"]
  };

  // the landmarks' names in the legend, in the order they're listed
  const KINDS = [
    ["entrance", "Entrance Hall", "入口大廳"],
    ["info", "Information", "服務台"],
    ["stairs", "Stairs", "樓梯"],
    ["escalator", "Escalator", "電扶梯"],
    ["lift", "Lifts", "電梯"],
    ["wc", "Toilets", "廁所"],
    ["shop", "Gift shop", "禮品店"],
    ["cafe", "Café", "咖啡廳"]
  ];

  // ---- reading the address ----

  const params = new URLSearchParams(location.search);
  const asked = COLLECTION.find(p => p.id === params.get("piece")) || null;
  const askedFloor = Number(params.get("floor"));
  let floor = F.FLOORS.includes(askedFloor) ? askedFloor : (asked ? asked.floor : DEFAULT_FLOOR);

  const galleryOf = room => GALLERIES.find(g => F.roomsOf(g).includes(room)) || null;
  const name = g => L.t(g.name, g.zh);

  // ---- drawing (the shapes themselves: js/plan-draw.js) ----

  // what a landmark is, said under the map when it's tapped or focused (phones show no hover text)
  function tell(m) {
    if (!what) return;
    what.textContent = L.t(m.en, m.zh);
  }

  function drawMarks(svg) {
    for (const m of F.landmarks(floor)) {
      const g = node("g", { class: `fmap-mark k-${m.kind}`, transform: `translate(${m.x} ${m.y})`, tabindex: "0", role: "img" });
      g.setAttribute("aria-label", L.t(m.en, m.zh));
      const title = node("title");
      title.textContent = L.t(m.en, m.zh);
      // a bigger, invisible circle to tap, so a finger needn't land on the small disc
      g.append(title, node("circle", { r: MARK_R * 1.9, class: "fmap-hit" }), markIcon(m.kind));
      if (m.kind === "entrance") {
        const t = node("text", { y: MARK_R + 0.6, class: "fmap-place", "text-anchor": "middle", "dominant-baseline": "hanging", "aria-hidden": "true" });
        t.textContent = L.t(m.en, m.zh);
        g.append(t);
      }
      g.addEventListener("click", () => tell(m));
      g.addEventListener("focus", () => tell(m));
      svg.append(g);
    }
  }

  function draw() {
    const grid = F.grid(floor);
    const areas = F.areas(floor);
    const open = F.openRooms(floor, GALLERIES);
    const marked = asked && asked.floor === floor ? asked.room : null;
    const svg = node("svg", { viewBox: `${box.x} ${box.y} ${box.w} ${box.h}`, class: "fmap-svg", role: "group" });
    svg.setAttribute("aria-label", L.t(`Floor plan of ${floor}F`, `${floor}樓平面圖`));

    // the grey rooms first, then the gold ones on top
    const rooms = F.roomsOn(floor);
    D.base(svg, grid, areas, rooms.filter(r => !open.has(r)));

    const named = new Set();
    // each exhibition's name goes in its biggest room
    const biggest = new Map();
    for (const room of rooms.filter(r => open.has(r))) {
      const g = galleryOf(room);
      const size = areas[room].cells.length;
      if (g && (!biggest.has(g.id) || size > areas[biggest.get(g.id)].cells.length)) biggest.set(g.id, room);
    }
    for (const room of rooms.filter(r => open.has(r))) {
      const g = galleryOf(room);
      const a = node("a", { href: L.href ? L.href(`discover.html?gallery=${g.id}`) : `discover.html?gallery=${g.id}`, class: `fmap-room open${room === marked ? " marked" : ""}` });
      a.setAttribute("aria-label", L.t(`Room ${room}: ${g.name}. See its must-sees`, `${room}陳列室：${g.zh}。看必看文物`));
      a.append(node("path", { d: areaPath(grid, room) }), node("path", { d: outlinePath(grid, room), class: "fmap-outline" }));
      const spot = areas[room].label;
      if (biggest.get(g.id) === room && !named.has(g.id)) {
        named.add(g.id);
        a.append(label(spot, L.t(...SHORT[g.id]), "fmap-name", -0.62), label(spot, room, "fmap-num", 0.8));
      } else {
        a.append(label(spot, room, "fmap-num"));
      }
      svg.append(a);
    }
    drawMarks(svg);
    plan.replaceChildren(svg);
    if (what) what.textContent = "";
  }

  // ---- the floor buttons, the found line, the list ----

  function paintFloors() {
    floorsEl.replaceChildren(...F.FLOORS.map(f => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "fmap-floor";
      b.textContent = L.floor(f);
      b.setAttribute("aria-pressed", String(f === floor));
      b.addEventListener("click", () => pick(f));
      return b;
    }));
  }

  function paintFound() {
    if (!asked) { found.hidden = true; return; }
    const g = galleryOf(asked.room);
    found.hidden = false;
    found.replaceChildren();
    const nm = document.createElement("strong");
    nm.textContent = L.names(asked).main;
    found.append(nm, L.t(` is in ${L.room(asked.room)}, ${L.floor(asked.floor)}`, `在${L.floor(asked.floor)}的${L.room(asked.room)}`));
    if (g) found.append(L.t(`, part of ${g.name}.`, `，屬於「${g.zh}」。`));
    else found.append(L.t(".", "。"));
    if (asked.floor !== floor) {
      const back = document.createElement("button");
      back.type = "button";
      back.className = "fmap-back";
      back.textContent = L.t(`Show ${L.floor(asked.floor)}`, `看${L.floor(asked.floor)}`);
      back.addEventListener("click", () => pick(asked.floor));
      found.append(" ", back);
    }
  }

  function paintList() {
    list.replaceChildren(...GALLERIES.filter(g => g.floor === floor).map(g => {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = L.href ? L.href(`discover.html?gallery=${g.id}`) : `discover.html?gallery=${g.id}`;
      const main = document.createElement("span");
      main.className = "fmap-list-name";
      main.textContent = name(g);
      const sub = document.createElement("span");
      sub.className = "fmap-list-where";
      sub.textContent = L.where(g.floor, g.rooms);
      a.append(main, sub);
      li.append(a);
      return li;
    }));
  }

  // the legend for this floor's landmarks
  function paintWays() {
    if (!ways) return;
    const here = new Set(F.landmarks(floor).map(m => m.kind));
    ways.replaceChildren(...KINDS.filter(([k]) => here.has(k)).map(([k, en, zh]) => {
      const li = document.createElement("li");
      const pic = node("svg", { viewBox: `${-MARK_R - 0.2} ${-MARK_R - 0.2} ${MARK_R * 2 + 0.4} ${MARK_R * 2 + 0.4}`, class: "fmap-way-icon", "aria-hidden": "true" });
      pic.append(markIcon(k));
      const words = document.createElement("span");
      words.textContent = L.t(en, zh);
      li.append(pic, words);
      return li;
    }));
  }

  function pick(f) {
    floor = f;
    const q = new URLSearchParams(location.search);
    q.set("floor", String(f));
    try { history.replaceState(history.state, "", `${location.pathname}?${q}${location.hash}`); } catch (e) { /* the address just doesn't follow */ }
    const hadFocus = floorsEl.contains(document.activeElement);
    paint();
    const pressed = floorsEl.querySelector('[aria-pressed="true"]');
    if (hadFocus && pressed) pressed.focus();
  }

  function paint() {
    paintFloors();
    paintFound();
    draw();
    paintWays();
    paintList();
  }

  paint();
  root.FloorMap = { box, galleryOf, floorNow: () => floor };
})(typeof globalThis !== "undefined" ? globalThis : this);
