import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { PreparedDocument } from "./images.js";

const SCRIPT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "native", "vision-ocr.swift");

/** Missing Swift/SDK/framework support is an error the caller can fall back from. */
export async function visionOcr(doc: PreparedDocument, signal?: AbortSignal): Promise<string[]> {
  signal?.throwIfAborted();
  if (process.platform !== "darwin") {
    throw new Error("Vision OCRTool requires macOS 27 and a compatible Swift toolchain");
  }
  // Calling xcrun with no selected developer tools can display an install dialog.
  // Probe xcode-select first so this optional path stays headless and falls back.
  const developerDirectory = process.env.DEVELOPER_DIR ?? await new Promise<string>((accept, reject) => {
    execFile("/usr/bin/xcode-select", ["-p"], { signal, timeout: 5000 }, (error, stdout) => {
      if (error) reject(new Error("Vision OCRTool requires an installed Swift toolchain", { cause: error }));
      else accept(stdout.trim());
    });
  });
  if (!existsSync(developerDirectory)) throw new Error("Vision OCRTool Swift toolchain is unavailable");
  const images = doc.pages.map((page) => {
    if (page.strips.length !== 1) throw new Error("Vision OCR requires whole pages");
    return page.strips[0];
  });
  const stdout = await new Promise<string>((accept, reject) => {
    const child = execFile("/usr/bin/xcrun", ["swift", SCRIPT], {
      signal, timeout: 120_000, maxBuffer: 16 * 1024 * 1024,
    }, (error, output, stderr) => {
      if (error) reject(new Error(`Vision OCRTool failed: ${(stderr || error.message).trim().slice(-2000)}`, { cause: error }));
      else accept(output);
    });
    // An early helper exit can close stdin before a large document is written.
    child.stdin?.on("error", () => undefined);
    child.stdin?.end(JSON.stringify({ images }));
  });
  return parseVisionOutput(stdout, images.length);
}

export function parseVisionOutput(stdout: string, count: number): string[] {
  const result: unknown = JSON.parse(stdout);
  if (!result || typeof result !== "object" || !("texts" in result) ||
      !Array.isArray(result.texts) || result.texts.length !== count ||
      !result.texts.every((text: unknown) => typeof text === "string")) {
    throw new Error("Vision OCRTool returned invalid page transcripts");
  }
  return result.texts;
}
