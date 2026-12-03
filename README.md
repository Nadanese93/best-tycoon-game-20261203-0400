# IRONWORKS — Foundry Tycoon

[![make.fun · best-tycoon-game-20261203-0400](https://make.fun/badge/best-tycoon-game-20261203-0400.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400?utm_source=github&utm_medium=readme&utm_campaign=best-tycoon-game-20261203-0400)
[![rank](https://make.fun/badge/best-tycoon-game-20261203-0400/Nadanese93/best-tycoon-game-20261203-0400/rank.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-tycoon-game-20261203-0400)
[![reward](https://make.fun/badge/best-tycoon-game-20261203-0400/Nadanese93/best-tycoon-game-20261203-0400/reward.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400?utm_source=github&utm_medium=readme&utm_campaign=best-tycoon-game-20261203-0400)

A complete original tycoon game for the make.fun "Make the best tycoon game"
bounty. Run a smoking iron foundry on a 12-plot yard: dig ore, smelt ingots,
forge tools, cast steel machines, and sell them before the market turns.

## How to play

- **Goal:** hold **$50,000** by the end of **day 30**.
- **Build:** pick a building in the build bar, then click an empty plot.
  Six types — Ore Mine, Smelter, Forge, Workshop, Warehouse, Market Stall —
  each with 3 tiers.
- **Chains:** Iron Ore → Ingot → Tools, Copper Ore → Wire → Parts,
  Iron + Steel → Alloy → Machines. Buildings next to their chain partners
  earn a **chain-link combo bonus** (up to +45%).
- **Heat & wear:** smelters and forges heat up — **VENT** before 100% or they
  break down. **Overdrive** boosts output but wears machines out fast.
- **Staff:** hire Miners, Smelters, Smiths and Haulers; watch fatigue and
  call a **Rest Shift** (−50 fatigue) before crews collapse.
- **Market:** prices drift with trends and a 14-day sparkline; sell into
  booms, hold through gluts. Deadline orders pay ~25% above market.
- **Research:** 18 upgrades — Cooling Vents, Blast Furnace, Alloy Science,
  Guild Contracts and more.
- **Profit report:** the final screen totals every dollar and lists
  "the bad month you could have avoided" — every breakdown and late order
  that was preventable.

## Run it

Serve `game/` with any static server (or just open the folder) and open
`game/index.html` in desktop Chrome. No network requests, no build step.

```sh
node serve.ts   # if present, serves game/ at http://localhost:8080
```

Or with Python:

```sh
python3 -m http.server 8080 --directory game
```

## Hand-in

`main.ts` (Node 22, stdlib only) copies `game/` and `screenshots/` to
`/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `/output/dossier.json`:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
