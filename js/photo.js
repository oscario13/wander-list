/*
  Every picture of a piece on the page comes from here, so they all look
  the same and a piece without an openly licensed photo (`photo: false` in
  js/collection.js) is shown honestly: its Chinese name on dark lacquer
  and "No open photo yet", never someone else's picture.

  framed(p) is the photo, uncropped in a square frame: behind it the
  frame is filled with the colours of the photo's own edges
  (js/photo-edges.js), and the photo fades into them (css/style.css
  .photo-fill, .photo-fit). thumb(p) is a small square.
*/
(function (root) {
  const L = root.WanderLang;   // English or Chinese
  const hasPhoto = p => Boolean(p) && p.photo !== false;
  const src = id => `images/${id}.jpg`;

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function img(id, alt, eager) {
    const node = el("img");
    node.src = src(id);
    node.alt = alt || "";
    node.loading = eager ? "eager" : "lazy";
    node.decoding = "async";
    return node;
  }

  // the photo's background, carried on to the edges of the frame
  function fill(id) {
    const s = el("span", "photo-fill");
    s.setAttribute("aria-hidden", "true");
    const c = ((root.PHOTO_EDGES || {})[id] || "").split(" ");
    if (c.length === 6) {
      s.style.setProperty("--a", c.slice(0, 3).join(", "));
      s.style.setProperty("--b", c.slice(3).join(", "));
    }
    return s;
  }

  // where the photo's edges fade depends on its shape
  function fit(node, behind) {
    node.classList.add("photo-fit");
    const place = () => {
      const r = node.naturalWidth / node.naturalHeight;
      if (!r) return;
      behind.classList.toggle("tall", r < 1);
      node.style.setProperty("--py", `${r > 1 ? (1 - 1 / r) * 50 : 0}%`);
      node.style.setProperty("--px", `${r < 1 ? (1 - r) * 50 : 0}%`);
      // only the edges that meet the fill fade; the others end at the frame
      node.style.setProperty(r > 1 ? "--soft-x" : "--soft-y", "0%");
    };
    if (node.complete) place();
    else node.addEventListener("load", place, { once: true });
    return node;
  }

  // the stand-in for a piece with no open photo
  function none(p, small) {
    const box = el("span", small ? "photo-none small" : "photo-none");
    const zh = el("span", "photo-none-zh", p.zh);
    zh.lang = "zh-Hant";
    box.append(zh);
    if (!small) box.append(el("span", "photo-none-note", L.t("No open photo yet", "尚無開放授權圖片")));
    box.setAttribute("role", "img");
    box.setAttribute("aria-label", L.t(`${p.name}: no open photo yet`, `${p.zh}：尚無開放授權圖片`));
    return box;
  }

  /** @returns {Node[]} what goes inside a square frame */
  function framed(p, alt, eager) {
    if (!hasPhoto(p)) return [none(p)];
    const behind = fill(p.id);
    return [behind, fit(img(p.id, alt, eager), behind)];
  }

  /** @returns {Element} a small picture for rows and lists */
  function thumb(p, cls) {
    const node = hasPhoto(p) ? img(p.id) : none(p, true);
    if (cls) node.classList.add(...cls.split(" "));
    return node;
  }

  root.WanderPhoto = { hasPhoto, framed, thumb };
})(typeof globalThis !== "undefined" ? globalThis : this);
