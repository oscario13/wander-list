# Wander List (version 2) · 漫遊清單

A fresh start on a National Palace Museum visit planner: discover pieces,
pick the ones you want to see, and walk them in order. Built from scratch;
the earlier version is in `~/Downloads/wander-list`.

**An independent student project. Not affiliated with or endorsed by the
National Palace Museum.**

## What's here

1. **The opening**: the introduction on a hanging scroll (a handscroll on
   wide screens). As you scroll it rolls up and lifts away, and a ring of
   twelve of the museum's best-known pieces comes into focus behind it and
   slowly turns. Drag it, or click the piece in front to open it.
2. **Discover**: the four permanent galleries, five must-sees in each, one
   at a time in a spotlight, then everything else in the gallery hung room
   by room. Below that, a bilingual search ("jade", "dragons", "玉").
3. **About this piece**: every one of the 68 pieces has a short story, its
   background and "Look for" (what to notice when you're standing in front
   of it), in English or 中文, with a link to the museum's own page about it
   (js/stories.js, js/piece-sheet.js). Six pieces have no openly licensed
   photo yet; they show their Chinese name in an empty frame (js/photo.js).
4. **My visit**: "Want to see" collects pieces in a tray; the route view
   sorts them by floor and room with a rough time estimate, and can be
   shared as a link. Tap a stop to read about it.

Plain HTML, CSS and JavaScript, no libraries. The 3D is CSS 3D transforms:
there are no 3D models of these pieces, so the museum's own photographs
hang in the ring. Reduced motion is respected (the ring holds still until
dragged).

## Running it

```bash
python3 -m http.server 8820
```

Then open http://localhost:8820.

## Credits

Photos: National Palace Museum, Taipei, Open Data
(digitalarchive.npm.gov.tw/opendata), CC BY 4.0 @ www.npm.gov.tw.
The stories are retold in plain words from the museum's own descriptions
(its Selections pages, which are All Rights Reserved), and each links to
the original. Ask the museum before publishing widely: see
docs/museum-feedback.md.

## Checking it

- `for t in tests/*.test.js; do node $t; done`: the unit tests.
- `node tests/users/run.js`: eight scripted test visitors (phone first-timer, two-hour planner, keyboard-only, reduced motion, a kid searching, a friend opening a share link, a visitor reading about a piece in the gallery, a ring watcher) drive the real page in headless Chrome and write what worked and what was awkward to `tests/users/report.md`, with screenshots in `tests/users/shots/`. It exits 1 if anyone gets stuck. Needs Google Chrome and python3. `node tests/users/run.js mei ana` runs just those two.
