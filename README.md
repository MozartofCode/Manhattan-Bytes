# Manhattan Bytes

Type what you're craving and the map lights up with where to eat in Manhattan.

This is the UI-first preview: 1,000 real places to eat and drink, a custom night map and instant in-browser search. No keys, accounts or server.

```bash
npm install
npm run dev
```

## What's real and what's a placeholder

| Real | Placeholder |
|---|---|
| Restaurant names, addresses and map positions | How busy each place is (simulated) |
| Opening hours for 717 of them, each with the page it came from. The rest say "No hours yet" | Ranking scores, confidence and the new places' price levels |
| 7,426 background dots from OpenStreetMap | The run log in `data/runs` |
| 100 full cards: our own one-line reason to go, what to order, and tips from the place's own site | What to order, where a place has no menu we could read: our own pick |
| 900 shorter cards, made only of open records and the places' own sites | |

**No reviews or scores.** Facts come only from the places' own sites, NYC Open Data and OpenStreetMap. `npm run data:validate` fails if a review or listing site gets in.

**How the 1,000 were chosen.** They are our own pick of well-regarded places, not a ranking from anyone's ratings. A place got in only if New York City's current restaurant records, the open map or its own site confirm it exists at that address.

Both `data/curated.json` and the sample run log in `data/runs` carry `"sample": true`. Remove the flag and the preview notices disappear.

## Where things are

- `src/lib/search.ts`, `synonyms.ts`, `neighborhoods.ts`: how a query is understood
- `src/lib/ranking.ts`: the ranking formula
- `src/lib/mapStyle.ts`: the map's look
- `src/lib/sky.ts`: colors for each time of day, from New York's real sunrise and sunset
- `src/lib/hours.ts`: what's open at a given moment
- `src/lib/crowd.ts`: how busy each place is. **Simulated for now**; a real feed replaces `simulate`
- `scripts/seed-contacts.json`: each place's website and phone, from `npm run data:contacts`
- `src/lib/links.ts`: each restaurant's own address, like `/r/raos-east-harlem`. The build writes a real page for each one, with its own title and preview text
- `src/lib/reports.ts`: one-tap answers ("how busy is it", "would you go again"), saved only in the visitor's browser for now. On the dev server, add `?example` to the address to see made-up answers
- `src/lib/pictures.tsx`: the little drawings for dishes and notes, matched by word
- `src/lib/picks.ts`: the three suggestions on the first screen, by time of day
- `src/lib/near.ts`: "Near me". The browser asks permission; the location stays in the page's memory and is never saved or received by us
- `src/lib/fresh.ts`: open pages re-read `places.json` every 30 minutes and update themselves. Something still has to publish newer data
- `src/lib/towers.ts`: the 3D buildings that fill with light
- `scripts/fetch-buildings.mjs`: real building outlines and heights (NYC Open Data), saved to `data/buildings.json`
- `src/styles/tokens.css`: colors, type and surfaces
- `scripts/more/`: the 900 shorter cards. `*.txt` holds our picks, `match.py` and `trim.py` match them to the city's records and the open map, `sites.mjs` reads their own sites, and `build.mjs` writes `places.json`. A dish, a phrase or opening hours we can't back up are left out
- `scripts/agent/`: checks the cards against the restaurants' own sites, with proof for every change
- `scripts/seed-places.txt`: the first 100 picks, one per line. Edit, then run `npm run data:seed`
- `scripts/seed-cards.txt`: the words on the first 100 cards: one line, what to order, tips
- `scripts/seed-sources.json`: the own sites and open records behind them
- `scripts/seed-hours.txt`: hours that OpenStreetMap lacks or has wrong, from the places' own sites

`npm test` checks search, `npm run data:validate` checks the data, and `npm run data:baseline` refreshes OpenStreetMap.

Map data © OpenStreetMap contributors. Tiles by OpenFreeMap with the OpenMapTiles schema. Borough outline from NYC Open Data.
