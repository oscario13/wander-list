/*
  The pretend visitors. Each one comes with a goal and tries to reach it
  through the page the way that kind of person would, noting what worked
  and what was awkward (see visitor.js). They're scripts, not real
  people: they catch what can be checked (a button you can't reach, a
  step that takes too long, a search that comes back empty), not taste.
*/
const PHONE = { width: 390, height: 844, touch: true, label: "phone" };
const TABLET = { width: 820, height: 1180, touch: true, label: "tablet" };
const LAPTOP = { width: 1280, height: 800, touch: false, label: "laptop" };
const STILL = [{ name: "prefers-reduced-motion", value: "reduce" }];

const OPENING_WAIT_MS = 3600;      // the opening plays, then lets go of the page
const RING_DWELL_WAIT_MS = 7000;   // long enough for the drifting ring to bring a new piece to the front
const TOO_MANY_SCROLLS = 10;       // more swipes than this to reach the galleries feels long
const TOO_MANY_TABS = 30;          // more Tab presses than this to reach something feels long

const count = v => v.look(`Number((document.getElementById("nav-visit-count") || {}).textContent || 0)`);
const routeOpen = v => v.look(`document.getElementById("visit-route").open`);
const stops = v => v.look(`document.querySelectorAll('#visit-route [aria-label^="Remove "]').length`);

async function search(v, words) {
  await v.tap("#discover-q", "the search box");
  await v.look(`(() => { const q = document.getElementById("discover-q"); q.value = ""; })()`);
  await v.type(words);
  await v.key("Enter");
  await v.wait(500);
  return v.look(`({ status: document.getElementById("discover-status").textContent.trim(),
    found: document.querySelectorAll("#discover-wall figure").length,
    offer: ((document.querySelector("#discover-wall .discover-none") || {}).textContent || "").trim(),
    fix: document.querySelector("#discover-wall .chip-inline") ? true : false })`);
}

// follow a link to the must-sees page, and wait for it to be there
async function toDiscover(v, selector, what) {
  await v.tap(selector, what);
  for (let i = 0; i < 20; i++) {
    await v.wait(150);
    if (await v.look(`document.readyState === "complete" && document.querySelectorAll(".hall").length === 4`).catch(() => false)) { await v.wait(400); return; }
  }
  v.stuck(`I pressed ${what} but never got to the must-sees.`);
}

const VISITORS = [
  {
    id: "mei", name: "Mei", device: PHONE,
    who: "First time at the museum, on her phone on the MRT.",
    goal: "Pick a couple of things and see her route.",
    async run(v) {
      const note = await v.look(`[...document.querySelectorAll(".intro-note")].some(n => {
        const r = n.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; })`);
      if (note) v.good("I could see straight away it's a student project, not the museum's own site.");
      else v.meh("I couldn't see the 'not affiliated with the museum' note on the first screen.");
      await v.shot("1-first-screen");
      const before = await v.look(`window.WanderRing.front`);
      await v.wait(RING_DWELL_WAIT_MS);
      if ((await v.look(`window.WanderRing.front`)) !== before) v.meh("The ring behind the scroll spun while the scroll was still open.");
      else v.good("While the scroll was still open, the ring behind it held still.");

      const swipes = await v.scrollUntil(".about-title", "what the site is for");
      if (swipes > TOO_MANY_SCROLLS) v.meh(`It took ${swipes} swipes to get from the opening to what the site is for.`);
      else v.good(`I reached what the site is for in ${swipes} swipes.`);
      const steps = await v.look(`document.querySelectorAll(".step").length`);
      if (steps !== 3) v.stuck("It didn't tell me how it works.");
      await toDiscover(v, ".about-btn", "“See the must-sees”");
      v.good("It told me what it's for in three steps, then took me to the must-sees.");

      await v.tap(".hall", "the first gallery");
      const opened = await v.look(`document.querySelector(".hall").getAttribute("aria-expanded") === "true" && document.querySelectorAll("#must button.pick").length > 0`);
      if (!opened) v.stuck("I tapped a gallery but nothing opened.");
      v.good("Tapping a gallery opened it, with pieces to pick.");
      await v.shot("2-gallery");

      await v.tap(".want-big", "the big “Want to see” button");
      await v.tap("#must li.pick-item:nth-child(2) button.pick", "a piece on the wall below");
      const n = await count(v);
      if (n !== 2) v.stuck(`I picked two things but My visit says ${n}.`);
      v.good("Both picks showed up in My visit straight away.");

      await v.tap(".tray-go", "“See my route” in the tray");
      if (!(await routeOpen(v))) v.stuck("“See my route” didn't open anything.");
      const s = await stops(v);
      const time = await v.look(`(document.querySelector("#visit-route .route-chip") || {}).textContent || ""`);
      if (s !== 2) v.stuck(`My route shows ${s} stops, not my 2.`);
      v.good(`My route lists both pieces and says it takes ${time.trim() || "(no time shown)"}.`);
      await v.shot("3-route");
      await v.tap(".route-close", "the close button");
      if (await routeOpen(v)) v.stuck("The route view wouldn't close.");
      await v.tap(".topnav-home", "the seal in the top bar");
      await v.wait(1200);
      if (!(await v.look(`!!document.getElementById("scene")`))) v.stuck("The seal in the top bar didn't take me back to the front page.");
      if ((await count(v)) !== 2) v.stuck("Going back to the front page lost my picks.");
      v.good("Back on the front page, my picks were still there.");
    }
  },
  {
    id: "tom", name: "Tom", device: LAPTOP,
    who: "Has two hours on Saturday and doesn't want to choose everything himself.",
    goal: "Get a ready-made two-hour plan and a link to send his friend.",
    async run(v) {
      await v.tap("#nav-visit", "“My visit” in the top bar");
      if (!(await routeOpen(v))) v.stuck("“My visit” in the top bar didn't open anything.");
      const offer = await v.look(`[...document.querySelectorAll("#visit-route .route-starts button")].map(b => b.textContent.trim())`);
      if (!offer.includes("2 hours")) v.stuck(`An empty visit didn't offer a two-hour plan (it offered: ${offer.join(", ") || "nothing"}).`);
      v.good("With nothing picked, My visit offered ready-made plans by time.");
      const at = offer.indexOf("2 hours") + 1;
      await v.tap(`#visit-route .route-starts button:nth-of-type(${at})`, "“2 hours”");
      const s = await stops(v);
      const minutes = await v.look(`window.WanderVisit.plan().minutes`);
      if (!s) v.stuck("Picking “2 hours” left my visit empty.");
      if (minutes > 130) v.meh(`The two-hour plan is estimated at ${minutes} minutes, longer than I have.`);
      else v.good(`It filled in ${s} pieces, about ${minutes} minutes by its own estimate.`);
      await v.shot("1-two-hours");

      await v.tap("#visit-route .route-foot .route-btn", "“Copy share link”");
      const shared = await v.look(`(() => { const f = document.querySelector("#visit-route .route-share-field");
        const st = (document.querySelector("#visit-route .route-share-status") || {}).textContent || "";
        return { link: f ? f.value : "", said: st.trim() }; })()`);
      if (!shared.said && !shared.link) v.stuck("I pressed “Copy share link” and nothing told me whether it worked.");
      v.good(shared.link ? "It couldn't copy by itself, so it showed me the link to copy." : `It told me: “${shared.said}”`);
    }
  },
  {
    id: "ana", name: "Ana", device: LAPTOP,
    who: "Uses only the keyboard.",
    goal: "Search for jade, add a piece, and check her visit, without a mouse.",
    async run(v) {
      await v.key("Tab");
      const first = await v.focused();
      if (!first.visible) v.stuck("My first Tab landed on something I can't see.");
      if (!first.ring) v.meh(`My first Tab went to “${first.name}”, but I couldn't see a focus outline on it.`);
      else v.good(`My first Tab went to “${first.name}” and I could see where I was.`);

      let tabs = 1;
      while ((await v.focused()).id !== "nav-search" && tabs < TOO_MANY_TABS) { await v.key("Tab"); tabs++; }
      if (tabs >= TOO_MANY_TABS) v.stuck("I couldn't Tab to “Search” in the top bar.");
      await v.key("Enter");
      await v.wait(1500);
      if ((await v.focused()).id !== "discover-q") v.stuck("“Search” didn't put me in the search box.");
      v.good("“Search” in the top bar took me straight into the search box.");
      await v.type("jade");
      await v.key("Enter");
      await v.wait(600);
      const found = await v.look(`document.querySelectorAll("#discover-wall figure").length`);
      if (!found) v.stuck("Searching “jade” found nothing.");
      v.good(`“jade” found ${found} pieces.`);

      tabs = 0;
      while (!(await v.focused()).cls.includes("want") && tabs < TOO_MANY_TABS) { await v.key("Tab"); tabs++; }
      if (tabs >= TOO_MANY_TABS) v.stuck("I couldn't Tab to a “Want to see” button in the results.");
      await v.key(" ");
      if ((await count(v)) !== 1) v.stuck("Pressing Space on “Want to see” didn't add it.");
      v.good(`I reached a “Want to see” in ${tabs + 1} Tabs and Space added it.`);

      let hidden = 0;
      tabs = 0;
      for (;;) {
        const f = await v.focused();
        if (f.cls.includes("tray-go")) break;
        if (!f.visible) hidden++;
        if (tabs >= TOO_MANY_TABS * 3) v.stuck("I couldn't Tab to “See my route”.");
        await v.key("Tab");
        tabs++;
      }
      if (tabs > TOO_MANY_TABS) v.meh(`It took ${tabs} Tabs from the results to reach “See my route” in the tray.`);
      else v.good(`“See my route” was ${tabs} Tabs away.`);
      if (hidden) v.meh(`${hidden} of those Tabs landed on things I couldn't see.`);
      await v.key("Enter");
      if (!(await routeOpen(v))) v.stuck("Enter on “See my route” didn't open it.");
      await v.key("Escape");
      await v.wait(300);
      const back = await v.focused();
      if (await routeOpen(v)) v.stuck("Escape didn't close my visit.");
      if (!back.cls.includes("tray-go")) v.meh(`After Escape my focus went to “${back.name}”, not back where I was.`);
      else v.good("Escape closed it and put me back where I was.");
    }
  },
  {
    id: "ken", name: "Ken", device: { ...LAPTOP, media: STILL },
    who: "Gets dizzy from motion, so his laptop asks websites for less of it.",
    goal: "Look around without anything rushing, and stop what moves.",
    async run(v) {
      await v.scroll(200);
      await v.wait(OPENING_WAIT_MS);
      if (!(await v.look(`window.WanderIntro.scrollGone`))) v.stuck("I scrolled, but the opening scroll never made way for the ring.");
      const before = await v.look(`window.WanderRing.front`);
      await v.wait(RING_DWELL_WAIT_MS);
      const after = await v.look(`window.WanderRing.front`);
      if (before === after) v.meh("The ring just sat there, so I wasn't sure it worked.");
      else v.good("The ring turned slowly, with no zooming or blurring.");
      const pause = await v.look(`!!document.querySelector(".ring-btn:nth-child(2)").offsetParent`);
      if (!pause) v.stuck("There was no pause button to stop the ring moving.");
      // pressed where it is: the ring is pinned, so scrolling to it would only scroll past it
      const spot = await v.look(`(() => { const b = document.querySelector(".ring-btn:nth-child(2)"), r = b.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; return { x, y, clear: b.contains(document.elementFromPoint(x, y)) }; })()`);
      if (!spot.clear) v.stuck("Something lies over the pause button, so I can't press it.");
      await v.pressAt(spot.x, spot.y);
      const paused = await v.look(`window.WanderRing.front`);
      await v.wait(RING_DWELL_WAIT_MS);
      if ((await v.look(`window.WanderRing.front`)) !== paused) v.stuck("I paused the ring but it kept turning.");
      v.good("The pause button stopped it, and it stayed stopped.");
      const looping = await v.look(`document.getAnimations().filter(a => a.playState === "running" && a.effect && a.effect.getComputedTiming().iterations === Infinity).length`);
      if (looping) v.meh(`${looping} animation(s) still loop forever on the page.`);
      else v.good("Nothing kept looping on the page.");
      await v.tap("#nav-visit", "“My visit”");
      await toDiscover(v, "#visit-route .route-empty > .route-btn", "“Go to the must-sees” in my empty visit");
      v.good("My empty visit pointed me to the must-sees, and took me there.");
    }
  },
  {
    id: "lily", name: "Lily", device: TABLET,
    who: "Ten, on her mum's tablet, spells things her own way.",
    goal: "Find animals and dragons to look at.",
    async run(v) {
      await toDiscover(v, "#nav-search", "“Search” in the top bar");
      await v.tap('#discover-chips [data-q="for kids"]', "the “for kids” idea");
      await v.wait(400);
      const kids = await v.look(`document.querySelectorAll("#discover-wall figure").length`);
      if (!kids) v.stuck("“for kids” showed nothing.");
      v.good(`“for kids” showed ${kids} pieces.`);
      await v.shot("1-for-kids");

      const typo = await search(v, "dragns");
      if (typo.found) v.good(`My spelling “dragns” still found ${typo.found} pieces.`);
      else if (typo.fix) {
        await v.tap("#discover-wall .chip-inline", "the suggested spelling");
        await v.wait(500);
        const fixed = await v.look(`document.querySelectorAll("#discover-wall figure").length`);
        if (fixed) v.good(`“dragns” found nothing, but it asked “${typo.offer}” and tapping that found ${fixed} pieces.`);
        else v.meh(`It suggested “${typo.offer}” but tapping it still found nothing.`);
      } else v.meh(`I typed “dragns” and just got “${typo.status} ${typo.offer}”.`);

      const zh = await search(v, "龍");
      if (!zh.found) v.meh("Typing 龍 in Chinese found nothing.");
      else v.good(`Typing 龍 found ${zh.found} pieces.`);

      const silly = await search(v, "pizza");
      if (!silly.status) v.stuck("Searching “pizza” left a blank wall with no message.");
      v.good(`“pizza” got a clear answer: “${silly.status}”`);

      await v.tap('#discover-chips [data-q="*"]', "“Surprise me”");
      await v.wait(400);
      const surprise = await v.look(`document.querySelectorAll("#discover-wall figure").length`);
      if (!surprise) v.meh("“Surprise me” showed nothing.");
      else v.good(`“Surprise me” put up ${surprise} pieces.`);
    }
  },
  {
    id: "jun", name: "Jun", device: PHONE,
    who: "Got a link from Tom and opens it on his phone.",
    goal: "See the same pieces Tom picked.",
    hash: "pick-three-plus-junk",
    async run(v) {
      if (!(await routeOpen(v))) v.stuck("The shared link opened the site but not the visit it was sharing.");
      const s = await stops(v);
      const said = await v.look(`((document.querySelector("#visit-route .route-notice") || {}).textContent || "").trim()`);
      if (s !== 3) v.stuck(`The link held 3 real pieces (plus some junk) but I see ${s}.`);
      v.good(`The link opened straight onto Tom's 3 pieces; the junk in it was ignored.`);
      if (said) v.good(`It told me: “${said}”`);
      else v.meh("Nothing told me this was someone else's shared visit.");
      const clean = await v.look(`!location.hash`);
      if (!clean) v.meh("The share code is still in the address bar, so a reload would apply it again.");
      await v.shot("1-shared");
    }
  },
  {
    id: "lin", name: "Lin", device: PHONE,
    who: "Standing in Room 305 with her plan open, wants to know what she's looking at.",
    goal: "Open a stop from My visit, read what to look for, then hear it in Chinese for her mother.",
    async run(v) {
      await v.look(`(() => { WanderVisit.add("mao-gong-ding"); WanderVisit.add("hui-snake-ding"); })()`);
      await v.tap("#nav-visit", "“My visit” in the top bar");
      if (!(await routeOpen(v))) v.stuck("“My visit” didn't open my route.");
      await v.tap("#visit-route .stop-open", "the first stop's picture and name");
      const sheet = await v.look(`(() => { const d = document.getElementById("piece-sheet"); return d.open ? {
        name: d.querySelector(".sheet-name").textContent, look: (d.querySelector(".sheet-look p") || {}).textContent || "",
        room: d.querySelector(".sheet-where strong").textContent } : null; })()`);
      if (!sheet) v.stuck("Tapping a stop in my route didn't tell me anything about it.");
      if (!sheet.look) v.stuck(`${sheet.name} opened, but there was nothing telling me what to look for.`);
      v.good(`Tapping ${sheet.name} told me where it is (${sheet.room}) and what to look for: “${sheet.look.slice(0, 60)}…”`);
      await v.shot("1-about");

      await v.tap(".sheet-lang-btn[lang=\"zh-Hant\"]", "“中文”");
      const zh = await v.look(`(() => { const s = document.querySelector(".sheet-story"); return s && s.lang === "zh-Hant" && /[\u4e00-\u9fff]/.test(s.textContent); })()`);
      if (!zh) v.stuck("I switched to 中文 but the story stayed in English.");
      v.good("中文 switched the story to Chinese, so my mother could read it too.");
      await v.shot("2-chinese");

      await v.tap(".sheet-step.next", "the next piece in this gallery");
      const next = await v.look(`document.querySelector(".sheet-name").textContent`);
      if (next === sheet.name) v.stuck("“Next” didn't move on to another piece.");
      v.good(`“Next” took me on to ${next} in the same gallery, still in Chinese.`);
      await v.tap(".sheet-close", "the close button");
      const after = await v.look(`({ sheet: document.getElementById("piece-sheet").open, route: document.getElementById("visit-route").open })`);
      if (after.sheet) v.stuck("The piece wouldn't close.");
      if (!after.route) v.meh("Closing the piece also closed my route; I had to open it again.");
      else v.good("Closing it put me straight back on my route.");

      const bare = await v.look(`[...document.querySelectorAll("#visit-route .stop")].filter(s => { const i = s.querySelector("img"); return !s.querySelector(".photo-none") && !(i && i.naturalWidth); }).length`);
      if (bare) v.meh(`${bare} of my stops had no picture.`);
      else v.good("Every stop on my route showed its picture.");
      await v.look(`localStorage.removeItem("wander-list-2-lang")`);
    }
  },
  {
    id: "sam", name: "Sam", device: LAPTOP,
    who: "Scrolls with a mouse wheel and likes to just watch for a bit.",
    goal: "Watch the ring turn, then open whatever catches his eye.",
    async run(v) {
      await v.scrollUntil("#viewport", "the ring");
      for (let i = 0; i < 12 && !(await v.look(`!window.WanderIntro || window.WanderIntro.scrollGone`)); i++) await v.scroll(500);
      const before = await v.look(`window.WanderRing.front`);
      await v.wait(RING_DWELL_WAIT_MS);
      const after = await v.look(`window.WanderRing.front`);
      if (before === after) v.stuck("I stopped on the ring and waited, but it never turned by itself.");
      v.good("Once the scroll had gone, the ring spun round by itself.");
      await v.wait(1200);
      // the ring drifts, so aim at whichever piece is in front at the moment of the click
      const spot = await v.aim(".piece.front > *");
      if (spot.missing || spot.hidden || spot.covered) v.stuck("I couldn't get at the piece in front of the ring to click it.");
      const id = await v.look(`window.WanderRing.front`);
      const name = await v.look(`window.WanderVisit.name(window.WanderVisit.piece(${JSON.stringify(id)}))`);
      await v.pressAt(spot.x, spot.y);
      await v.wait(900);
      const shown = await v.look(`document.getElementById("piece-sheet").open && document.querySelector(".sheet-name").textContent`);
      if (shown !== name) v.stuck(`I clicked ${name} on the ring but ${shown || "nothing"} opened.`);
      v.good(`Clicking ${name} opened its story, right there.`);
      await v.shot("1-opened");
    }
  },
  {
    id: "ravi", name: "Ravi", device: LAPTOP,
    who: "Clicks quickly and wants to see everything there is.",
    goal: "Add the piece he's pointing at on the ring, see every animal, and hop between pieces fast.",
    async run(v) {
      await v.scrollUntil("#viewport", "the ring");
      for (let i = 0; i < 12 && !(await v.look(`!window.WanderIntro || window.WanderIntro.scrollGone`)); i++) await v.scroll(500);
      await v.wait(1500);
      // reach for "Want to see" under the ring and take a moment over it, as people do
      // (read where it is without scrolling to it: scrolling turns the ring.
      // reaching for it mid-turn is checked in regressions.js)
      const want = await v.look(`(() => { const e = document.querySelector("#ring-want .want"); if (!e) return { missing: true }; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, hidden: !r.width }; })()`);
      if (want.missing || want.hidden) v.stuck("There was no “Want to see” under the ring.");
      await v.hover(want.x, want.y);
      const aimedAt = await v.look(`window.WanderRing.front`);
      await v.wait(RING_DWELL_WAIT_MS);
      const stillThere = await v.look(`window.WanderRing.front`);
      if (stillThere !== aimedAt) v.stuck("While my pointer was on “Want to see”, the ring turned to another piece, so I'd have added the wrong one.");
      await v.pressAt(want.x, want.y);
      const added = await v.look(`WanderVisit.list().includes(${JSON.stringify(aimedAt)})`);
      if (!added) v.stuck("I clicked “Want to see” under the ring, but that piece didn't go into my visit.");
      v.good("The ring held still while I reached for “Want to see”, and the piece I was looking at went into my visit.");
      // once the pointer leaves, it should turn again: a click's leftover focus mustn't hold it for good
      await v.hover(40, 400);
      await v.wait(RING_DWELL_WAIT_MS * 2);
      if (await v.look(`window.WanderRing.front`) === aimedAt) v.stuck("After I clicked “Want to see” and moved on, the ring never turned again.");
      v.good("When I moved the pointer away, the ring went back to turning.");

      await toDiscover(v, '.topnav-links a[href="discover.html"]', "“Must-sees” in the top bar");
      if (!(await v.look(`WanderVisit.has(${JSON.stringify(aimedAt)})`))) v.stuck("The piece I picked on the front page was gone on the must-sees page.");
      await v.tap('#discover-chips button[data-q="animals"]', "the “animals” idea");
      await v.wait(800);
      const first = await v.look(`({ shown: document.querySelectorAll("#discover-wall figure").length, more: !!document.querySelector(".discover-more") })`);
      if (first.shown >= 29) v.good(`“animals” showed all ${first.shown} pieces.`);
      else {
        if (!first.more) v.stuck(`“animals” showed ${first.shown} pieces and no way to see the rest.`);
        await v.tap(".discover-more", "“Show all”");
        await v.wait(600);
        const all = await v.look(`document.querySelectorAll("#discover-wall figure").length`);
        if (all <= first.shown) v.stuck("“Show all” didn't show any more pieces.");
        v.good(`“animals” showed ${first.shown} first, and “Show all” brought in the rest: ${all} in all.`);
      }

      // open a piece, close it, and straight away open another
      await v.look(`WanderPiece.open("mao-gong-ding")`);
      await v.wait(400);
      await v.look(`(() => { document.getElementById("piece-sheet").close(); WanderPiece.open("pig-dragon"); })()`);
      await v.wait(1200);
      const showing = await v.look(`(() => { const d = document.getElementById("piece-sheet"); return d.open ? d.querySelector(".sheet-name").textContent : null; })()`);
      const want2 = await v.look(`WanderVisit.name(WanderVisit.piece("pig-dragon"))`);
      if (showing !== want2) v.stuck(`I closed one piece and opened the Jade Pig-dragon, but it showed ${showing || "nothing"}.`);
      const where = await v.look(`location.hash`);
      if (where !== "#piece=pig-dragon") v.meh(`The address said ${where || "nothing"} while the Jade Pig-dragon was open, so a shared link would open the wrong piece.`);
      await v.tap(".sheet-lang-btn[lang=\"zh-Hant\"]", "“中文”");
      const zh = await v.look(`(document.querySelector(".sheet-story") || {}).lang === "zh-Hant"`);
      if (!zh) v.stuck("After hopping to the next piece, “中文” didn't switch the story.");
      await v.look(`localStorage.removeItem("wander-list-2-lang")`);
      v.good("Closing one piece and opening the next straight away showed the right one, and it still switched to 中文.");
      await v.look(`history.back()`);
      await v.wait(700);
      if (await v.look(`document.getElementById("piece-sheet").open`)) v.stuck("Pressing Back didn't close the piece.");
      v.good("Back closed it, as on any page.");
    }
  },
  {
    id: "grace", name: "Grace", device: PHONE,
    who: "Is standing in the galleries with her phone, partway through her plan.",
    goal: "Tick off pieces as she sees them, always know what's next, and not lose her place.",
    async run(v) {
      await v.tap("#nav-visit", "“My visit” in the top bar");
      if (!(await routeOpen(v))) v.stuck("“My visit” didn't open.");
      await v.tap("#visit-route .route-starts button", "a ready-made plan");
      const total = await stops(v);
      if (!total) v.stuck("The ready-made plan was empty.");
      const hint = await v.look(`(document.querySelector("#visit-route .route-walk") || {}).textContent || ""`);
      if (!/Next/.test(hint)) v.stuck("My plan didn't say which piece to see first.");
      v.good("My plan told me which piece to see first, and how to tick pieces off.");

      // tick the first three, by their numbers
      for (let n = 1; n <= 3; n++) {
        await v.tap(`#visit-route .stop:nth-child(${n}) .stop-tick`, `stop ${n}'s number`);
        const after = await v.focused();
        if (!/^Stop \d+, .+: seen/.test(after.name)) v.meh(`After ticking stop ${n}, my place jumped to “${after.name}”.`);
      }
      const walk = await v.look(`(() => {
        const w = document.querySelector("#visit-route .route-walk");
        const ticked = [...document.querySelectorAll("#visit-route .stop-tick[aria-pressed=true]")].length;
        return { text: w ? w.textContent : "", ticked, next: (document.querySelector("#visit-route .route-walk-next .seal") || {}).textContent };
      })()`);
      if (walk.ticked !== 3) v.stuck(`I ticked three pieces but ${walk.ticked} show as seen.`);
      if (!walk.text.includes(`3 of ${total} seen`)) v.stuck(`After ticking three, it didn't say “3 of ${total} seen” (it said: ${walk.text.slice(0, 80)}).`);
      if (walk.next !== "4") v.stuck(`After seeing stops 1 to 3, “Next” pointed at stop ${walk.next}.`);
      v.good(`Tapping a stop's number ticked it off: “3 of ${total} seen”, with stop 4 next.`);
      await v.shot("1-ticked");

      await v.tap("#visit-route .route-walk .route-btn:not(.quiet)", "“Go to it”");
      await v.wait(900);
      const there = await v.look(`(() => {
        const li = document.querySelectorAll("#visit-route .stop")[3];
        const r = li.getBoundingClientRect();
        return { inView: r.top >= 0 && r.bottom <= innerHeight, focus: document.activeElement === li.querySelector(".stop-tick") };
      })()`);
      if (!there.inView) v.stuck("“Go to it” didn't bring the next piece into view.");
      v.good("“Go to it” scrolled straight to the next piece.");

      // the phone locks, the page reloads: the ticks are still there
      await v.look(`location.reload()`);
      await v.wait(1800);
      await v.tap("#nav-visit", "“My visit”");
      const kept = await v.look(`document.querySelectorAll("#visit-route .stop-tick[aria-pressed=true]").length`);
      if (kept !== 3) v.stuck(`After the page reloaded, ${kept} pieces were ticked instead of 3.`);
      const tray = await v.look(`document.querySelector(".tray-text").textContent`);
      if (!tray.includes("3 of")) v.meh(`The tray along the bottom didn't show my progress (it said “${tray}”).`);
      v.good("After a reload my ticks were still there, and the tray showed how far along I was.");

      // the share link carries the pieces only, never what I've seen
      const link = await v.look(`WanderVisit.shareUrl()`);
      if (/seen/.test(link)) v.stuck("The share link gave away which pieces I'd seen.");
      // taking a seen piece out of the visit takes its tick too
      await v.tap("#visit-route .stop:nth-child(1) .stop-remove", "stop 1's remove");
      const after = await v.look(`({ seen: WanderVisit.seen().length, left: WanderVisit.list().length })`);
      if (after.seen !== 2 || after.left !== total - 1) v.stuck(`After removing a ticked piece: ${after.seen} ticked, ${after.left} in the visit.`);
      v.good("Removing a ticked piece took its tick with it.");
      await v.tap("#visit-route .route-walk .route-btn.quiet", "“Clear ticks”");
      if (await v.look(`WanderVisit.seen().length`)) v.stuck("“Clear ticks” left some ticked.");
      if (await v.look(`WanderVisit.list().length`) !== total - 1) v.stuck("“Clear ticks” changed which pieces were in my visit.");
      v.good("“Clear ticks” started the walk over and kept my plan.");
    }
  },
  ...[LAPTOP, PHONE].map(device => ({
    id: `noa-${device.label}`, name: `Noa (${device.label})`, device,
    who: "Scrolls down to the ring, then wants another look at the opening.",
    goal: "Pause at the ring, go back up and see the scroll again, then carry on down.",
    async run(v) {
      const at = () => v.look(`({ y: scrollY / innerHeight, gone: WanderIntro.scrollGone, held: document.documentElement.classList.contains("opening") })`);
      await v.scroll(120);
      // the picture has to stay put the whole time it plays, not jump with the page
      for (let i = 0; i < 12; i++) {
        const top = await v.look(`Math.round(document.querySelector(".frame").getBoundingClientRect().top)`);
        if (Math.abs(top) > 1) v.stuck(`While the opening played, the whole picture jumped ${top}px.`);
        await v.wait(260);
      }
      await v.wait(300);
      let now = await at();
      if (!now.gone) v.stuck("One small scroll didn't play the opening.");
      if (now.held) v.stuck("The opening finished but the page still wouldn't scroll.");
      v.good("One small scroll played the whole opening by itself.");
      for (let i = 0; i < 10 && (await at()).y > 0.02; i++) await v.scroll(-300);
      await v.wait(2000);
      now = await at();
      if (now.y > 0.02) v.stuck(`I scrolled back up and the page stayed ${now.y.toFixed(1)} screens down.`);
      if (now.gone) v.stuck("I went back to the top, but the scroll didn't come back.");
      v.good("Scrolling back up brought the opening scroll back.");
      // an impatient hard scroll: it still plays, and the ring is there at the end of it
      for (let i = 0; i < 2; i++) await v.scroll(1500);
      await v.wait(2200);
      now = await at();
      if (!now.gone || now.y > 1.9) v.stuck(`A hard scroll carried me past the ring (${now.y.toFixed(1)} screens down).`);
      v.good("A hard scroll didn't carry me past the ring.");
      await v.scrollUntil(".about-title", "what's below the ring", 12);
      v.good("When I scrolled on, the ring let me go.");
    }
  }))
];

module.exports = { VISITORS };
