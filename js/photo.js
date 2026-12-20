/*
  Every picture of a piece on the page comes from here, so they all look
  the same. Most are in images/; a few come straight from the museum's own
  Open Data image server (MUSEUM_HOSTED), through the IIIF links it
  publishes for showing its photos on other sites. If a photo can't be
  loaded (no signal, say), its Chinese name on dark lacquer stands in for
  it, never a broken picture.

  framed(p) is the photo, uncropped in a square frame: behind it the
  frame is filled with the colours of the photo's own edges
  (js/photo-edges.js), and the photo fades into them (css/style.css
  .photo-fill, .photo-fit). thumb(p) is a small square.
*/
(function (root) {
  const L = root.WanderLang;   // English or Chinese
  const IIIF = "https://iiifod.npm.gov.tw/iiif/2/";
  const IIIF_SIZE = "/full/!900,900/0/default.jpg";   // fits in 900 by 900
  const MUSEUM_HOSTED = Object.freeze({
    "jade-cong": "K1C%2FK1C002037N000000000PAB",
    "coral-kuixing": "K1D%2FK1D001375N000000000PCB",
    "eight-trigram-vase": "K1B%2FK1B017214N000000000PAB",
    "hui-snake-ding": "B1A%2FB1A000208N000000000PAB",
    "lotus-leaf-wash": "K1C%2FK1C001859N000000000PAB",
    "red-glaze-zun": "K1B%2FK1B014307N000000000PAB",
    "cloisonne-lotus-box": "C1E%2FC1E000714N000000000PAB"
  });
  const src = id => (MUSEUM_HOSTED[id] ? IIIF + MUSEUM_HOSTED[id] + IIIF_SIZE : `images/${id}.jpg`);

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

  // the stand-in for a photo that can't be loaded
  function none(p, small) {
    const box = el("span", small ? "photo-none small" : "photo-none");
    const zh = el("span", "photo-none-zh", p.zh);
    zh.lang = "zh-Hant";
    box.append(zh);
    if (!small) box.append(el("span", "photo-none-note", L.t("Photo not available", "圖片無法顯示")));
    box.setAttribute("role", "img");
    box.setAttribute("aria-label", L.t(`${p.name}: photo not available`, `${p.zh}：圖片無法顯示`));
    return box;
  }

  /** @returns {Node[]} what goes inside a square frame */
  function framed(p, alt, eager) {
    const behind = fill(p.id);
    const photo = fit(img(p.id, alt, eager), behind);
    photo.addEventListener("error", () => { behind.remove(); photo.replaceWith(none(p)); }, { once: true });
    return [behind, photo];
  }

  /** @returns {Element} a small picture for rows and lists */
  function thumb(p, cls) {
    const classes = cls ? cls.split(" ") : [];
    const node = img(p.id);
    node.classList.add(...classes);
    node.addEventListener("error", () => {
      const stand = none(p, true);
      stand.classList.add(...classes);
      node.replaceWith(stand);
    }, { once: true });
    return node;
  }

  root.WanderPhoto = { src, framed, thumb, none };
})(typeof globalThis !== "undefined" ? globalThis : this);
