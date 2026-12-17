/*
  The turn between the two pages is drawn by css/page-turn.css. Loaded in
  the head, because the browser announces the turn before the page is
  first drawn. A turn that's cut short (you press another link, or the tab
  is hidden) is reported as a failure though nothing is wrong: the page
  has simply changed without it. Only that is let go here.
*/
(function () {
  const letGo = e => {
    const turn = e.viewTransition;
    if (!turn) return;
    [turn.ready, turn.finished, turn.updateCallbackDone].forEach(p => p && p.catch(() => {}));
  };
  // the roller is only there while the page turns
  const root = document.documentElement;
  const CLICK_MS = 1000;
  const roller = e => {
    const turn = e.viewTransition;
    if (!turn) return;
    root.classList.add("turning");
    // The browser gives every tap during a turn to the page as a whole. Don't
    // make anyone wait: a press ends the turn, and its click goes to whatever
    // is under it.
    let cut = false;
    const press = () => { cut = true; turn.skipTransition(); };
    const click = ev => {
      if (!cut || ev.target !== root) return;
      cut = false;
      const under = document.elementFromPoint(ev.clientX, ev.clientY);
      const control = under && under.closest("a[href], button, input");
      if (!control) return;
      control.focus({ preventScroll: true });
      control.click();
    };
    window.addEventListener("pointerdown", press, { capture: true, once: true });
    window.addEventListener("click", click, true);
    const away = () => {
      root.classList.remove("turning");
      window.removeEventListener("pointerdown", press, true);
      // the click comes a moment after the press that ended it
      setTimeout(() => window.removeEventListener("click", click, true), CLICK_MS);
    };
    turn.finished.then(away, away);
  };
  window.addEventListener("pageswap", letGo);
  window.addEventListener("pagereveal", e => { letGo(e); roller(e); });
})();
