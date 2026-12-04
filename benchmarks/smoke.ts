// npx --yes tsx benchmarks/smoke.ts /absolute/path/to/two-page-test.pdf
import assert from "node:assert/strict";
import { resolve } from "node:path";
import entry from "../src/index.js";

const commands: Array<{ handle: (params: string) => Promise<string> }> = [];
entry.register({ pluginConfig: { socketPath: `/tmp/applefm-smoke-${process.pid}.sock` },
  registerNodeHostCommand: (command: typeof commands[number]) => commands.push(command), logger: {} } as never);
const command = commands[0]!;
async function call(params: Record<string, unknown>) {
  let result = JSON.parse(await command.handle(JSON.stringify(params)));
  while (result.details.status === "running") {
    result = JSON.parse(await command.handle(JSON.stringify({ action: "result", jobId: result.details.jobId })));
  }
  return result;
}
try {
  const receipt = resolve(import.meta.dirname, "samples/receipt.png");
  const plain = await call({ action: "ocr", path: receipt });
  assert.equal(plain.details.ocrEngine, "vision");
  assert.equal(plain.details.usage.prompt_tokens, 0);
  assert.match(plain.content[0].text, /38\.29/);
  console.log("PASS whole-image Vision OCR, zero model tokens");

  const structured = await call({ action: "ocr", path: receipt,
    prompt: "Extract the receipt total as a number.", jsonSchema: JSON.stringify({
      type: "object", properties: { total: { type: "number" } }, required: ["total"], additionalProperties: false,
    }) });
  assert.equal(structured.details.structured.total, 38.29);
  assert.ok(structured.details.answerUsage.total_tokens > 0);
  console.log("PASS OCR prompt and JSON schema answer");

  if (process.argv[2]) {
    const pdf = await call({ action: "ocr", path: resolve(process.argv[2]), pages: "2" });
    assert.equal(pdf.details.pageCount, 2);
    assert.deepEqual(pdf.details.pagesProcessed, [2]);
    assert.match(pdf.content[0].text, /--- page 2 ---/);
    assert.doesNotMatch(pdf.content[0].text, /--- page 1 ---/);
    console.log("PASS PDF rendering, page selection and page markers");
  }

  const developerDirectory = process.env.DEVELOPER_DIR;
  try {
    process.env.DEVELOPER_DIR = "/nonexistent-applefm-smoke-toolchain";
    const fallback = await call({ action: "ocr", path: receipt });
    assert.equal(fallback.details.ocrEngine, "foundation-model");
    assert.ok(fallback.details.tiles > 0);
    assert.ok(fallback.details.usage.prompt_tokens > 0);
    assert.match(fallback.content[0].text, /HARBOR MARKET/);
    console.log("PASS unavailable Swift toolchain falls back to tiled FM");
  } finally {
    if (developerDirectory === undefined) delete process.env.DEVELOPER_DIR;
    else process.env.DEVELOPER_DIR = developerDirectory;
  }
  const response = await call({ action: "respond", prompt: "Reply with the single word: ok", maxTokens: 8 });
  assert.match(response.content[0].text, /ok/i);
  console.log("PASS existing text respond action");
  process.exit(0);
} catch (error) {
  console.error(error);
  process.exit(1);
}
