# Visual guide: Pixel Palace inside Wander List

Date: 2026-12-22. Status: waiting for Oscar's approval.

## Why

Oscar wants to present Wander List to the National Palace Museum. Pixel Palace
(his walkable pixel version of the four permanent exhibitions) shows the same
68 pieces in a way you can *see* where they are. Putting it inside Wander List
as a "Visual guide" makes one stronger project instead of two separate ones.

## Goals

- A new tab, **Visual guide / 走進展廳**, in the top bar of both pages. It
  opens the game as part of the same site.
- One set of facts. The game shows Wander List's checked text (names, dates,
  rooms, the stories), so the two never disagree.
- One visit. Starring a piece in the game adds it to "My visit", and pieces
  already in your visit are marked in the game.
- A clear way back to the planner from inside the game.

## Non-goals

- No new game features (new rooms, quizzes, levels) in this round.
- No change to the game's cozy pixel look (approved 2026-10-31).
- No publishing. The repo stays private; hosting is still Oscar's call.

## Anti-goals (would count as failure even if it works)

- Wander List's opening screen and motion get slower or heavier because of the
  game. The game loads only when you open its tab.
- The game looks like an official museum product. The "independent student
  project, not affiliated" line and the Open Data CC BY credit stay visible.
- Text that differs between the planner and the game.

## Approaches

1. **Inside Wander List (picked by Oscar).** Copy the game into
   `guide/` in this repo. One site, one link, shared visit list. Cost: a
   heavier repo (about 45 MB of photos and sprites).
2. **Separate site, linked.** Simpler to keep, but two places to host, no
   shared visit, feels like two projects.

## How it fits (my calls, open to correction)

- **Which version:** the newest Pixel Palace, including the uncommitted cozy
  pixel look on its `polish` branch. Only what the game needs to run comes over
  (no `dist/` package, no PUBLISHING.md). Its build tools and tests come too,
  under `guide/tools` and `tests/guide/`, so the sprites can be regenerated and
  the game stays tested.
- **Text from one place:** the game reads `../js/collection.js` and
  `../js/stories.js` and uses them for every piece's name, date, room and
  story. Its own copy only keeps what the planner doesn't have (pixel sprites,
  map positions, the "what to look for" lines where the planner has none).
- **Shared visit:** both use the same saved list (`wander-list:visit:v1`). The
  game's ☆ becomes "Want to see / 想看", the same words as the planner.
- **Getting there from a piece:** each piece sheet in the planner gets a
  "See it in the gallery / 在展廳裡看" button that opens the game standing
  in front of that piece.
- **Language:** the game follows the planner's language choice.
- **The game's own home screen, app install, and offline mode** are trimmed so
  it behaves like a page of Wander List, not a separate app. The service worker
  goes, so it can't fight the main site's caching.
- **Pixel Palace's own repo** stays as it is, as an archive. Nothing deleted.

## Left to the builder

- Exact placement of the tab on phones, where the top bar is already full.
- How the "back to the planner" control looks in the pixel style.

## Checks

- Every planner test still passes; the opening screen loads nothing from
  `guide/`.
- The game's own unit and playthrough tests pass from their new home.
- New tests: the game's text matches the planner for all 68 pieces; starring
  in the game shows up in "My visit" and the reverse; both languages have every
  new label.
