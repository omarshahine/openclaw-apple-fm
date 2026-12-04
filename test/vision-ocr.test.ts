import assert from "node:assert/strict";
import test from "node:test";
import { parseVisionOutput, visionOcr } from "../src/vision-ocr.js";

test("Vision transcripts preserve page order, blank pages, and text exactly", () => {
  assert.deepEqual(parseVisionOutput('{"texts":["receipt\\n$12.50", "", "last"]}', 3),
    ["receipt\n$12.50", "", "last"]);
});

test("malformed or missing Vision page results fail so callers can use FM", () => {
  for (const output of ["bad json", "null", "[]", '{}', '{"texts":[1]}', '{"texts":[]}',
    '{"texts":["one", "extra"]}']) {
    assert.throws(() => parseVisionOutput(output, 1));
  }
});

test("Vision cancellation fails before starting the helper", async () => {
  const controller = new AbortController();
  controller.abort(new Error("cancelled"));
  await assert.rejects(visionOcr({ pageCount: 1, pages: [] }, controller.signal), /cancelled/);
});
