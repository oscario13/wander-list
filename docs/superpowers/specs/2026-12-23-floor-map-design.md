# Visual guide as the museum's real floor map

Replaces the Pixel Palace version of the Visual guide (2026-12-22 spec), which
was never committed.

## Why

Oscar: the pixel look doesn't match the planner, and the game's simplified
halls could confuse visitors about where things really are. He wants the
Visual guide to use the real floor plan, and tapping a room should open its
page.

## What it is

- `guide.html`, a planner page (same top bar, dark + gold, page fade, en/中文).
  The top-bar tab keeps its name: Visual guide / 走進展廳.
- Tabs for 3F / 2F / 1F. Each floor is drawn as SVG from the room grid traced
  off the museum's Exhibition Floor Plan images (npm.gov.tw, Exhibition Hall
  I, checked 23 December 2026): every room is where it really is.
- Gold rooms: the four permanent exhibitions covered by this guide, per the
  museum's floor plan pages: bronzes 305, 307; jades 306, 308; clay 201, 205,
  207; A Garland of Treasures 106. Tapping one opens that gallery's
  must-sees on discover.html (`discover.html?gallery=<id>`).
- Grey rooms: other exhibitions, not in this guide. They change (several end
  27 Dec 2026), so they aren't named; a link goes to the museum's floor plan
  for what's on now.
- `guide.html?piece=<id>` opens that piece's floor with its room marked
  ("Ding of Duke Mao is in Room 305"). The piece sheet's link becomes
  "Show on the map" / "在地圖上看".
- Rooms only: pieces are never placed at a spot inside a room, because the
  museum doesn't publish case positions. One line says so.
- Disclaimer and the floor-plan credit on the page.

## Also

- Planner fix: galleries.js listed jades as 306 and clay as 201 · 205; the
  museum lists 306, 308 and 201, 205, 207.
- `guide/` (the copied game) is removed; ~/Downloads/npm-pixel-palace stays as
  its own project.

## Approaches considered

1. Pixel game + mini map (built, then rejected: style mismatch, inaccuracy).
2. Floor map with room panels of photos (proposed).
3. Floor map whose rooms link to the existing gallery pages (Oscar's pick:
   simpler, reuses the must-sees page).
