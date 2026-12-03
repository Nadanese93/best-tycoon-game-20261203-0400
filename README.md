# IRONWORKS — Foundry Tycoon

[![make.fun · best-tycoon-game-20261203-0400](https://make.fun/badge/best-tycoon-game-20261203-0400.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400?utm_source=github&utm_medium=readme&utm_campaign=best-tycoon-game-20261203-0400)
[![rank](https://make.fun/badge/best-tycoon-game-20261203-0400/Nadanese93/best-tycoon-game-20261203-0400/rank.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-tycoon-game-20261203-0400)
[![reward](https://make.fun/badge/best-tycoon-game-20261203-0400/Nadanese93/best-tycoon-game-20261203-0400/reward.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400?utm_source=github&utm_medium=readme&utm_campaign=best-tycoon-game-20261203-0400)

A complete offline tycoon game for the make.fun bounty
**best-tycoon-game-20261203-0400** ("Make the best tycoon game", $100).

## The game

You inherit a bare foundry yard — 12 empty plots — and 30 days to bank
**$50,000**. Build a supply chain, keep the furnaces from overheating, keep
the crew rested, and fill deadline orders before they go late.

- **6 buildings × 3 tiers** on a 12-plot yard: Ore Mine, Smelter, Forge,
  Workshop, Warehouse, Market Stall.
- **3 supply chains**: Iron Ore → Ingot → Tools · Copper Ore → Wire → Parts ·
  Ingot + Coal → Alloy → Machines.
- **Furnace Heat**: smelters and forges heat up while running — vent them
  before they hit 100 or pay a $150 breakdown repair.
- **4 worker roles** (Miners, Smelters, Smiths, Haulers) with daily wages and
  fatigue; a Rest shift drops fatigue by 50 for everyone.
- **18 research upgrades**, shifting prices, market events (Tool Boom, Copper
  Rush, …) and deadline orders with bonuses.
- **Profit report** at the end of the month, including the section
  *"The bad month you could have avoided"* — breakdowns, late orders and tired
  crew, priced in dollars.

## How to run

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). No network requests, no build step, mouse + keyboard.

- **Space / Enter** — start · **N** — end day · **R** — rest shift ·
  **V** — vent all furnaces · **Esc** — deselect.
- Screenshot views: `game/index.html?view=title|play|staff|research|profit`.

## Hand-in

`main.ts` (Node 22, stdlib only) copies `game/` and `screenshots/` to
`/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with
`buildDossier` from `vendor/makefun-game.ts`.

## License

MIT — see [LICENSE](LICENSE).
