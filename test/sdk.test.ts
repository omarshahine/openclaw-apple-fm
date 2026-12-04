import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

test("SDK setup finds explicit Node types when OpenClaw bundles only other types", () => {
  const root = mkdtempSync(join(tmpdir(), "apple-fm-sdk-"));
  try {
    const scripts = join(root, "repo/scripts");
    const dependencies = join(root, "dependencies");
    const openclaw = join(dependencies, "openclaw");
    const compiler = join(dependencies, "typescript/bin/tsc");
    mkdirSync(scripts, { recursive: true });
    mkdirSync(join(openclaw, "node_modules/@types/ws"), { recursive: true });
    mkdirSync(join(dependencies, "@types/node"), { recursive: true });
    mkdirSync(dirname(compiler), { recursive: true });
    writeFileSync(compiler, "// fixture compiler");
    const helper = join(scripts, "openclaw-sdk.sh");
    copyFileSync(fileURLToPath(new URL("../scripts/openclaw-sdk.sh", import.meta.url)), helper);
    const output = execFileSync("sh", [helper], {
      encoding: "utf8", env: { ...process.env, OPENCLAW_ROOT: openclaw },
    });
    assert.equal(output.trim(), compiler);
    assert.equal(realpathSync(join(root, "repo/node_modules/@types/node")), realpathSync(join(dependencies, "@types/node")));
    assert.equal(realpathSync(join(root, "repo/node_modules/openclaw")), realpathSync(openclaw));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
