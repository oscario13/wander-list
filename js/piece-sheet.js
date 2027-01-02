/*
  "About this piece": a panel with a little more about one piece, opened
  from anywhere a piece appears (any button with data-about="<id>"): the
  must-see spotlight, the gallery wall, search results and the stops in
  My visit.

  It shows the photo, where to find it, what it is, its story and what to
  look for when you're standing in front of it (js/stories.js), in English
  or Chinese, how big it is beside a phone, the "Want to see" button, and
  links to the museum's own page about it and its high-resolution photos
  (js/details.js). ← and → walk through the rest of its gallery.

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
    if (lang === "zh") return { intro: s.introZh, more: s.moreZh, look: s.lookZh, url: s.urlZh };
    const own = en => (lang === "en" || !root.WanderLang ? en : root.WanderLang.in(lang, en));
    return { intro: own(s.intro), more: own(s.more), look: own(s.look), url: s.url };
  }

  const { DETAILS, PHONE, sizeWords, closeUp } = root.WanderDetails || (typeof require === "function" ? require("./details.js") : {});
  const SIZE_PX = 88;      // the taller of the two in the "How big is it?" drawing
  // the museum's own list of current exhibitions, with any changes to them
  const WHATS_ON = Object.freeze({
    en: "https://www.npm.gov.tw/Exhibition-Current.aspx?sno=03000060&l=2",
    zh: "https://www.npm.gov.tw/Exhibition-Current.aspx?sno=03000060&l=1"
  });

  const api = { neighbours, text };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  root.WanderPiece = api;
  if (typeof document === "undefined") return;

  const dialog = document.getElementById("piece-sheet");
  if (!dialog || !COLLECTION.length) return;

  const L = root.WanderLang;                 // English or Chinese, for the page
  const LANG_KEY = "wander-list-2-lang";     // and for the story, if you switched it in here
  const LABELS = {
    en: { look: "Look for", page: "Source: the museum's page about it", size: "How big is it?", beside: "Drawn to scale beside a phone", record: "Open Data record" },
    zh: { look: "找找看", page: "資料來源：故宮的文物介紹", size: "實際有多大？", beside: "旁邊是一支手機，按比例繪製", record: "Open Data 典藏資料" }
  };
  // the languages the story can be read in here: the page's own, and always English and Chinese
  const CHOICES = [...new Set([...(["ja", "ko"].includes(L.code()) ? [L.code()] : []), "en", "zh"])];
  let lang = L.code();
  const say = (en, zh) => L.in(lang, en, zh);      // in the story's language
  const label = key => say(LABELS.en[key], LABELS.zh[key]);
  try { const chosen = localStorage.getItem(LANG_KEY); if (CHOICES.includes(chosen)) lang = chosen; } catch (e) { /* private mode: the page's language */ }

  let current = null;     // the id on show
  let opener = null;      // where focus goes back to
  let pushed = false;     // whether opening it added a step to the browser's history
  // Closing steps the browser back, which finishes a moment later. A piece
  // opened in that moment waits for it, or the late Back would land on the
  // new piece's address and leave the old one's behind.
  let goingBack = false;
  let waiting = null;     // what open() was given, opened while going back
  let backTimer = 0;
  const BACK_WAIT_MS = 700;
  const glide = root.WanderGlide || null;   // the small movements (js/glide.js); fine without
  const moves = () => Boolean(glide) && !glide.still();

  /*
    The panel has its own address, #piece=<id>, so a phone's Back button
    closes it instead of leaving the site, and a link can open one piece.
  */
  const MELT_MS = 420;
  const STRIP_PX = 64;     // how tall the strip behind × is (css/piece.css)
  const HASH = "#piece=";
  function hashId() {
    if (!location.hash.startsWith(HASH)) return null;
    try { return decodeURIComponent(location.hash.slice(HASH.length)); } catch (e) { return null; }   // a mangled link: no piece
  }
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
  const nameOf = p => (root.WanderVisit ? root.WanderVisit.name(p) : L.names(p).main);

  function langSwitch() {
    const box = el("div", "sheet-lang");
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", L.t("Language for the story", "故事的語言"));
    CHOICES.forEach(code => {
      const b = el("button", "sheet-lang-btn", L.OWN_NAMES[code]);
      b.type = "button";
      b.lang = L.tag(code);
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
    const box = el("div", "sheet-story");
    box.lang = L.tag(lang);
    if (!t) { box.append(el("p", "sheet-intro", say(p.line, p.lineZh))); return box; }
    const look = el("div", "sheet-look");
    look.append(el("h3", "sheet-look-head", label("look")), el("p", null, t.look));
    box.append(el("p", "sheet-intro", t.intro), el("p", "sheet-more", t.more), look);
    return box;
  }

  // its room on the Visual guide's floor map
  function mapLink(p) {
    const a = el("a", "sheet-walk", L.t("Show on the map", "在地圖上看"));
    a.href = `guide.html?piece=${encodeURIComponent(p.id)}`;
    return a;
  }

  function outLink(words, href) {
    const a = el("a", "sheet-page", words);
    const arrow = el("span", null, "↗");
    arrow.setAttribute("aria-hidden", "true");
    a.append(arrow, el("span", "sr-only", say("(opens in a new tab)", "（在新分頁開啟）")));
    a.lang = L.tag(lang);
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener";
    return a;
  }

  // out to the museum: its photos close up, what's on now, and where the facts came from
  function links(p) {
    const box = el("div", "sheet-links");
    const d = DETAILS[p.id];
    const photos = !d.photos ? label("record")
      : d.photos === 1 ? say("See the museum's high-resolution photo", "看故宮的高解析圖片")
      : say(`See the museum's ${d.photos} high-resolution photos`, `看故宮的${d.photos}張高解析圖片`);
    box.append(
      outLink(photos, closeUp(p.id)),
      outLink(say("Before you go, see what's on at the museum", "出發前，查看故宮目前的展覽"), lang === "zh" ? WHATS_ON.zh : WHATS_ON.en),
      outLink(label("page"), text(p.id, lang).url)
    );
    return box;
  }

  // the piece and a phone, drawn to the same scale from the museum's measurements
  function sizeBox(p) {
    const [h, w, kind] = DETAILS[p.id].size;
    const px = SIZE_PX / Math.max(h, w || 0, PHONE.h);
    const shape = (cls, high, wide) => {
      const s = el("span", cls);
      s.style.height = `${(high * px).toFixed(1)}px`;
      if (wide) s.style.width = `${(wide * px).toFixed(1)}px`;
      return s;
    };
    const box = el("div", "sheet-size");
    box.lang = L.tag(lang);
    const pic = el("div", "sheet-size-pic");
    pic.setAttribute("aria-hidden", "true");
    pic.append(shape(`size-piece${w ? "" : " tall-only"}${kind === "r" ? " round" : ""}`, h, w), shape("size-phone", PHONE.h, PHONE.w));
    const words = el("div", "sheet-size-words");
    words.append(el("h3", "sheet-look-head", label("size")), el("p", "sheet-size-cm", say(sizeWords(p.id, false), sizeWords(p.id, true))), el("p", "sheet-size-note", label("beside")));
    box.append(pic, words);
    return box;
  }

  // the photo's credit, in the words the museum asks for, with the piece's name there and its number
  function credit(p, tag) {
    const { title, no } = DETAILS[p.id];
    const piece = el("span", null, L.t(`${title || p.zh} (${no})`, `${title || p.zh}（${no}）`));
    piece.lang = "zh-Hant";
    const box = el(tag || "figcaption", "sheet-credit");
    box.append(L.t("Photo: ", "圖片："), piece, L.t(", National Palace Museum, Taipei, CC BY 4.0 @ www.npm.gov.tw", "，國立故宮博物院，臺北，CC BY 4.0 @ www.npm.gov.tw"));
    return box;
  }

  function stepper(p) {
    const n = neighbours(p.id, COLLECTION);
    const nav = el("nav", "sheet-steps");
    nav.setAttribute("aria-label", L.t(`More in ${p.ex}`, `${p.exZh}的其他文物`));
    const go = (q, dir) => {
      const b = el("button", `sheet-step ${dir}`);
      b.type = "button";
      b.setAttribute("aria-label", `${dir === "prev" ? L.t("Previous: ", "上一件：") : L.t("Next: ", "下一件：")}${nameOf(q)}`);
      b.append(
        el("span", "sheet-step-dir", dir === "prev" ? "←" : "→"),
        el("span", "sheet-step-name", nameOf(q))
      );
      b.addEventListener("click", () => render(q.id, `.sheet-step.${dir}`, dir === "prev" ? -1 : 1));
      return b;
    };
    nav.append(go(n.prev, "prev"), el("span", "sheet-step-at", `${n.at} / ${n.count}`), go(n.next, "next"));
    return nav;
  }

  // the last photo lies over the new one and melts away once the new one is ready to show
  function meltFrom(oldFrame, frame) {
    const ghost = el("div", "sheet-ghost");
    ghost.setAttribute("aria-hidden", "true");
    ghost.append(...[...oldFrame.childNodes].filter(n => !n.matches(".sheet-ghost, .zoom-btn")));
    frame.append(ghost);
    const img = frame.querySelector("img.photo-fit");
    const ready = img && img.decode ? img.decode().catch(() => {}) : Promise.resolve();   // a photo that won't load: show its frame
    ready.then(() => {
      void ghost.offsetWidth;
      ghost.classList.add("gone");
      setTimeout(() => ghost.remove(), MELT_MS);
    });
  }
  // the photos either side, fetched ahead so stepping on doesn't wait for them
  function fetchAhead(id) {
    const n = neighbours(id, COLLECTION);
    [n.prev, n.next].forEach(q => { new Image().src = root.WanderPhoto.src(q.id); });
  }

  // dir: which way you stepped (-1 or 1), for the words to come in from that side
  function render(id, focusSelector, dir) {
    const p = COLLECTION.find(x => x.id === id);
    if (!p) return;
    const turn = !dialog.open ? "open" : id === current ? "words" : "step";
    const oldFrame = dialog.open ? dialog.querySelector(".sheet-frame") : null;
    if (current && current !== id && hashId()) setHash(id, false);
    current = id;

    const close = el("button", "sheet-close", "×");
    close.type = "button";
    close.setAttribute("aria-label", L.t("Close", "關閉"));
    close.addEventListener("click", () => dialog.close());

    const photo = el("figure", "sheet-photo");
    const frame = el("div", "sheet-frame");
    frame.append(...root.WanderPhoto.framed(p, L.t(p.name, p.zh), true));
    if (root.WanderZoom) frame.append(root.WanderZoom.button(p));
    photo.append(frame);
    photo.append(credit(p));

    const body = el("div", "sheet-body");
    const title = el("h2", "sheet-name", nameOf(p));
    title.id = "sheet-title";
    title.tabIndex = -1;
    const where = el("p", "sheet-where");
    where.append(el("strong", null, L.where(p.floor, p.room)), document.createTextNode(` · ${L.t(p.ex, p.exZh)}`));
    if (L.code() === "en" || L.code() === "ko") {
      const ex = el("span", null, ` ${p.exZh}`);
      ex.lang = "zh-Hant";
      where.append(ex);
    }
    const names = L.names(p);
    const sub = el("p", "sheet-zh", names.sub);
    sub.lang = names.subLang;
    const date = el("p", "sheet-date", say(p.date, p.dateZh));
    date.lang = L.tag(lang);
    const want = root.WanderVisit ? root.WanderVisit.wantButton(p, "want-big") : document.createTextNode("");
    const act = el("div", "sheet-act");
    act.append(want, mapLink(p));
    body.append(
      where,
      title,
      sub,
      date,
      p.label && !L.isZh() ? el("p", "sheet-date", L.t(`On the museum's label: ${p.label}`)) : "",
      p.roomUnlisted ? el("p", "sheet-check", L.t(
        `The museum's own page doesn't list a room for this piece right now. If you can't find it in Room ${p.room}, ask at the information desk.`,
        `故宮的文物介紹頁目前沒有標示這件的陳列室。如果在${L.room(p.room)}找不到，請詢問服務台。`)) : "",
      langSwitch(),
      story(p),
      act,
      sizeBox(p),
      links(p),
      stepper(p),
      el("p", "sheet-indie", L.t("Wander List is an independent student guide, not the museum's site.", "漫遊清單是學生獨立製作的導覽，不是故宮的官方網站。"))
    );

    [...body.children].forEach((node, i) => node.style.setProperty("--n", String(i)));
    dialog.dataset.turn = turn;
    dialog.dataset.piece = id;
    dialog.style.setProperty("--dir", String(dir || 1));
    if (turn === "step" && oldFrame && moves()) meltFrom(oldFrame, frame);
    // on a phone, the strip behind × once you've scrolled past the photo, so it never sits on the words
    const strip = el("p", "sheet-strip", nameOf(p));
    strip.setAttribute("aria-hidden", "true");
    dialog.replaceChildren(strip, close, photo, body);
    fetchAhead(id);
    dialog.scrollTop = 0;
    body.scrollTop = 0;
    dialog.classList.remove("past");
    const target = (focusSelector && dialog.querySelector(focusSelector)) || title;
    target.focus({ preventScroll: true });
  }

  // the picture you tapped grows into the panel's photo
  function flyIn(place) {
    const frame = dialog.querySelector(".sheet-frame");
    const to = frame && glide.placeOf(frame);
    if (!to || !frame.querySelector("img")) return;
    const copy = frame.cloneNode(true);
    frame.classList.add("away");
    glide.fly(copy, place, to, { into: dialog, ms: 520 }, () => frame.classList.remove("away"));
  }

  // from: the button that opened it. picture: what you tapped, when that isn't a button (the ring)
  function open(id, from, fromAddress, picture) {
    if (!COLLECTION.some(p => p.id === id)) return false;
    // closed a moment ago, and the browser hasn't said so yet: tidy up now
    if (!dialog.open && current !== null) tidyUp();
    if (goingBack) { waiting = [id, from, fromAddress, picture]; return true; }
    opener = from || document.activeElement;
    const place = !dialog.open && moves() ? glide.placeOf(glide.pictureFor(picture || from)) : null;
    if (!dialog.open && !fromAddress) { setHash(id, true); pushed = true; }
    render(id);
    if (!dialog.open) {
      if (place) dialog.dataset.from = "picture"; else delete dialog.dataset.from;
      try { dialog.showModal(); } catch (e) { dialog.setAttribute("open", ""); }
      document.body.classList.add("sheet-open");
      dialog.querySelector(".sheet-name").focus({ preventScroll: true });
      if (place) flyIn(place);
    }
    return true;
  }

  // after closing: free the page, and take the piece's address back off.
  // Returns where focus should go back to.
  function tidyUp() {
    document.body.classList.remove("sheet-open");
    const closed = current;
    current = null;
    if (hashId()) {
      if (pushed) {
        goingBack = true;
        history.back();
        // if the browser never reports it, don't keep the next piece waiting
        clearTimeout(backTimer);
        backTimer = setTimeout(() => { if (goingBack) window.dispatchEvent(new PopStateEvent("popstate")); }, BACK_WAIT_MS);
      }
      else try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { /* no address to tidy */ }
    }
    pushed = false;
    const back = opener;
    opener = null;
    return back && back.isConnected ? back : standIn(closed);
  }
  // The button that opened it has been redrawn or is gone (its stop was taken
  // out of My visit): the same piece's new button, or the heading of whatever
  // is open behind.
  function standIn(id) {
    const behind = document.querySelector("dialog[open]") || document;
    return behind.querySelector(`[data-about="${CSS.escape(id)}"]`) || behind.querySelector("h2[tabindex]");
  }

  // The browser reports a close a moment after it happens. By then open()
  // may already have tidied up, or opened the panel again: leave it be.
  dialog.addEventListener("close", () => {
    if (dialog.open || current === null) return;
    const back = tidyUp();
    if (back) back.focus({ preventScroll: true });
  });
  dialog.addEventListener("scroll", () => {
    const name = dialog.querySelector(".sheet-name");
    dialog.classList.toggle("past", Boolean(name) && name.getBoundingClientRect().top < STRIP_PX);
  }, { passive: true });
  // a tap on the dimmed page around it closes it
  dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener("keydown", e => {
    if (!current || e.target.closest("input")) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const n = neighbours(current, COLLECTION);
      render(e.key === "ArrowLeft" ? n.prev.id : n.next.id, null, e.key === "ArrowLeft" ? -1 : 1);
    }
  });

  // any "About" button anywhere on the page
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-about]");
    if (b && open(b.dataset.about, b)) e.preventDefault();
  });

  // Back (or Forward) to or from a piece's address
  window.addEventListener("popstate", () => {
    if (goingBack) {
      // our own Back, from closing: now open whatever was asked for meanwhile
      goingBack = false;
      clearTimeout(backTimer);
      const next = waiting;
      waiting = null;
      if (next) open(...next);
      return;
    }
    const id = hashId();
    if (!id && dialog.open) { pushed = false; dialog.close(); }
    else if (id && id !== current) open(id, null, true);
  });
  // a link straight to one piece
  if (hashId()) open(hashId(), null, true);

  root.WanderPiece = { ...api, open, credit };
})(typeof globalThis !== "undefined" ? globalThis : this);
