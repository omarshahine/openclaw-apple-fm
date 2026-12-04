# OCR benchmark

These fixtures contain synthetic text only. There are no real receipts, customer
records, or screenshots from a signed-in application. The screenshot is a rendered
dashboard fixture. The two statement pages exercise separated columns and a footer.
The original Prawn superbill mentioned in issue #1 is not in this repository, so
these measurements do not reproduce that original document's scores.

Generate images and exact ground truth on macOS:

```sh
uv run --with pillow benchmarks/generate.py
```

Run each backend and summarize the results:

```sh
npx --yes tsx benchmarks/run.ts both
node benchmarks/summarize.mjs benchmarks/results-both.json
```

`fm` requires the Foundation Models CLI license to have been accepted by the
machine owner. Vision requires macOS 27 and a compatible Swift toolchain, with
`_Vision_FoundationModels` in its SDK. To select a particular Xcode toolchain, set
`DEVELOPER_DIR` for both runs. The plugin does not install or select a toolchain.

Each image runs three times per backend. Wall time includes image preparation,
helper process startup, and transcription, but excludes FM server startup. Vision
reads the complete image, without tiles or system model inference. Its deterministic
Foundation Models executor supplies the image reference context required by
`OCRTool` and copies its tool output. It generates no model tokens. The FM baseline
uses the shipped tiling planner, transcription instruction, 1500-token tile limit,
and temperature zero. Each backend gets one untimed warmup before measurement.

Recall and precision use lowercase Unicode letter/number words and multiset
intersection. Duplicate output words count against precision. These metrics do
not score punctuation, reading order, or table structure. Raw transcripts are
retained in the results JSON so those differences can be inspected. Results are
synthetic English samples on one machine, not a broad OCR quality evaluation.

See [measured results](RESULTS.md). `fm` in those results is the actual production
`FmServer` / `fm serve` API, not a framework approximation. The CLI license was
accepted by the machine owner before that run.
