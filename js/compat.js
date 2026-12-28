/*
  Fills in for older phones, so every phone gets the same site. Each part
  does nothing where the browser already has the feature, which is almost
  everywhere. The styles that go with it are in css/compat.css.
*/
(function () {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const openDialogs = () => [...document.querySelectorAll("dialog[open]")];

  /*
    <dialog> (iOS Safari before 15.4): the menu, a piece's story and "My
    visit" open as dialogs. This gives them showModal() and close(), an open
    flag, Escape to close, and a dimmed layer behind that closes them.
  */
  function dialogs() {
    if (typeof document.createElement("dialog").showModal === "function") return;
    document.documentElement.classList.add("no-dialog");
    const isDialog = el => el.tagName === "DIALOG";
    const LAYER = 1000;
    const behind = new WeakMap();     // each open dialog: its dimmed layer, and where the focus was

    function show() {
      if (!isDialog(this) || this.hasAttribute("open")) return;
      const layer = LAYER + openDialogs().length * 2;
      const back = document.createElement("div");
      back.className = "no-dialog-back";
      back.style.zIndex = String(layer);
      // the pages close a dialog when a click lands on the dialog itself, outside its contents
      back.addEventListener("click", () => this.dispatchEvent(new MouseEvent("click", { cancelable: true })));
      this.before(back);
      behind.set(this, { back, focus: document.activeElement });
      this.style.zIndex = String(layer + 1);
      this.setAttribute("role", "dialog");
      this.setAttribute("aria-modal", "true");
      this.setAttribute("open", "");
      const first = this.querySelector("button, [href], input");
      if (first) first.focus();
    }
    function close() {
      if (!isDialog(this) || !this.hasAttribute("open")) return;
      this.removeAttribute("open");
      this.removeAttribute("aria-modal");
      const was = behind.get(this);
      behind.delete(this);
      if (was) {
        was.back.remove();
        if (was.focus && was.focus.focus) was.focus.focus({ preventScroll: true });
      }
      this.dispatchEvent(new Event("close"));
    }
    const add = (name, value) => Object.defineProperty(HTMLElement.prototype, name, { configurable: true, value });
    add("showModal", show);
    add("show", show);
    add("close", close);
    Object.defineProperty(HTMLElement.prototype, "open", {
      configurable: true,
      get() { return isDialog(this) ? this.hasAttribute("open") : undefined; }
    });
    document.addEventListener("keydown", e => {
      if (e.key !== "Escape") return;
      const top = openDialogs().sort((a, b) => a.style.zIndex - b.style.zIndex).pop();
      if (top && top.dispatchEvent(new Event("cancel", { cancelable: true }))) top.close();
    });
  }

  /*
    The page behind an open panel (iOS Safari before 16): overflow: hidden
    on the body doesn't stop a finger there, so a swipe past the end of the
    panel would move the page. Such a swipe is stopped here instead.
  */
  function holdPageBehind() {
    if (window.CSS && CSS.supports && CSS.supports("overflow", "clip")) return;
    const SLACK_PX = 1;
    let from = null;
    const canScroll = (el, up) => {
      if (el.scrollHeight <= el.clientHeight + SLACK_PX || !/auto|scroll/.test(getComputedStyle(el).overflowY)) return false;
      return up ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - SLACK_PX;
    };
    document.addEventListener("touchstart", e => {
      from = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    }, { passive: true });
    document.addEventListener("touchmove", e => {
      if (!from || e.touches.length !== 1 || !e.cancelable || !openDialogs().length) return;
      if (window.visualViewport && window.visualViewport.scale > 1.01) return;   // zoomed in: moving round the page is fine
      const dx = e.touches[0].clientX - from.x, dy = e.touches[0].clientY - from.y;
      const inside = e.target.closest && e.target.closest("dialog[open]");
      if (inside && Math.abs(dx) > Math.abs(dy)) return;
      for (let el = e.target; inside && el; el = el === inside ? null : el.parentElement) {
        if (canScroll(el, dy > 0)) return;
      }
      e.preventDefault();
    }, { passive: false });
  }

  dialogs();
  holdPageBehind();
})();
