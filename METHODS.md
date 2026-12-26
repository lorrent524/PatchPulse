# How to read the Silksong case

## Question

How often did reviews criticize the Simplified Chinese translation across two revisions, and how much of that signal would be missed by looking only at negative recommendations?

The unit is one included Simplified Chinese Steam review for game 1030300, assigned to its original UTC posting day. The observations span 1 October through 20 November 2025, inclusive. The two collection batches contain 5,867 reviews from 1–13 October and 4,801 matched reviews from 14 October onward. Their coverage may differ. The beta was optional, the community translation circulated as a mod, and other features changed at the same time. Later edits and votes may be reflected in the observed review state.

## Evidence and time boundaries

| First UTC day of window | Interpretation |
|---|---|
| 1 Oct | Start of the observed reference period |
| 16 Oct | [First revision beta announcement, archived](https://web.archive.org/web/20251018180838/https://steamcommunity.com/app/1030300/discussions/0/506216918921794871/) |
| 28 Oct | [Team Cart Fix translation on the beta branch](https://steamcommunity.com/app/1030300/discussions/0/603045243319975841/) |
| 7 Nov | [Patch 4 Steam announcement](https://steamcommunity.com/games/1030300/announcements/detail/595164831678464451) and [Team Cherry release notes](https://www.teamcherry.com.au/blog/silksong-patch-4/) |

Each boundary uses a whole UTC date, including hours before the announcement. The [event record](data/events.json) lists the evidence. The first developer post has separate publishing and edit timestamps. The [receipt](data/date-receipt.json) retains the relevant date tags, offsets and document digest. The offline check verifies the recorded conversions. The optional live check depends on the archive still serving the same capture.

## Counting rules

1. A fixed filter for Chinese translation feedback selected 837 of 10,668 reviews. Only that subset entered the paired analysis. The screen may have missed complaints.
2. Two readings by AI systems from the same model family labeled each candidate. There are no independent human labels. Shared mistakes are possible. The label describes a reviewer's statement, including possible criticism of past versions.
3. Count a criticism when both readings select either O or R. Count improvement when both select F. Divide the number of agreed criticisms by **all included reviews** in the day or window. Period rates use pooled counts. The line connects observed daily values without smoothing.
4. Count each specific topic once per critical review when it appears in both readings. A single review may support several topics. The number of reviews with any shared specific topic is a separate, deduplicated count.
5. The recommendation comparison uses the review's observed vote. After Patch 4, 17 of 18 critical reviews recommended the game. A negative-vote filter would have retained one of these 18. The first period has no reliable cross-tabulation of votes within criticisms.

## Inputs and outputs

[Aggregate inputs](data/counts.json) contain no player text. They are the starting point for the published analysis. Running the code cannot independently establish whether AI interpreted a review correctly.

| Field | Meaning |
|---|---|
| `days` | Per date, the count of included reviews and the count recommending the game |
| `dailyStates` | Counts by pair of AI states. For example, `OF` indicates disagreement between criticism and improvement |
| `phaseTopics` | Counts by pair of state and topic labels for each period. In `O12_O23` only topic 2 is shared |
| `complaints_up` | Recommended reviews within agreed criticisms by period. The first value is missing |
| `surgeVotes` | Recommended reviews within the criticisms on 16–17 October |
| `surgeMentions` | Paired timing decisions for the 54 criticisms on those two dates |
| `surgeUnedited` | The same check after removing reviews edited from 18 October UTC onward |

The state codes are **O** for an author's complaint including a past criticism without an explicit resolution, **R** for recurrence, **F** for improvement with no remaining complaint, **Q** for a report attributed to others, **N** for no complaint and **U** for insufficient evidence. `remaining` in the [daily export](results/daily.csv) includes uncertain cases. Do not add `uncertain` to it.

[Topic definitions](data/topics.json) cover voice (1), readability (2), meaning (3), immersion (4), terminology (5), display and language support (6), other specific concerns (7) and general dissatisfaction (G). In the [topic export](results/topics.csv), 双方选择 counts the intersection and 至少一方选择 counts the union. Only the intersection contributes to the per-1,000 rate. Each period's overall counts repeat on its eight rows.

For the separate timing check, B denotes an explicit beta mention, V a version comparison or mention and U an update. I and N do not meet that threshold. These codes belong to the timing check only. Both readings had to be explicit. The observed counts were 3, 10 and 4 respectively, or 17 of 54. Excluding later edits gives 14 of 45. A version mention alone cannot identify the cause of the spike.

## Reproducibility

`python build.py` reads aggregate inputs, checks the editorial topic table and [English notes](results/checks.md), and compares the rebuilt HTML and daily CSV byte for byte. The optional `--write` switch updates those two outputs and refreshes the embedded chart in the workbench. The offline workbench at `docs/workbench.html` is a separate, self-contained application snapshot. It uses synthetic examples and contains its own copy of this case. No model weights, raw reviews or player profiles are required.
