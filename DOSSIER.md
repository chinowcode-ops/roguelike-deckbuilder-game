# Dossier — Kartu Senja: Duel Deckbuilder Kampung

A complete, original roguelike deckbuilder game for the make.fun bounty
"Make the best roguelike deckbuilder game"
(best-roguelike-deckbuilder-game-20261212-1600).
It runs in a desktop browser from static files under `game/` — no build step,
no network request, no vendored library. All art is drawn on canvas, all sound
is synthesized with WebAudio, all names are invented for this game.

## The game

**Kartu Senja — Duel Deckbuilder Kampung**: dusk falls on the kampung and a
young pendekar must fight his way to the Siluman Senja at the end of a
six-floor branching map. Each floor offers a choice of rooms — duels, an
elite, a campfire rest, a treasure — and the boss waits on floor 6, so every
run ends the same way: in a duel that decides everything.

- **The deck you build**: start with 10 cards (attacks, bamboo shields, a
  weak-applier and a draw card). After every duel won, pick 1 of 3 new cards
  — 14 cards in all, from the heavy Pukulan Gada to Jamu Pahit, Pukulan Api
  and Racun Ular, with statuses (Weak, Vulnerable, Burn, Poison) that combine
  into real plans. A rest room can upgrade a card instead of healing.
- **The hand you play**: draw 5 cards a turn, 3 energy a turn. Click a card
  to play it (or keys 1–7); attack cards with more than one living enemy wait
  for a target click. The discard pile reshuffles into the deck when the draw
  pile runs out, so no run ever stalls.
- **The enemies you read**: every enemy shows its intent above its head
  before it acts — "Serang 7", "Block 5 + Serang 3", "Kuat +3" — and cycles a
  fixed pattern, so the player can always plan around the next hit. Five
  foes: Tikus Got, Begundal Pasar, Siluman Bambu, the elite Jagoan Kampung,
  and the boss Siluman Senja (78 HP, four intents).
- **The run that ends**: HP 60, block that resets each turn, relics that
  stick — Lentera Ajaib (heal 6 after every duel won) and Keris Pusaka
  (+2 attack damage). Win the boss for the victory screen with score, duels
  won and damage dealt; fall at 0 HP for the defeat screen. R starts again.
- **The look**: a dusk gradient sky, a low sun, kampung rooftops and bamboo
  along the edges, cards legible at a glance with cost, icon and rules text.

## Controls

- Mouse click on a card: play it (click an enemy to target, when asked)
- Mouse click on a map node / reward card / rest option / relic: choose it
- E or Enter: end turn · 1–7: play that hand card · R: restart run
- P or Esc: pause · M: mute · Space / click: start

## Files

- `game/index.html` — the page; loads `game/src/main.js` as a module
- `game/src/config.js` — every tuning number (HP, energy, floors, rest heal)
- `game/src/random.js` — seeded random source (mulberry32); `?seed=` fixes a run
- `game/src/cards.js` — the 14-card pool: descriptors, upgrades, rules text
- `game/src/enemies.js` — the 5 enemies, their intent patterns and labels
- `game/src/map.js` — the six-floor branching map and battle compositions
- `game/src/relics.js` — the 2 relics
- `game/src/world.js` — the rules: turns, energy, draw/discard/reshuffle,
  intents, statuses, rewards, rest, treasure, victory and defeat
- `game/src/render.js` — all drawing: dusk sky, map, duel, hand, screens,
  plus the hit-test layout input and drawing agree on
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized WebAudio: plucks, thuds, chimes, fanfares
- `game/src/shots.js` — screenshot scenes (`?shot=battle|map|reward|boss`):
  each plays the real rules forward with an autopilot, so a screenshot is a
  real game
- `game/src/main.js` — the fixed-step game loop
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output`
  and writes `/output/dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — the kit's library, unchanged
- `screenshots/` — 4 screenshots, real renders of the game's own code (seed 7):
  `1-battle.jpg` (first duel mid-turn: hand, enemy + intent, energy, HP),
  `2-map.jpg` (the branching map of rooms), `3-reward.jpg` (pick 1 of 3 cards
  after a win), `4-boss.jpg` (the boss duel with Siluman Senja).
