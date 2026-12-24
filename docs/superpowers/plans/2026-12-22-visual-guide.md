# Visual guide Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pixel Palace runs at `guide/` inside Wander List, using the planner's text, visit list and language.

**Architecture:** The game is copied whole (with its own tests and tools) into `guide/`. A new `guide/js/planner-link.js` loads after the piece files and before `tour-data.js`. It swaps in the planner's checked text from `../js/collection.js` and `../js/stories.js`, and gives the game the planner's visit list and language. The game boots straight into the lobby, or in front of `?piece=<id>`.

**Tech Stack:** Plain HTML/CSS/JS, Node unit tests, headless Chrome over CDP.

**Spec:** docs/superpowers/specs/2026-12-22-visual-guide-design.md

## Global Constraints

- Visit key `wander-list:visit:v1` (a JSON array of ids, in the order added). Language key `wander-list:lang:v1` (`"en"` or `"zh"`).
- Tab: "Visual guide" / "走進展廳". Piece-sheet button: "See it in the gallery" / "在展廳裡看". Game's way back: "Back to Wander List" / "回到 Wander List".
- Every new visible string has both languages.
- The "not affiliated" line and the CC BY credit stay in the game's About.
- Wander List's own pages load nothing from `guide/`.

## Review Focus

- `?piece=` with an unknown id: the game opens in the lobby and doesn't crash (test in Task 2).
- A visit saved by the planner that holds ids the game doesn't know: they're kept, not erased, when the game saves (test in Task 2).
- Blocked localStorage: the game still plays (covered by the existing corrupt-save playthrough).
- Chinese: the game opens in Chinese when the planner is in Chinese (test in Task 2).
- Text drift: every one of the 68 pieces shows the planner's name, date and intro (test in Task 2).

---

### Task 1: Copy the game into guide/

- [ ] Copy everything except `.git`, `dist/`, `PUBLISHING.md`, `sw.js`, `manifest.webmanifest`, `tools/build-sw.js` and `tools/package.js`.
- [ ] Remove the service-worker registration, the manifest link, the install menu item and the build-sw step in `guide/tests/run.js`. Drop any test that checks those (offline mode, install).
- [ ] Run `node guide/tests/run.js`. Expected: unit and play pass, except tests tied to the title screen (fixed in Task 2).

### Task 2: planner-link.js and booting into the game

**Produces:** `PlannerLink.text(id) -> {name,nameZh,date,dateZh,intro,more,look,zh:{intro,more,look}} | null`, `PlannerLink.readVisit() -> string[]`, `PlannerLink.writeVisit(ids: string[])`, `PlannerLink.lang() -> "en"|"zh"|null`, `PlannerLink.pieceParam() -> string|null`.

- [ ] Unit tests in `guide/tests/unit.js`: every piece's game text equals the planner's (68); `writeVisit` keeps unknown ids; an unknown `?piece` gives null.
- [ ] Implement planner-link.js. Rebuild `PieceData[x].PIECES` as new objects with the planner's fields (keep the game's own `look` only where the planner has none).
- [ ] game.js: `G.plan` comes from `readVisit()`, and `togglePlan` writes through `writeVisit`. Language from `PlannerLink.lang()`. The boot skips the title: continue, or new visit, or stand in front of `?piece`. "Back to title" and "Leave" go to `../index.html`.
- [ ] Playthrough checks: boots into play; `?piece=mao-gong-ding` stands facing that case; a star shows in the planner's visit key; `wander-list:lang:v1 = zh` opens in Chinese.

### Task 3: Wander List side

- [ ] `index.html`, `discover.html`: a "Visual guide" link to `guide/` in `.topnav-links`.
- [ ] `js/piece-sheet.js`: a "See it in the gallery" link to `guide/?piece=<id>`.
- [ ] Regressions: the link exists in both languages, and the main pages request nothing under `/guide/`.
- [ ] Run the unit tests, regressions and visitors, plus `node guide/tests/run.js`. Then commit.
