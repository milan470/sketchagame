# sketchagame

SKETCH·A·GAME — a world drawn by kids. Every game begins on paper.

A child draws a game on six printed sheets. A grown-up photographs the pages and
emails them. A person builds a real, playable game from the drawings.

## What is here

| Path | What it is |
|---|---|
| `index.html` | The world. Hero canvas, the map, how worlds are born, the plans. |
| `start/` | The order page: pick a plan, send the sketches. |
| `arcade/` | The public leaderboard, and the QR share card. |
| `story/` | How Land Nº1 happened. |
| `family/` | The Grown-Up Desk. Signs in with an emailed link, no password. |
| `legal/` | Terms, privacy, cancelling and refunds, children's safety. |
| `backend/` | Cloudflare Worker + D1: accounts, saves, orders, the board. |
| `tools/` | Generators for `creation-kit.pdf` and the brand images. |
| `config.js` | Every setting that changes at launch, in one file. |

Static HTML with no build step. `config.js` is the only thing that needs
editing to take the site live.

## Getting it running

```sh
npm run serve      # http://localhost:8080
npm test           # the Worker's test suite
```

## Launching

See [LAUNCH.md](LAUNCH.md). Three things block it, and all three are Milan's:
the domain, the Stripe links, and a real trading address on the legal pages.

Until those are done the site runs in a pre-launch state on purpose: the
Grown-Up Desk says accounts are not open yet, and the Arcade shows a dash
rather than a play count it made up.
