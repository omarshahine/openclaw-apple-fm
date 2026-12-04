import { prepareDocument, type PrepareOptions, type PreparedDocument } from "./images.js";
import type { JobProgress } from "./jobs.js";
import { visionOcr } from "./vision-ocr.js";

type TileResult = {
  text: string;
  finishReason?: string;
  usage?: { prompt_tokens?: number; completion_tokens?: number };
};
export type TileChat = (request: {
  user: Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }>;
  maxTokens: number;
  temperature: number;
  signal: AbortSignal;
}) => Promise<TileResult>;

export async function transcribeDocument(
  input: string,
  options: Omit<PrepareOptions, "tile"> & { signal: AbortSignal },
  progress: JobProgress,
  chat: TileChat,
  dependencies = { prepare: prepareDocument, vision: visionOcr },
): Promise<{
  doc: PreparedDocument; pageTexts: string[]; engine: "vision" | "foundation-model";
  tiles: number; truncatedTiles: number; promptTokens: number; completionTokens: number;
  fallbackReason?: string;
}> {
  options.signal.throwIfAborted();
  let fallbackReason: string;
  try {
    const doc = await dependencies.prepare(input, { ...options, tile: false });
    progress.total = doc.pages.length;
    progress.stage = "transcribing";
    const pageTexts = await dependencies.vision(doc, options.signal);
    options.signal.throwIfAborted();
    if (pageTexts.length > 0 && pageTexts.every((text) => !text.trim())) {
      throw new Error("Vision OCRTool returned no text");
    }
    progress.done = doc.pages.length;
    return { doc, pageTexts, engine: "vision", tiles: 0, truncatedTiles: 0,
      promptTokens: 0, completionTokens: 0 };
  } catch (error) {
    // Cancelling a job must never start a second, costly transcription pass.
    options.signal.throwIfAborted();
    fallbackReason = error instanceof Error ? error.message : String(error);
  }
  progress.stage = "rendering";
  const doc = await dependencies.prepare(input, { ...options, tile: true });
  const tiles = doc.pages.reduce((sum, page) => sum + page.strips.length, 0);
  progress.total = tiles;
  progress.done = 0;
  progress.stage = "transcribing";
  let promptTokens = 0, completionTokens = 0, truncatedTiles = 0;
  const pageTexts: string[] = [];
  for (const page of doc.pages) {
    const lines: string[] = [];
    for (const url of page.strips) {
      options.signal.throwIfAborted();
      const result = await chat({
        user: [
          { type: "text", text: "Transcribe all text in this image exactly, preserving line order. Output only the transcription." },
          { type: "image_url", image_url: { url } },
        ],
        maxTokens: 1500, temperature: 0, signal: options.signal,
      });
      promptTokens += result.usage?.prompt_tokens ?? 0;
      completionTokens += result.usage?.completion_tokens ?? 0;
      if (result.finishReason === "length") truncatedTiles++;
      lines.push(result.text.trim());
      progress.done++;
    }
    pageTexts.push(lines.filter(Boolean).join("\n"));
  }
  return { doc, pageTexts, engine: "foundation-model", tiles, truncatedTiles,
    promptTokens, completionTokens, fallbackReason };
}
