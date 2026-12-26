/*
  English or Chinese, for the whole site. Loaded in the head, before
  anything is drawn, so a page never shows in one language and then flips.

  Which one: a link with ?lang=zh or ?lang=en, else what you chose last
  time, else Chinese for a browser set to Chinese, else English. The
  switch in the top bar changes it and keeps it on this device.

  Words in the pages come in pairs, <span data-l="en"> and
  <span data-l="zh">, and css/style.css shows one. Attributes carry their
  Chinese beside them (data-zh-label, data-zh-placeholder, data-zh-q …).
  Words made by the scripts go through WanderLang.t(english, chinese).

  The pure parts run in Node too: tests/lang.test.js.
*/
(function (root) {
  const KEY = "wander-list:lang:v1";
  const STORY_KEY = "wander-list-2-lang";   // the story panel's own switch (js/piece-sheet.js)
  const CODES = ["en", "zh"];
  const DIM_MS = 150;                       // the page dims before it changes language
  let lang = "en";

  // ?lang=… first, then the saved choice, then the browser's first language
  function choose(search, saved, browser) {
    const asked = new URLSearchParams(search || "").get("lang");
    if (CODES.includes(asked)) return asked;
    if (CODES.includes(saved)) return saved;
    return /^zh\b/i.test((browser || [])[0] || "") ? "zh" : "en";
  }
  function withoutLang(search) {
    const q = new URLSearchParams(search || "");
    q.delete("lang");
    const rest = q.toString();
    return rest ? `?${rest}` : "";
  }

  const isZh = () => lang === "zh";
  const t = (en, zh) => (isZh() ? zh : en);

  // a piece's name large, and its name in the other language small under it
  const names = p => (isZh()
    ? { main: p.zh, sub: p.name, subLang: "en" }
    : { main: p.name, sub: p.zh, subLang: "zh-Hant" });
  const room = r => t(`${/·/.test(String(r)) ? "Rooms" : "Room"} ${r}`, `${String(r).replace(/ · /g, "、")}陳列室`);
  const floor = f => t(`${f}F`, `${f}樓`);
  const where = (f, r) => `${floor(f)} · ${room(r)}`;
  const pieces = n => t(`${n} ${n === 1 ? "piece" : "pieces"}`, `${n}件`);

  const api = { choose, withoutLang, isZh, t, names, room, floor, where, pieces, set: code => { lang = CODES.includes(code) ? code : "en"; } };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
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
  document.documentElement.lang = t("en", "zh-Hant");

  // a link to the site's other page, with the language in it when it couldn't be saved
  api.href = url => {
    if (canSave) return url;
    const [page, hash] = url.split("#");
    if (/[?&]lang=/.test(page)) return url;
    return `${page}${page.includes("?") ? "&" : "?"}lang=${lang}${hash ? `#${hash}` : ""}`;
  };

  const ATTRIBUTES = { "data-zh-label": "aria-label", "data-zh-content": "content", "data-zh-placeholder": "placeholder", "data-zh-q": "data-q" };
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
  fillIn();                                                   // the title, already there
  document.addEventListener("DOMContentLoaded", fillIn, { once: true });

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
