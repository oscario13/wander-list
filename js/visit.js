/*
  My visit: the one list of pieces you want to see. Every "Want to see"
  button on the page (the ring, the galleries, the search results) reads
  and writes this one store, so they can never disagree.

  window.WanderVisit: has(id), toggle(id), add(id), remove(id), list(),
  set(ids), onChange(fn) → unsubscribe, plan(), wantButton(piece).

  The list lives in localStorage when the browser allows it, and works
  without it. A share link (#visit=id,id,…) holds piece ids and nothing
  else; it's checked against the collection before anything is believed.

  The pure parts (route order, the rough time, starter plans, share
  links, names) are exported for Node: tests/visit.test.js.
  The tray and the route view are in js/visit-view.js.
*/
(function (root) {
  const L = root.WanderLang || require("./lang.js");   // English or Chinese
  // A rough model by this guide, not museum data: minutes spent at each
  // piece, walking to the next room, and taking the stairs or a lift.
  const TIME = Object.freeze({ PER_PIECE: 4, BETWEEN_ROOMS: 3, FLOOR_CHANGE: 5 });
  const ROUND_TO = 5;            // times are shown to the nearest 5 minutes
  const SHARE_KEY = "visit";     // #visit=…
  const ID_PATTERN = /^[a-z0-9-]{1,60}$/;

  // ---- keeping the list clean ----

  // real piece ids, once each, in the order given; anything else is dropped
  function sanitize(ids, collection) {
    if (!Array.isArray(ids)) return [];
    const known = new Set(collection.map(p => p.id));
    const seen = new Set();
    return ids.filter(id => {
      if (typeof id !== "string" || !known.has(id) || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }
  const addId = (ids, id) => (ids.includes(id) ? ids : [...ids, id]);
  const removeId = (ids, id) => ids.filter(x => x !== id);
  const toggleId = (ids, id) => (ids.includes(id) ? removeId(ids, id) : addId(ids, id));

  // ---- the route: top floor down, rooms up, must-sees in their gallery order ----

  function mustRanks(galleries) {
    const ranks = new Map();
    (galleries || []).forEach(g => g.must.forEach((id, i) => ranks.set(id, i)));
    return ranks;
  }

  function route(ids, collection, galleries) {
    const index = new Map(collection.map((p, i) => [p.id, i]));
    const ranks = mustRanks(galleries);
    const rank = p => (ranks.has(p.id) ? ranks.get(p.id) : Infinity);
    return sanitize(ids, collection)
      .map(id => collection[index.get(id)])
      .sort((a, b) =>
        b.floor - a.floor ||
        Number(a.room) - Number(b.room) ||
        (rank(a) === rank(b) ? 0 : rank(a) < rank(b) ? -1 : 1) ||
        index.get(a.id) - index.get(b.id));
  }

  // the walk from one stop to the next: a floor change, another room, or nothing
  function walk(from, to) {
    if (!from) return 0;
    if (from.floor !== to.floor) return TIME.FLOOR_CHANGE;
    return from.room !== to.room ? TIME.BETWEEN_ROOMS : 0;
  }

  /*
    The whole visit: numbered stops, grouped by floor. Each floor's minutes
    include getting to it from the floor before, so the floors add up to
    the total.
  */
  function plan(ids, collection, galleries) {
    const stops = route(ids, collection, galleries).map((piece, i) => ({ piece, n: i + 1 }));
    const floors = [];
    stops.forEach((stop, i) => {
      const prev = i ? stops[i - 1].piece : null;
      const minutes = walk(prev, stop.piece) + TIME.PER_PIECE;
      const last = floors[floors.length - 1];
      if (last && last.floor === stop.piece.floor) {
        floors[floors.length - 1] = {
          ...last,
          stops: [...last.stops, stop],
          rooms: last.rooms.includes(stop.piece.room) ? last.rooms : [...last.rooms, stop.piece.room],
          minutes: last.minutes + minutes
        };
      } else {
        floors.push({ floor: stop.piece.floor, stops: [stop], rooms: [stop.piece.room], minutes });
      }
    });
    return { stops, floors, minutes: floors.reduce((t, f) => t + f.minutes, 0) };
  }

  /*
    Walking it: which stops you've ticked off as seen. Only ticks for
    pieces still in the visit count. `next` is the first stop on the route
    not yet seen; the time left is the rough time of the stops still to go;
    a room is done once every stop in it is seen.
  */
  function progress(ids, seenIds, collection, galleries) {
    const whole = plan(ids, collection, galleries);
    const inVisit = new Set(whole.stops.map(s => s.piece.id));
    const seen = new Set(sanitize(seenIds, collection).filter(id => inVisit.has(id)));
    const left = whole.stops.filter(s => !seen.has(s.piece.id));
    const rooms = [...new Set(whole.stops.map(s => s.piece.room))];
    return {
      total: whole.stops.length,
      seen: seen.size,
      next: left[0] || null,
      minutesLeft: plan(left.map(s => s.piece.id), collection, galleries).minutes,
      done: whole.stops.length > 0 && left.length === 0,
      roomsDone: rooms.filter(r => !left.some(s => s.piece.room === r))
    };
  }

  // "~1 h 10", "~35 min": rough on purpose
  function formatDuration(minutes) {
    if (!Number.isFinite(minutes) || minutes <= 0) return L.t("0 min", "0分鐘");
    const m = Math.max(ROUND_TO, Math.round(minutes / ROUND_TO) * ROUND_TO);
    const h = Math.floor(m / 60);
    const rest = m % 60;
    if (!h) return L.t(`~${rest} min`, `約${rest}分鐘`);
    return rest
      ? L.t(`~${h} h ${String(rest).padStart(2, "0")}`, `約${h}小時${rest}分`)
      : L.t(`~${h} h`, `約${h}小時`);
  }

  // longer visits than this get more than the must-sees; shorter ones keep to them, with time to linger
  const EXTRAS_FROM = 180;
  const STARTER_NAMES = Object.freeze({ 60: "1-hour", 120: "2-hour", 240: "half-day" });
  const STARTER_NAMES_ZH = Object.freeze({ 60: "1小時", 120: "2小時", 240: "半天" });

  // take one from each list in turn: a, b, c, a, b, c, … so every gallery gets a share
  function interleave(lists) {
    const longest = Math.max(0, ...lists.map(l => l.length));
    const out = [];
    for (let i = 0; i < longest; i++) lists.forEach(l => { if (l[i] !== undefined) out.push(l[i]); });
    return out;
  }

  // the rest of each gallery (not its must-sees), the ones tagged famous first, galleries taken in turn
  function extraCandidates(collection, galleries) {
    const must = new Set(galleries.flatMap(g => g.must));
    const famous = p => (p.tags || []).includes("famous");
    const byGallery = galleries.map(g => {
      const first = collection.find(p => p.id === g.must[0]);
      const rest = collection.filter(p => first && p.ex === first.ex && !must.has(p.id));
      // rooms taken in turn too, so a gallery's second room (307, 201) isn't left out when time runs short
      const rooms = [...new Set(rest.map(p => p.room))];
      const byRoom = rooms.map(r => rest.filter(p => p.room === r));
      return [...rest.filter(famous), ...interleave(byRoom).filter(p => !famous(p))].map(p => p.id);
    });
    const ordered = interleave(byGallery);
    const famousFirst = ordered.filter(id => famous(collection.find(p => p.id === id)));
    return [...famousFirst, ...ordered.filter(id => !famousFirst.includes(id))];
  }

  /*
    A first plan for a visit of about `minutes`: the must-sees, taking each
    gallery's best-known piece first, then each one's second, and so on, so
    a short visit still reaches every gallery. Visits of EXTRAS_FROM minutes
    or more then add other pieces from the galleries, famous ones first. A
    piece goes in only if the rough time still fits.
  */
  function starterPlan(minutes, collection, galleries) {
    if (typeof minutes !== "number" || !Number.isFinite(minutes) || minutes <= 0) return [];
    const must = interleave(galleries.map(g => g.must));
    const extras = minutes >= EXTRAS_FROM ? extraCandidates(collection, galleries) : [];
    return [...must, ...extras].reduce((picked, id) => {
      const next = addId(picked, id);
      return plan(next, collection, galleries).minutes <= minutes ? next : picked;
    }, []);
  }

  // what a starter plan holds, in one line: "A 2-hour starter: the 20 must-sees, ~1 h 35. Add or remove anything."
  function starterNote(minutes, ids, collection, galleries) {
    const must = galleries.flatMap(g => g.must);
    const mustIn = ids.filter(id => must.includes(id)).length;
    const extra = ids.length - mustIn;
    const time = formatDuration(plan(ids, collection, galleries).minutes);
    if (L.isZh()) {
      const whatZh = mustIn < must.length
        ? `從${must.length}件必看中選出${mustIn}件，以各展最知名的為優先`
        : extra ? `${must.length}件必看，再加上四個展覽的另外${extra}件` : `${must.length}件必看`;
      return `${STARTER_NAMES_ZH[minutes] || `${minutes}分鐘`}行程：${whatZh}，${time}。可以自由增減。`;
    }
    const head = `A ${STARTER_NAMES[minutes] || `${minutes}-minute`} starter: `;
    const what = mustIn < must.length
      ? `${mustIn} of the ${must.length} must-sees, the best known in each gallery`
      : extra
        ? `the ${must.length} must-sees and ${extra} more piece${extra === 1 ? "" : "s"} from the four galleries`
        : `the ${must.length} must-sees`;
    return L.t(`${head}${what}, ${time}. Add or remove anything.`);
  }

  // ---- share links: piece ids only ----

  const formatShare = ids => `#${SHARE_KEY}=${ids.join(",")}`;

  // null if the hash isn't a visit link at all; otherwise the real ids in it
  function parseShare(hash, collection) {
    const prefix = `#${SHARE_KEY}=`;
    if (typeof hash !== "string" || !hash.startsWith(prefix)) return null;
    let body = hash.slice(prefix.length);
    try { body = decodeURIComponent(body); } catch (e) { return []; }
    const parts = body.split(",").slice(0, collection.length * 2).filter(id => ID_PATTERN.test(id));
    return sanitize(parts, collection).slice(0, collection.length);
  }

  // two pieces share a name ("Jade Gui Tablet"): tell them apart by what's carved on each (`twin`), else the date
  const twinOf = p => L.t(p.twin || p.date, p.twinZh || p.dateZh);
  function displayName(piece, collection) {
    const twins = collection.filter(p => p.name === piece.name);
    const name = L.names(piece).main;
    return twins.length > 1 ? `${name} · ${twinOf(piece)}` : name;
  }

  const api = {
    TIME, sanitize, addId, removeId, toggleId, route, plan, progress,
    formatDuration, starterPlan, starterNote, formatShare, parseShare, displayName
  };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  if (typeof document === "undefined") return;

  // ---- the store, in the browser ----

  const COLLECTION = root.COLLECTION || [];
  const STORE_KEY = "wander-list:visit:v1";
  const SEEN_KEY = "wander-list:seen:v1";
  const galleries = () => (root.Galleries ? root.Galleries.GALLERIES : []);
  const pieceById = new Map(COLLECTION.map(p => [p.id, p]));

  // localStorage can be missing, full or blocked (private modes): the visit still works, just unsaved
  let canSave = true;
  function load(key) {
    let raw;
    try {
      raw = root.localStorage.getItem(key);
    } catch (e) {
      canSave = false;
      console.warn("Wander List: couldn't read what was saved, starting fresh.", e);
      return [];
    }
    try {
      return raw ? sanitize(JSON.parse(raw), COLLECTION) : [];
    } catch (e) {
      try { root.localStorage.removeItem(key); } catch (_) { /* nothing more to do */ }
      console.warn("Wander List: what was saved couldn't be read, starting fresh.", e);
      return [];
    }
  }
  function save(key, list) {
    try {
      root.localStorage.setItem(key, JSON.stringify(list));
      canSave = true;
    } catch (e) {
      canSave = false;
      console.warn("Wander List: couldn't save on this device.", e);
    }
  }

  let ids = load(STORE_KEY);
  // the stops ticked off as seen while walking; only ever pieces in the visit
  let seenIds = Object.freeze(load(SEEN_KEY).filter(id => ids.includes(id)));
  const listeners = new Set();
  const tell = () => listeners.forEach(fn => {
    try { fn(ids); } catch (e) { console.error("Wander List: a visit listener failed.", e); }
  });
  function commitSeen(next) {
    seenIds = Object.freeze(next);
    save(SEEN_KEY, seenIds);
  }

  function commit(next, changed) {
    if (next === ids) return;
    const before = new Set(ids);
    ids = Object.freeze(next);
    save(STORE_KEY, ids);
    // a piece taken out of the visit takes its tick with it
    if (seenIds.some(id => !ids.includes(id))) commitSeen(seenIds.filter(id => ids.includes(id)));
    // the old event, still fired for anything listening for it
    changed.forEach(id => {
      const on = ids.includes(id);
      if (on !== before.has(id)) document.dispatchEvent(new CustomEvent("wander:want", { detail: { id, on } }));
    });
    tell();
  }

  // The other page, or another tab, may have changed the saved list since this
  // page read it. Read it again, or the next pick here would save over theirs.
  function sync() {
    if (!canSave) return;   // nothing is being saved, so what's on this page is all there is
    const savedIds = load(STORE_KEY);
    if (!canSave) return;   // it couldn't be read just now: keep what's here
    const savedSeen = load(SEEN_KEY).filter(id => savedIds.includes(id));
    const same = (a, b) => a.length === b.length && a.every((id, i) => id === b[i]);
    if (same(savedIds, ids) && same(savedSeen, seenIds)) return;
    ids = Object.freeze(savedIds);
    seenIds = Object.freeze(savedSeen);
    tell();
  }
  // Back and Forward can bring a page back exactly as it was left, without loading it again
  root.addEventListener("pageshow", e => { if (e.persisted) sync(); });
  // another tab saved something (a null key means its storage was cleared)
  root.addEventListener("storage", e => { if ([STORE_KEY, SEEN_KEY, null].includes(e.key)) sync(); });

  const valid = id => pieceById.has(id);
  const store = {
    has: id => ids.includes(id),
    list: () => ids,
    add(id) { if (valid(id)) commit(addId(ids, id), [id]); },
    remove(id) { commit(removeId(ids, id), [id]); },
    toggle(id) { if (valid(id)) commit(toggleId(ids, id), [id]); },
    set(list) {
      const next = sanitize(list, COLLECTION);
      commit(next, [...new Set([...ids, ...next])]);
    },
    onChange(fn) {
      if (typeof fn !== "function") return () => {};
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    // walking it: tick a stop off as seen (only pieces in the visit)
    seen: () => seenIds,
    isSeen: id => seenIds.includes(id),
    toggleSeen(id) {
      if (!ids.includes(id)) return;
      commitSeen(toggleId(seenIds, id));
      tell();
    },
    setSeen(list) {
      commitSeen(sanitize(list, COLLECTION).filter(id => ids.includes(id)));
      tell();
    },
    clearSeen() {
      if (!seenIds.length) return;
      commitSeen([]);
      tell();
    },
    progress: () => progress(ids, seenIds, COLLECTION, galleries()),
    saved: () => canSave,
    piece: id => pieceById.get(id) || null,
    plan: () => plan(ids, COLLECTION, galleries()),
    name: p => displayName(p, COLLECTION),
    twin: twinOf,
    shareUrl: () => `${location.origin}${location.pathname}${formatShare(ids)}`,
    readShare: hash => parseShare(hash, COLLECTION),
    starter: minutes => starterPlan(minutes, COLLECTION, galleries()),
    starterNote: (minutes, list) => starterNote(minutes, list, COLLECTION, galleries()),
    formatDuration,
    TIME
  };

  // ---- "Want to see" buttons, the same everywhere ----

  // one pill; the 44px hit area is the button, the gold pill inside it is what you see
  function wantButton(piece, extraClass) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `want${extraClass ? " " + extraClass : ""}`;
    b.dataset.wantId = piece.id;
    const pill = document.createElement("span");
    pill.className = "want-pill";
    b.append(pill);
    paintWant(b);
    return b;
  }
  function paintWant(b) {
    const on = ids.includes(b.dataset.wantId);
    b.setAttribute("aria-pressed", String(on));
    // the spoken name starts with the words on the button, so voice control can find it
    b.setAttribute("aria-label", `${on ? L.t("In my visit: ", "已加入行程：") : L.t("Want to see: ", "想看：")}${displayName(pieceById.get(b.dataset.wantId), COLLECTION)}`);
    b.firstChild.textContent = on ? L.t("✓ In my visit", "✓ 已加入行程") : L.t("+ Want to see", "＋ 想看");
  }
  store.wantButton = wantButton;

  // one listener for every button, so buttons made later (search, spotlight) just work
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("button.want[data-want-id]");
    if (b) store.toggle(b.dataset.wantId);
  });
  store.onChange(() => document.querySelectorAll("button.want[data-want-id]").forEach(paintWant));

  root.WanderVisit = store;
})(typeof globalThis !== "undefined" ? globalThis : this);
