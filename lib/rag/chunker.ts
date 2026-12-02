import type { ChunkMetadata } from "@/lib/db/types";

export interface TextChunk {
  chunkIndex: number;
  content: string;
  tokenEstimate: number;
  charStart: number;
  charEnd: number;
  metadata: ChunkMetadata;
}

export interface ChunkerOptions {
  targetTokens?: number;
  overlapTokens?: number;
  minChunkTokens?: number;
}

const CHARS_PER_TOKEN = 4;

/**
 * Normalizes study notes before chunking so whitespace artifacts do not skew
 * character offsets or waste embedding context.
 */
export function normalizeStudyText(rawText: string): string {
  return rawText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / CHARS_PER_TOKEN));
}

/**
 * Finds the cleanest natural break (paragraph, newline, sentence, or space)
 * near `idealEnd` so concepts stay intact inside each chunk.
 */
function findBoundaryIndex(text: string, start: number, idealEnd: number): number {
  if (idealEnd >= text.length) {
    return text.length;
  }

  const windowStart = Math.max(start + Math.floor((idealEnd - start) * 0.6), start + 1);
  const slice = text.slice(windowStart, idealEnd);

  const paragraphBreak = slice.lastIndexOf("\n\n");
  if (paragraphBreak !== -1) {
    return windowStart + paragraphBreak + 2;
  }

  const lineBreak = slice.lastIndexOf("\n");
  if (lineBreak !== -1) {
    return windowStart + lineBreak + 1;
  }

  // Prefer ending at sentence punctuation followed by whitespace.
  const sentenceMatch = /[.!?](?=\s)/g;
  let lastSentenceEnd = -1;
  let match: RegExpExecArray | null;
  while ((match = sentenceMatch.exec(slice)) !== null) {
    lastSentenceEnd = match.index + 1;
  }
  if (lastSentenceEnd !== -1) {
    return windowStart + lastSentenceEnd;
  }

  const spaceBreak = slice.lastIndexOf(" ");
  if (spaceBreak !== -1) {
    return windowStart + spaceBreak + 1;
  }

  return idealEnd;
}

/**
 * Splits study notes into overlapping, token-aware chunks while preserving
 * exact character offsets and topic metadata for downstream citations.
 */
export function chunkStudyMaterial(
  rawText: string,
  metadata: ChunkMetadata,
  options: ChunkerOptions = {}
): TextChunk[] {
  const cleaned = normalizeStudyText(rawText);
  if (!cleaned) {
    return [];
  }

  const targetTokens = options.targetTokens ?? 320;
  const overlapTokens = options.overlapTokens ?? 64;
  const minChunkTokens = options.minChunkTokens ?? 40;

  const targetChars = targetTokens * CHARS_PER_TOKEN;
  const overlapChars = Math.min(
    overlapTokens * CHARS_PER_TOKEN,
    Math.floor(targetChars * 0.4)
  );
  const minChunkChars = minChunkTokens * CHARS_PER_TOKEN;

  if (cleaned.length <= targetChars) {
    return [
      {
        chunkIndex: 0,
        content: cleaned,
        tokenEstimate: estimateTokens(cleaned),
        charStart: 0,
        charEnd: cleaned.length,
        metadata,
      },
    ];
  }

  const chunks: TextChunk[] = [];
  let cursor = 0;
  let chunkIndex = 0;

  while (cursor < cleaned.length) {
    // Skip leading whitespace at the start of a new chunk so offsets track visible content.
    while (cursor < cleaned.length && /\s/.test(cleaned[cursor])) {
      cursor += 1;
    }
    if (cursor >= cleaned.length) {
      break;
    }

    const idealEnd = Math.min(cursor + targetChars, cleaned.length);
    let end = findBoundaryIndex(cleaned, cursor, idealEnd);

    // If the remainder after `end` would be tiny, merge it into the current chunk.
    if (cleaned.length - end > 0 && cleaned.length - end < minChunkChars) {
      end = cleaned.length;
    }

    const rawSlice = cleaned.slice(cursor, end);
    const trimmedContent = rawSlice.trim();

    if (trimmedContent.length > 0) {
      const leadingSpaces = rawSlice.length - rawSlice.trimStart().length;
      const charStart = cursor + leadingSpaces;
      const charEnd = charStart + trimmedContent.length;

      chunks.push({
        chunkIndex,
        content: trimmedContent,
        tokenEstimate: estimateTokens(trimmedContent),
        charStart,
        charEnd,
        metadata,
      });
      chunkIndex += 1;
    }

    if (end >= cleaned.length) {
      break;
    }

    // Step backward by `overlapChars` so causal bridges spanning a split appear in both chunks.
    const nextStart = Math.max(end - overlapChars, cursor + 1);
    const alignedStart = cleaned.indexOf(" ", nextStart);
    cursor =
      alignedStart !== -1 && alignedStart < end ? alignedStart + 1 : nextStart;
  }

  return chunks;
}

