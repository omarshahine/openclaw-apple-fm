// npx --yes tsx benchmarks/run.ts [vision|fm|both]
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { prepareDocument } from "../src/images.js";
import { visionOcr } from "../src/vision-ocr.js";
import { FmServer } from "../src/fm-server.js";

const root = resolve(import.meta.dirname, "samples");
const mode = process.argv[2] ?? "both";
if (!["vision", "fm", "both"].includes(mode)) throw new Error("Use vision, fm, or both");
const server = new FmServer(`/tmp/apple-fm-benchmark-${process.pid}.sock`);
async function fmOcr(images: string[]): Promise<{ texts: string[]; tokens: number }> {
  const texts: string[] = [];
  let tokens = 0;
  for (const url of images) {
    const response = await server.request("POST", "/v1/chat/completions", {
      model: "system", stream: false, max_tokens: 1500, temperature: 0,
      messages: [{ role: "user", content: [
        { type: "text", text: "Transcribe all text in this image exactly, preserving line order. Output only the transcription." },
        { type: "image_url", image_url: { url } },
      ] }],
    }, 120_000);
    const body = response.body as { choices?: { message?: { content?: string } }[]; usage?: { total_tokens?: number } };
    if (response.status !== 200 || typeof body.choices?.[0]?.message?.content !== "string") {
      throw new Error(`FM request failed: ${JSON.stringify(response)}`);
    }
    texts.push(body.choices[0].message.content);
    tokens += body.usage?.total_tokens ?? 0;
  }
  return { texts, tokens };
}
const results: unknown[] = [];
const warmed = new Set<string>();
const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
function score(expected: string, actual: string) {
  const truth = words(expected), found = words(actual);
  const counts = new Map<string, number>();
  for (const word of truth) counts.set(word, (counts.get(word) ?? 0) + 1);
  let matched = 0;
  for (const word of found) {
    const available = counts.get(word) ?? 0;
    if (available > 0) { matched++; counts.set(word, available - 1); }
  }
  return { recall: matched / truth.length, precision: found.length ? matched / found.length : 0,
    expectedWords: truth.length, outputWords: found.length };
}
try {
  for (const name of readdirSync(root).filter((name) => name.endsWith(".png")).sort()) {
    for (const backend of mode === "both" ? ["vision", "fm"] : [mode]) {
      // Both sides include image preparation and Swift startup, with an untimed warmup.
      if (backend === "fm") await server.ensureRunning();
      if (!warmed.has(backend)) {
        if (backend === "vision") {
          await visionOcr(await prepareDocument(resolve(root, name), { tile: false }));
        } else {
          const doc = await prepareDocument(resolve(root, name), { tile: true });
          await fmOcr(doc.pages.flatMap((page) => page.strips));
        }
        warmed.add(backend);
      }
      for (let repeat = 1; repeat <= 3; repeat++) {
        const start = performance.now();
        const doc = await prepareDocument(resolve(root, name), { tile: backend === "fm" });
        let text = "", tokens = 0;
        if (backend === "vision") text = (await visionOcr(doc)).join("\n");
        else {
          const result = await fmOcr(doc.pages.flatMap((page) => page.strips));
          text = result.texts.map((part) => part.trim()).filter(Boolean).join("\n");
          tokens = result.tokens;
        }
        const result = { sample: name, backend, repeat, milliseconds: performance.now() - start,
          tokens, tiles: backend === "fm" ? doc.pages.reduce((n, p) => n + p.strips.length, 0) : 0,
          ...score(readFileSync(resolve(root, name.replace(".png", ".txt")), "utf8"), text), text };
        results.push(result);
        writeFileSync(resolve(import.meta.dirname, `results-${mode}.json`), JSON.stringify(results, null, 2) + "\n");
        console.log(JSON.stringify({ ...result, text: undefined }));
      }
    }
  }
} finally { server.stop(); }
