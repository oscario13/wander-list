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
