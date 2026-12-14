# Ember Banner — a turn-based tactics campaign

[![Make the best turn-based tactics game on make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![Rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/l17340305507-a11y/ember-banner-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![Reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/l17340305507-a11y/ember-banner-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Four heroes. Three battlefields. One ash-choked kingdom to rekindle.

**Ember Banner** is a complete, original turn-based tactics game that runs
offline in a desktop browser from static files — no build step, no network
requests, no external assets. Every sprite is procedural Canvas art and
every sound is synthesized with WebAudio.

## The campaign

Command Kael the Warden, Sira the Cinderbow, Vesk the Stormcaller and Ona
the Mender against the Ashen Court:

1. **The Ashen Ford** — rout the husks holding the bridge over the ashwater.
2. **Keep the Braziers Lit** — end your turn standing on a brazier shrine to
   kindle it, three times before the deadline, while the Court rushes you.
3. **The Ashen Tyrant** — bring down the cinder-crowned boss; mind his
   Eruption, which scorches everyone standing close.

Victories are rated S/A/B/C on speed, survivors and remaining health, and
progress (unlocked missions, best grades) is saved locally.

## How it plays

- Each hero moves once and acts once per turn, in either order. Blue tiles
  are movement (terrain costs apply), red brackets are targets in range.
- **Damage forecast**: hover any enemy in range to see hit %, damage, crit
  chance and the counterattack — with the reasons spelled out (high crag
  +12 hit, cinderwood cover −20, flanking ally +10).
- **Terrain matters**: high crags boost hit and damage, cinderwood hides
  defenders, ruins and ashwater block movement, ember vents burn whoever
  ends a turn in them, braziers are objectives.
- **Skills with cooldowns**: Aegis Wall (shields), Ember Volley (area burn),
  Chain Gale (arcing lightning, may stun), Kindled Mend (heal + cleanse).
- **Status effects**: Burn, Stun and Shield, shown as pips over each unit.
- **Enemy AI** scores every reachable tile against every hero — expected
  damage, kill pressure, focus fire on the wounded and the healer, cover and
  high ground, counterattack risk — then advances or strikes.
- Threat overlay (T) shows every tile the Court could strike next turn;
  undo-move (U), full keyboard play (Tab, arrows, Enter, 1/2/3, E), battle
  log, turn-order strip and animated combat with projectiles, lightning,
  damage numbers and synthesized sound.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static file server. Node 22.18+ for `serve.ts`
and the hand-in program:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` via `vendor/makefun-game.ts` (the make.fun kit copy,
unchanged). Two runs write byte-identical output.

## Layout

```
game/index.html        page, styles, title/help/victory sheets
game/src/config.js     tuning, terrain table, unit classes
game/src/maps.js       the three campaign missions
game/src/state.js      battle state and lookups
game/src/rules.js      pure tactics rules (movement, forecasts, skills, outcomes)
game/src/ai.js         Ashen Court enemy AI
game/src/render.js     procedural Canvas art, overlays, effects
game/src/hud.js        turn order, unit card, forecast, log
game/src/input.js      mouse + keyboard
game/src/audio.js      synthesized WebAudio effects and pad
game/src/shots.js      screenshot scenes (?shot=cover|forecast|skill|victory)
game/src/main.js       controller: turns, animation, progression
main.ts                hand-in program (Node 22)
vendor/makefun-game.ts make.fun kit library, unchanged
screenshots/           real captures of the game
```

The rules layer is pure and seeded, so whole battles can be simulated
headlessly in Node for balance testing.

## License

MIT — see [LICENSE](LICENSE).
