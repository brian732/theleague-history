# The League (est. 2020) — league site

A self-updating website for The League. Standings and records pull **live from Sleeper**;
everything written (bios, recaps, awards, rules) lives in one file you edit in your browser.

---

## Part 1 — Put it online (one time, ~10 minutes)

### 1. Lock down your GitHub account first

You already have a **personal** account (`brian732`), which is the important part — a repo in a
Polymarket *organization* could be taken back by IT on offboarding. A personal repo can't be.

Before anything else, do these three things:

1. **Settings → Emails** → add a personal email → verify it → set it as **Primary**.
   Leave the work email on the account as a secondary. This is what keeps password reset working
   after `brian@polymarket.com` is deactivated.
2. **Settings → Password and authentication** → confirm you have a real password set
   (not only "Sign in with Google," which dies with the work Workspace account).
3. Turn on **2FA** and save the recovery codes somewhere that isn't the work laptop.

### 2. Create the repo

1. github.com → **New repository**
2. Name: `the-league` · Visibility: **Public** (required for free GitHub Pages)
3. Don't add a README — this folder has one
4. **Create repository**

### 3. Upload these files

On the empty repo page, click **uploading an existing file**, then drag in the *contents* of this
folder (not the folder itself):

```
index.html
styles.css
app.js
README.md
.nojekyll
data/league.json
```

Commit.

### 4. Turn on Pages

**Settings → Pages** → Source: **Deploy from a branch** → Branch: `main`, folder `/ (root)` → **Save**

Wait about a minute. Your site is live at:

```
https://brian732.github.io/the-league/
```

---

## Part 2 — Updating it

### The annual job: one line

Every August when the new Sleeper season is created, open `data/league.json` and change:

```json
"sleeperLeagueId": "1312965631825428480"
```

to the new season's ID (it's in your Sleeper league URL: `sleeper.com/leagues/THIS_NUMBER`).

That's it. The site walks backwards through Sleeper's season chain by itself and picks up every
past year automatically. **You will never type in a standing, a record, or a win-loss total.**

### Everything else

Open `data/league.json` on GitHub, click the **pencil icon**, edit, **Commit changes**. The site
updates in about 30 seconds.

| To change… | Edit this |
|---|---|
| Entry fee, payouts, commissioner, group chat link | `league` |
| A new season's recap, awards, meeting notes, rule changes | add an object to `seasons` |
| Owner bios, teams, hobbies | `owners` |
| Loser's punishments | `punishments` |
| Record book | `recordBook` |
| Scoring and rules | `rules` |

**After a season ends**, add one entry to `seasons` with the year, champion, runner-up, 3rd, 4th,
DFL, a recap, the awards, and the meeting notes. The standings table fills itself in from Sleeper.

> **One gotcha:** JSON is picky. Every item needs a comma after it except the last one in a list,
> and all quotes must be straight `"` not curly `"`. If the site goes blank after an edit, that's
> almost always why — paste the file into jsonlint.com to find the line.

---

## Part 3 — Transferring ownership

### The 10-second version

**Repo → Settings → scroll to Danger Zone → Transfer ownership → type the new account name.**

The other account accepts, and it's theirs. GitHub auto-redirects the old URL so existing
bookmarks keep working. They'll need to re-enable Pages under their Settings → Pages.

### Making the URL survive the transfer (recommended)

Right now the URL contains your username, so a transfer changes it. To make the address permanent
and account-independent, buy a domain (~$12/yr from Namecheap, Cloudflare, or Porkbun) and point it
at Pages:

1. At the registrar, add a `CNAME` record: `www` → `brian732.github.io`
2. In the repo: **Settings → Pages → Custom domain** → enter your domain → Save
3. Tick **Enforce HTTPS**

Now the league bookmarks `theleague2020.com` (or whatever) and it keeps working no matter who owns
the repo. Transfer the repo and the domain, and nobody in the league notices anything changed.

### If you're ever locked out completely

You still have every file. Download the folder (or your last copy), make a new GitHub account, drag
the files in, enable Pages. Live again in five minutes. The content can't be stranded — that's the
whole reason it's plain files and not a hosted app.

---

## Customizing the site

The All-Time page has one set of filters for standings, the matrix, the
season-by-season grid, and the rivalry comparison at the bottom. Choose all
seasons, one season, or a year range, and regular season, playoffs, or combined
records. The championship appearance table includes all ten owners, including zeros.
Rivalry game history marks winning scores green and losing scores red, with
explicit Win/Loss labels; ties stay neutral.
Click a standings heading to sort either direction, or choose a ranking
from the menu. Titles and playoff berths always refer to the selected years.

Playoff records count championship-path series only. Each owner’s run ends with
elimination or a title. Third-place and other placement games do not count. Multiweek scores are summed
for that series. `data/playoffs.json` archives 18 completed series from 2020–2025;
current-season playoff results refresh from Sleeper after the playoffs begin.
Run `python3 scripts/build-playoffs.py` after refreshing the source snapshots to
rebuild that archive. If a playoff request fails, the site discloses saved or
incomplete results.

**My view** saves a favorite team, landing section, compact/detailed tables,
theme, accent, and team color on the current device. Profile photos belong to
the shared league content; My view links to the shared photo editor. Your favorite
team is highlighted and preselected in the rivalry controls. Explicit section
links still take priority over your landing preference.

**Commissioner** edits owner display names, bios, shared photo uploads/URLs and colors,
season recaps, and awards. It autosaves a local draft. Preview changes on the
current device, discard them, download an updated `league.json`, or publish the
previewed draft to the existing GitHub repository. PNG/JPEG/WebP uploads are cropped to 240 × 240, compressed, and embedded in the
shared content as image data (at most 100 KB per photo). Preview and publish to
share them with every device. Local photo overrides are no longer used; older
locally saved photos can be moved to the shared draft with the migration button
in My view. Resetting personal preferences does not remove shared photos.
Historical owner identifiers,
canonical team names, scores, standings, and championship results are not editable
through this panel.

Shared publishing uses GitHub's Contents API and requires a token with Contents:
Read and write permission for `brian732/theleague-history`. Tokens are sent only
to `api.github.com`, cleared from the input on submission, and never stored.
GitHub enforces access. The publisher checks the latest content, preserves
unrelated changes, detects conflicts in edited fields, and commits against the
current file SHA. A successful commit still needs the normal Pages deployment.
The download workflow is available without a token.

Validation:

```sh
node scripts/test-records.cjs
node scripts/test-customization.cjs
python3 scripts/audit-history.py
```

The customization checks cover year and competition filters, empty playoff
seasons, all playoff series and combined totals, protected history fields,
Unicode content, concurrent editor changes, and publishing through a mocked
GitHub transport. They do not make a live content edit.

## 2026 update and head-to-head records

All-time standings include the current season's recorded wins, losses and ties.
The All-Time tab also shows an owner-versus-owner matrix and an owner selector
with wins, losses, ties, win percentage and points for/against.

Head-to-head coverage is **regular season, 2020 onward**, through Sleeper's last
completed scoring week. ESPN league **92157291** supplies 2020 (12 weeks) and
2021 (13 weeks); Sleeper supplies 2022 onward. Playoffs, consolation games and
unfinished weeks are excluded from head-to-head records.

The ESPN archive is mapped by owner name in each season. Jon Pan maps to Jonathan
Pan; ESPN's Joe Gilhooly profile owns OJ's Dream Team and maps to Sean Gilhooly.
Sleeper seasons use each season's roster owner IDs. Historical team names are
preserved while records belong to their owners.

**Oliver's 12 games in 2020 are excluded for BOTH opponents from head-to-head
records. Guha starts in 2021 and inherits none of Oliver's results.** Overall
standings still include other owners' legitimate 2020 games against Oliver, so
matrix row totals can differ from overall standings. A total column makes this
explicit. The unrelated 2021 Sleeper league remains excluded.

Live requests expire from the browser cache after five minutes. If Sleeper is
unavailable, the site uses `data/sleeper-history.json` and labels the saved date.
Missing matchup weeks are disclosed in the coverage note.

To refresh the fallback snapshot from public Sleeper data, run from this folder:

```sh
python3 scripts/refresh-sleeper.py
python3 scripts/refresh-espn.py
```

To verify matchup totals against every owner's recorded season standings,
including all seven seasons, PF/PA, championship finishes, the saved-data fallback,
current-season totals, and the Oliver/Guha ownership boundary:

```sh
node scripts/test-records.cjs
python3 scripts/audit-history.py
```

The October 2026 audit reconciled every owner's wins, losses, ties, points for
and points against to the weekly matchups and platform standings. It verified
ESPN final ranks and Sleeper winners brackets against the written trophy history.
It also checked team scoring records and season-opening streaks. Team Fielding's
worst-start record was corrected from 0–7 to **0–6**: he won Week 7 of 2025,
109.94–94.34. Unpaired Sleeper playoff/bye scores are excluded from game records.
The historical single-player record remains explicitly unverified.

## How it works, briefly

- `index.html` — page structure. Rarely needs touching.
- `styles.css` — all visual design. Rarely needs touching.
- `app.js` — reads `league.json`, fetches Sleeper, renders everything. Commented throughout.
- `data/league.json` — **the only file you normally edit.**
- `.nojekyll` — tells GitHub Pages to serve the files as-is.

Sleeper's API is public and read-only, so there are no keys, no accounts, and nothing to expire.
If Sleeper is ever down, the site still loads — it just shows a notice and the written history.

---

## Known data issues carried over from the original doc

These were found by checking the doc against Sleeper's actual records. They are **already
corrected** in this site, but flagged here so the league knows what changed:

1. **PanFam's all-time record was 39-42 in the doc; it's actually 38-43.** Every other franchise
   reconciled to the win. This drops PanFam from a tie for 5th into a three-way tie for 7th with
   NORTH KOREA GINGA NINJAS and ~ Suck My Ditka.
2. **The two-team scoring record was stale.** The doc lists 317.30 (Week 5, 2021). PanFam vs
   Yang Gang in Week 8, 2025 hit **322.22** and nobody logged it.
3. **2022 Yang Gang points against** was 1498.46 in the doc; Sleeper says 1498.58.
4. **The scoring section didn't match the live league settings** — see below.
5. **Brown and Bijan LLC and Team Pain are listed as separate franchises** in the doc's
   championship history. They're the same team (Guha). Merged here.

### Scoring corrections (doc vs. what Sleeper is actually running)

| Rule | Doc said | Sleeper actually has |
|---|---|---|
| Bench spots | 7 | **8** |
| IR spots | 4 | **3** (the 2023 rule change was never applied to this section) |
| D/ST 14-17 pts allowed | 1 point | **14-20 = 1 point** |
| D/ST 35-45 / 46+ | -3 / -5 | **35+ = -4**, single band |
| D/ST yards 300-349 | missing | **0 points** |
| FG made | "3 pts for all FGs" | 3 pts **0-59 yds**, 5 pts **60+** |
| PAT missed | not listed | **-1 point** |
| Special teams fumble recovery | not listed | **2 points** |
| "1 point safety = 1 point" | listed | **no such setting exists** |
| Trade deadline | "121:59 PM EST" | typo for 11:59 PM |

### Open question

There is a **fully-played 2021 Sleeper league** in your account
(`734985825976172544`, "The League (est. 2020)") with all ten of the same owners, a completed
14-game season, and a champion of Jerry — none of which matches the doc's 2021 ESPN season
(13 games, champion Yang Gang). The site currently ignores it and uses the doc's ESPN numbers.

The 2020–2021 ESPN seasons are now independently verified from ESPN league 92157291,
including weekly scores and final ranks. The 2021 Sleeper league remains excluded.

### Player roster history

The **Roster History** tab (`#players`) ranks players by distinct current-owner league teams, highest first. Only entries rostered by at least three teams are included. Team-name changes and return stints do not increase the count. Clicking a player lists each owner/team, seasons, observed roster weeks, and available draft/transaction details. Search and position filters include D/ST units.

The separate `data/player-history.json` snapshot covers ESPN **2020–2021** (league 92157291) and Sleeper **2022–2026**. It combines weekly full-roster snapshots, drafts, current/final rosters, and completed player moves. Failed and pending transactions, trade proposals/declines/vetoes, and empty draft placeholders cannot add a team. ESPN athlete IDs join the platforms; names are never used for identity matching. NFL defenses use stable franchise abbreviations. Oliver's 2020 ownership is excluded; Guha starts in 2021.

Coverage limits: week ranges mean observed weekly rosters, not guaranteed uninterrupted stays. Sleeper dates use transaction completion times in US Eastern. ESPN provides scoring periods for available completed moves, but some old trade records omit player details; trade-only stays wholly between weekly snapshots may be absent. The page displays these limits and its own snapshot date. It does not claim to refresh this archive live.

Rebuild from the repository root with `python3 scripts/build-player-history.py`. Cached raw responses stay outside the public checkout in `../player-history-work/`. Current-season sources refresh on each rebuild; the large NFL player dictionary refreshes at most daily. Run `python3 scripts/test-player-history.py --audit-sources` after rebuilding to independently reconcile every qualifying player, distinct owner and roster week against those source files. Without `--audit-sources`, the test checks the public archive's structure, threshold, ordering and ownership rules.


Roster History also supports **Most times traded** sorting and defaults to an **oldest-to-newest chronological timeline** when opening a player. The optional **By team** view preserves the grouped presentation. The existing three-team minimum applies to both rankings.

Trade counts are unique completed player transfers, keyed by platform, season, transaction ID and athlete ID. Sending and receiving entries count once together. Automatic drops attached to a trade, draft picks, free-agent moves, trade proposals and vetoes are not trades. ESPN counts are recorded minimums: only returned, processed player-level trade items are counted, and many older trade bodies are missing. Sleeper records include exact completion timestamps. Timeline entries distinguish dated moves from weekly roster observations; exact ordering within a snapshot week is uncertain. Current-roster dates display in US Eastern.

Additional checks: `node scripts/test-player-timeline.cjs` tests both rankings, chronological order, duplicate handling, multiple same-day trades, split roster-week runs and Eastern dates. The cached-source audit also independently reconciles every displayed trade and its sending/receiving owners.

**Most times traded** is a trade-only mode: zero-trade players are omitted and expanding a player shows completed trade packages, oldest first. It does not show drafts, acquisitions, drops or weekly roster observations. The separate history-view control is hidden in this mode. Each package identifies the selected player's sender and recipient, and lists what every participant received: all recorded players, draft picks (including original pick ownership), and FAAB. Multi-team packages show every participant. Most-teams timelines can also expand a trade's recorded package.

`data/player-history.json` contains a shared `deals` index linked from each player's trade record. The builder extracts actual player transfers from the intersection of completed trade adds and drops, so automatic roster-limit cuts are not presented as traded assets. Completed pick-only deals are preserved in the package index but never increase a player's trade count. ESPN packages contain only the assets retained in its returned completed trade records; unavailable old deals are not reconstructed from proposals or weekly roster changes. The source audit checks every package asset and direction, including picks, original owners, FAAB, and three-team transactions.

### Trade Leaderboard

The **TRADE LEADERBOARD** tab (`#trade-leaderboard`) ranks every current owner by unique completed deals in the shared trade archive, with an all-time/season filter. Every participant counts once per transaction, regardless of how many assets changed hands; pick-only and FAAB deals count too. It includes owners with zero trades, gives tied totals equal ranks, and expands each owner into their full recorded deals, newest first. This ranking uses the full deals index rather than the 3+ team player list. Older ESPN gaps make these recorded minimums. GitHub Actions refreshes the shared roster and trade archive each Tuesday at 12:37 UTC. The workflow audits the source records before publishing. You can also run it from the Actions tab. Both pages show the date of their latest successful snapshot.
