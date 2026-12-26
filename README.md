# PatchPulse 0.8.2

[Silksong case study](https://lorrent524.github.io/PatchPulse/) · [Analyze reviews](https://lorrent524.github.io/PatchPulse/lab.html) · [中文](README.zh-CN.md) · [Evaluation](EVALUATION.md) · [Frozen case data](METHODS.md)

**What did players still report after your patch?** Compare Chinese Steam reviews on either side of a date, check the exact sentences, and send only issues you confirm to an English Markdown handoff. No account or API key. This is an experimental reading tool. Automated flags miss many issues.

1. Open the [review lab](https://lorrent524.github.io/PatchPulse/lab.html) or open `docs/lab.html` locally. The lab starts with 42 fictional reviews. It defaults to Chinese for Chinese-language browsers and English otherwise. Use `#zh` for a Chinese link. Choose **Import reviews** for a UTF-8 CSV or text file. Analysis stays in the browser.
2. To read directly from Steam, [download and extract the project](https://github.com/lorrent524/PatchPulse/archive/refs/heads/main.zip). Run `python steam_local.py` with Python 3.11+ or double-click `Start-PatchPulse.cmd` on Windows. The helper opens a browser and listens only on 127.0.0.1. Enter a Steam AppID, patch day and window. Requests use the [Steamworks review interface](https://partner.steamgames.com/doc/webapi/IUserReviewsService). Stop the helper with Ctrl+C. GitHub Pages supports file imports. Direct Steam requests require the local helper.

   A complete scan must cover a stable API total with distinct valid review IDs. The page shows scanned, usable and skipped counts separately. An unusable review with a valid ID is excluded from analysis. Missing pages, duplicates and truncated windows still disable automatic discovery.

3. Click **Find rising phrases** and inspect a phrase's source reviews. In the example, 车站广播 appears in 0 of 21 reviews before and 4 of 21 after. Reactions are mixed. A rise in mentions says nothing about sentiment. You can also search for an exact phrase from your game.
4. Choose **Longest first** and click **Read N reviews**. The button shows how many reviews without open flags you can inspect, up to 25. Negative-first and newest-first orders are available. The chart below is a secondary view of rule-based flags and local edits. It can miss or misread many problems.
5. Check the original, edit or remove a suggestion, or add a missed item. Save local edits to JSON. Reload them against the exact same batch in the same order. No automatic persistence. Re-fetching Steam can change the batch.

Rising phrases require at least two rows per period, two distinct supporting texts after the patch and a complete Steam window. Ranking compares document shares by a two-by-two log-likelihood ratio on deduplicated texts. Only rising phrases with G² ≥ 1 appear, up to eight, with no minimum list size. Counts retain all matching reviews. Even an unchanged population can produce apparent rises by chance. Read the underlying reviews. This cutoff does not establish significance. A local worker processes batches in the background. Changing the date or playtime filter cancels stale scans.

CSV requires `review` or `text`. Optional fields include `date` (YYYY-MM-DD), `voted_up`, `hours` in hours or `playtime_at_review` in minutes. Use UTF-8. Input limits are 8 MiB, 10,000 rows and 20,000 Unicode code points per review. TXT uses one review per line and has no dates. Missing days stay blank. Percentages describe the flags in your sample, not the underlying complaint rate. A window that did not finish loading is marked incomplete.

## Historical study · 0.7.5

**What can a Steam recommendation hide?** In the two weeks after *Hollow Knight: Silksong* Patch 4, 18 Simplified Chinese reviews were flagged for translation criticism. **17 of those 18 still recommended the game.**

[Methods and limitations](METHODS.md) · [Daily data](results/daily.csv) · [Localization checklist](results/checks.md)

![Daily translation criticism peaked on 16 October. The four period shares were 5.5%, 8.2%, 4.5% and 1.5%.](preview.png)

## Explore the case

The [homepage](https://lorrent524.github.io/PatchPulse/) opens the English case. [中文案例](https://lorrent524.github.io/PatchPulse/#zh) opens the Chinese version. Offline, use `docs/index.html`. The previous `docs/case.html` path also works. The page works offline, including the English and Chinese views. Use the arrow keys on the chart to inspect a day, then switch the topic table between counts and reports per 1,000 reviews.

**Review structured AI readings.** The [older review desk](https://lorrent524.github.io/PatchPulse/workbench.html) remains available at `docs/workbench.html`. The [review desk guide](demo/README.md) walks through inspecting evidence and exporting English investigation notes. The demo uses local rules and can import structured AI readings prepared separately.

## What changed?

The study follows **10,668 reviews over 51 UTC posting days**. Team Cherry announced a first translation revision on the opt-in beta branch, switched the beta to Team Cart Fix’s translation and then brought that translation to the regular PC release.

| 2025 posting dates | Translation milestone | Critical reviews / all reviews | Share | Recommended |
|---|---|---:|---:|---:|
| 1–15 Oct | Reference window | 350 / 6,326 | 5.5% | 87.5% |
| 16–27 Oct | [First revision beta](https://web.archive.org/web/20251018180838/https://steamcommunity.com/app/1030300/discussions/0/506216918921794871/) | 167 / 2,045 | 8.2% | 88.5% |
| 28 Oct – 6 Nov | [Team Cart Fix beta](https://steamcommunity.com/app/1030300/discussions/0/603045243319975841/) | 48 / 1,067 | 4.5% | 90.3% |
| 7–20 Nov | [Patch 4 on PC](https://www.teamcherry.com.au/blog/silksong-patch-4/) | 18 / 1,230 | 1.5% | 89.9% |

The daily peak on 16 October deserves caution. Across 16–17 October, only **17 of 54** critical reviews explicitly mentioned a version or change in both AI readings. Posting date alone cannot identify the translation a player used.

After Patch 4, **40 reviews described improvement**. Only two of the 18 criticisms had a specific issue identified by both readings. One looked back at the launch script. The other allowed for improvement following a revision. The [eight checks for localization teams](results/checks.md) explain what a developer could verify next.

## Reproduce the analysis

Python 3.11 and the standard library are sufficient. From the repository root, run

```sh
python build.py
python -m unittest -v
```

The first command reconstructs the chart and daily table in memory and checks them against the committed files. It also checks the four time windows, 32 topic-period rows, eight English notes and the archived announcement time. The tests include invalid vote counts, missing dates and conflicting topic labels.

To regenerate the standalone page, its embedded copy and the [daily CSV](results/daily.csv) from the aggregate inputs, run `python build.py --write`. For an optional live comparison with the archived first beta announcement, run `python src/check_dates.py --fetch`. The case build itself is offline.

## What the historical case covers

- **Research scope.** A fixed case study of one game, with Python analysis and a browser visualization in plain JavaScript, CSS and SVG.
- **Evidence.** A translation screen selected 837 reviews. The remaining 9,831 may include missed complaints. Two AI readings agreed on 583 criticisms. No human validation was performed. Shared errors and missed reviews remain possible.
- **Reproduction boundary.** The public counts allow arithmetic and rendering checks. Raw player text, accounts and row-level labels are excluded. The offline desk runs local rules on new reviews. It has no embedded or hosted AI model.
- **Interpretation.** Beta access was optional, the community translation also circulated as a mod, and reviews could be edited. The comparison is observational. A drop in complaints does not establish a causal effect or a verified fix.

## Where to look in the code

| File | Purpose |
|---|---|
| [steam_local.py](steam_local.py) | Read date-bounded public Simplified Chinese reviews through a local helper |
| [src/phrases08.js](src/phrases08.js) | Count phrase mentions and rank increases by log-likelihood ratio |
| [src/app08.js](src/app08.js) | Connect the review lab, original evidence and exports |
| [src/analysis.py](src/analysis.py) | Pool daily observations, reconcile paired labels and count overlapping complaint topics |
| [src/trend.js](src/trend.js) | Draw all 51 observations and handle keyboard and pointer input |
| [src/case.js](src/case.js) | Render English and Chinese findings from one dataset |
| [test_case.py](test_case.py) | Exercise the analysis and check the released outputs |

## License and credits

Original project code is provided under the [MIT License](LICENSE), copyright 2026 Atristraya. The license does not extend to player content, third-party material or the underlying game. See the [Unicode notice](docs/UNICODE-NOTICE.txt) for the normalization data. The aggregate research tables and editorial text are outside this MIT grant.

By Atristraya. Developed with Codex, with feedback from Claude. Independent project, unaffiliated with Team Cherry, Team Cart Fix or Valve.

## Validation still needed

A blind human review is still needed. Compare a fixed reading budget against simple sorting by date, length and vote. Measure unique issues, missed positives and incorrect reopening of fixes. See [evaluation](EVALUATION.md) for what has actually been tested.

---

[Demo and third-party notices](demo/README.md)

Review lab 0.8.2 · Case 0.7.5 · AI-assisted analysis · No human verification.
