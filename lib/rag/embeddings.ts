import { embed, embedMany } from "ai";
import { EMBEDDING_DIMENSIONS, getEmbeddingModel } from "@/lib/ai/provider";

export type EmbeddingTask = "document" | "query";

function buildEmbeddingProviderOptions(
  provider: "google" | "openai",
  task: EmbeddingTask
): Record<string, Record<string, string | number>> {
  if (provider === "google") {
    return {
      google: {
        outputDimensionality: EMBEDDING_DIMENSIONS,
        taskType:
          task === "document" ? "RETRIEVAL_DOCUMENT" : "RETRIEVAL_QUERY",
      },
    };
  }

  return {
    openai: {
      dimensions: EMBEDDING_DIMENSIONS,
    },
  };
}

/**
 * Generates a single normalized embedding vector for retrieval queries.
 */
export async function generateQueryEmbedding(query: string): Promise<number[]> {
  const { provider, model } = getEmbeddingModel();
  const { embedding } = await embed({
    model,
    value: query,
    dimensions: EMBEDDING_DIMENSIONS,
    providerOptions: buildEmbeddingProviderOptions(provider, "query"),
  });

  return embedding;
}

/**
 * Generates embeddings in batches for study document chunks during ingestion.
 */
export async function generateChunkEmbeddings(
  texts: string[]
): Promise<number[][]> {
  if (texts.length === 0) {
    return [];
  }

  const { provider, model } = getEmbeddingModel();
  const batchSize = 50;
  const allEmbeddings: number[][] = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const { embeddings } = await embedMany({
      model,
      values: batch,
      dimensions: EMBEDDING_DIMENSIONS,
      providerOptions: buildEmbeddingProviderOptions(provider, "document"),
    });
    allEmbeddings.push(...embeddings);
  }

  return allEmbeddings;
}

/**
 * Formats a numeric vector into Postgres pgvector text literal syntax (`[0.1,0.2,...]`).
 */
export function formatVectorForPg(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
}
