# Lanternfall Post

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/stevengongqwe-code/lanternfall-post/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/stevengongqwe-code/lanternfall-post/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

A complete roguelike deckbuilder for the desktop browser. You are the last night
courier crossing a haunted valley: nine stops on a branching route map, a deck
you draft letter by letter, enemies whose intents are shown before they act,
elites guarding relics, lantern rests, a night market, strange post — and at the
far end, The Undelivered, a sealed envelope the size of a house that does not
want dawn delivered.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
python3 -m http.server 8080 --directory game
# then visit http://localhost:8080
```

No network requests, no build step, no dependencies: plain HTML, CSS and
JavaScript modules with hand-drawn inline SVG art and synthesized sound.

- Click a card to play it; attack cards then ask you to click an enemy.
- Keys `1`–`9` play cards, `E` ends the turn, `D` views your deck, `M` views the route.
- Ember burns, Vulnerable amplifies, Weak blunts, Might strengthens every hit.
- Draft 1 of 3 cards after each battle, or skip and keep the deck lean.

## Layout

- `game/index.html` — page shell and painted backdrop
- `game/styles.css` — all presentation
- `game/src/data.js` — 23 original cards, 6 enemies, 6 relics, route stops
- `game/src/game.js` — map generation, combat, rewards, shop, events, rendering
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`

Screenshot scenes are real game states staged through the game's own rules:
`game/index.html?shot=combat`, `?shot=map`, `?shot=reward`, `?shot=boss`.

MIT licensed. Built for make.fun's "Make the best roguelike deckbuilder game" bounty.
