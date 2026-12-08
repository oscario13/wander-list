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

      const swipes = await v.scrollUntil("#halls", "the galleries");
      if (swipes > TOO_MANY_SCROLLS) v.meh(`It took ${swipes} swipes to get from the opening to the galleries.`);
      else v.good(`I reached the galleries in ${swipes} swipes.`);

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
      await v.wait(700);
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
    goal: "Look around without things moving by themselves.",
    async run(v) {
      await v.scrollUntil("#viewport", "the ring of pieces");
      const before = await v.look(`window.WanderRing.front`);
      await v.wait(RING_DWELL_WAIT_MS);
      const after = await v.look(`window.WanderRing.front`);
      if (before !== after) v.stuck("The ring turned by itself even though I asked for less motion.");
      v.good("The ring stayed still on its own.");
      const looping = await v.look(`document.getAnimations().filter(a => a.playState === "running" && a.effect && a.effect.getComputedTiming().iterations === Infinity).length`);
      if (looping) v.meh(`${looping} animation(s) still loop forever on the page.`);
      else v.good("Nothing kept looping on the page.");
      const swipes = await v.scrollUntil("#halls", "the galleries");
      v.good(`The galleries were ${swipes} scrolls further on.`);
    }
  },
  {
    id: "lily", name: "Lily", device: TABLET,
    who: "Ten, on her mum's tablet, spells things her own way.",
    goal: "Find animals and dragons to look at.",
    async run(v) {
      await v.scrollUntil("#discover-chips", "the search ideas");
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

      await v.tap(".sheet-lang-btn[lang]", "“中文”");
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

      const none = await v.look(`[...document.querySelectorAll("#visit-route .stop")].some(s => s.querySelector(".photo-none"))`);
      if (!none) v.meh("A piece with no photo looked broken in my route.");
      else v.good("The piece with no open photo still showed its name in my route, not a broken picture.");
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
      const spot = await v.aim(".piece.front img");
      if (spot.missing || spot.hidden || spot.covered) v.stuck("I couldn't get at the piece in front of the ring to click it.");
      const id = await v.look(`window.WanderRing.front`);
      const name = await v.look(`window.WanderVisit.name(window.WanderVisit.piece(${JSON.stringify(id)}))`);
      await v.pressAt(spot.x, spot.y);
      await v.wait(900);
      const shown = await v.look(`document.getElementById("must").textContent.includes(${JSON.stringify(name)})`);
      if (!shown) v.stuck(`I clicked ${name} on the ring but its gallery didn't show it.`);
      v.good(`Clicking ${name} opened it in its gallery.`);
      await v.shot("1-opened");
    }
  }
];

module.exports = { VISITORS };
