/*
  "About this piece": a panel with a little more about one piece, opened
  from anywhere a piece appears (any button with data-about="<id>"): the
  must-see spotlight, the gallery wall, search results and the stops in
  My visit.

  It shows the photo, where to find it, what it is, its story and what to
  look for when you're standing in front of it (js/stories.js), in English
  or Chinese, with the "Want to see" button and a link to the museum's own
  page about it. ← and → walk through the rest of its gallery.

  neighbours() and text() are pure, so tests/piece-sheet.test.js runs them
  in Node.
*/
(function (root) {
  const COLLECTION = root.COLLECTION || (typeof require === "function" ? require("./collection.js") : []);
  const STORIES = root.STORIES || (typeof require === "function" ? require("./stories.js") : {});

  // the pieces either side of this one in its gallery, going round
  function neighbours(id, collection) {
    const p = collection.find(x => x.id === id);
    if (!p) return null;
    const same = collection.filter(x => x.ex === p.ex);
    const at = same.indexOf(p);
    const n = same.length;
    return { prev: same[(at - 1 + n) % n], next: same[(at + 1) % n], at: at + 1, count: n };
  }

  // the words for one piece in one language, with the museum's page for it
  function text(id, lang) {
    const s = STORIES[id];
    if (!s) return null;
    return lang === "zh"
      ? { intro: s.introZh, more: s.moreZh, look: s.lookZh, url: s.urlZh }
      : { intro: s.intro, more: s.more, look: s.look, url: s.url };
  }

  const api = { neighbours, text };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  root.WanderPiece = api;
  if (typeof document === "undefined") return;

  const dialog = document.getElementById("piece-sheet");
  if (!dialog || !COLLECTION.length) return;

  const LANG_KEY = "wander-list-2-lang";
  const LABELS = {
    en: { look: "Look for", page: "Retold from the museum's own description" },
    zh: { look: "找找看", page: "改寫自故宮的文物介紹" }
  };
  let lang = "en";
  try { if (localStorage.getItem(LANG_KEY) === "zh") lang = "zh"; } catch (e) { /* private mode: English */ }

  let current = null;     // the id on show
  let opener = null;      // where focus goes back to
  let pushed = false;     // whether opening it added a step to the browser's history

  /*
    The panel has its own address, #piece=<id>, so a phone's Back button
    closes it instead of leaving the site, and a link can open one piece.
  */
  const HASH = "#piece=";
  const hashId = () => (location.hash.startsWith(HASH) ? decodeURIComponent(location.hash.slice(HASH.length)) : null);
  function setHash(id, push) {
    const url = `${location.pathname}${location.search}${HASH}${encodeURIComponent(id)}`;
    try { push ? history.pushState({ piece: id }, "", url) : history.replaceState({ piece: id }, "", url); } catch (e) { /* file:// or sandboxed: no address, still works */ }
  }

  function el(tag, cls, content) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (content != null) node.textContent = content;
    return node;
  }
  function zh(tag, cls, content) {
    const node = el(tag, cls, content);
    node.lang = "zh-Hant";
    return node;
  }
  const nameOf = p => (root.WanderVisit ? root.WanderVisit.name(p) : p.name);

  function langSwitch() {
    const box = el("div", "sheet-lang");
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", "Language for the story");
    [["en", "English"], ["zh", "中文"]].forEach(([code, label]) => {
      const b = el("button", "sheet-lang-btn", label);
      b.type = "button";
      if (code === "zh") b.lang = "zh-Hant";
      b.setAttribute("aria-pressed", String(code === lang));
      b.addEventListener("click", () => {
        if (code === lang) return;
        lang = code;
        try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* not saved, still switched */ }
        render(current, ".sheet-lang-btn[aria-pressed='true']");
      });
      box.append(b);
    });
    return box;
  }

  function story(p) {
    const t = text(p.id, lang);
    const words = LABELS[lang];
    const box = el("div", "sheet-story");
    if (lang === "zh") box.lang = "zh-Hant";
    if (!t) { box.append(el("p", "sheet-intro", lang === "zh" ? p.lineZh : p.line)); return box; }
    const look = el("div", "sheet-look");
    look.append(el("h3", "sheet-look-head", words.look), el("p", null, t.look));
    box.append(el("p", "sheet-intro", t.intro), el("p", "sheet-more", t.more), look);
    return box;
  }

  function pageLink(p) {
    const t = text(p.id, lang);
    if (!t || !t.url) return document.createTextNode("");
    const a = el("a", "sheet-page", `${LABELS[lang].page} ↗`);
    if (lang === "zh") a.lang = "zh-Hant";
    a.href = t.url;
    a.target = "_blank";
    a.rel = "noopener";
    return a;
  }

  function stepper(p) {
    const n = neighbours(p.id, COLLECTION);
    const nav = el("nav", "sheet-steps");
    nav.setAttribute("aria-label", `More in ${p.ex}`);
    const go = (q, dir) => {
      const b = el("button", `sheet-step ${dir}`);
      b.type = "button";
      b.setAttribute("aria-label", `${dir === "prev" ? "Previous" : "Next"}: ${nameOf(q)}`);
      b.append(
        el("span", "sheet-step-dir", dir === "prev" ? "←" : "→"),
        el("span", "sheet-step-name", nameOf(q))
      );
      b.addEventListener("click", () => render(q.id, `.sheet-step.${dir}`));
      return b;
    };
    nav.append(go(n.prev, "prev"), el("span", "sheet-step-at", `${n.at} / ${n.count}`), go(n.next, "next"));
    return nav;
  }

  function render(id, focusSelector) {
    const p = COLLECTION.find(x => x.id === id);
    if (!p) return;
    if (current && current !== id && hashId()) setHash(id, false);
    current = id;

    const close = el("button", "sheet-close", "×");
    close.type = "button";
    close.setAttribute("aria-label", "Close");
    close.addEventListener("click", () => dialog.close());

    const photo = el("figure", "sheet-photo");
    const frame = el("div", "sheet-frame");
    frame.append(...root.WanderPhoto.framed(p, `${p.name} (${p.zh})`, true));
    photo.append(frame);
    if (root.WanderPhoto.hasPhoto(p)) {
      photo.append(el("figcaption", "sheet-credit", `${p.zh} The National Palace Museum, Taipei, CC BY 4.0 @ www.npm.gov.tw`));
    }

    const body = el("div", "sheet-body");
    const title = el("h2", "sheet-name", nameOf(p));
    title.id = "sheet-title";
    title.tabIndex = -1;
    const where = el("p", "sheet-where");
    where.append(el("strong", null, `${p.floor}F · Room ${p.room}`), document.createTextNode(` · ${p.ex} `), zh("span", null, p.exZh));
    const want = root.WanderVisit ? root.WanderVisit.wantButton(p, "want-big") : document.createTextNode("");
    const act = el("div", "sheet-act");
    act.append(want, pageLink(p));
    body.append(
      where,
      title,
      zh("p", "sheet-zh", p.zh),
      el("p", "sheet-date", lang === "zh" ? p.dateZh : p.date),
      langSwitch(),
      story(p),
      act,
      stepper(p)
    );

    dialog.replaceChildren(close, photo, body);
    dialog.scrollTop = 0;
    body.scrollTop = 0;
    const target = (focusSelector && dialog.querySelector(focusSelector)) || title;
    target.focus({ preventScroll: true });
  }

  function open(id, from, fromAddress) {
    if (!COLLECTION.some(p => p.id === id)) return false;
    opener = from || document.activeElement;
    if (!dialog.open && !fromAddress) { setHash(id, true); pushed = true; }
    render(id);
    if (!dialog.open) {
      try { dialog.showModal(); } catch (e) { dialog.setAttribute("open", ""); }
      document.body.classList.add("sheet-open");
      dialog.querySelector(".sheet-name").focus({ preventScroll: true });
    }
    return true;
  }

  dialog.addEventListener("close", () => {
    document.body.classList.remove("sheet-open");
    current = null;
    if (hashId()) {
      if (pushed) history.back();
      else try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { /* no address to tidy */ }
    }
    pushed = false;
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    opener = null;
  });
  // a tap on the dimmed page around it closes it
  dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener("keydown", e => {
    if (!current || e.target.closest("input")) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const n = neighbours(current, COLLECTION);
      render(e.key === "ArrowLeft" ? n.prev.id : n.next.id);
    }
  });

  // any "About" button anywhere on the page
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-about]");
    if (b && open(b.dataset.about, b)) e.preventDefault();
  });

  // Back (or Forward) to or from a piece's address
  window.addEventListener("popstate", () => {
    const id = hashId();
    if (!id && dialog.open) { pushed = false; dialog.close(); }
    else if (id && id !== current) open(id, null, true);
  });
  // a link straight to one piece
  if (hashId()) open(hashId(), null, true);

  root.WanderPiece = { ...api, open };
})(typeof globalThis !== "undefined" ? globalThis : this);
