# PatchPulse

[Open the bilingual case study](https://lorrent524.github.io/PatchPulse/) · [Try the review desk](https://lorrent524.github.io/PatchPulse/workbench.html) · [中文](README.zh-CN.md)

**What can a Steam recommendation hide?** In the two weeks after *Hollow Knight: Silksong* Patch 4, 18 Simplified Chinese reviews were flagged for translation criticism. **17 of those 18 still recommended the game.**

[Methods and limitations](METHODS.md) · [Daily data](results/daily.csv) · [Localization checklist](results/checks.md)

![Daily translation criticism peaked on 16 October. The four period shares were 5.5%, 8.2%, 4.5% and 1.5%.](preview.png)

## Explore the case

Download the repository, extract it and open `docs/index.html` in a browser. The page works offline, including the English and Chinese views. Use the arrow keys on the chart to inspect a day, then switch the topic table between counts and reports per 1,000 reviews.

**Try your own reviews.** Open `docs/workbench.html` locally. Start with the built-in examples or import a UTF-8 CSV. The [review desk guide](demo/README.md) walks through inspecting evidence and exporting English investigation notes. The demo uses local rules and can import structured AI readings prepared separately.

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

To regenerate the standalone page, its embedded copy and the [daily CSV](results/daily.csv) from the aggregate inputs, run `python build.py --write`. For an optional live comparison with the archived first beta announcement, run `python src/check_dates.py --fetch`. Only that optional command requires a network connection.

## What this release covers

- **Research scope.** A fixed case study of one game, with Python analysis and a browser visualization in plain JavaScript, CSS and SVG.
- **Evidence.** A translation screen selected 837 reviews. The remaining 9,831 may include missed complaints. Two AI readings agreed on 583 criticisms. No human validation was performed. Shared errors and missed reviews remain possible.
- **Reproduction boundary.** The public counts allow arithmetic and rendering checks. Raw player text, accounts and row-level labels are excluded. The offline desk runs local rules on new reviews. It has no embedded or hosted AI model.
- **Interpretation.** Beta access was optional, the community translation also circulated as a mod, and reviews could be edited. The comparison is observational. A drop in complaints does not establish a causal effect or a verified fix.

## Where to look in the code

| File | Purpose |
|---|---|
| [src/analysis.py](src/analysis.py) | Pool daily observations, reconcile paired labels and count overlapping complaint topics |
| [src/trend.js](src/trend.js) | Draw all 51 observations and handle keyboard and pointer input |
| [src/case.js](src/case.js) | Render English and Chinese findings from one dataset |
| [test_case.py](test_case.py) | Exercise the analysis and check the released outputs |

## License and credits

Original project code is provided under the [MIT License](LICENSE), copyright 2026 Atristraya. The license does not extend to player content, third-party material or the underlying game. See the [Unicode notice](docs/UNICODE-NOTICE.txt) for the normalization data. The aggregate research tables and editorial text are distinct from the project code.

By Atristraya. Developed with Codex, with feedback from Claude. Independent project, unaffiliated with Team Cherry, Team Cart Fix or Valve.

## Next research question

Can a Chinese review triage system find more distinct, actionable issues within a 50-review reading budget, while avoiding false tickets for problems players say were fixed? The next experiment will compare screening rules with a lightweight text classifier on a separate time window.

---

[Demo and third-party notices](demo/README.md)

PatchPulse 0.7.5 · AI-assisted analysis · No human verification.
