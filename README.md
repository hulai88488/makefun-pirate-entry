# Black Tide — a pirate game

A complete, original pirate game that plays offline in a desktop browser from
its own files. Built for the make.fun bounty **“Make the best pirate game”**
(`best-pirate-game-20261130-1000`).

## The game

You captain a sloop on a charted sea, with four minutes on the clock. Sail
for the X, dig up the chest, broadside the hunters who come for it, and sell
the cargo at Port Royal or Tortuga. Your score is the gold you bank.

- **Wind that changes how you sail.** The wind veers and breathes; running
  before it is fast, beating into it is slow, and straight into it you are
  in irons — tack off the wind instead.
- **Cargo and crew trade against speed and guns.** Every chest in the hold
  costs speed; every hand you hire reloads the guns faster. Spend gold at a
  port on repairs, crew, cannon or a deeper hold.
- **A sea worth exploring.** Three treasure X marks, two ports, seven islands
  and fresh sails over the horizon: raiders, hunters and the guards who hold
  the X.
- **Cannon arcs on the water.** Each broadside shows its dashed range arc;
  the ready side burns gold.

## Controls

- **A / D** or **← / →** — steer
- **W / S** or **↑ / ↓** — raise / lower sail
- **SPACE** — fire the port broadside (hold to keep firing)
- **SHIFT** — fire the starboard broadside
- **E** — dock at a port, or hold to dig at an X
- **Q** — weigh anchor (leave port)
- **1–5** or click — trade at a port
- **ESC** — pause · **R** — restart

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/index.html` and its ES modules only.

## Layout

- `game/src/config.js` — every tuning number
- `game/src/random.js` — the seeded generator (one seed, one sea)
- `game/src/world.js` — ships, wind, AI, cannonballs, treasure, ports
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — the charted sea, the ships, the HUD
- `game/src/shots.js` — the deterministic screenshot scenes
- `game/src/main.js` — boot and the fixed-step loop
- `main.ts` — hands `game/` and `screenshots/` to the grader
- `screenshots/` — three real renders of the game's own code

## License

MIT — see `LICENSE`.
