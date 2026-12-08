/*
  Every picture of a piece on the page comes from here, so they all look
  the same and a piece without an openly licensed photo (`photo: false` in
  js/collection.js) is shown honestly: its Chinese name on dark lacquer
  and "No open photo yet", never someone else's picture.

  framed(p) is the photo, uncropped in a square frame: a soft blurred copy
  fills the frame behind it, and the photo's edges fade into that copy
  (css/style.css .photo-fill, .photo-fit). thumb(p) is a small square.
*/
(function (root) {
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

  function fill(id) {
    const s = el("span", "photo-fill");
    s.style.backgroundImage = `url(${src(id)})`;
    s.setAttribute("aria-hidden", "true");
    return s;
  }

  // where the photo's edges fade depends on its shape
  function fit(node) {
    node.classList.add("photo-fit");
    const place = () => {
      const r = node.naturalWidth / node.naturalHeight;
      if (!r) return;
      node.style.setProperty("--py", `${r > 1 ? (1 - 1 / r) * 50 : 0}%`);
      node.style.setProperty("--px", `${r < 1 ? (1 - r) * 50 : 0}%`);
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
    if (!small) box.append(el("span", "photo-none-note", "No open photo yet"));
    box.setAttribute("role", "img");
    box.setAttribute("aria-label", `${p.name}: no open photo yet`);
    return box;
  }

  /** @returns {Node[]} what goes inside a square frame */
  function framed(p, alt, eager) {
    if (!hasPhoto(p)) return [none(p)];
    return [fill(p.id), fit(img(p.id, alt, eager))];
  }

  /** @returns {Element} a small picture for rows and lists */
  function thumb(p, cls) {
    const node = hasPhoto(p) ? img(p.id) : none(p, true);
    if (cls) node.classList.add(...cls.split(" "));
    return node;
  }

  root.WanderPhoto = { hasPhoto, framed, thumb };
})(typeof globalThis !== "undefined" ? globalThis : this);
