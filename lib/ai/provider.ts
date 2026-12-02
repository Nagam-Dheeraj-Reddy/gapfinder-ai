import { google } from "@ai-sdk/google";
import { openai } from "@ai-sdk/openai";
import type { EmbeddingModel, LanguageModel } from "ai";

export type SupportedProvider = "google" | "openai";

export const EMBEDDING_DIMENSIONS = Number(
  process.env.EMBEDDING_DIMENSIONS ?? "768"
);

function isKeyConfigured(val: string | undefined): boolean {
  const trimmed = val?.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("your-")) return false;
  return true;
}

/**
 * Resolves the active AI provider cleanly from environment variables.
 * Supports explicit AI_PROVIDER="google" | "openai", or auto-detects whichever API key is set.
 */
export function resolveActiveProvider(): SupportedProvider {
  const configured = process.env.AI_PROVIDER?.toLowerCase().trim();
  const hasGoogle = isKeyConfigured(process.env.GOOGLE_GENERATIVE_AI_API_KEY);
  const hasOpenAI = isKeyConfigured(process.env.OPENAI_API_KEY);

  if (configured === "openai") {
    if (!hasOpenAI) {
      throw new Error(
        "AI_PROVIDER is set to 'openai', but OPENAI_API_KEY is missing in your environment."
      );
    }
    return "openai";
  }

  if (configured === "google") {
    if (!hasGoogle) {
      throw new Error(
        "AI_PROVIDER is set to 'google', but GOOGLE_GENERATIVE_AI_API_KEY is missing in your environment."
      );
    }
    return "google";
  }

  if (hasGoogle) return "google";
  if (hasOpenAI) return "openai";

  throw new Error(
    "No AI provider key configured. Set GOOGLE_GENERATIVE_AI_API_KEY or OPENAI_API_KEY in .env.local."
  );
}

export function getChatModel(): LanguageModel {
  const provider = resolveActiveProvider();

  if (provider === "openai") {
    const modelId = process.env.OPENAI_CHAT_MODEL || "gpt-4o-mini";
    return openai(modelId);
  }

  const modelId = process.env.GOOGLE_CHAT_MODEL || "gemini-3.5-flash-lite";
  return google(modelId);
}

export function getEmbeddingModel(): {
  provider: SupportedProvider;
  model: EmbeddingModel;
} {
  const provider = resolveActiveProvider();

  if (provider === "openai") {
    const modelId =
      process.env.OPENAI_EMBEDDING_MODEL || "text-embedding-3-small";
    return {
      provider,
      model: openai.embedding(modelId),
    };
  }

  const modelId = process.env.GOOGLE_EMBEDDING_MODEL || "gemini-embedding-001";
  return {
    provider,
    model: google.embedding(modelId),
  };
}

