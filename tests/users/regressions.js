/*
  node tests/users/regressions.js

  Bugs a review found on 2026-12-13, each done again in headless Chrome
  the way it was reported, to make sure it stays fixed. Serves the site
  itself; needs Google Chrome and python3. Exits 1 if any comes back.
*/
const { spawn } = require("child_process");
const path = require("path");
const cdp = require("./cdp.js");

const ROOT = path.resolve(__dirname, "../..");
const LAPTOP = { width: 1366, height: 800, touch: false };
const PHONE = { width: 390, height: 844, touch: true };
const SMALL = { width: 320, height: 640, touch: true };
const OPENING_MS = 3600;
let failed = 0;
const check = (name, ok, detail) => {
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `  (${JSON.stringify(detail)})`}`);
};

function serve() {
  return new Promise((resolve, reject) => {
    const proc = spawn("python3", ["-u", "-m", "http.server", "0", "--bind", "127.0.0.1"], { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] });   // its log of every request goes nowhere: left unread, it fills up and the server stops
    proc.stdout.on("data", d => { const m = String(d).match(/port (\d+)/); if (m) resolve({ proc, base: `http://127.0.0.1:${m[1]}/` }); });
    proc.on("error", reject);
  });
}

// "node tests/users/regressions.js 1/2" and "2/2" are the same checks in two halves, to run side by side
const [PART, PARTS] = (process.argv[2] || "1/1").split("/").map(Number);
let pageCount = 0;

async function page(base, url, device, run, media = []) {
  if (pageCount++ % PARTS !== PART - 1) return;
  const c = await cdp.launch();
  const errors = [];
  try {
    await c.send("Page.enable"); await c.send("Runtime.enable"); await c.send("Log.enable");
    cdp.collectErrors(c, errors);
    await cdp.setup(c, { ...device, media });
    const go = async u => { await c.send("Page.navigate", { url: base + u }); await cdp.sleep(1200); };
    await go(url);
    const look = e => c.eval(e);
    const click = async s => {
      const p = await look(`(() => { const e = document.querySelector(${JSON.stringify(s)}); e.scrollIntoView({ block: "center", behavior: "instant" }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
      await at(p.x, p.y);
    };
    const at = async (x, y) => {
      for (const type of ["mousePressed", "mouseReleased"]) await c.send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
      await cdp.sleep(300);
    };
    // asked for from a timer: the page that would answer is gone by the time it has changed
    const turnTo = async (u, wait) => {
      const there = new Promise(done => c.on("Page.domContentEventFired", done));
      await look(`void setTimeout(() => { location.href = "${u}"; }, 10)`);
      await there;
      await cdp.sleep(wait);
    };
    await run({ c, go, turnTo, look, click, at, key: (k, o) => cdp.key(c, k, o), wait: cdp.sleep });
    // the museum's image server turns automated browsers away, so its photos show their stand-in here;
    // check those seven by eye in an ordinary browser (MUSEUM_HOSTED in js/photo.js)
    const ours = errors.filter(e => !e.includes("https://iiifod.npm.gov.tw/"));
    check(`   no errors on ${url}`, !ours.length, ours);
  } finally { await c.close(); }
}

// English that belongs on the Chinese pages: the site's name, the photo credit, the Bovet watch's brand name (its story is about how 播喴 spells it), and anything marked as English
const LEFTOVER_ENGLISH = `(() => {
  const words = /\\b(?!(?:PDF|Bovet)\\b)[A-Za-z]{2,}/, fine = e => e.closest('[lang="en"], .credit, .sheet-credit, .intro-name');
  const out = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const e = walk.currentNode.parentElement;
    if (!/SCRIPT|STYLE/.test(e.tagName) && e.getClientRects().length && !fine(e) && words.test(walk.currentNode.textContent)) out.push(walk.currentNode.textContent.trim().slice(0, 60));
  }
  document.querySelectorAll("[aria-label], [alt], [placeholder], [title]").forEach(e => ["aria-label", "alt", "placeholder", "title"].forEach(a => {
    if (!fine(e) && words.test(e.getAttribute(a) || "")) out.push(a + ": " + e.getAttribute(a).slice(0, 60));
  }));
  return [...new Set(out)];
})()`;

// the whole site in Chinese: nothing left in English, nothing running off the side
async function inChinese(v, size) {
  const clean = async where => {
    const left = await v.look(LEFTOVER_ENGLISH);
    check(`Chinese, ${size}: no English left ${where}`, !left.length, left);
    check(`Chinese, ${size}: nothing runs off the side ${where}`, await v.look("document.documentElement.scrollWidth <= innerWidth"));
  };
  check(`Chinese, ${size}: ?lang=zh opens in Chinese and comes off the address`, await v.look(`document.documentElement.lang === "zh-Hant" && !location.search && /[\u4e00-\u9fff]/.test(document.title)`));
  check(`Chinese, ${size}: the first screen says it isn't the museum's`, await v.look(`[...document.querySelectorAll(".intro-note")].some(n => n.getClientRects().length && n.innerText.includes("與國立故宮博物院無關"))`));
  await clean("on the front page");
  await v.turnTo("discover.html", 1800);
  check(`Chinese, ${size}: the other page is in Chinese too`, await v.look(`document.documentElement.lang === "zh-Hant"`));
  for (const id of ["bronze", "jade", "clay", "curio"]) { await v.look(`document.querySelector('[data-gallery="${id}"]').click()`); await v.wait(500); await clean(`in ${id}`); }
  for (const q of ["", "玉", "白菜", "書法", "沒有這種東西啦", "dragn"]) {
    await v.look(`(() => { const i = document.getElementById("discover-q"); i.value = ${JSON.stringify(q)}; i.form.requestSubmit(); })()`); await v.wait(300);
    const left = (await v.look(LEFTOVER_ENGLISH)).filter(x => q !== "dragn" || !/drag/.test(x));   // what they typed, and the word it's close to
    check(`Chinese, ${size}: no English after searching “${q}”`, !left.length, left);
  }
  const empty = await v.look(`[...document.querySelectorAll("#discover-chips button")].filter(b => { b.click(); return !document.querySelector("#discover-wall .work"); }).map(b => b.textContent)`);
  check(`Chinese, ${size}: every idea finds something`, !empty.length, empty);
  await v.look(`WanderPiece.open("blue-white-flask")`); await v.wait(400);
  check(`Chinese, ${size}: About opens in Chinese, with the note about its room`, await v.look(`document.querySelector(".sheet-story").lang === "zh-Hant" && document.querySelector('.sheet-page[href*="lang=1"]') !== null && document.querySelector(".sheet-check") !== null`));
  await clean("in About");
  await v.look(`document.getElementById("piece-sheet").close()`); await v.wait(800);
  await v.look(`document.getElementById("nav-visit").click()`); await v.wait(300); await clean("in an empty visit");
  await v.look(`document.querySelectorAll(".route-starts button")[2].click()`); await v.wait(300);
  await v.look(`document.querySelector(".stop-tick").click()`); await v.wait(200); await clean("in a full visit");
  await v.look(`WanderVisit.setSeen([...WanderVisit.list()])`); await v.wait(200); await clean("once it's all seen");
  await v.look(`[...document.querySelectorAll(".route-clear button")][0].click()`); await v.wait(200); await clean("when asked to clear it");
  await v.look(`document.getElementById("visit-route").close(); location.hash = "#visit=bi-xie"`); await v.wait(500); await clean("with a shared link open");
}

// the small movements (js/glide.js) run, tidy up after themselves, and never get in the way of the next tap
async function movements(v, size) {
  const say = what => `Movement, ${size}: ${what}`;
  const leftBehind = `document.querySelectorAll(".flying, .away, .sheet-ghost").length`;
  await v.look(`document.querySelectorAll(".hall")[1].click()`); await v.wait(1500);
  await v.look(`document.querySelector(".spot .want").click()`);
  check(say("a picked piece flies to the tray"), await v.look(`document.querySelectorAll("body > .flying").length === 1`));
  // change your mind, and back, and on to others, faster than anything can land
  await v.look(`(() => { const w = document.querySelector(".spot .want"); w.click(); w.click(); document.querySelectorAll(".pick").forEach(b => b.click()); })()`);
  await v.wait(1200);
  check(say("fast tapping leaves nothing behind, and every pick counts"), await v.look(`${leftBehind} === 0 && WanderVisit.list().length === 1 + document.querySelectorAll(".pick").length`), await v.look(leftBehind));
  await v.look(`document.querySelector(".spot .spot-about").click()`);
  check(say("the picture you tapped grows into the panel"), await v.look(`document.querySelectorAll("#piece-sheet > .flying").length === 1`));
  await v.wait(900);
  await v.look(`document.querySelector(".sheet-step.next").click()`); await v.wait(60);
  check(say("the next piece doesn't play the panel's entrance again"), await v.look(`document.getElementById("piece-sheet").getAnimations().length === 0`));
  await v.look(`for (let i = 0; i < 6; i++) document.querySelector(".sheet-step.next").click()`); await v.wait(1000);
  check(say("stepping fast ends on one clear photo"), await v.look(`${leftBehind} === 0 && document.querySelectorAll(".sheet-frame img").length <= 1`));
  // close it, and open another while it's still fading
  await v.look(`document.querySelector(".sheet-close").click()`); await v.wait(60);
  await v.look(`document.querySelector(".pick-about").click()`); await v.wait(1600);
  check(say("a piece opened while the last one is leaving is fully there"), await v.look(`(() => { const d = document.getElementById("piece-sheet"); return d.open && getComputedStyle(d).opacity === "1" && ${leftBehind} === 0; })()`));
  await v.look(`document.querySelector(".sheet-close").click()`); await v.wait(1000);
  check(say("a closed panel is really gone"), await v.look(`getComputedStyle(document.getElementById("piece-sheet")).display === "none"`));
  await v.look(`document.getElementById("nav-visit").click()`); await v.wait(1500);
  await v.look(`document.querySelectorAll(".stop-tick")[0].click()`); await v.wait(800);
  await v.look(`document.querySelectorAll(".stop-tick")[1].click()`); await v.wait(150);
  check(say("the progress bar fills instead of jumping"), await v.look(`(() => { const b = document.querySelector(".route-walk-bar"), w = parseFloat(getComputedStyle(b, "::before").width) / b.offsetWidth, n = Number(b.style.getPropertyValue("--done")); return w > n / 2 && w < n; })()`));
  const names = `[...document.querySelectorAll(".stop")].map(s => s.dataset.piece).join()`;
  await v.look(`document.querySelectorAll(".stop-remove")[0].click(); document.querySelectorAll(".stop-remove")[0].click()`); await v.wait(700);
  check(say("removing stops leaves the rest in order"), await v.look(`${names} === WanderVisit.plan().stops.map(s => s.piece.id).join()`));
}

// the front page comes up as you reach it, however you get there, and nothing stays hidden
async function comingUp(v, size) {
  check(`Movement, ${size}: the page below the opening waits to come up`, await v.look(`document.querySelectorAll(".rise-wait").length > 3`));
  await v.look(`scrollTo({ top: 1e6, behavior: "instant" })`); await v.wait(1500);
  for (let i = 0; i < 12; i++) { await v.look(`scrollBy({ top: -innerHeight * 0.6, behavior: "instant" })`); await v.wait(150); }
  await v.wait(1500);
  const hidden = await v.look(`[...document.querySelectorAll("[data-rise]")].filter(n => getComputedStyle(n).opacity !== "1").map(n => n.className)`);
  check(`Movement, ${size}: all of it has come up after a look from the bottom to the top`, !hidden.length, hidden);
}

// once the ring has settled, every bit of scrolling does something you can see: it used to take 11 notches
async function scrollAnswers(v, size) {
  const wheel = d => v.c.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: 180, y: 250, deltaX: 0, deltaY: d });
  const at = () => v.look(`({ front: WanderRing.front, through: Number(document.querySelector(".stage").style.getPropertyValue("--through")), top: Math.round(document.querySelector(".frame").getBoundingClientRect().top) })`);
  await wheel(100); await v.wait(OPENING_MS);
  const silent = [], seen = new Set();
  let last = await at();
  seen.add(last.front);
  for (let i = 1; i <= 14 && last.top === 0; i++) {
    await wheel(100); await v.wait(420);
    const now = await at();
    if (now.front === last.front && now.through === last.through && now.top === last.top) silent.push(i);
    seen.add(now.front); last = now;
  }
  check(`Scroll, ${size}: never two notches in a row with nothing happening`, !silent.some((n, i) => silent[i + 1] === n + 1), silent);
  check(`Scroll, ${size}: scrolling on shows most of the ring`, seen.size >= 8, [...seen]);
  // reach for "Want to see" while the ring is still settling from the last scroll
  for (let i = 0; i < 4; i++) { await wheel(-100); await v.wait(60); }
  const want = await v.look(`(() => { const r = document.querySelector("#ring-want .want").getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  await v.c.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: want.x, y: want.y });
  await v.wait(40);
  const reached = (await at()).front;
  await v.wait(1500);
  check(`Scroll, ${size}: the ring holds the piece you're reaching for`, (await at()).front === reached, [reached, (await at()).front]);
  await v.c.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 20, y: 300 });
  for (let i = 0; i < 30; i++) { await wheel(-100); await v.wait(60); }
  await v.wait(2200);
  check(`Scroll, ${size}: scrolling back up brings back the ring's words, then the scroll`, await v.look(`scrollY === 0 && !WanderIntro.scrollGone && Number(document.querySelector(".stage").style.getPropertyValue("--through")) === 0`));
  // keep pushing while it plays
  const t0 = Date.now();
  await wheel(100); await v.wait(150);
  while (Date.now() - t0 < 4000 && await v.look(`document.documentElement.classList.contains("opening")`)) { await wheel(100); await v.wait(140); }
  const took = Date.now() - t0;
  check(`Scroll, ${size}: keep pushing and the opening hurries up`, took > 900 && took < 2300, took);
}

// one page fades into the other, and never gets in the way of a tap
async function pageTurn(v) {
  await v.turnTo("discover.html", 60);
  await v.look(`window.tapped = 0; document.getElementById("nav-visit").addEventListener("click", () => { window.tapped++; })`);
  const b = await v.look(`(() => { const r = document.getElementById("nav-visit").getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  await v.at(b.x, b.y);
  check("Page turn: a tap as the page changes still counts", await v.look(`window.tapped === 1 && document.getElementById("visit-route").open`), b);
  await v.wait(900);
  check("Page turn: it's over quickly", await v.look(`!document.getAnimations().some(a => /view-transition/.test(a.effect.pseudoElement || ""))`));
}

// asked for less motion: the same things happen, without any of it
// the Visual guide (guide.html): a tab in the bar, the museum's real floor
// plan, gold rooms that open their gallery, and a way in from each piece
async function visualGuide(v) {
  const tab = await v.look(`(() => { const a = document.getElementById("nav-guide"); return a && { href: a.getAttribute("href"), en: a.querySelector('[data-l="en"]').textContent, zh: a.querySelector('[data-l="zh"]').textContent, label: a.getAttribute("aria-label"), zhLabel: a.dataset.zhLabel }; })()`);
  check("the bar has a Visual guide tab, in both languages", tab && tab.href === "guide.html" && tab.en === "Visual guide" && tab.zh === "走進展廳" && tab.label === "Visual guide" && tab.zhLabel === "走進展廳", tab);
  await v.look(`WanderVisit.set(["jade-cong"]); WanderPiece.open("mao-gong-ding")`); await v.wait(900);
  const link = await v.look(`(() => { const a = document.querySelector(".sheet-walk"); return a && { href: a.getAttribute("href"), text: a.textContent }; })()`);
  check("each piece has “Show on the map”", link && link.href === "guide.html?piece=mao-gong-ding" && link.text === "Show on the map", link);
  await v.turnTo("guide.html?piece=mao-gong-ding", 1500);
  const map = await v.look(`({ floor: FloorMap.floorNow(), marked: [...document.querySelectorAll(".fmap-room.marked")].map(a => a.querySelector(".fmap-num").textContent), found: document.getElementById("fmap-found").textContent, gold: [...document.querySelectorAll(".fmap-room.open .fmap-num")].map(t => t.textContent).sort().join(), visit: WanderVisit.list().join() })`);
  check("the map opens on that piece's floor with its room marked", map.floor === 3 && map.marked.join() === "305" && /Ding of Duke Mao is in Room 305, 3F/.test(map.found), map);
  check("3F's gold rooms are the bronzes' and the jades'", map.gold === "305,306,307,308", map.gold);
  check("your visit comes along", map.visit === "jade-cong", map.visit);
  await v.look(`[...document.querySelectorAll(".fmap-floor")].find(b => b.textContent === "2F").click()`); await v.wait(300);
  const two = await v.look(`({ gold: [...document.querySelectorAll(".fmap-room.open .fmap-num")].map(t => t.textContent).sort().join(), grey: document.querySelectorAll(".fmap-room.other").length, address: location.search })`);
  check("2F: the clay rooms are gold, the rest grey", two.gold === "201,205,207" && two.grey === 7 && /floor=2/.test(two.address), two);
  await v.look(`document.querySelector('.fmap-room.open[href="discover.html?gallery=clay"]').dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))`); await v.wait(2200);
  check("a gold room opens its gallery's must-sees", await v.look(`location.pathname === "/discover.html" && !!document.querySelector('.hall.open[data-gallery="clay"]') && /Kneaded Clay/.test(document.getElementById("must-title").textContent)`), await v.look("location.href"));
  check("the clay gallery lists all three of its rooms", await v.look(`/201 · 205 · 207/.test(document.querySelector(".must-kicker").textContent)`), await v.look(`document.querySelector(".must-kicker").textContent`));
}

async function keptStill(v) {
  await v.look(`document.querySelectorAll(".hall")[1].click()`); await v.wait(400);
  await v.look(`document.querySelector(".spot .want").click(); document.querySelector(".spot .spot-about").click()`);
  check("reduced motion: nothing flies, waits or fades", await v.look(`!document.querySelector(".flying, .away, .rise-wait") && document.getAnimations().length === 0 && document.getElementById("piece-sheet").open`),
    await v.look(`({ nodes: [...document.querySelectorAll(".flying, .away, .rise-wait")].map(n => n.className), running: document.getAnimations().map(a => [a.animationName || a.transitionProperty, a.effect.target.className, a.effect.pseudoElement]), open: document.getElementById("piece-sheet").open })`));
}

// the faded "Scroll" hint used to lie over the ring's pause button and take its clicks
async function ringButtons(v, where) {
  await v.look(`scrollTo({ top: innerHeight * 0.5, behavior: "instant" })`); await v.wait(3600);
  const under = await v.look(`[...document.querySelectorAll(".ring-btn")].map(b => { const r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return b.contains(hit) ? "" : (hit && (hit.parentElement.className + " " + hit.tagName)); }).filter(Boolean)`);
  check(`${where}: nothing lies over the ring's three buttons`, !under.length, under);
  const [x, y] = await v.look(`(() => { const r = document.querySelector(".ring-btn:nth-child(2)").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  await v.at(x, y);   // where it is: the ring is pinned, so scrolling to it would scroll past it
  check(`${where}: a click on pause pauses it`, await v.look(`document.querySelector(".ring-btn:nth-child(2)").classList.contains("paused")`));
}

// phones go on calling the last thing you tapped :hover, which used to stop the ring for good
async function tapThenTurn(v) {
  await v.look(`scrollTo({ top: innerHeight * 0.5, behavior: "instant" })`); await v.wait(3600);
  const [x, y] = await v.look(`(() => { const r = document.querySelector(".ring-want .want").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  await v.c.send("Input.synthesizeTapGesture", { x, y, gestureSourceType: "touch" }); await v.wait(300);
  const picked = await v.look(`JSON.stringify(document.querySelector(".ring-want .want").getAttribute("aria-pressed"))`);
  const before = await v.look("WanderRing.front");
  await v.wait(7500);
  check("phone: the ring turns on after a tap on Want to see", before !== await v.look("WanderRing.front"), { picked, before });
}

// a finger: down, along these heights, up
async function finger(v, ys, x = 195) {
  const send = (type, y) => v.c.send("Input.dispatchTouchEvent", { type, touchPoints: y === undefined ? [] : [{ x, y }] });
  await send("touchStart", ys[0]);
  for (const y of ys.slice(1)) { await send("touchMove", y); await v.wait(16); }
  await send("touchEnd");
}

// a swipe in a panel opened before the first scroll used to play the opening behind it and freeze the panel
async function swipeInPanel(v) {
  await v.look(`["mao-gong-ding", "jade-duck", "zhou-bell", "sanshi-pan"].forEach(id => WanderVisit.add(id))`);
  await v.look(`document.getElementById("nav-visit").click()`); await v.wait(900);
  await finger(v, [700, 690, 640, 560, 460, 360]); await v.wait(500);
  const now = await v.look(`({ page: scrollY, panel: document.getElementById("visit-route").scrollTop, held: document.documentElement.classList.contains("opening"), gone: WanderIntro.scrollGone })`);
  check("a swipe in My visit moves My visit, not the page behind", now.page === 0 && now.panel > 100 && !now.held && !now.gone, now);
  await v.key("Escape"); await v.wait(500);
  await finger(v, [700, 698, 696, 692, 680, 640, 560]); await v.wait(3600);
  const after = await v.look(`({ y: scrollY, gone: WanderIntro.scrollGone, held: document.documentElement.classList.contains("opening") })`);
  check("a swipe that starts slowly still plays the opening and stops at the ring", after.gone && !after.held && Math.abs(after.y - 422) < 3, after);
}

// nothing in the ring can be reached with Tab until the opening has played: this button plays it
async function keyboardToRing(v) {
  const seen = `getComputedStyle(document.getElementById("to-ring")).opacity`;
  check("Go to the pieces stays out of sight until it has the focus", await v.look(seen) === "0");
  for (let i = 0; i < 15 && await v.look(`document.activeElement.id`) !== "to-ring"; i++) await v.key("Tab");
  check("Tab reaches it, and it can be seen", await v.look(`document.activeElement.id`) === "to-ring" && await v.look(seen) === "1");
  await v.key("Enter"); await v.wait(3400);
  check("it plays the opening and puts the focus in the ring", await v.look(`WanderIntro.scrollGone && document.getElementById("gallery").contains(document.activeElement)`), await v.look(`document.activeElement.outerHTML.slice(0, 80)`));
}

// a closer look (js/zoom.js): from a photo on the page and from a piece's story
async function closerLook(v, size) {
  const say = t => `${size}: ${t}`;
  const k = () => v.look("WanderZoom.view().k");
  const isOpen = () => v.look(`document.getElementById("zoom").open`);
  const centre = s => v.look(`(() => { const r = document.querySelector("${s}").getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  await v.look(`document.querySelectorAll(".hall")[1].click()`); await v.wait(1500);
  await v.click(".spot .spot-photo .zoom-btn"); await v.wait(600);
  check(say("a tap on the big photo opens the closer look"), await isOpen() && await v.look(`document.querySelector(".zoom-photo").classList.contains("ready") && document.querySelector(".zoom-look").textContent.length > 10`));
  check(say("it starts with the whole photo, and every control is on the screen"), await k() === 1 && await v.look(`[...document.querySelectorAll(".zoom-close, .zoom-step, .zoom-turn, .zoom-about")].every(b => { const r = b.getBoundingClientRect(); return r.width >= 44 && r.height >= 44 && r.top >= 0 && r.left >= 0 && r.right <= innerWidth && r.top < innerHeight; }) && document.querySelector(".zoom").scrollWidth <= innerWidth`));
  const mid = await centre(".zoom-stage");
  await v.at(mid.x + 40, mid.y); await v.wait(200);
  check(say("a tap zooms in"), await k() > 2, await k());
  await v.at(mid.x, mid.y); await v.wait(200);
  check(say("another tap shows it all again"), await k() === 1, await k());
  await v.click(".zoom-step:last-child"); await v.click(".zoom-step:last-child");
  check(say("+ zooms in"), await k() > 2, await k());
  const first = await v.look(`document.querySelector(".zoom-name").textContent`);
  await v.click(".zoom-turn.prev"); await v.wait(300);   // the next one's photo comes from the museum, which turns automated browsers away
  const second = await v.look(`({ name: document.querySelector(".zoom-name").textContent, at: document.querySelector(".zoom-at").textContent })`);
  check(say("← goes to the piece before, whole again"), second.name !== first && await k() === 1, second);
  await v.click(".zoom-about"); await v.wait(1200);
  const sheet = () => v.look(`({ open: document.getElementById("piece-sheet").open, name: document.querySelector(".sheet-name") && document.querySelector(".sheet-name").textContent, hash: location.hash })`);
  const story = await sheet();
  check(say("Read its story opens that piece's story"), !(await isOpen()) && story.open && story.name === second.name && story.hash.length > 7, story);
  check(say("the story's × is clear of the photo's button"), await v.look(`(() => { const r = document.querySelector(".sheet .sheet-close").getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return Boolean(e.closest(".sheet-close")); })()`));
  await v.click(".sheet .zoom-btn"); await v.wait(500);
  await v.key("ArrowRight"); await v.wait(200);
  const third = await v.look(`document.querySelector(".zoom-name").textContent`);
  await v.look("history.back()"); await v.wait(900);
  const back = await sheet();
  check(say("the phone's Back closes only the closer look, and the story follows where you went"), !(await isOpen()) && back.open && back.name === third && third !== second.name, { back, third });
  await v.look("history.back()"); await v.wait(900);
  check(say("Back again closes the story and stays on the page"), !(await sheet()).open && await v.look(`location.pathname.endsWith("discover.html") && !document.body.classList.contains("zoom-open")`));
  await v.look(`(() => { const q = document.getElementById("discover-q"); q.value = "jade"; q.dispatchEvent(new Event("input", { bubbles: true })); })()`); await v.wait(1200);
  await v.click(".work .zoom-btn"); await v.wait(500);
  check(say("search results open it too"), await isOpen());
  await v.key("Escape"); await v.wait(900);
  check(say("Escape closes it and the focus goes back to the photo"), !(await isOpen()) && await v.look(`document.activeElement.classList.contains("zoom-btn")`));
}

// a phone from before <dialog>: js/compat.js stands in for it
async function olderPhone(v) {
  await v.c.send("Page.addScriptToEvaluateOnNewDocument", { source: `["showModal", "show", "close", "open"].forEach(k => delete HTMLDialogElement.prototype[k]);` });
  await v.go("discover.html");
  const isOpen = s => v.look(`document.querySelector("${s}").hasAttribute("open")`);
  await v.click("#nav-menu");
  check("older phone: the menu opens", await isOpen(".nav-sheet"));
  await v.key("Escape"); await v.wait(300);
  check("older phone: Escape closes it", !(await isOpen(".nav-sheet")));
  await v.look(`document.querySelector(".hall").click()`); await v.wait(1200);
  await v.look(`document.querySelector(".spot .want").click(); document.querySelector(".spot .spot-about").click()`); await v.wait(900);
  check("older phone: a piece's story opens over the page", await v.look(`(() => { const d = document.getElementById("piece-sheet"); return d.hasAttribute("open") && d.contains(document.elementFromPoint(innerWidth / 2, innerHeight / 2)); })()`));
  await v.key("Escape"); await v.wait(600);
  await v.look(`document.getElementById("nav-visit").click()`); await v.wait(900);
  check("older phone: My visit opens with the pick in it", await isOpen("#visit-route") && await v.look(`document.querySelectorAll("#visit-route .route-stop, #visit-route li").length > 0`));
}

// the dropdown in the phone's menu, and the one in its top bar, at the narrowest and the usual size
async function languageDropdown(v) {
  for (const [code, short] of [["ja", "日"], ["ko", "한"], ["zh", "中"], ["en", "EN"]]) {
    await v.click("#nav-menu"); await v.wait(500);
    await v.look(`(() => { const s = document.getElementById("nav-sheet-lang"); s.value = ${JSON.stringify(code)}; s.dispatchEvent(new Event("change", { bubbles: true })); })()`); await v.wait(1500);
    check(`phone menu: the Language dropdown changes it to ${code}`, await v.look("WanderLang.code()") === code && await v.look(`document.getElementById("nav-sheet-lang").value`) === code);
    check(`phone bar in ${code}: globe, ${short} and an arrow, on one line that fits`, await v.look(`(() => {
      const bar = document.getElementById("topnav"), parts = [...document.querySelectorAll(".topnav-home, .nav-lang, #nav-visit, #nav-menu")].map(e => e.getBoundingClientRect()).filter(r => r.width);
      return document.getElementById("nav-lang-short").textContent === ${JSON.stringify(short)} && document.querySelector(".nav-lang-arrow").getBoundingClientRect().width > 0
        && parts.every((r, i) => r.right <= innerWidth && (!i || r.left >= parts[i - 1].right - 1)) && document.documentElement.scrollWidth <= innerWidth && bar.scrollWidth <= innerWidth;
    })()`));
  }
  await v.click(".nav-lang"); await v.wait(300);
  check("phone bar: the list opens inside the screen", await v.look(`(() => { const r = document.querySelector(".nav-lang-list").getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth; })()`));
}

// the switch in the top bar, both ways, and a browser set to Chinese
async function switching(v) {
  const lang = () => v.look("document.documentElement.lang");
  check("a browser in English opens in English", await lang() === "en");
  await v.look(`WanderVisit.add("jade-duck")`);
  await v.look(`localStorage.setItem("wander-list-2-lang", "en")`);
  await v.click(".nav-lang"); await v.wait(200);
  check("the globe opens all four languages by name", await v.look(`[...document.querySelectorAll(".nav-lang-list a")].filter(a => a.getBoundingClientRect().height >= 44).map(a => a.textContent).join()`) === "English,中文,日本語,한국어");
  await v.click(`.nav-lang-list [data-set-lang="zh"]`); await v.wait(1200);
  check("中文 in the top bar turns the page Chinese and keeps your picks", await lang() === "zh-Hant" && await v.look("WanderVisit.list().length === 1"));
  check("the story panel follows the site", await v.look(`localStorage.getItem("wander-list-2-lang") === null`));
  await v.turnTo("discover.html", 1200);
  check("it's still Chinese on the other page", await lang() === "zh-Hant");
  for (const [code, name, visit] of [["ja", "毛公鼎", "見学プラン"], ["ko", "모공정", "내 관람"]]) {
    await v.click(".nav-lang"); await v.wait(200);
    await v.click(`.nav-lang-list [data-set-lang="${code}"]`); await v.wait(1400);
    check(`${code}: the page, its title and your plan are in it, picks kept`, await lang() === code && await v.look(`document.getElementById("nav-visit").textContent.includes(${JSON.stringify(visit)}) && !/[a-z]{4}/.test(document.title.replace("Wander List", "")) && WanderVisit.list().length === 1`), await v.look("document.title"));
    await v.look(`(() => { const q = document.getElementById("discover-q"); q.value = ${JSON.stringify(name)}; q.form.requestSubmit(); })()`); await v.wait(500);
    check(`${code}: a piece's own name finds it`, await v.look(`document.querySelector(".discover-wall .work-name").textContent`) === name);
    await v.look(`document.querySelector(".discover-wall .work-about").click()`); await v.wait(900);
    check(`${code}: its story opens in it, with English and Chinese beside`, await v.look(`document.querySelector(".sheet-story").lang === ${JSON.stringify(code)} && document.querySelectorAll(".sheet-lang-btn").length === 3`));
    await v.look(`document.getElementById("piece-sheet").close()`); await v.wait(900);
    check(`${code}: nothing on the page is missing its translation`, (await v.look(`WanderLang.missing.size`)) === 0, await v.look(`[...WanderLang.missing].join(" | ").slice(0, 200)`));
  }
  await v.click(".nav-lang"); await v.wait(200);
  await v.click(`.nav-lang-list [data-set-lang="en"]`); await v.wait(1200);
  check("EN turns it back", await lang() === "en" && await v.look(`document.title.includes("Wander List")`));
  await v.look("localStorage.clear()");
  await v.c.send("Emulation.setUserAgentOverride", { userAgent: await v.look("navigator.userAgent"), acceptLanguage: "zh-TW,zh,en" });
  await v.go("index.html");
  check("a browser in Chinese opens in Chinese", await lang() === "zh-Hant", await v.look("navigator.languages"));
}

(async () => {
  const { proc, base } = await serve();
  try {
    await page(base, "index.html", LAPTOP, async v => {
      // 2: before the opening plays, the gallery behind it can't be used
      await v.at(683, 686);
      check("nothing invisible can be clicked on the first screen", await v.look("WanderVisit.list().length === 0"));
      const tabs = [];
      for (let i = 0; i < 6; i++) { await v.key("Tab"); tabs.push(await v.look(`document.activeElement.closest("#gallery") ? "gallery" : document.activeElement.textContent.trim().slice(0, 20)`)); }
      check("nothing invisible can be tabbed to on the first screen", !tabs.includes("gallery"), tabs);

      // 1: a pick on the other page survives Back, and the next pick here
      await v.look(`WanderVisit.add("mao-gong-ding")`);
      await v.turnTo("discover.html", 1200);
      await v.look(`WanderVisit.add("pig-dragon")`);
      await v.look(`void setTimeout(() => history.back(), 10)`); await v.wait(1200);
      check("picks from the other page are there after Back", await v.look("WanderVisit.list().length === 2 && document.getElementById('nav-visit-count').textContent === '2'"));
      await v.look(`WanderVisit.add("jade-duck")`);
      check("the next pick doesn't save over them", await v.look(`JSON.parse(localStorage.getItem("wander-list:visit:v1")).length === 3`));
      // Back can also bring the page back frozen, without loading it again (Safari usually does)
      await v.look(`localStorage.setItem("wander-list:visit:v1", '["mao-gong-ding","pig-dragon"]'); dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }))`);
      check("a page brought back frozen reads the list again", await v.look("WanderVisit.list().length === 2"));
      await v.look(`WanderVisit.add("jade-duck")`);
      // and another tab's picks arrive
      await v.look(`(() => { const f = document.createElement("iframe"); f.src = "discover.html"; f.id = "tab2"; document.body.append(f); })()`); await v.wait(1500);
      await v.look(`document.getElementById("tab2").contentWindow.WanderVisit.add("bi-xie")`); await v.wait(300);
      check("picks made in another tab show up", await v.look("WanderVisit.list().length === 4"));
      await v.look(`document.getElementById("tab2").remove()`);
    });

    await page(base, "index.html", LAPTOP, async v => {
      // 6: the ring can be paused and turned without a mouse, and keeps quiet by itself
      await v.look(`scrollTo({ top: innerHeight * 0.5, behavior: "instant" })`); await v.wait(OPENING_MS);
      await v.look(`window.said = []; new MutationObserver(() => said.push(document.querySelector(".ring-controls [role=status]").textContent)).observe(document.querySelector(".ring-controls [role=status]"), { childList: true })`);
      const first = await v.look("WanderRing.front"); await v.wait(8000);
      check("the ring turns by itself and says nothing", await v.look(`WanderRing.front !== ${JSON.stringify(first)} && said.length === 0`), await v.look("said"));
      await v.look(`document.querySelector(".ring-btn:nth-child(2)").focus()`); await v.key("Enter"); await v.wait(1500);
      const held = await v.look("WanderRing.front"); await v.wait(7000);
      check("pause holds it", held === await v.look("WanderRing.front"));
      await v.key("ArrowRight"); await v.wait(1800);
      const next = await v.look("({ front: WanderRing.front, said })");
      check("→ turns it one piece and says the name once", next.front !== held && next.said.length === 1, next);
      const order = await v.look("PIECES.map(p => p.id)");
      check("→ goes to the next one along", order.indexOf(next.front) === (order.indexOf(held) + 1) % order.length, [held, next.front]);
      await v.key("ArrowLeft"); await v.wait(1800);
      check("← goes back", held === await v.look("WanderRing.front"));
      await v.look(`document.querySelector(".ring-btn:nth-child(2)").click()`); await v.wait(8000);
      check("play sets it turning again", held !== await v.look("WanderRing.front"));
    });

    // the turn between the pages: it plays, the tray doesn't slide up again, and changing your mind fast never breaks it
    await page(base, "index.html", LAPTOP, async v => {
      await v.look(`WanderVisit.add("jade-duck")`);
      await v.c.send("Page.addScriptToEvaluateOnNewDocument", { source: `addEventListener("pagereveal", e => { window.turned = Boolean(e.viewTransition); window.trayAt = document.getElementById("visit-tray").getBoundingClientRect().bottom - innerHeight; })` });
      await v.turnTo("discover.html", 1200);
      check("the pages turn with a transition", await v.look("window.turned === true"));
      check("the tray is already in place when the next page appears", await v.look("Math.abs(window.trayAt) < 1"), await v.look("window.trayAt"));
      const IMPATIENT_MS = [130, 400, 190, 600, 130, 290, 440, 190];
      for (const [i, wait] of IMPATIENT_MS.entries()) {
        await v.c.send("Page.navigate", { url: `${base}${i % 2 ? "discover" : "index"}.html` });
        await v.wait(wait);
      }
      await v.wait(1500);
      check("pages changed in a hurry still end up right", await v.look(`location.pathname === "/discover.html" && document.querySelectorAll(".hall").length === 4`));
    });

    await page(base, "index.html", LAPTOP, async v => {
      await v.look(`document.querySelector(".ring-controls").scrollIntoView({ block: "center" })`); await v.wait(400);
      const before = await v.look("WanderRing.front");
      await v.look(`document.querySelector(".ring-btn:nth-child(3)").click()`); await v.wait(600);
      check("with reduced motion the buttons still reach the other pieces", before !== await v.look("WanderRing.front"));
    }, [{ name: "prefers-reduced-motion", value: "reduce" }]);

    await page(base, "discover.html", PHONE, async v => {
      // 4: a typed search brings its results onto the screen
      await v.look(`document.getElementById("discover-q").focus()`); await cdp.typeText(v.c, "dragons"); await v.key("Enter"); await v.wait(1500);
      const y = await v.look(`document.getElementById("discover-status").getBoundingClientRect().top`);
      check("a typed search on a phone shows its results", y >= 56 && y < 844 * 0.6, y);
      check("and puts the keyboard away", await v.look(`document.activeElement.id !== "discover-q"`));
      // 12: an open gallery shows its controls, above where the tray comes up
      await v.look(`document.querySelector('[data-gallery="jade"]').click()`); await v.wait(1600);
      const box = await v.look(`[".spot-nav", ".pick-all", ".spot .want"].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.top, r.bottom]; })`);
      check("a phone shows the row, “Add all” and “Want to see” together", box.every(([a, b]) => a >= 56 && b <= 844 - 72), box);
      check("the page never gets wider than the phone", await v.look("innerWidth") === 390);
    });

    // 2026-12-20: what the five reviewers found
    for (const n of [5, 6, 8, 25]) for (const width of [360, 390, 412, 430, 479]) {
      await page(base, "discover.html", { width, height: 844, mobile: true, deviceScaleFactor: 2 }, async v => {
        await v.look(`(() => { WanderVisit.set(COLLECTION.slice(0, ${n}).map(p => p.id)); WanderVisit.toggleSeen(COLLECTION[0].id); })()`); await v.wait(300);
        const t = await v.look(`(() => { const r = document.querySelector(".tray-text").getBoundingClientRect(); return { w: r.width, h: r.height, tray: document.querySelector(".tray-inner").offsetHeight }; })()`);
        check(`${width}px with ${n} picks: the tray's words fit`, t.w > 80 && t.h <= t.tray, t);
      });
    }
    await page(base, "discover.html", PHONE, async v => {
      await v.look(`document.querySelector('[data-gallery="jade"]').click()`); await v.wait(1500);
      check("an open gallery's name is in sight, whole", await v.look(`document.querySelector(".must-title").getBoundingClientRect().top >= document.getElementById("topnav").offsetHeight`));
      await v.look(`(() => { document.querySelectorAll(".spot-thumb")[2].click(); const i = document.getElementById("discover-q"); i.value = "dragons"; i.form.requestSubmit(); })()`); await v.wait(900);
      await v.look(`setTimeout(() => document.querySelector("[data-set-lang=zh]").click(), 0)`); await v.wait(2500);
      const kept = await v.look(`({ lang: document.documentElement.lang, hall: (document.querySelector(".hall.open") || { dataset: {} }).dataset.gallery, at: [...document.querySelectorAll(".spot-thumb")].findIndex(b => b.getAttribute("aria-current") === "true"), works: document.querySelectorAll("#discover-wall .work").length })`);
      check("changing language keeps the open gallery, the piece and the search", kept.lang === "zh-Hant" && kept.hall === "jade" && kept.at === 2 && kept.works > 0, kept);
    });
    // 2026-12-21: the top bar's links scrolled the heading under the bar
    for (const lang of ["en", "zh"]) for (const size of [LAPTOP, PHONE, { width: 1000, height: 600, touch: false }]) {
      await page(base, `discover.html?lang=${lang}`, size, async v => {
        for (const [link, target] of [['[href="#discover"]', ".discover-kicker"], ["#nav-search", ".discover-or"]]) {
          await v.look(`document.querySelector('#topnav ${link}').click()`); await v.wait(1300);
          const at = await v.look(`({ top: document.querySelector("${target}").getBoundingClientRect().top, bar: document.getElementById("topnav").getBoundingClientRect().bottom })`);
          check(`${lang} ${size.width}px: ${link} lands clear of the bar`, at.top >= at.bar && at.top < at.bar + 140, at);
        }
      });
    }
    await page(base, "discover.html#piece=%E0%A4%A", LAPTOP, async v => {
      check("a mangled piece link just opens the page", await v.look(`!document.getElementById("piece-sheet").open`));
    });
    await page(base, "discover.html", { width: 844, height: 390, mobile: true, deviceScaleFactor: 2 }, async v => {
      await v.look(`WanderPiece.open("mao-gong-ding")`); await v.wait(600);
      check("a phone held sideways can reach the photo's credit", await v.look(`(() => { const d = document.getElementById("piece-sheet"), c = d.querySelector(".sheet-credit"); c.scrollIntoView({ block: "center" }); const r = c.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()`));
    });
    await page(base, "index.html", LAPTOP, async v => {
      await v.look(`scrollTo({ top: innerHeight * 0.5, behavior: "instant" })`); await v.wait(OPENING_MS);
      check("one main heading after the scroll has gone", await v.look(`[...document.querySelectorAll("h1")].filter(h => h.checkVisibility({ visibilityProperty: true })).length === 1`));
      await v.look(`(() => { const b = document.querySelector(".ring-about"); b.focus(); b.click(); })()`); await v.wait(7000);
      await v.key("Escape"); await v.wait(900);
      check("closing About on the ring gives focus back to its button", await v.look(`document.activeElement.matches(".ring-about")`), await v.look("document.activeElement.outerHTML.slice(0, 90)"));
    });

    await page(base, "discover.html", LAPTOP, async v => {
      // 5: focus stays with you
      await v.look(`document.querySelector('[data-gallery="jade"]').click()`); await v.wait(1200);
      await v.look(`document.querySelector(".spot .want").focus()`); await v.key("ArrowRight"); await v.wait(800);
      check("→ in the spotlight keeps focus on “Want to see”", await v.look(`document.activeElement.matches(".spot-piece:not(.leave) .want") && document.activeElement.dataset.wantId === "jade-cong"`));
      // 18: a mouse drag is for selecting text
      await v.look(`(() => { const s = document.querySelector(".spot"); const e = (t, x, p) => s.dispatchEvent(new PointerEvent(t, { clientX: x, pointerType: p, bubbles: true })); e("pointerdown", 300, "mouse"); e("pointerup", 100, "mouse"); })()`);
      check("a mouse drag doesn't change the piece", await v.look(`document.querySelector(".spot-piece:not(.leave) .want").dataset.wantId === "jade-cong"`));
      await v.look(`document.getElementById("discover-q").focus()`); await cdp.typeText(v.c, "dragn"); await v.key("Enter"); await v.wait(300);
      await v.look(`(() => { const b = document.querySelector(".discover-none button"); b.focus(); b.click(); })()`); await v.wait(300);
      check("“Did you mean” puts focus on the new results", await v.look(`document.activeElement.id === "discover-status"`));
      await v.look(`WanderVisit.set(["mao-gong-ding", "pig-dragon"]); document.getElementById("nav-visit").click()`); await v.wait(300);
      await v.look(`(() => { const b = document.querySelector(".stop-open"); b.focus(); b.click(); })()`); await v.wait(400);
      await v.look(`document.querySelector(".sheet .want").click()`); await v.key("Escape"); await v.wait(900);
      check("closing About after taking the piece out leaves focus in My visit", await v.look(`document.getElementById("visit-route").open && document.getElementById("visit-route").contains(document.activeElement)`), await v.look("document.activeElement.outerHTML.slice(0, 90)"));
      await v.key("Escape"); await v.wait(400);

      // 7 and 16: a share link opened in the same tab, and putting your own back
      await v.look(`WanderVisit.set(["mao-gong-ding", "pig-dragon", "jade-duck"]); WanderVisit.toggleSeen("mao-gong-ding"); WanderVisit.toggleSeen("jade-duck")`);
      await v.look(`location.hash = "#visit=bi-xie,mao-gong-ding"`); await v.wait(500);
      check("a share link works on a page that's already open", await v.look(`document.getElementById("visit-route").open && WanderVisit.list().length === 2`));
      await v.look(`document.querySelector(".route-notice button").click()`); await v.wait(200);
      check("“Put back” brings the ticks back too", await v.look(`WanderVisit.list().length === 3 && WanderVisit.seen().length === 2`), await v.look("WanderVisit.seen()"));
      await v.key("Escape"); await v.wait(300);

      // 14: the spoken name starts with the words on the button
      const odd = await v.look(`[...document.querySelectorAll("button[aria-label], a[aria-label]")].filter(b => b.offsetWidth).map(b => [(n => { n.querySelectorAll('[role=img], [data-l=zh]').forEach(x => x.remove()); return n.textContent; })(b.cloneNode(true)).replace(/[^\\p{L}\\p{N} ]+/gu, " ").replace(/\\s+/g, " ").trim().toLowerCase(), b.getAttribute("aria-label").replace(/[^\\p{L}\\p{N} ]+/gu, " ").replace(/\\s+/g, " ").toLowerCase()]).filter(([seen, said]) => !said.replace(/ /g, "").includes(seen.replace(/ /g, "")))`);
      check("every button's spoken name has its visible words", !odd.length, odd);
    });

    for (const device of [PHONE, SMALL]) await page(base, "index.html", device, languageDropdown);
    for (const device of [LAPTOP, PHONE, SMALL]) await page(base, "index.html?lang=zh", device, v => inChinese(v, `${device.width}px`));
    await page(base, "index.html", LAPTOP, switching);
    for (const device of [LAPTOP, PHONE]) await page(base, "discover.html", device, v => movements(v, `${device.width}px`));
    for (const device of [LAPTOP, PHONE]) await page(base, "index.html", device, v => comingUp(v, `${device.width}px`));
    for (const device of [LAPTOP, PHONE]) await page(base, "index.html", device, v => scrollAnswers(v, `${device.width}px`));
    for (const device of [LAPTOP, PHONE]) await page(base, "index.html", device, v => ringButtons(v, `${device.width}px`));
    await page(base, "index.html", PHONE, tapThenTurn);
    await page(base, "index.html", PHONE, swipeInPanel);
    await page(base, "index.html", LAPTOP, keyboardToRing);
    await page(base, "index.html", PHONE, keyboardToRing, [{ name: "prefers-reduced-motion", value: "reduce" }]);
    for (const device of [LAPTOP, PHONE]) await page(base, "discover.html", device, v => closerLook(v, `${device.width}px`));
    await page(base, "index.html", PHONE, olderPhone);
    await page(base, "index.html", LAPTOP, pageTurn);
    await page(base, "index.html", LAPTOP, visualGuide);
    await page(base, "discover.html", LAPTOP, keptStill, [{ name: "prefers-reduced-motion", value: "reduce" }]);
  } finally { proc.kill(); }
  console.log(failed ? `\n${failed} failed` : "\nAll fixed");
  process.exitCode = failed ? 1 : 0;
})();
