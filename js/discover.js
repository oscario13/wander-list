/*
  Discover: the visitor types what they're curious about ("jade", "tiny
  carvings", "玉", "for kids") and the pieces that match hang on the wall
  below. Everything is matched here on the page, from hand-picked tags in
  js/collection.js and the words in each piece's name; nothing is sent
  anywhere.

  Discover.search(query) is pure, so tests/discover.test.js can run it in
  Node. The rest only runs in the browser.

  Every result is a <figure data-piece="<id>"> with the shared "Want to
  see" button from js/visit.js, so it shows what's already in your visit
  and stays in step with the galleries.
*/
(function (root) {
  const COLLECTION = root.COLLECTION || (typeof require === "function" ? require("./collection.js") : []);

  // ---- words → tags ----

  // English words (and their plurals, which the stemmer folds) for each tag
  const WORDS = {
    bronze: "bronze bronzes metal copper cast", jade: "jade jades stone nephrite",
    ceramics: "ceramic ceramics porcelain pottery clay china pot pots vase vases bowl bowls glaze kiln",
    crafts: "craft crafts curio curios treasure-box",
    animal: "animal animals creature creatures zoo pet", dragon: "dragon dragons loong",
    phoenix: "phoenix phoenixes", bird: "bird birds eagle owl", duck: "duck ducks",
    elephant: "elephant elephants", horse: "horse horses pony", monkey: "monkey monkeys",
    deer: "deer", fish: "fish fishes goldfish", beast: "beast beasts monster monsters lion tiger",
    ram: "ram rams sheep goat", buffalo: "buffalo ox cow cattle bull", chicken: "chicken chickens rooster hen",
    tiny: "tiny small little mini miniature cute-size detail detailed delicate",
    huge: "huge big large giant massive tall heavy",
    writing: "writing inscription inscriptions word words character characters text script history",
    wine: "wine drink drinking alcohol cup cups", food: "food eat eating feast grain cooking",
    water: "water wash washing basin", music: "music musical bell bells sound instrument",
    people: "people person figure figures woman women lady ladies man men dancer dancers",
    sports: "sport sports polo game games", emperor: "emperor emperors imperial court qianlong yongzheng",
    royal: "royal king kings",
    gold: "gold golden gilt gilded", silver: "silver", turquoise: "turquoise inlay",
    blue: "blue sky", green: "green celadon", red: "red", white: "white", black: "black", yellow: "yellow",
    trick: "trick tricks secret secrets hidden moving move moves rotate rotating spin puzzle surprise clever",
    kids: "kid kids child children family fun cute funny",
    famous: "famous best highlight highlights masterpiece masterpieces must-see iconic popular treasure treasures",
    ancient: "ancient oldest old prehistoric neolithic early",
    ritual: "ritual rituals ceremony ceremonies temple ancestor ancestors sacrifice offering",
    weapon: "weapon weapons axe battle war", measure: "measure measuring measurement math science standard ruler",
    foreign: "foreign europe european swiss persia persian trade world west western",
    time: "time clock watch watches", mythical: "myth myths mythical immortal immortals spirit spirits legend legends magic fantasy god gods",
    carving: "carving carvings carved sculpture sculptures", enamel: "enamel enamels cloisonne",
    lacquer: "lacquer", ivory: "ivory", bamboo: "bamboo", pillow: "pillow pillows sleep bed",
    tea: "tea teapot", flower: "flower flowers floral peony lotus", mirror: "mirror", power: "power ruler rulers"
  };

  // Chinese words for each tag; the longest is matched first, so 象牙 wins over 象
  const ZH = {
    bronze: "青銅 銅器 銅", jade: "玉器 玉", ceramics: "陶瓷 瓷器 陶器 瓷 陶 窯 瓶 碗", crafts: "珍玩 工藝",
    animal: "動物", dragon: "龍", phoenix: "鳳", bird: "鳥 鷹", duck: "鴨", elephant: "大象 象",
    horse: "馬", monkey: "猴", deer: "鹿", fish: "魚", beast: "神獸 獸", ram: "羊", buffalo: "牛", chicken: "雞",
    tiny: "小巧 迷你 精巧 小", huge: "巨大 大型 大", writing: "銘文 文字 字",
    wine: "酒", food: "食物 吃", water: "水", music: "音樂 鐘", people: "人物 仕女 人",
    sports: "運動 馬球", emperor: "皇帝 皇家 宮廷 乾隆 雍正", gold: "黃金 金", silver: "銀",
    turquoise: "綠松石", blue: "藍 青花", green: "綠 青瓷", red: "紅", white: "白", black: "黑", yellow: "黃",
    trick: "機關 秘密 祕密 轉", kids: "小孩 兒童 孩子 可愛 好玩", famous: "國寶 有名 必看 名品",
    ancient: "史前 新石器 古老 最早", ritual: "祭祀 禮器", weapon: "武器 兵器", measure: "度量 科學 量",
    foreign: "外國 西洋 瑞士", time: "鐘錶 懷錶 時間 錶", mythical: "神話 傳說 神仙 仙",
    carving: "雕刻 雕", enamel: "琺瑯", lacquer: "漆", ivory: "象牙", bamboo: "竹", pillow: "枕",
    tea: "茶", flower: "花", mirror: "鏡"
  };

  // a broad tag also matches the narrower ones under it: "animals" finds the dragons and ducks too
  const BROADER = {
    animal: ["dragon", "phoenix", "bird", "duck", "elephant", "horse", "monkey", "deer", "fish", "beast", "ram", "buffalo", "chicken"],
    bird: ["phoenix", "duck", "chicken"]
  };
  const has = (p, tag) => p.tags.includes(tag) || (BROADER[tag] || []).some(t => p.tags.includes(t));

  // words that carry no meaning here ("show me things for kids" → kids)
  const STOP = new Set("a an the of for and or with to in on at me my i we want see show find look looking some something things thing stuff objects object pieces piece like about from that this is are any all".split(" "));

  const WORD_TAG = new Map();
  Object.entries(WORDS).forEach(([tag, list]) => list.split(" ").forEach(w => WORD_TAG.set(w, tag)));
  const ZH_KEYS = Object.entries(ZH)
    .flatMap(([tag, list]) => list.split(" ").map(w => [w, tag]))
    .sort((a, b) => b[0].length - a[0].length);

  // fold simple English plurals and endings: "carvings" → "carving", "dragons" → "dragon"
  function stems(word) {
    const out = [word];
    if (word.endsWith("ies")) out.push(word.slice(0, -3) + "y");
    if (word.endsWith("es")) out.push(word.slice(0, -2));
    if (word.endsWith("s")) out.push(word.slice(0, -1));
    return out;
  }

  // the query, as the tags it names and the leftover words to look for in names
  function parse(query) {
    const tags = new Set();
    const loose = [];
    let rest = String(query || "").toLowerCase().slice(0, 120);

    // Chinese first: take out each known word, longest first
    for (const [w, tag] of ZH_KEYS) {
      if (rest.includes(w)) { tags.add(tag); rest = rest.split(w).join(" "); }
    }
    // any Chinese left over is looked for in the pieces' Chinese names
    (rest.match(/[㐀-鿿]+/g) || []).forEach(z => loose.push(z));
    rest = rest.replace(/[㐀-鿿]+/g, " ");

    rest.split(/[^a-z-]+/).filter(Boolean).forEach(word => {
      if (STOP.has(word)) return;
      const tag = stems(word).map(s => WORD_TAG.get(s)).find(Boolean);
      if (tag) tags.add(tag);
      else if (word.length > 2) loose.push(word);
    });
    return { tags: [...tags], loose };
  }

  // edit distance, for "did you mean" when nothing matches
  function distance(a, b) {
    const row = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      let prev = row[0];
      row[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const keep = row[j];
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = keep;
      }
    }
    return row[b.length];
  }

  // nearby words for anything that didn't match
  function nearby(words) {
    const all = [...WORD_TAG.keys()].filter(w => !w.includes("-"));
    const found = new Set();
    words.filter(w => /^[a-z]+$/.test(w)).forEach(w => {
      all.map(k => [k, distance(w, k)])
        .filter(([k, d]) => d <= (w.length > 5 ? 2 : 1) && k !== w)
        .sort((a, b) => a[1] - b[1])
        .slice(0, 3)
        .forEach(([k]) => found.add(k));
    });
    return [...found].slice(0, 4);
  }

  /*
    Search the collection. Each piece scores 3 per tag it has (3.5 for the tag itself rather than one under it), 2 per loose
    word in its name and 1 per loose word in its first line; with several
    tags, a piece must have at least one. Famous pieces win ties.
    Returns { pieces, tags, suggestions }.
  */
  function search(query, collection) {
    const items = collection || COLLECTION;
    const { tags, loose } = parse(query);
    if (!tags.length && !loose.length) return { pieces: [], tags, suggestions: [] };
    const scored = items.map(p => {
      let score = 0;
      // the tag itself counts a little more than a narrower one under it
      tags.forEach(t => { if (p.tags.includes(t)) score += 3.5; else if (has(p, t)) score += 3; });
      const name = `${p.name} ${p.zh}`.toLowerCase();
      const line = `${p.line} ${p.lineZh}`.toLowerCase();
      loose.forEach(w => {
        if (name.includes(w)) score += 2;
        else if (line.includes(w)) score += 1;
      });
      if (score && p.tags.includes("famous")) score += 0.5;
      return { p, score };
    }).filter(s => s.score > 0);
    scored.sort((a, b) => b.score - a.score);
    const pieces = scored.map(s => s.p);
    return { pieces, tags, suggestions: pieces.length ? [] : nearby(loose) };
  }

  /*
    Words this guide can't answer with pieces, so it says so honestly
    instead of "nothing found": the two famous pieces have their own note
    on the page, and paintings and calligraphy aren't covered at all (it's
    the four object galleries). Checked before searching.
  */
  const FAMOUS_EN = /\b(cabbages?|jadeite|meat|meat-shaped)\b/;
  const FAMOUS_ZH = /白菜|肉形石|肉/;
  const PAINT_EN = /\b(paintings?|painters?|calligraph(?:y|ies|er|ers))\b/;
  const PAINT_ZH = /書畫|繪畫|畫作|國畫|山水畫|書法/;
  function outOfScope(query) {
    const q = String(query || "").toLowerCase().slice(0, 120);
    if (FAMOUS_EN.test(q) || FAMOUS_ZH.test(q)) return "famous";
    if (PAINT_EN.test(q) || PAINT_ZH.test(q)) return "paintings";
    return null;
  }

  // a different handful each time, for "Surprise me"
  function surprise(count, random) {
    const rnd = random || Math.random;
    const pool = COLLECTION.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, count);
  }

  const api = { search, surprise, parse, nearby, outOfScope };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  root.Discover = api;
  if (typeof document === "undefined") return;

  // ---- the page ----

  const form = document.getElementById("discover-form");
  const input = document.getElementById("discover-q");
  const wall = document.getElementById("discover-wall");
  const status = document.getElementById("discover-status");
  const chips = document.getElementById("discover-chips");
  if (!form || !input || !wall || !status) return;

  const SURPRISE_COUNT = 7;

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  // one piece, framed, with a museum wall label
  function card(p, i) {
    const fig = el("figure", "work");
    fig.dataset.piece = p.id;
    fig.style.setProperty("--i", String(i));
    const frame = el("div", "work-frame");
    frame.append(...root.WanderPhoto.framed(p, `${p.name} (${p.zh})`));

    const label = el("figcaption", "work-label");
    const where = el("p", "work-where", `${p.floor}F · Room ${p.room}`);
    where.append(el("span", "work-ex", ` · ${p.ex}`));
    const visit = root.WanderVisit;
    // a name two pieces share gets what's carved on it (or its date), small, so the two can be told apart
    const name = el("h3", "work-name", p.name);
    if (visit && visit.name(p) !== p.name) name.append(el("span", "work-name-date", p.twin || p.date));
    const zh = el("p", "work-zh", p.zh);
    zh.lang = "zh-Hant";
    const date = el("p", "work-date", p.date);
    const line = el("p", "work-line", p.line);
    label.append(where, name, zh, date, line);
    const act = el("div", "work-act");
    if (visit) act.append(visit.wantButton(p, "work-want"));
    const about = el("button", "work-about", "About");
    about.type = "button";
    about.dataset.about = p.id;
    about.setAttribute("aria-label", `About ${p.name}`);
    act.append(about);
    label.append(act);
    fig.append(frame, label);
    return fig;
  }

  function show(pieces, message) {
    wall.replaceChildren(...pieces.map(card));
    wall.classList.remove("hung");
    // let the browser lay them out, then hang them (the CSS staggers each one in)
    requestAnimationFrame(() => requestAnimationFrame(() => wall.classList.add("hung")));
    status.textContent = message;
  }

  function suggest(words) {
    const box = el("div", "discover-none");
    if (words.length) {
      const p = el("p", "", "Did you mean ");
      words.forEach((w, i) => {
        const b = el("button", "chip-inline", w);
        b.type = "button";
        b.addEventListener("click", () => run(w));
        p.append(b, document.createTextNode(i < words.length - 1 ? ", " : "?"));
      });
      box.append(p);
    } else {
      box.append(el("p", "", "Try jade, dragons or tiny things."));
    }
    wall.replaceChildren(box);
  }

  // ---- honest answers for what this guide doesn't cover ----

  const famousAside = document.querySelector(".famous-two");
  const note = el("div", "discover-note");
  note.hidden = true;
  wall.before(note);

  function goToFamous() {
    if (!famousAside) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    famousAside.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" });
    const head = famousAside.querySelector("h3");
    if (head) { head.tabIndex = -1; head.focus({ preventScroll: true }); }
  }

  const NOTES = {
    famous: {
      text: "The Jadeite Cabbage and the Meat-shaped Stone aren't among this guide's photos, but there's a note about them below.",
      action: "Read about the two everyone asks about ↓",
      go: goToFamous
    },
    paintings: {
      text: "Paintings and calligraphy aren't in this guide. It covers the four permanent galleries of objects: bronzes, jade, ceramics and curios.",
      action: "See pieces with writing cast or carved in them",
      go: () => run("inscriptions")
    }
  };

  function setNote(kind) {
    const n = NOTES[kind];
    note.hidden = !n;
    if (!n) { note.replaceChildren(); return; }
    const b = el("button", "chip-inline discover-note-go", n.action);
    b.type = "button";
    b.addEventListener("click", n.go);
    note.replaceChildren(el("p", "", n.text), b);
  }

  // lights the idea chip a search came from; any other search (a typed one,
  // "Did you mean", a note's button) puts it out. Set up with the chips below.
  let lightIdea = () => {};

  function run(query) {
    lightIdea(null);
    input.value = query;
    const q = query.trim();
    setNote(null);
    if (!q) { status.textContent = "Type something you're curious about."; return; }
    const scope = outOfScope(q);
    const { pieces, suggestions } = search(q);
    setNote(scope);
    if (!pieces.length && scope) {
      wall.replaceChildren();
      status.textContent = scope === "famous" ? `About “${q}”` : `“${q}” isn't in this guide.`;
      return;
    }
    if (!pieces.length) {
      suggest(suggestions);
      status.textContent = `Nothing found for “${q}”.`;
      return;
    }
    const n = pieces.length;
    show(pieces.slice(0, 12), `${n} ${n === 1 ? "piece" : "pieces"} for “${q}”${n > 12 ? ", showing the first 12" : ""}.`);
  }

  form.addEventListener("submit", e => { e.preventDefault(); run(input.value); });
  if (chips) {
    const ideas = [...chips.querySelectorAll("button[data-q]")];
    // the chosen idea stays lit; typing a search clears it
    const pick = b => ideas.forEach(x => x.classList.toggle("open", x === b));
    lightIdea = pick;
    input.addEventListener("input", () => pick(null));

    // bring the results into view, unless they're already on screen
    const reveal = () => {
      const top = status.getBoundingClientRect().top;
      if (top > window.innerHeight * 0.6 || top < 0) {
        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        status.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
      }
    };

    chips.addEventListener("click", e => {
      const b = e.target.closest("button[data-q]");
      if (!b) return;
      if (b.dataset.q === "*") {
        input.value = "";
        setNote(null);
        show(surprise(SURPRISE_COUNT), `${SURPRISE_COUNT} pieces, picked at random.`);
      } else run(b.dataset.q);
      pick(b);   // after run(), which puts every idea out first
      reveal();
    });
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
