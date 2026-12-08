/*
  The way in: the top bar.

  The bar floats over the intro with nothing behind it; once you've
  scrolled a little it gets a dark blurred backing so it stays readable
  over the pages below. Its links jump past the intro, so nobody has to
  scroll through the animation to get anywhere.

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

  // scroll to an element, leaving room for the bar above it (or the element's own scroll-margin-top, from css/nav.css)
  function goTo(el) {
    const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || bar.offsetHeight;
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

  // "Search" goes to the search box and puts the cursor in it
  const searchLink = document.getElementById("nav-search");
  const searchBox = document.getElementById("discover-q");
  if (searchLink && searchBox) {
    searchLink.addEventListener("click", e => {
      e.preventDefault();
      goTo(searchBox.form || searchBox);
      searchBox.focus({ preventScroll: true });
    });
  }

})(typeof globalThis !== "undefined" ? globalThis : this);
