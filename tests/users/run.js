/*
  node tests/users/run.js           every pretend visitor
  node tests/users/run.js mei ana   just these

  Serves the site locally, sends each pretend visitor (tests/users/visitors.js)
  through it in a fresh headless Chrome, then writes what they said to
  tests/users/report.md, with screenshots in tests/users/shots/.

  Exits 1 if any visitor got stuck, so it can gate a change. "Awkward"
  notes are feedback, not failures.
*/
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const cdp = require("./cdp.js");
const { makeVisitor, Stuck } = require("./visitor.js");
const { VISITORS } = require("./visitors.js");
const COLLECTION = require("../../js/collection.js");

const ROOT = path.resolve(__dirname, "../..");
const SHOTS = path.join(__dirname, "shots");
const REPORT = path.join(__dirname, "report.md");
const SERVER_WAIT_MS = 5000;
const START_GAP_MS = 2000;
const AT_ONCE = 3;   // each has their own Chrome; more than this and a busy machine starts to miss its timings

function serve() {
  return new Promise((resolve, reject) => {
    const proc = spawn("python3", ["-u", "-m", "http.server", "0", "--bind", "127.0.0.1"], { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] });   // its log of every request goes nowhere: left unread, it fills up and the server stops
    const timer = setTimeout(() => reject(new Error("the local server didn't start")), SERVER_WAIT_MS);
    proc.stdout.on("data", d => {
      const m = String(d).match(/port (\d+)/);
      if (m) { clearTimeout(timer); resolve({ proc, port: Number(m[1]) }); }
    });
    proc.on("error", reject);
  });
}

// a share link with three real pieces and some junk that must be ignored
function sharedHash() {
  const ids = COLLECTION.slice(0, 3).map(p => p.id);
  return `#visit=${[...ids, "not-a-piece", "..%2Fetc"].join(",")}`;
}

// checks that apply to everyone, after their own goal
async function sweep(v, all) {
  // the museum's image server turns automated browsers away: not the site's doing (js/photo.js)
  const errors = all.filter(e => !e.includes("https://iiifod.npm.gov.tw/"));
  if (errors.length) v.meh(`The page reported ${errors.length} error(s): ${errors.slice(0, 3).join(" | ")}`);
  const wide = await v.look(`document.documentElement.scrollWidth - innerWidth`);
  if (wide > 1) v.meh(`The page is ${wide}px wider than my screen, so it slides sideways.`);
  const broken = await v.look(`[...document.images].filter(i => i.complete && i.currentSrc && !i.naturalWidth).map(i => i.getAttribute("src"))`);
  if (broken.length) v.meh(`${broken.length} picture(s) didn't load: ${broken.slice(0, 3).join(", ")}`);
}

async function visit(person, port) {
  const client = await cdp.launch();
  const errors = [];
  const v = makeVisitor(client, person.device, SHOTS, person.id);
  try {
    await client.send("Page.enable");
    await client.send("Runtime.enable");
    await client.send("Log.enable");
    cdp.collectErrors(client, errors);
    await cdp.setup(client, { width: person.device.width, height: person.device.height, touch: person.device.touch, media: person.device.media || [] });
    await client.send("Browser.grantPermissions", { permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"], origin: `http://127.0.0.1:${port}` }).catch(() => {});
    const hash = person.hash ? sharedHash() : "";
    await cdp.load(client, `http://127.0.0.1:${port}/index.html${hash}`, null, { settle: false });
    await v.wait(600);
    await person.run(v);
    await sweep(v, errors);
  } catch (e) {
    if (!(e instanceof Stuck)) v.notes.push({ kind: "stuck", text: `The checker itself broke: ${e.message.split("\n")[0]}` });
    await v.shot("stuck").catch(() => {});
  } finally {
    await client.close();
  }
  return { person, notes: v.notes, shots: v.shots };
}

const MARK = { good: "✅", meh: "⚠️", stuck: "❌" };

function report(results) {
  const when = new Date().toISOString().slice(0, 16).replace("T", " ");
  const lines = [
    "# What the test visitors said",
    "",
    `Run ${when}. These are scripted visitors in headless Chrome, not real people: they catch what can be checked`,
    "(a button you can't reach, a step that takes too long, a search that comes back empty), not taste.",
    "",
    "| Visitor | Device | Got there? | Awkward bits |",
    "|---|---|---|---|"
  ];
  for (const r of results) {
    const stuck = r.notes.some(n => n.kind === "stuck");
    const meh = r.notes.filter(n => n.kind === "meh").length;
    lines.push(`| ${r.person.name} | ${r.person.device.label}${r.person.device.media ? ", less motion" : ""} | ${stuck ? "❌ stuck" : "✅ yes"} | ${meh} |`);
  }
  for (const r of results) {
    lines.push("", `## ${r.person.name}: ${r.person.goal}`, "", `*${r.person.who}*`, "");
    r.notes.forEach(n => lines.push(`- ${MARK[n.kind]} ${n.text}`));
    if (r.shots.length) lines.push("", r.shots.map(s => `[${path.basename(s, ".png")}](shots/${path.basename(s)})`).join(" · "));
  }
  return lines.join("\n") + "\n";
}

async function main() {
  const only = process.argv.slice(2);
  const people = only.length ? VISITORS.filter(p => only.includes(p.id)) : VISITORS;
  if (!people.length) throw new Error(`no visitor called ${only.join(", ")}; try: ${VISITORS.map(p => p.id).join(" ")}`);
  fs.rmSync(SHOTS, { recursive: true, force: true });
  fs.mkdirSync(SHOTS, { recursive: true });
  const { proc, port } = await serve();
  const results = new Array(people.length);   // in their usual order, whoever finishes first
  const waiting = people.map((person, i) => ({ person, i }));
  const next = async () => {
    for (let turn = waiting.shift(); turn; turn = waiting.shift()) {
      const { person, i } = turn;
      const r = await visit(person, port);
      results[i] = r;
      const stuck = r.notes.find(n => n.kind === "stuck");
      const meh = r.notes.filter(n => n.kind === "meh").length;
      console.log(`${stuck ? "❌" : "✅"} ${person.name.padEnd(5)} ${stuck ? "stuck: " + stuck.text : `got there${meh ? `, ${meh} awkward` : ""}`}`);
    }
  };
  try {
    // not all in the same instant: several Chromes starting together can leave one another waiting
    await Promise.all(Array.from({ length: AT_ONCE }, (_, i) => cdp.sleep(i * START_GAP_MS).then(next)));
  } finally {
    proc.kill();
  }
  fs.writeFileSync(REPORT, report(results));
  console.log(`\nFull feedback: ${path.relative(process.cwd(), REPORT)}`);
  if (results.some(r => r.notes.some(n => n.kind === "stuck"))) process.exitCode = 1;
}

main().catch(e => { console.error(e.message); process.exitCode = 1; });
