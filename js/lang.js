/*
  English, Chinese, Japanese or Korean, for the whole site. Loaded in the
  head, before anything is drawn, so a page never shows in one language and
  then flips.

  Which one: a link with ?lang=zh (or en, ja, ko), else what you chose last
  time, else the browser's own language if it's one of them, else English.
  The switch in the top bar changes it and keeps it on this device.

  The site is written in English and Chinese. Words in the pages come in
  pairs, <span data-l="en"> and <span data-l="zh">, and css/style.css shows
  one. Attributes carry their Chinese beside them (data-zh-label,
  data-zh-placeholder, data-zh-q …). Words made by the scripts go through
  WanderLang.t(english, chinese).

  Japanese and Korean are looked up by the English: js/i18n/ja.js and ko.js
  hold { text: { English: translation }, stories, words }. {0} and {1} in
  them stand for what the script fills in. Only the chosen one is loaded.
  Anything without a translation shows in English and is listed in
  WanderLang.missing (tests/i18n.test.js and tests/users/regressions.js
  check that it stays empty).

  The pure parts run in Node too: tests/lang.test.js.
*/
(function (root) {
  const KEY = "wander-list:lang:v1";
  const STORY_KEY = "wander-list-2-lang";   // the story panel's own switch (js/piece-sheet.js)
  const TAGS = Object.freeze({ en: "en", zh: "zh-Hant", ja: "ja", ko: "ko" });
  const OWN_NAMES = Object.freeze({ en: "English", zh: "中文", ja: "日本語", ko: "한국어" });
  const SHORT_NAMES = Object.freeze({ en: "EN", zh: "中", ja: "日", ko: "한" });   // for the top bar on a phone
  const CODES = Object.keys(TAGS);
  const LOOKED_UP = ["ja", "ko"];           // the ones in js/i18n/
  const DIM_MS = 150;                       // the page dims before it changes language
  let lang = "en";

  // ?lang=… first, then the saved choice, then the browser's first language
  function choose(search, saved, browser) {
    const asked = new URLSearchParams(search || "").get("lang");
    if (CODES.includes(asked)) return asked;
    if (CODES.includes(saved)) return saved;
    const first = String((browser || [])[0] || "").toLowerCase().split("-")[0];
    return CODES.includes(first) ? first : "en";
  }
  function withoutLang(search) {
    const q = new URLSearchParams(search || "");
    q.delete("lang");
    const rest = q.toString();
    return rest ? `?${rest}` : "";
  }

  // ---- looking up a translation by its English ----

  const packs = {};
  const missing = new Set();
  const escaped = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // "{0} of {1} seen" → /^(.+?) of (.+?) seen$/, and which number each one was
  function toPattern([en, own]) {
    const order = [];
    const source = en.split(/(\{\d\})/).map(part => {
      const m = /^\{(\d)\}$/.exec(part);
      if (!m) return escaped(part);
      order.push(m[1]);
      return "([\\s\\S]+?)";
    }).join("");
    return { re: new RegExp(`^${source}$`), order, own, literal: en.replace(/\{\d\}/g, "").length };
  }
  function addPack(code, pack) {
    const filled = Object.entries(pack.text).filter(([en]) => /\{\d\}/.test(en)).map(toPattern);
    // the one with the most words of its own is the closest match
    packs[code] = { ...pack, filled: filled.sort((a, b) => b.literal - a.literal), found: new Map(Object.entries(pack.text)), indexed: false };
  }
  const firstSentences = (text, n) => (text.match(/[^。！？.!?]*(?:[。！？]|[.!?]+(?=\s|$)|[.!?]+(?=\S)[^。！？.!?]*)+[」』”’)]*\s*/g) || [text]).slice(0, n).join("").trim();
  const countSentences = en => (en.match(/[.!?]["”’)]*(\s|$)/g) || [1]).length;
  // the stories by their English too, and each piece's one-line summary, which is how its story starts
  function indexStories(pack) {
    const STORIES = root.STORIES || (typeof require === "function" ? require("./stories.js") : null);
    const COLLECTION = root.COLLECTION || (typeof require === "function" ? require("./collection.js") : null);
    if (!STORIES || !COLLECTION) return;
    pack.indexed = true;
    COLLECTION.forEach(p => {
      const own = pack.stories[p.id], s = STORIES[p.id];
      if (!own || !s) return;
      ["intro", "more", "look"].forEach(k => pack.found.set(s[k], own[k]));
      pack.found.set(p.line, firstSentences(own.intro, countSentences(p.line)));
    });
  }
  function find(pack, en) {
    if (pack.found.has(en)) return pack.found.get(en);
    for (const { re, order, own } of pack.filled) {
      const m = re.exec(en);
      if (!m) continue;
      // what was filled in may have a translation of its own: a name, a size
      const values = order.reduce((all, n, i) => ({ ...all, [n]: find(pack, m[i + 1]) || m[i + 1] }), {});
      // a name beside the same name in Chinese characters says it twice
      const out = en.endsWith(")") && values[0] && values[0] === values[1] ? values[0] : own.replace(/\{(\d)\}/g, (all, n) => (n in values ? values[n] : all));
      pack.found.set(en, out);
      return out;
    }
    return null;
  }
  function translate(code, en) {
    const pack = packs[code];
    if (!pack || typeof en !== "string" || !en) return en;
    if (!pack.indexed) indexStories(pack);
    const own = find(pack, en);
    if (own !== null) return own;
    if (/[a-z]{2}/i.test(en)) missing.add(en);
    return en;
  }

  const code = () => lang;
  const isZh = () => lang === "zh";
  // these words in a given language, or in the page's
  const inLang = (to, en, zh) => (to === "en" ? en : to === "zh" ? zh : translate(to, en));
  const t = (en, zh) => inLang(lang, en, zh);
  const tag = c => TAGS[c] || "en";

  // A piece's name large, and small under it its name in the other language:
  // the Chinese one, which is on the museum's labels, unless the name is in
  // Chinese characters already.
  const names = p => (lang === "zh" || lang === "ja"
    ? { main: t(p.name, p.zh), sub: p.name, subLang: "en" }
    : { main: t(p.name, p.zh), sub: p.zh, subLang: "zh-Hant" });
  const room = r => t(`${/·/.test(String(r)) ? "Rooms" : "Room"} ${r}`, `${String(r).replace(/ · /g, "、")}陳列室`);
  const floor = f => t(`${f}F`, `${f}樓`);
  const where = (f, r) => `${floor(f)} · ${room(r)}`;
  const pieces = n => t(n === 1 ? `${n} piece` : `${n} pieces`, `${n}件`);
  // what the search needs to know of this language (js/discover.js): words for each tag, and a text in it
  const words = () => (packs[lang] ? packs[lang].words : {});
  const own = en => (packs[lang] ? translate(lang, en) : "");

  const api = { choose, withoutLang, code, isZh, t, in: inLang, tag, CODES, OWN_NAMES, SHORT_NAMES, names, room, floor, where, pieces, words, own, missing, addPack, set: to => { lang = CODES.includes(to) ? to : "en"; } };
  if (typeof module !== "undefined" && module.exports) {
    LOOKED_UP.forEach(c => { try { addPack(c, require(`./i18n/${c}.js`)); } catch (e) { if (e.code !== "MODULE_NOT_FOUND") throw e; } });
    module.exports = api;
    return;
  }
  root.WanderLang = api;

  // ---- the page ----

  // storage can be blocked (private modes): the language then travels in the links instead
  let canSave = true;
  function read() {
    try { return root.localStorage.getItem(KEY); } catch (e) { canSave = false; return null; }
  }
  function keep(code) {
    try {
      root.localStorage.setItem(KEY, code);
      // the story panel follows the site again
      root.localStorage.removeItem(STORY_KEY);
    } catch (e) { canSave = false; }
  }

  const saved = read();
  const asked = new URLSearchParams(location.search).get("lang");
  api.set(choose(location.search, saved, navigator.languages || [navigator.language]));
  if (CODES.includes(asked)) {
    keep(asked);
    // saved, so the address doesn't need it: left there, it would undo the switch
    if (canSave) history.replaceState(history.state, "", location.pathname + withoutLang(location.search) + location.hash);
  }
  document.documentElement.lang = tag(lang);
  if (LOOKED_UP.includes(lang)) {
    // written straight into the page, so it's there before any script that needs it
    document.write(`<script src="js/i18n/${lang}.js"><\/script>`);
    document.documentElement.classList.add("filling");   // nothing shows until the words are in (css/ja-ko.css)
  }

  // a link to the site's other page, with the language in it when it couldn't be saved
  api.href = url => {
    if (canSave) return url;
    const [page, hash] = url.split("#");
    if (/[?&]lang=/.test(page)) return url;
    return `${page}${page.includes("?") ? "&" : "?"}lang=${lang}${hash ? `#${hash}` : ""}`;
  };

  const ATTRIBUTES = { "data-zh-label": "aria-label", "data-zh-content": "content", "data-zh-placeholder": "placeholder", "data-zh-q": "data-q" };
  const LOOKED = { "data-zh-label": "aria-label", "data-zh-content": "content", "data-zh-placeholder": "placeholder", "data-zh-q": "data-q" };
  const tidy = html => html.replace(/\s+/g, " ").trim();
  function fillFromPack() {
    if (!packs[lang]) return;       // not loaded yet, or it couldn't be: English then
    const title = document.querySelector("title[data-zh-text]");
    if (title) document.title = t(tidy(title.textContent));
    Object.entries(LOOKED).forEach(([from, to]) => document.querySelectorAll(`[${from}]`).forEach(node => {
      const now = node.getAttribute(to);
      if (now && now !== "*") node.setAttribute(to, t(now));
    }));
    document.querySelectorAll('[data-l="en"]').forEach(node => {
      if (node.lang === "zh-Hant") return;                       // the Chinese beside the English: not shown here
      const words = tidy(node.innerHTML);
      if (words) node.innerHTML = t(words);                     // our own file, never anything typed in
    });
  }
  function fillIn() {
    if (isZh()) {
      const title = document.querySelector("title[data-zh-text]");
      if (title) document.title = title.getAttribute("data-zh-text");
      Object.entries(ATTRIBUTES).forEach(([from, to]) => document.querySelectorAll(`[${from}]`).forEach(node => {
        node.setAttribute(to, node.getAttribute(from));
      }));
    }
    if (!canSave) document.querySelectorAll('a[href^="index.html"], a[href^="discover.html"], a[href^="guide.html"]').forEach(a => a.setAttribute("href", api.href(a.getAttribute("href"))));
  }
  if (LOOKED_UP.includes(lang)) {
    document.addEventListener("DOMContentLoaded", () => {
      try { fillFromPack(); fillIn(); } finally { document.documentElement.classList.remove("filling"); }
    }, { once: true });
  } else {
    fillIn();                                                 // the title, already there
    document.addEventListener("DOMContentLoaded", fillIn, { once: true });
  }

  /*
    What was open when you changed language, for the page to open again: the
    gallery and its must-see (js/galleries.js), and what you searched for
    (js/discover.js). Kept for that one reload only.
  */
  const PLACE_KEY = "wander-list:place";
  function notePlace() {
    const hall = document.querySelector(".hall.open");
    const searched = document.querySelector("#discover-wall > *");
    const q = document.getElementById("discover-q");
    const place = {
      gallery: hall ? hall.dataset.gallery : null,
      at: [...document.querySelectorAll(".spot-thumb")].findIndex(b => b.getAttribute("aria-current") === "true"),
      q: searched && q ? q.value : ""
    };
    try { root.sessionStorage.setItem(PLACE_KEY, JSON.stringify(place)); } catch (e) { /* not kept: the page just starts afresh */ }
  }
  try {
    api.place = JSON.parse(root.sessionStorage.getItem(PLACE_KEY)) || null;
    root.sessionStorage.removeItem(PLACE_KEY);
  } catch (e) { api.place = null; }

  // the switch in the top bar. It's a real link (?lang=…); this keeps your place on the page
  document.addEventListener("click", e => {
    const link = e.target.closest && e.target.closest("a[data-set-lang]");
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
    keep(link.dataset.setLang);
    notePlace();
    if (!canSave) return;                                     // let the link do it
    e.preventDefault();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { location.reload(); return; }
    document.documentElement.classList.add("changing-language");   // dims first (css/glide.css)
    setTimeout(() => location.reload(), DIM_MS);
  });
})(typeof globalThis !== "undefined" ? globalThis : this);
