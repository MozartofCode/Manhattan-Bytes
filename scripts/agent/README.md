# The research agent

It keeps the cards true. One run, in order:

1. **Collect.** `npm run agent:collect -- <place-id> …` opens the restaurant's own site and New York City's open records, and saves a dated copy in `.cache/agent` (never committed). It reads each site's robots.txt first and stays out if either everyone or Claude is asked to. Do not get around that with another tool.
2. **Compare.** Claude reads the copies against the card: hours, phone, website, tips, scores, reviews, and against the last run's copies when there are any.
3. **Dig.** Search further only where sources disagree or something changed. Check who is speaking: fan-made sites and lookalikes are not the restaurant, and another branch is not this one.
4. **Prove.** Write the findings to `data/agent/<day>.json` and run `npm run agent:prove -- <day>`. It fails if a quoted phrase is not on the saved page, or if the card doesn't say what we claim. A fact can change only on the restaurant's own word or two separate sites. Everything else is a question (`ask`).
5. **Read.** The same command writes `data/agent/<day>.md`, the before and after. To split a day, add to the name: `2026-12-13-other-90`.
6. **Apply.** `npm run agent:apply -- <day>` puts fixes and additions on the cards. A question goes in only after a person says yes (`"ok": true`). Everything lands in `data/agent/checked.json`, which the card builder reads last, so a rebuild never brings an old fact back.

**Only the restaurant's own site and open data.** Review and listing sites (Wanderlog, Time Out, TripExpert, Yelp, Google and the like) forbid automated copying in their terms, even where robots.txt would let us in. The collector refuses to open them.

**Reading hours.** `hours.mjs` answers only when a page gives all seven days and never disagrees with itself. The words a visitor sees beat the hidden data behind the page, which is often out of date.

City records only tell us that a place is still running and where. Never put inspection results, illness claims, reviewers' names or copied reviews on a card.
