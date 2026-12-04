import assert from "node:assert/strict";
import test from "node:test";
import { transcribeDocument } from "../src/ocr.js";
import type { PreparedDocument } from "../src/images.js";

const whole: PreparedDocument = { pageCount: 4, pages: [
  { page: 2, strips: ["whole-2"] }, { page: 3, strips: ["whole-3"] },
] };
const tiled: PreparedDocument = { pageCount: 4, pages: [
  { page: 2, strips: ["tile-2a", "tile-2b"] }, { page: 3, strips: ["tile-3"] },
] };
const options = () => ({ firstPage: 2, lastPage: 3, allowedRoots: ["/allowed"], signal: new AbortController().signal });
const progress = () => ({ total: 0, done: 0, stage: "rendering" });

test("Vision transcribes whole pages without invoking the model", async () => {
  const state = progress();
  const result = await transcribeDocument("file", options(), state,
    async () => { throw new Error("model must not be called"); }, {
      prepare: async (_input, opts) => { assert.equal(opts.tile, false); assert.equal(opts.firstPage, 2); return whole; },
      vision: async (doc) => { assert.equal(doc, whole); return ["page two", "page three"]; },
    });
  assert.equal(result.engine, "vision");
  assert.equal(result.tiles, 0);
  assert.equal(result.promptTokens + result.completionTokens, 0);
  assert.deepEqual(result.pageTexts, ["page two", "page three"]);
  assert.deepEqual(result.doc.pages.map((p) => p.page), [2, 3]);
  assert.equal(state.done, state.total);
});

test("Vision errors preserve serial tiled FM transcription, usage, and truncation", async () => {
  const calls: string[] = [];
  const state = progress();
  const result = await transcribeDocument("file", options(), state, async (request) => {
    const image = request.user[1];
    assert.equal(request.maxTokens, 1500);
    assert.equal(request.temperature, 0);
    assert.ok(image?.type === "image_url");
    calls.push(image.image_url.url);
    return { text: ` ${image.image_url.url} `, finishReason: "length",
      usage: { prompt_tokens: 10, completion_tokens: 20 } };
  }, {
    prepare: async (_input, opts) => {
      assert.deepEqual(opts.allowedRoots, ["/allowed"]);
      assert.equal(opts.firstPage, 2); assert.equal(opts.lastPage, 3);
      return opts.tile ? tiled : whole;
    },
    vision: async () => { throw new Error("SDK unavailable"); },
  });
  assert.deepEqual(calls, ["tile-2a", "tile-2b", "tile-3"]);
  assert.deepEqual(result.pageTexts, ["tile-2a\ntile-2b", "tile-3"]);
  assert.equal(result.fallbackReason, "SDK unavailable");
  assert.equal(result.engine, "foundation-model");
  assert.equal(result.truncatedTiles, 3);
  assert.equal(result.promptTokens, 30); assert.equal(result.completionTokens, 60);
  assert.equal(state.done, 3); assert.equal(state.total, 3);
});

test("cancelled Vision work never falls back", async () => {
  const controller = new AbortController();
  let preparations = 0;
  await assert.rejects(transcribeDocument("file", { ...options(), signal: controller.signal }, progress(),
    async () => { throw new Error("model must not be called"); }, {
      prepare: async () => { preparations++; return whole; },
      vision: async () => { controller.abort(new Error("cancelled")); throw new Error("helper aborted"); },
    }), /cancelled/);
  assert.equal(preparations, 1);
});

test("an all-blank Vision result tries FM so unsupported content is not silently lost", async () => {
  const preparations: boolean[] = [];
  const result = await transcribeDocument("file", options(), progress(),
    async () => ({ text: "handwritten content" }), {
      prepare: async (_input, opts) => { preparations.push(opts.tile); return opts.tile ? tiled : whole; },
      vision: async () => ["", " \n"],
    });
  assert.deepEqual(preparations, [false, true]);
  assert.equal(result.engine, "foundation-model");
  assert.match(result.fallbackReason ?? "", /returned no text/);
  assert.match(result.pageTexts[0] ?? "", /handwritten content/);
});
