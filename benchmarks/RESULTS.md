# Vision OCRTool versus tiled Foundation Model OCR

Measured December 4, 2026 on an Apple M5 Max, 64 GB RAM, macOS 27.2.1 (26B131),
Xcode 27.2 (27B52), Node 26.14.0. Five synthetic English images, three repeats per
backend after an untimed warmup. Times are medians including image preparation and
helper startup; FM server startup is excluded. All three repetitions produced the
same words and token counts for each sample/backend.

The FM baseline uses the actual production `FmServer` and `/usr/bin/fm serve`
Chat Completions path, with the same tile planner, instruction, serial requests,
temperature zero and 1500-token tile limit. It is **not** a framework approximation.
OCRTool runs on full pages via a deterministic session executor, with no system
model inference. Both runs used `DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer`.

| Sample | Backend | Median wall time | Recall | Precision | Tokens | Tiles |
|---|---|---:|---:|---:|---:|---:|
| Column page 1 | Vision OCRTool | 0.576 s | 99.0% | 99.0% | 0 | 0 |
| Column page 1 | Tiled FM CLI | 6.167 s | 100.0% | 98.0% | 1586 | 6 |
| Column page 2 | Vision OCRTool | 0.524 s | 99.0% | 99.0% | 0 | 0 |
| Column page 2 | Tiled FM CLI | 6.166 s | 100.0% | 98.0% | 1586 | 6 |
| Receipt | Vision OCRTool | 0.500 s | 100.0% | 100.0% | 0 | 0 |
| Receipt | Tiled FM CLI | 4.346 s | 100.0% | 93.2% | 1124 | 4 |
| Dashboard screenshot fixture | Vision OCRTool | 0.459 s | 97.8% | 97.8% | 0 | 0 |
| Dashboard screenshot fixture | Tiled FM CLI | 3.466 s | 100.0% | 93.9% | 944 | 4 |
| Text | Vision OCRTool | 0.452 s | 100.0% | 100.0% | 0 | 0 |
| Text | Tiled FM CLI | 6.023 s | 93.9% | 82.9% | 1542 | 6 |

Across 391 ground-truth words, Vision has 99.2% recall/precision/F1. FM has 98.5%
recall, 92.8% precision and 95.5% F1. Summed per-image medians are 2.51 s versus
26.17 s, about 10.4 times faster, with zero versus 6782 transcription tokens.
This supports using Vision first and retaining tiled FM when Vision is unavailable.

Vision is not uniformly more accurate: it drops a trailing date digit on both
column pages and confuses `1` with `l` in the screenshot commit ID. FM recovers those
words, but adds repeated labels/words; on the text fixture, tile boundaries split
several words and introduce spurious fragments. Vision reads the statement's left
column and footer before its right column. On the dashboard it groups table
columns instead of keeping rows together. Neither path guarantees table structure.

Scores use case-insensitive Unicode letter/number word multisets. Extra duplicates
count against precision. Punctuation and reading order are not scored. These are
synthetic text, receipt, screenshot and column fixtures, not a broad OCR evaluation.
The original Prawn superbill in issue #1 was unavailable, so its prior scores are
not reproduced or directly compared here.

See [methodology and commands](README.md), [raw runs/transcripts](results-both.json)
and [fixture source](generate.py). Smoke validation also passed whole-image Vision
OCR, receipt prompt/JSON-schema extraction, PDF page selection and page markers,
forced toolchain failure with tiled FM fallback, and the existing text respond action.
