# Try the offline review desk

Open [workbench.html](https://lorrent524.github.io/PatchPulse/workbench.html) online, or open `docs/workbench.html` from the extracted download. The HTML includes its JavaScript, CSS, example sentences, reference glossary and a copy of the fixed case study. No server, API key or installation is required.

1. Choose **English** for the English review queue, or **逐句辨析** for the Chinese evidence view. Try the built-in synthetic examples first.
2. To test your own data, select a UTF-8 CSV with a `review` column or a plain TXT file with one review per line. Optional CSV fields include `voted_up`, `hours` and `date`. The desk accepts up to 10,000 rows, 5 MiB and 20,000 Unicode code points per review.
3. Inspect the highlighted Chinese source before acting. A reference, a sarcastic sentence or a report of improvement can be misclassified. English suggestions are review aids. Confirm the affected build, object, trigger and present status before opening a ticket.
4. **AI 细读** accepts a separate structured reading for the loaded batch. Try its bundled example or see the [Chinese import guide](import.zh-CN.md). Choosing a local file does not call an AI service. A missing trigger is allowed. Only supported current or recurring events qualify for the reviewed export.
5. Export the findings you want to keep before reloading. The historical Silksong case stays fixed when you import a new batch.

## Example input

The two reviews below are invented to test the difference between recovery and recurrence.

```csv
review,voted_up,hours,date
"手柄终于不掉线了，背包能正常打开。",1,12,2025-11-09
"手柄断连上周好了，今天一开背包又掉线。",1,14,2025-11-12
```

Both recommend the game. The second reports a return of the problem. A reviewer should check whether the desk kept that distinction. Treat a disagreement as a reason to inspect the wording.

## Data handling and notices

The page processes imported reviews in local memory. Inspect exported content before sharing it. External reference links open only on request. The glossary uses project-written explanations and examples. Links to other sites provide context and do not establish the speaker's intent.

The demonstration includes a Unicode normalization table based on Python 3.11's [Unicode 14.0 database](https://docs.python.org/3.11/library/unicodedata.html). See the [Unicode copyright and permission notice](../docs/UNICODE-NOTICE.txt) and its [source](https://www.unicode.org/license.txt). The notice applies to Unicode material. Game and platform names identify the subject of this independent analysis.
