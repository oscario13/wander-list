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
  const STORIES = root.STORIES || (typeof require === "function" ? (() => { try { return require("./stories.js"); } catch (e) { return {}; } })() : {});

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
    sports: "sport sports polo game games", emperor: "emperor emperors imperial court",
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
    horse: "馬", monkey: "猴", deer: "鹿", fish: "金魚 魚", beast: "神獸 獸", ram: "羊", buffalo: "牛", chicken: "雞",
    tiny: "小巧 迷你 精巧 小", huge: "巨大 大型 大", writing: "銘文 文字 字",
    wine: "酒", food: "食物 吃", water: "水", music: "音樂 鐘", people: "人物 仕女 人",
    sports: "運動 馬球", emperor: "皇帝 皇家 宮廷", gold: "黃金 金", silver: "銀",
    turquoise: "綠松石", blue: "藍", green: "綠 青瓷", red: "紅", white: "白", black: "黑", yellow: "黃",
    trick: "機關 秘密 祕密 轉", kids: "小孩 兒童 孩子 可愛 好玩", famous: "國寶 有名 必看 名品",
    ancient: "史前 新石器 古老 最早", ritual: "祭祀 禮器", weapon: "武器 兵器", measure: "度量 科學 量",
    foreign: "外國 西洋 瑞士", time: "鐘錶 懷錶 時間 錶", mythical: "神話 傳說 神仙 仙",
    carving: "雕刻 雕", enamel: "琺瑯", lacquer: "漆", ivory: "象牙", bamboo: "竹", pillow: "枕",
    tea: "茶", flower: "花", mirror: "鏡"
  };

  /*
    Dynasties, from each piece's own date rather than hand-picked tags:
    [tag, how its date says it, the words for it]. 春秋 and 戰國 are the
    later part of the Zhou, so 周 finds them too.
  */
  const ERAS = [
    ["neolithic", /neolithic|(hongshan|liangzhu|longshan) culture/i, "hongshan liangzhu longshan", "紅山 良渚 龍山"],
    ["shang", /\bshang\b/i, "shang", "商朝 商代 商"],
    ["zhou", /\bzhou\b|spring and autumn|warring states/i, "zhou chou", "周朝 周代 西周 東周 周"],
    ["autumn", /spring and autumn/i, "", "春秋"],
    ["warring", /warring states/i, "warring", "戰國"],
    ["qin", /\bqin\b/i, "qin", "秦朝 秦代 秦"],
    ["han", /\bhan\b/i, "han", "漢朝 漢代 西漢 東漢 漢"],
    ["xin", /\bxin\b/i, "xin", "新莽"],
    ["tang", /\btang\b/i, "tang", "唐朝 唐代 唐"],
    ["five", /five dynasties/i, "", "五代"],
    ["song", /\bsong\b/i, "song sung", "宋朝 宋代 北宋 南宋 宋"],
    ["yuan", /\byuan\b/i, "yuan", "元朝 元代 元"],
    ["ming", /\bming\b/i, "ming", "明朝 明代 明"],
    ["qing", /\bqing\b/i, "qing ching", "清朝 清代 清"]
  ];
  const eraTag = era => `era:${era}`;
  const eraCache = new WeakMap();
  // a piece's hand-picked tags, and the dynasties its date names
  function tagsOf(p) {
    if (!eraCache.has(p)) {
      eraCache.set(p, [...p.tags, ...ERAS.filter(([, date]) => date.test(p.date || "")).map(([era]) => eraTag(era))]);
    }
    return eraCache.get(p);
  }

  // a broad tag also matches the narrower ones under it: "animals" finds the dragons and ducks too
  const BROADER = {
    animal: ["dragon", "phoenix", "bird", "duck", "elephant", "horse", "monkey", "deer", "fish", "beast", "ram", "buffalo", "chicken"],
    bird: ["phoenix", "duck", "chicken"]
  };
  const has = (p, tag) => tagsOf(p).includes(tag) || (BROADER[tag] || []).some(t => p.tags.includes(t));

  // words that carry no meaning here ("show me things for kids" → kids)
  const STOP = new Set("a an the of for and or with to in on at me my i we want see show find look looking some something things thing stuff objects object pieces piece like about from that this is are any all dynasty dynasties period era reign century".split(" "));

  const WORD_TAG = new Map();
  Object.entries(WORDS).forEach(([tag, list]) => list.split(" ").forEach(w => WORD_TAG.set(w, tag)));
  ERAS.forEach(([era, , words]) => words.split(" ").filter(Boolean).forEach(w => WORD_TAG.set(w, eraTag(era))));
  const ZH_KEYS = Object.entries(ZH)
    .flatMap(([tag, list]) => list.split(" ").map(w => [w, tag]))
    .concat(ERAS.flatMap(([era, , , words]) => words.split(" ").map(w => [w, eraTag(era)])))
    .sort((a, b) => b[0].length - a[0].length);
  /*
    Japanese and Korean words for each tag come with the page's language
    (js/i18n/), and are found before the Chinese ones. A word of one
    character counts only on its own: 용 (dragon), not the 용 inside 내용.
  */
  const Lang = root.WanderLang || null;
  const OWN_SCRIPT = /[\u3040-\u30ff\uac00-\ud7af]/;
  const PARTICLE = "(?:을|를|이|가|은|는|의|과|와|도|の|を|が|は|と|に)?";
  let ownFor = null, ownKeys = [];
  function ownWords() {
    const code = Lang ? Lang.code() : "en";
    if (ownFor === code) return ownKeys;
    ownFor = code;
    ownKeys = Object.entries(Lang ? Lang.words() : {})
      .flatMap(([tag, list]) => list.split(" ").filter(Boolean).map(w => [w.toLowerCase(), tag]))
      .sort((a, b) => b[0].length - a[0].length)
      .map(([w, tag]) => [w, tag, w.length > 1 ? null : new RegExp(`(^|[\\s、,\u3040-\u309f])${w}(?:${PARTICLE}(?=$|[\\s、,])|(?=[\u3040-\u309f]))`)]);
    return ownKeys;
  }
  const ownText = text => (Lang && Lang.own ? Lang.own(text) : "");
  const ZH_ONE = new Map(ZH_KEYS.filter(([w]) => w.length === 1));
  // Chinese words that carry no meaning here (我想看有龍的 → 龍)
  const ZH_STOP = /我們|我|想|看|找|給|有|的|和|與|跟|什麼|東西|文物/g;
  // names this guide can't answer with pieces: they get a note (outOfScope), not a search for 白, 肉 or "stone"
  const NOT_HERE = /翠玉白菜|白菜|肉形石|\bjadeite cabbages?\b|\bmeat-shaped stones?\b|\bcabbages?\b/g;
  const ROOMS = new Set(COLLECTION.map(p => p.room));
  const MAX_QUERY = 120;     // as long as the search box allows
  // words of one or two letters count only if a piece is called that: "ru", "ge"
  const NAME_WORDS = new Set(COLLECTION.flatMap(p => `${p.name} ${p.label || ""}`.toLowerCase().split(/[^a-z]+/)).filter(w => w.length === 2));

  // fold simple English plurals and endings: "carvings" → "carving", "dragons" → "dragon"
  function stems(word) {
    const out = [word];
    if (word.endsWith("ies")) out.push(word.slice(0, -3) + "y");
    if (word.endsWith("es")) out.push(word.slice(0, -2));
    if (word.endsWith("s")) out.push(word.slice(0, -1));
    return out;
  }

  // the query, as a list of terms. Each is { word, tags, loose }: the tags it
  // names (all of them, for a Chinese run like 白瓷), and whether to look for
  // the word itself in the pieces' own text.
  function termsOf(query) {
    const terms = [];
    let rest = String(query || "").toLowerCase().slice(0, MAX_QUERY).replace(NOT_HERE, " ")
      .replace(/\bblue[\s-]+and[\s-]+white\b/g, " 青花 ");   // the porcelain, by its own name, not "blue" and "white"

    // a room by its number: "305", "Room 305", 305陳列室
    // (the whole run of digits, so 1305 isn't room 305; no lookbehind, which Safari before 16.4 can't read)
    rest = rest.replace(/(?:\brooms?\s*)?(\d+)\s*(?:陳列室|展示室|室|전시실|호실|호)?/g, (said, room) => {
      if (!ROOMS.has(room)) return said;
      terms.push({ word: room, tags: [], room });
      return " ";
    });

    // a piece's whole name in the page's language, then that language's own words
    if (Lang && ownWords().length) {
      const named = COLLECTION.filter(p => rest.trim().length > 1 && ownText(p.name).toLowerCase().includes(rest.trim()));
      if (named.length) return [...terms, { word: rest.trim(), tags: [], own: true }];
      for (const [w, tag, alone] of ownWords()) {
        if (alone ? !alone.test(rest) : !rest.includes(w)) continue;
        terms.push({ word: w, tags: [tag] });
        rest = alone ? rest.replace(alone, " ") : rest.split(w).join(" ");
      }
      // what's left counts if a piece says it; the rest is grammar (見たい, 보고 싶어요)
      const left = rest.split(/[\s、。,.?!？！]+/).filter(w => OWN_SCRIPT.test(w));
      const said = left.filter(w => w.length > 1 && COLLECTION.some(p => `${ownText(p.name)} ${ownText(p.line)}`.toLowerCase().includes(w)));
      (said.length || terms.length ? said : left).forEach(w => terms.push({ word: w, tags: [], own: true }));
      left.forEach(w => { rest = rest.split(w).join(" "); });
    }

    // Chinese first: take out each known word of two characters or more, longest first
    for (const [w, tag] of ZH_KEYS) {
      if (w.length > 1 && rest.includes(w)) { terms.push({ word: w, tags: [tag] }); rest = rest.split(w).join(" "); }
    }
    // What's left is kept whole. One character's meaning only counts when every
    // character in the run has one: 白瓷 is white and ceramics, but 水墨 isn't water.
    (rest.replace(ZH_STOP, " ").match(/[㐀-鿿]+/g) || []).forEach(run => {
      const tags = [...run].map(c => ZH_ONE.get(c));
      terms.push({ word: run, tags: tags.every(Boolean) ? [...new Set(tags)] : [], loose: true });
    });
    rest = rest.replace(/[㐀-鿿]+/g, " ");

    rest.split(/[^a-z-]+/).filter(Boolean).forEach(word => {
      if (STOP.has(word)) return;
      const tag = stems(word).map(s => WORD_TAG.get(s)).find(Boolean) || startOf(word);
      if (tag) terms.push({ word, tags: [tag] });
      else if (word.length > 2 || NAME_WORDS.has(word)) terms.push({ word, tags: [], loose: true });
    });
    return terms;
  }

  // the one tag whose words start with this unfinished word ("drag" → dragon), if there's just one
  const PREFIX_MIN = 3;
  function startOf(word) {
    if (word.length < PREFIX_MIN) return null;
    const tags = new Set([...WORD_TAG].filter(([w]) => w.startsWith(word)).map(([, t]) => t));
    return tags.size === 1 ? [...tags][0] : null;
  }

  // the same, as the tags it names and the words left over
  function parse(query) {
    const terms = termsOf(query);
    return {
      tags: [...new Set(terms.flatMap(t => t.tags))],
      loose: terms.filter(t => !t.tags.length).map(t => t.word)
    };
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

  // whether a text has this word: a whole word in English ("ming" isn't in "swimming"), anywhere in Chinese
  const escaped = w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const says = (text, word) => (/[a-z]/.test(word)
    ? stems(word).some(s => new RegExp(`\\b${escaped(s)}\\b`).test(text))
    : text.includes(word));

  const SCORE = { TAG: 3.5, UNDER: 3, NAME: 2, START: 1.5, TEXT: 1, STORY: 0.75, PHRASE: 6, FAMOUS: 0.5 };

  // all of a piece's own words: the name, its line, and its story, in both languages
  const storyCache = new Map();
  function storyOf(p) {
    if (!storyCache.has(p.id)) {
      const st = STORIES[p.id] || {};
      storyCache.set(p.id, [st.intro, st.more, st.look, st.introZh, st.moreZh, st.lookZh].filter(Boolean).join(" ").toLowerCase());
    }
    return storyCache.get(p.id);
  }
  const startsWord = (text, word) => new RegExp(`\\b${escaped(word)}`).test(text);

  // how well one piece answers one term; 0 if it doesn't
  function scoreTerm(p, term) {
    if (term.room) return p.room === term.room ? SCORE.TAG : 0;
    let score = 0;
    // the tag itself counts a little more than a narrower one under it
    if (term.tags.length && term.tags.every(t => has(p, t))) {
      score += term.tags.reduce((sum, t) => sum + (tagsOf(p).includes(t) ? SCORE.TAG : SCORE.UNDER), 0);
    }
    if (term.own) return ownText(p.name).toLowerCase().includes(term.word) ? SCORE.NAME + SCORE.TAG : ownText(p.line).toLowerCase().includes(term.word) ? SCORE.TEXT : 0;
    const name = `${p.name} ${p.label || ""} ${p.zh}`.toLowerCase();
    if (says(name, term.word)) score += SCORE.NAME;
    // a word still being typed: "zon" for Zong Zhou
    else if (term.loose && /^[a-z]{3,}$/.test(term.word) && startsWord(name, term.word)) score += SCORE.START;
    // a single Chinese character turns up in unrelated words (周 in 周圍), so it's only looked for in names
    else if (term.loose && term.word.length > 1 && says(`${p.date} ${p.dateZh} ${p.line} ${p.lineZh}`.toLowerCase(), term.word)) score += SCORE.TEXT;
    else if (term.loose && term.word.length > 2 && says(storyOf(p), term.word)) score += SCORE.STORY;
    return score;
  }

  /*
    Search the collection. Pieces that answer every word you typed come
    first, then the ones that answer some of them; among those, the best
    score (a tag, then a word in the name, then one in its first line or
    date). Famous pieces win ties. Returns { pieces, tags, suggestions }.
  */
  function search(query, collection) {
    const items = collection || COLLECTION;
    const terms = termsOf(query);
    const tags = [...new Set(terms.flatMap(t => t.tags))];
    // the words typed together, as a name would have them ("chicken cup")
    const phrase = String(query || "").toLowerCase().trim().replace(/\s+/g, " ");
    const inName = p => terms.length > 1 && phrase.length > 3 && `${p.name} ${p.label || ""} ${p.zh}`.toLowerCase().includes(phrase);
    const rank = list => items.map(p => {
      const scores = list.map(t => scoreTerm(p, t));
      return {
        p,
        answered: scores.filter(Boolean).length,
        score: scores.reduce((a, b) => a + b, 0) + (inName(p) ? SCORE.PHRASE : 0) + (p.tags.includes("famous") ? SCORE.FAMOUS : 0)
      };
    }).filter(s => s.answered).sort((a, b) => b.answered - a.answered || b.score - a.score);
    // nothing has every meaning in a Chinese run (明清: no piece is both), so take them one at a time
    const apart = terms.flatMap(t => (t.tags.length > 1 ? t.tags.map(tag => ({ word: t.word, tags: [tag] })) : [t]));
    let found = rank(terms);
    let need = terms.length;
    if (!found.length) { found = rank(apart); need = apart.length; }
    // the pieces that answer everything you typed are the answer; the ones that
    // answer only some of it wait behind a button (partial)
    const whole = found.filter(s => s.answered >= need);
    const pieces = (whole.length ? whole : found).map(s => s.p);
    const partial = whole.length ? found.filter(s => s.answered < need).map(s => s.p) : [];
    return { pieces, partial, tags, suggestions: pieces.length ? [] : nearby(terms.map(t => t.word)) };
  }

  /*
    Words this guide can't answer with pieces, so it says so honestly
    instead of "nothing found": the two famous pieces have their own note
    on the page, and paintings and calligraphy aren't covered at all (it's
    the four object galleries). Checked before searching.
  */
  const FAMOUS_EN = /\b(cabbages?|jadeite|meat|meat-shaped|302)\b/;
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
  const L = root.WanderLang;   // English or Chinese

  // ---- the page ----

  const form = document.getElementById("discover-form");
  const input = document.getElementById("discover-q");
  const wall = document.getElementById("discover-wall");
  const status = document.getElementById("discover-status");
  const chips = document.getElementById("discover-chips");
  if (!form || !input || !wall || !status) return;

  const SURPRISE_COUNT = 7;
  const FIRST_SHOWN = 12;   // results shown at first; "Show all" brings the rest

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
    frame.append(...root.WanderPhoto.framed(p, L.code() === "en" ? `${p.name} (${p.zh})` : L.t(p.name, p.zh)));
    if (root.WanderZoom) frame.append(root.WanderZoom.button(p, true));

    const label = el("figcaption", "work-label");
    const where = el("p", "work-where", L.where(p.floor, p.room));
    where.append(el("span", "work-ex", ` · ${L.t(p.ex, p.exZh)}`));
    const visit = root.WanderVisit;
    // a name two pieces share gets what's carved on it (or its date), small, so the two can be told apart
    const names = L.names(p);
    const name = el("h2", "work-name", names.main);
    if (visit && visit.name(p) !== names.main) name.append(el("span", "work-name-date", visit.twin(p)));
    const sub = el("p", "work-zh", names.sub);
    sub.lang = names.subLang;
    const date = el("p", "work-date", L.t(p.date, p.dateZh));
    const line = el("p", "work-line", L.t(p.line, p.lineZh));
    label.append(where, name, sub, date, line);
    const act = el("div", "work-act");
    if (visit) act.append(visit.wantButton(p, "work-want"));
    const about = el("button", "work-about", L.t("About", "介紹"));
    about.type = "button";
    about.dataset.about = p.id;
    about.setAttribute("aria-label", L.t(`About ${p.name}`, `介紹：${visit ? visit.name(p) : p.zh}`));
    act.append(about);
    label.append(act);
    fig.append(frame, label);
    return fig;
  }

  function hang() {
    wall.classList.remove("hung");
    // let the browser lay them out, then hang them (the CSS staggers each one in)
    requestAnimationFrame(() => requestAnimationFrame(() => wall.classList.add("hung")));
  }

  function show(pieces, message) {
    wall.replaceChildren(...pieces.map(card));
    hang();
    status.textContent = message;
  }

  // the first FIRST_SHOWN results, and a button for the rest
  // after the answer: the pieces that match only some of the words, behind a button
  function addPartial(partial) {
    if (!partial.length) return;
    const n = partial.length;
    const more = el("button", "chip-inline discover-partial", L.t(`${n} more match only some of your words`, `還有${n}件只符合部分關鍵字`));
    more.type = "button";
    more.addEventListener("click", () => {
      const head = el("p", "discover-partial-head", L.t("These match only some of your words:", "以下只符合部分關鍵字："));
      const rest = partial.map((p, i) => card(p, i));
      rest.forEach(f => f.classList.add("unhung"));
      more.replaceWith(head, ...rest);
      requestAnimationFrame(() => requestAnimationFrame(() => rest.forEach(f => f.classList.remove("unhung"))));
      const first = rest[0].querySelector("button");
      if (first) first.focus({ preventScroll: true });
    });
    wall.append(more);
  }

  function showResults(pieces, q, partial = []) {
    const n = pieces.length;
    const all = L.t(`${L.pieces(n)} for “${q}”.`, `「${q}」共有${n}件。`);
    if (n <= FIRST_SHOWN) { show(pieces, all); addPartial(partial); return; }
    show(pieces.slice(0, FIRST_SHOWN), L.t(`${n} pieces for “${q}”, showing the first ${FIRST_SHOWN}.`, `「${q}」共有${n}件，先顯示前${FIRST_SHOWN}件。`));
    const more = el("button", "chip-inline discover-more", L.t(`Show all ${n}`, `顯示全部${n}件`));
    more.type = "button";
    more.addEventListener("click", () => {
      const rest = pieces.slice(FIRST_SHOWN).map((p, i) => card(p, i));
      rest.forEach(f => f.classList.add("unhung"));
      more.replaceWith(...rest);
      status.textContent = all;
      requestAnimationFrame(() => requestAnimationFrame(() => rest.forEach(f => f.classList.remove("unhung"))));
      // keep your place: the first new piece takes the focus
      const first = rest[0].querySelector("button");
      if (first) first.focus({ preventScroll: true });
      addPartial(partial);
    });
    wall.append(more);
  }

  function suggest(words) {
    const box = el("div", "discover-none");
    if (words.length) {
      const p = el("p", "", L.t("Did you mean ", "你是不是要找："));
      words.forEach((w, i) => {
        const b = el("button", "chip-inline", w);
        b.type = "button";
        b.addEventListener("click", () => runFromHere(w));
        p.append(b, document.createTextNode(i < words.length - 1 ? L.t(", ", "、") : L.t("?", "？")));
      });
      box.append(p);
    } else {
      box.append(el("p", "", L.t("Try jade, dragons or tiny things.", "試試看「玉」、「龍」或「小巧」。")));
    }
    wall.replaceChildren(box);
  }

  // bring the results into view, unless they're already on screen
  function reveal() {
    const top = status.getBoundingClientRect().top;
    if (top > window.innerHeight * 0.6 || top < 0) {
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      status.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
    }
  }
  // a search started by a button inside the results: that button is gone, so the new count takes the focus
  function runFromHere(q) {
    run(q);
    status.tabIndex = -1;
    status.focus({ preventScroll: true });
    reveal();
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
    const head = famousAside.querySelector("h2");
    if (head) { head.tabIndex = -1; head.focus({ preventScroll: true }); }
  }

  const NOTES = {
    famous: {
      text: L.t("The Jadeite Cabbage and the Meat-shaped Stone aren't among this guide's pieces, but there's a note about them below.", "這份導覽沒有收錄翠玉白菜和肉形石，不過下面有它們的說明。"),
      action: L.t("Read about the two everyone asks about ↓", "看看這兩件在哪裡 ↓"),
      go: goToFamous
    },
    paintings: {
      text: L.t("Paintings and calligraphy aren't in this guide. It covers four of the permanent galleries: bronzes, jade, ceramics and curios.", "這份導覽沒有收錄書畫，只介紹四個常設展：銅器、玉器、陶瓷和珍玩。"),
      action: L.t("See pieces with writing cast or carved in them", "看看有銘文的文物"),
      go: () => runFromHere(L.t("inscriptions", "銘文"))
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
    if (!q) { status.textContent = L.t("Type something you're curious about.", "輸入你想找的東西。"); return; }
    const scope = outOfScope(q);
    const { pieces, partial, suggestions } = search(q);
    setNote(scope);
    if (!pieces.length && scope) {
      wall.replaceChildren();
      status.textContent = scope === "famous"
        ? L.t(`About “${q}”`, `關於「${q}」`)
        : L.t(`“${q}” isn't in this guide.`, `這份導覽沒有收錄「${q}」。`);
      return;
    }
    if (!pieces.length) {
      suggest(suggestions);
      status.textContent = L.t(`Nothing found for “${q}”.`, `找不到「${q}」。`);
      return;
    }
    showResults(pieces, q, partial);
  }

  // a sentence with an end date (data-until, Taipei time) goes once that day is over
  document.querySelectorAll("[data-until]").forEach(node => {
    if (Date.now() >= Date.parse(`${node.dataset.until}T24:00:00+08:00`)) node.remove();
  });

  // results follow what you type, after a short pause; Enter still jumps to them
  const TYPE_PAUSE_MS = 300;
  let typing = 0;
  input.addEventListener("input", () => {
    clearTimeout(typing);
    const v = input.value.trim();
    if (v.length < 2 && !/[㐀-鿿]/.test(v)) return;
    typing = setTimeout(() => run(input.value), TYPE_PAUSE_MS);
  });

  form.addEventListener("submit", e => {
    clearTimeout(typing);
    e.preventDefault();
    run(input.value);
    // on a phone the keyboard covers the results: put it away
    if (window.matchMedia("(pointer: coarse)").matches) input.blur();
    reveal();
  });
  if (chips) {
    const ideas = [...chips.querySelectorAll("button[data-q]")];
    // the chosen idea stays lit; typing a search clears it
    const pick = b => ideas.forEach(x => x.classList.toggle("open", x === b));
    lightIdea = pick;
    input.addEventListener("input", () => pick(null));

    chips.addEventListener("click", e => {
      const b = e.target.closest("button[data-q]");
      if (!b) return;
      if (b.dataset.q === "*") {
        input.value = "";
        setNote(null);
        show(surprise(SURPRISE_COUNT), L.t(`${SURPRISE_COUNT} pieces, picked at random.`, `隨機挑選${SURPRISE_COUNT}件。`));
      } else run(b.dataset.q);
      pick(b);   // after run(), which puts every idea out first
      reveal();
    });
  }
  // the page has just changed language: put back what you'd searched for (js/lang.js)
  if (L.place && L.place.q) run(String(L.place.q).slice(0, MAX_QUERY));
})(typeof globalThis !== "undefined" ? globalThis : this);
