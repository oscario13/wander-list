# Wander List (version 2) · 漫遊清單

A fresh start on a National Palace Museum visit planner: discover pieces,
pick the ones you want to see, and walk them in order. Built from scratch;
the earlier version is in `~/Downloads/wander-list`.

**An independent student project. Not affiliated with or endorsed by the
National Palace Museum.**

## What's here

Two pages: the front page (`index.html`) introduces it and says what it's
for; the must-sees and the search are on `discover.html`. My visit works
on both, and keeps the same picks. The Visual guide (`guide.html`) is a
third: the museum's real floor plan, with the four exhibitions marked.

1. **The opening**: the introduction on a hanging scroll (a handscroll on
   wide screens). One small scroll and it plays by itself: the scroll rolls
   up and lifts away, and a ring of twelve well-known
   pieces comes into focus behind it and slowly turns. Scroll on and you
   walk round the ring, about a piece a notch, then it opens and fades into the
   page below. Scroll back to the top and it plays backwards. Drag the ring, use the ← ❚❚ → buttons under it, or click the piece in front
   to read its story; it holds still while your pointer or focus is on its
   buttons.
2. **What it's for**: below the ring, the purpose in a few lines and how it
   works in three steps (look, pick, walk), then the way on to the
   must-sees (css/about.css).
3. **Must-sees and search** (`discover.html`): four of the museum's permanent galleries, five
   must-sees in each, one at a time in a spotlight, then everything else in the gallery hung room
   by room. Below that, a bilingual search ("jade", "dragons", "玉", or a room: "305"): the
   first 12 results, then "Show all".
4. **About this piece**: every one of the 68 pieces has a short story, its
   background and "Look for" (what to notice when you're standing in front
   of it), in English or 中文, with a link to the museum's own page about it
   (js/stories.js, js/piece-sheet.js). It also shows how big the piece is,
   drawn to scale beside a phone, and links to the museum's own
   high-resolution photos of it and to what's on at the museum now
   (js/details.js). Seven photos load straight from the museum's Open Data
   image server; if one can't load, the piece's Chinese name stands in for
   it (js/photo.js).
5. **My visit**: "Want to see" collects pieces in a tray; the route view
   sorts them by floor and room with a rough time estimate, and can be
   shared as a link. Tap a stop to read about it. In the galleries, tap a
   stop's number once you've seen it: the route keeps your place (how many
   seen, about how long is left, what's next, rooms finished on the map).
   The map beside the list is the museum's real floor plan, the same one
   as the Visual guide, a floor at a time: each stop's number sits in its
   room (the room, not where in it the piece stands), with the stairs,
   lifts and escalator marked for changing floors (js/route-map.js). Tap a
   number to jump to that stop. Ticks stay on your device and never go
   into a share link.
   It prints too, or saves as a PDF, with what to look for at each stop
   (css/print.css).
6. **Visual guide** (`guide.html`, the 走進展廳 tab): the museum's real floor
   plan, one floor at a time. The rooms were traced from the museum's
   Exhibition Floor Plan for Exhibition Hall I (npm.gov.tw, checked 23
   December 2026) into js/floorplan.js, so every room is where it really is.
   The four permanent exhibitions' rooms are gold (bronzes 305, 307; jades
   306, 308; clay 201, 205, 207; A Garland of Treasures 106), and tapping one
   opens that gallery's must-sees (`discover.html?gallery=<id>`). Every other
   room is grey: other exhibitions change (several close on 27 December
   2026), so the page links to the museum's floor plan for what's on instead
   of naming them. Each piece's "Show on the map" opens
   `guide.html?piece=<id>`, with its room marked. The map shows rooms only,
   never a spot inside one, because the museum doesn't publish where its
   cases stand. Outside the rooms it marks what the museum's
   plan marks, at the same spots: the Entrance Hall, the information desk,
   stairs, lifts (with the floors each reaches), escalator, toilets, the 2F
   gift shops and the 1F café. Tap an icon to read what it is; a legend
   lists each floor's. On phones the tab is a small gallery icon, in Search's
   place (the must-sees page has the search).

**English, 中文, 日本語 and 한국어.** The whole site is in all four. The globe
in the top bar changes it and remembers; a browser set to one of them opens
in it by itself; and `?lang=zh` (or `en`, `ja`, `ko`) on the address opens
it in that language for someone else. English and Chinese are written side
by side: in pairs in the pages (`data-l="en"` / `data-l="zh"`) and through
`WanderLang.t(english, chinese)` in the scripts (js/lang.js). Japanese and
Korean are looked up by the English in js/i18n/ja.js and ko.js, so when an
English sentence changes, its two translations need changing too:
`node tests/i18n.test.js` says which are missing. They were translated with
AI and haven't been checked by a native speaker yet. The type for each is in
css/zh.css and css/ja-ko.css.

**Rooms, dates and sizes** were last checked against the museum's pages on
19 December 2026. Check them again before sharing widely, and change the date in the small
print of both pages. One piece, the blue-and-white flask, had no room on
the museum's page that day (`roomUnlisted` in js/collection.js) and says so.

Plain HTML, CSS and JavaScript, no libraries. The 3D is CSS 3D transforms:
there are no 3D models of these pieces, so the museum's own photographs
hang in the ring. With reduced motion the opening is a plain fade instead
of rolling and zooming, and the ring still turns slowly, with its pause button.
Every large photo opens a closer look, full screen: tap, pinch or + to zoom
in, with what to look for beside it (js/zoom.js, css/zoom.css).

Older phones (iOS before 15.4) get js/compat.js and css/compat.css.

Going between the two pages is a quick fade (css/page-turn.css,
js/page-turn.js). It's the browser's own page transition; older browsers
just change page.

The small movements are in js/glide.js and css/glide.css: a picked piece
flies into the tray, the picture you tapped grows into the "About" panel,
panels fade out when closed, the route slides and its bar fills when you
tick or remove a stop, and the front page comes up as you reach it.
Nothing waits for a movement to finish, and with reduced motion none of these run.

## Running it

```bash
python3 -m http.server 8820
```

Then open http://localhost:8820.

## Credits

Photos: National Palace Museum, Taipei, Open Data
(digitalarchive.npm.gov.tw/opendata), CC BY 4.0 @ www.npm.gov.tw.
The stories are written for this site from the facts on the museum's own
pages (its Selections pages, whose text is All Rights Reserved and isn't
copied here), and each links to its source. Ask the museum before publishing widely: see
docs/museum-feedback.md.

## Checking it

- `for t in tests/*.test.js; do node $t; done`: the unit tests.
- `node tests/users/regressions.js`: does again, in headless Chrome, each bug a review found on 2026-12-13, so it stays fixed. It also walks the whole site in Chinese at three sizes and fails if any English is left.
- `node tests/users/run.js`: twelve scripted test visitors (phone first-timer, two-hour planner, keyboard-only, reduced motion, a kid searching, a friend opening a share link, a visitor reading about a piece in the gallery, a ring watcher, a fast clicker, someone ticking pieces off in the galleries, and someone scrolling back up to the opening on a laptop and on a phone) drive the real page in headless Chrome and write what worked and what was awkward to `tests/users/report.md`, with screenshots in `tests/users/shots/`. It exits 1 if anyone gets stuck. Needs Google Chrome and python3. `node tests/users/run.js mei ana` runs just those two.
