<div align="center">

# Manhattan Bytes

**Say where everyone's coming from. Get one fair place to eat, and why, in two sentences.**

A 3D night map of 1,000 restaurants, bars, bakeries and slice shops. Free, open source, no account.

[![Check](https://github.com/MozartofCode/Manhattan-Bytes/actions/workflows/check.yml/badge.svg)](https://github.com/MozartofCode/Manhattan-Bytes/actions/workflows/check.yml)
[![Code: MIT](https://img.shields.io/badge/code-MIT-7c5cff)](LICENSE)
[![Data: ODbL](https://img.shields.io/badge/data-ODbL-35d6c6)](data/LICENSE.md)

<img src="docs/demo.gif" width="720" alt="Two friends set out from Astoria and Park Slope, their subway trips light up on the map, and one fair place to eat appears" />

</div>

## What it does

- **Meet in the middle.** Up to five people say a neighborhood or station, anywhere in the city. You get the fairest place that's open and likely not packed when the last one arrives, with everyone's minutes.
- **Two sentences, not two hundred reviews.** "An even trip for both of you: 37 min from Astoria and 35 from Park Slope. Expect it steady around 7:35 pm and open until 10:30 pm, and try the Akamaru Modern ramen."
- **Send it.** One link opens the same place and the same plan for everyone. No account, no app.
- **Search like you talk.** "Cheap late-night ramen", "date night West Village", "brunch on the Upper West Side".
- **Buildings fill up.** The fuller and redder a building, the busier the place is likely to be at that hour.
- **Drag the clock.** See the city at breakfast, at dinner or at 2 am, with the sky to match. The map knows what's open when.
- **One calm card per place.** When it gets busy, what to order, and somewhere nearby if it's packed.
- **One tap helps everyone.** Two people say it's packed, and the card says so for the next hour. Enough "Go again?" answers move a place up or down.
- **Near me.** What's open and not packed within a short walk. Your location never leaves your browser.

> [!IMPORTANT]
> **Crowd levels are estimates, not live counts.** They start as a guess from the kind of place, the day and the hour, and get better as visitors tap "How busy?". Hours and menus change too, so check with the restaurant before you go.

## A look around

| Meet in the middle |
|---|
| ![Three friends' subway trips meeting at one restaurant](docs/meet.jpg) |

| Search | A place |
|---|---|
| ![Search results for ramen, numbered on the map](docs/search.jpg) | ![A restaurant's card beside its building](docs/card.jpg) |

| The city at 1 pm |
|---|
| ![The West Village in daylight colors at lunch time](docs/day.jpg) |

| On a phone | A card | Near me |
|---|---|---|
| ![Meeting in the middle on a phone](docs/phone-home.jpg) | ![A restaurant card on a phone](docs/phone-card.jpg) | ![Places within a short walk](docs/phone-near.jpg) |

## Run it

You need [Node](https://nodejs.org) 22.18 or newer. No keys and no accounts. While developing, answers stay in your browser.

```bash
git clone https://github.com/MozartofCode/Manhattan-Bytes.git
cd Manhattan-Bytes
npm install
npm run dev
```

Then open http://localhost:5173.

## Put it online

`npm run build` writes a plain static site to `dist`, with a page for every restaurant. Any static host works.

On Vercel, import the repository and press Deploy: [`vercel.json`](vercel.json) already has the settings and security headers. On another host, set `SITE_URL=https://your-domain` when you build, so link previews and the sitemap use the right address, and copy the headers from `vercel.json`.

Before each release, run `npm run data:links`. It opens every restaurant's website and flags the ones that died or were taken over. It happens more than you'd think.

## Where the facts come from

| | |
|---|---|
| Names, addresses, positions | New York City's restaurant records and OpenStreetMap |
| Opening hours, for 717 places | The restaurant's own site, or OpenStreetMap. The rest say "No hours yet" |
| Dishes and tips | The restaurant's own site. Where a top-100 place has no menu we could read, the dish is our own pick |
| The choice of places, price signs, one-line descriptions | Our own |
| Trip times | Typical times from a [subway timetable](scripts/fetch-subway.mjs) obtained from the MTA, plus walking. Not live |
| How busy a place is | Visitors there now, if two agree. Otherwise a guess from [`crowd.ts`](src/lib/crowd.ts), corrected weekly by [what visitors said](src/lib/learn.ts) |
| Would go again | This site's own visitors, once five have answered |

**Nothing from review sites, on purpose.** `npm run data:validate` fails if a review or listing site gets in.

Every Monday a [free GitHub job](.github/workflows/weekly.yml) picks up changed hours from OpenStreetMap, learns from the week's answers and checks every link. It opens an issue when a place seems to have closed. It uses no AI and no secrets.

## Privacy

No accounts, cookies, ads or tracking. Search and trip planning run in the browser, and a shared plan lives after the # in its link, which never reaches a server. A tapped answer is saved as a place, an answer and a time, with nothing about who gave it, and visitors can delete theirs. The site's [about page](about/index.html) has the full privacy notice and terms.

## How it's built

React 19, TypeScript, Vite, Tailwind CSS and MapLibre GL. The glowing buildings are a small custom WebGL layer. The only backend is one small Supabase table behind four functions, in [`supabase/migrations`](supabase/migrations/20261214000000_shared_answers.sql).

Running your own copy? Apply that file to your own Supabase project, then change the address and key in [`shared.ts`](src/lib/shared.ts) and the address in `vercel.json`. The key is the public kind and can only call those functions.

<details>
<summary><strong>Where things are</strong></summary>

| | |
|---|---|
| `src/lib/meet.ts`, `subway.ts` | Finding the fairest place, and everyone's trip to it |
| `src/lib/search.ts`, `synonyms.ts`, `neighborhoods.ts` | How a search is understood |
| `src/lib/crowd.ts`, `learn.ts` | How busy each place is, and how it learns |
| `src/lib/hours.ts` | What's open at a given moment |
| `src/lib/towers.ts` | The 3D buildings that fill with light |
| `src/lib/sky.ts` | Colors for each hour, from New York's real sunrise and sunset |
| `src/lib/picks.ts`, `near.ts` | Suggestions for right now, and Near me |
| `src/lib/reports.ts`, `shared.ts` | The one-tap answers: the visitor's copy, and everyone's. In development, add `?example` to see made-up ones |
| `src/components/` | The card, the list, the clock, the phone panel |
| `about/` | Privacy, terms and credits |
| `data/curated.json` | The 1,000 places. Built by `npm run data:seed`, never edited by hand |
| `scripts/seed-*` and `scripts/more/` | What the places are built from: the first 100, and the other 900 |
| `scripts/agent/` | A research assistant that checks cards against restaurants' own sites, [with proof for every change](scripts/agent/README.md) |

</details>

<details>
<summary><strong>Commands</strong></summary>

| | |
|---|---|
| `npm run dev` | Start it on your computer |
| `npm run build`, `npm run preview` | Build the real site, and try it with its security headers |
| `npm test` | Check search, hours, crowds and data |
| `npm run data:seed` | Rebuild the places after an edit |
| `npm run data:validate` | Check every place against the rules |
| `npm run data:refresh` | The weekly check-up, by hand |
| `npm run data:subway` | Rebuild the timetable, a few times a year |
| `npm run data:links` | Find dead or hijacked restaurant links |
| `npm run data:baseline`, `data:contacts`, `data:buildings` | Refresh from OpenStreetMap and NYC Open Data |

</details>

## Help out

Wrong hours? A place that closed? Run one of these restaurants? [Open an issue](https://github.com/MozartofCode/Manhattan-Bytes/issues/new/choose), no code needed. [CONTRIBUTING.md](CONTRIBUTING.md) has the rest.

## License and credits

The code is [MIT](LICENSE). The restaurant data is under the [Open Database License](data/LICENSE.md), because parts of it come from OpenStreetMap.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Tiles by [OpenFreeMap](https://openfreemap.org), © [OpenMapTiles](https://openmaptiles.org). Restaurant records, building shapes and the borough outline from [NYC Open Data](https://opendata.cityofnewyork.us). Subway timetable obtained from the [MTA](https://www.mta.info/developers); this project isn't licensed or endorsed by it.

An independent project, not affiliated with the restaurants shown or the City of New York. Names and trademarks belong to their owners. Provided as is, with no warranty.
