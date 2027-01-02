/*
  The top bar.

  The bar floats over the intro with nothing behind it; once you've
  scrolled a little it gets a dark blurred backing so it stays readable
  over the page below. It's on both pages: the front page, and the
  must-sees and search (discover.html). Links to a place on the same page
  glide there.

  The "My visit" button in the bar is only drawn here: the planner wires
  its count and click.
*/
(function (root) {
  if (typeof document === "undefined") return;

  const SOLID_AFTER_PX = 80;  // the bar gets its backing after this much scrolling
  const bar = document.getElementById("topnav");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const glide = () => (still.matches ? "auto" : "smooth");

  function updateBar() {
    bar.classList.toggle("solid", window.scrollY > SOLID_AFTER_PX);
  }
  window.addEventListener("scroll", updateBar, { passive: true });
  updateBar();

  // scroll to an element, clear of the bar: to where a plain link to it would land (both values are in css/nav.css)
  function goTo(el) {
    const room = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || bar.offsetHeight;
    const margin = room + (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
    const top = el.getBoundingClientRect().top + window.scrollY - margin;
    window.scrollTo({ top: Math.max(0, top), behavior: glide() });
  }

  // in-page links glide instead of jumping (the href still works without JS)
  document.querySelectorAll("[data-goto]").forEach(link => {
    link.addEventListener("click", e => {
      const el = document.getElementById(link.getAttribute("href").slice(1));
      if (!el) return;
      e.preventDefault();
      goTo(el);
    });
  });

  /*
    Phones: the bar has room for the name, the language and My visit, so
    the pages go in a menu. It's a full sheet that says in a line what each
    page is for, built from the bar's own links so it goes to the same places.
  */
  const L = root.WanderLang;
  const tr = (en, zh) => (L ? L.t(en, zh) : en);
  const links = bar.querySelector(".topnav-links");
  const visitBtn = document.getElementById("nav-visit");
  function sheetItem(href, name, what, current) {
    const a = document.createElement("a");
    a.className = "nav-sheet-link";
    a.href = href;
    if (current) a.setAttribute("aria-current", "page");
    const n = document.createElement("span");
    n.className = "nav-sheet-name";
    n.textContent = name;
    const w = document.createElement("span");
    w.className = "nav-sheet-what";
    w.textContent = what;
    if (current) {
      const here = document.createElement("span");
      here.className = "nav-sheet-here";
      here.textContent = tr("You're here", "目前頁面");
      n.append(here);
    }
    a.append(n, w);
    return a;
  }
  // the language menu: shows the one you're reading in, and closes when you tap anywhere else
  const langMenu = document.getElementById("nav-langs");
  if (langMenu && L) {
    document.getElementById("nav-lang-now").textContent = L.OWN_NAMES[L.code()];
    document.getElementById("nav-lang-short").textContent = L.SHORT_NAMES[L.code()];
    langMenu.querySelector("summary").setAttribute("aria-label", `${tr("Language", "語言")}: ${L.OWN_NAMES[L.code()]}`);
    const now = langMenu.querySelector(`[data-set-lang="${L.code()}"]`);
    if (now) now.setAttribute("aria-current", "true");
    document.addEventListener("click", e => { if (langMenu.open && !langMenu.contains(e.target)) langMenu.open = false; });
    langMenu.addEventListener("keydown", e => {
      if (e.key !== "Escape" || !langMenu.open) return;
      langMenu.open = false;
      langMenu.querySelector("summary").focus();
    });
  }
  if (links && visitBtn) {
    const home = bar.querySelector(".topnav-home");
    const must = links.querySelector('a[href="discover.html"], a[href="#discover"]');
    const guide = document.getElementById("nav-guide");
    const find = document.getElementById("nav-search");
    const langs = links.querySelectorAll("a[data-set-lang]");

    const open = document.createElement("button");
    open.type = "button";
    open.id = "nav-menu";
    open.setAttribute("aria-haspopup", "dialog");
    open.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    const label = document.createElement("span");
    label.className = "nav-menu-text";
    label.textContent = tr("Menu", "選單");
    open.append(label);
    open.setAttribute("aria-label", tr("Menu: all pages", "選單：所有頁面"));
    links.append(open);

    const sheet = document.createElement("dialog");
    sheet.className = "nav-sheet";
    sheet.setAttribute("aria-label", tr("Menu", "選單"));
    const head = document.createElement("div");
    head.className = "nav-sheet-head";
    const title = document.createElement("p");
    title.className = "nav-sheet-title";
    title.textContent = tr("Where to?", "要去哪裡？");
    const close = document.createElement("button");
    close.type = "button";
    close.className = "nav-sheet-x";
    close.textContent = "×";
    close.setAttribute("aria-label", tr("Close the menu", "關閉選單"));
    head.append(title, close);

    const list = document.createElement("nav");
    list.className = "nav-sheet-list";
    list.setAttribute("aria-label", tr("All pages", "所有頁面"));
    const here = a => a && a.getAttribute("aria-current") === "page";
    if (home) list.append(sheetItem(home.getAttribute("href"), tr("Home", "首頁"), tr("What this guide is, and how it works", "這份導覽是什麼、怎麼用"), false));
    if (must) list.append(sheetItem(must.getAttribute("href"), tr("Must-sees", "必看"), tr("Five highlights in each of four galleries", "四個常設展，各挑五件必看"), here(must)));
    if (guide) list.append(sheetItem(guide.getAttribute("href"), tr("Visual guide", "走進展廳"), tr("The museum's floor plan: where each gallery is", "故宮平面圖：每個展覽在哪裡"), here(guide)));
    if (find) list.append(sheetItem(find.getAttribute("href"), tr("Search", "搜尋"), tr("Find a piece by name, kind, dynasty or room", "用名稱、種類、朝代或陳列室找文物"), false));
    const mine = document.createElement("button");
    mine.type = "button";
    mine.className = "nav-sheet-link nav-sheet-visit";
    const mn = document.createElement("span");
    mn.className = "nav-sheet-name";
    mn.textContent = tr("My visit", "我的行程");
    const mw = document.createElement("span");
    mw.className = "nav-sheet-what";
    mw.textContent = tr("Your picks, in walking order, with a map", "你選的文物，依參觀順序排好，附地圖");
    mine.append(mn, mw);
    list.append(mine);

    const foot = document.createElement("div");
    foot.className = "nav-sheet-foot";
    // a dropdown, the phone's own: choosing one taps its link in the top bar
    if (L && langs.length) {
      const label = document.createElement("label");
      label.className = "nav-sheet-langs";
      const word = document.createElement("span");
      word.textContent = tr("Language", "語言");
      const pick = document.createElement("select");
      pick.className = "nav-sheet-lang";
      pick.id = "nav-sheet-lang";
      langs.forEach(a => {
        const option = document.createElement("option");
        option.value = a.dataset.setLang;
        option.lang = a.lang;
        option.textContent = a.textContent;
        option.selected = option.value === L.code();
        pick.append(option);
      });
      pick.addEventListener("change", () => [...langs].find(a => a.dataset.setLang === pick.value).click());
      label.append(word, pick);
      foot.append(label);
    }
    const note = document.createElement("p");
    note.className = "nav-sheet-note";
    note.textContent = tr("An independent student project, not affiliated with the National Palace Museum.", "學生獨立製作的專題，與國立故宮博物院無關。");
    foot.append(note);
    sheet.append(head, list, foot);
    document.body.append(sheet);

    open.addEventListener("click", () => sheet.showModal());
    close.addEventListener("click", () => sheet.close());
    sheet.addEventListener("click", e => { if (e.target === sheet) sheet.close(); });
    mine.addEventListener("click", () => { sheet.close(); visitBtn.click(); });
    // a place on this page: close first, then glide there (the search also gets the cursor)
    list.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener("click", e => {
      const el = document.getElementById(a.getAttribute("href").slice(1));
      if (!el) return;
      e.preventDefault();
      sheet.close();
      goTo(el.id === "discover-q" ? (el.form || el) : el);
      if (el.id === "discover-q") el.focus({ preventScroll: true });
    }));
    list.querySelectorAll('a:not([href^="#"])').forEach(a => a.addEventListener("click", () => sheet.close()));
  }

  // "Search" goes to the search box and puts the cursor in it. From the
  // front page it's a link to discover.html#discover-q, which lands here too.
  const searchBox = document.getElementById("discover-q");
  if (!searchBox) return;
  const SEARCH_HASH = `#${searchBox.id}`;
  document.querySelectorAll(`a[href="${SEARCH_HASH}"]`).forEach(link => {
    link.addEventListener("click", e => {
      e.preventDefault();
      goTo(searchBox.form || searchBox);
      searchBox.focus({ preventScroll: true });
    });
  });
  if (root.location.hash === SEARCH_HASH) searchBox.focus();
})(typeof globalThis !== "undefined" ? globalThis : this);
