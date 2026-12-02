import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChunkMetadata, RetrievedChunk } from "@/lib/db/types";
import { formatVectorForPg, generateQueryEmbedding } from "@/lib/rag/embeddings";

export interface RetrieveChunksParams {
  supabase: SupabaseClient;
  query: string;
  matchCount?: number;
  documentId?: string | null;
  topic?: string | null;
  similarityThreshold?: number;
}

interface RawMatchRow {
  id: string;
  document_id: string;
  chunk_index: number;
  content: string;
  char_start: number;
  char_end: number;
  metadata: ChunkMetadata | null;
  similarity: number;
}

/**
 * Embeds the query and performs top-k cosine similarity search in pgvector
 * via the `match_document_chunks` RPC (RLS-enforced).
 */
export async function retrieveRelevantChunks(
  params: RetrieveChunksParams
): Promise<RetrievedChunk[]> {
  const {
    supabase,
    query,
    matchCount = 5,
    documentId = null,
    topic = null,
    similarityThreshold = 0.15,
  } = params;

  const queryEmbedding = await generateQueryEmbedding(query);

  const { data, error } = await supabase.rpc("match_document_chunks", {
    query_embedding: formatVectorForPg(queryEmbedding),
    match_count: matchCount,
    filter_document_id: documentId || null,
    filter_topic: topic || null,
    similarity_threshold: similarityThreshold,
  });

  if (error) {
    throw new Error(`Vector retrieval failed: ${error.message}`);
  }

  const rows = (data ?? []) as RawMatchRow[];

  if (rows.length > 0) {
    return rows.map((row) => ({
      id: row.id,
      document_id: row.document_id,
      chunk_index: row.chunk_index,
      content: row.content,
      char_start: row.char_start,
      char_end: row.char_end,
      metadata: row.metadata ?? { title: "", subject: "", topic: "" },
      similarity: row.similarity,
    }));
  }

  // Fallback: if a specific document was targeted and the threshold filtered out
  // very short or broad queries, fetch its top chunks directly so diagnostic
  // grounding never silently fails on valid user-selected notes.
  if (documentId) {
    const { data: fallbackRows, error: fallbackError } = await supabase
      .from("document_chunks")
      .select("id, document_id, chunk_index, content, char_start, char_end, metadata")
      .eq("document_id", documentId)
      .order("chunk_index", { ascending: true })
      .limit(matchCount);

    if (fallbackError) {
      throw new Error(`Fallback chunk lookup failed: ${fallbackError.message}`);
    }

    return (fallbackRows ?? []).map((row) => ({
      id: row.id as string,
      document_id: row.document_id as string,
      chunk_index: row.chunk_index as number,
      content: row.content as string,
      char_start: row.char_start as number,
      char_end: row.char_end as number,
      metadata: (row.metadata as ChunkMetadata | null) ?? {
        title: "",
        subject: "",
        topic: "",
      },
      similarity: 0.5,
    }));
  }

  return [];
}

/**
 * Formats retrieved chunks with explicit UUIDs and offsets so the LLM can
 * cite exact chunk IDs and quote verbatim evidence.
 */
export function formatChunksForPrompt(chunks: RetrievedChunk[]): string {
  if (chunks.length === 0) {
    return "No study chunks retrieved.";
  }

  return chunks
    .map((chunk) => {
      const simPct = Math.round(chunk.similarity * 100);
      const header = `[Chunk UUID: ${chunk.id} | Chunk #${chunk.chunk_index} | Topic: ${
        chunk.metadata?.topic || "General"
      } | Similarity: ${simPct}%]`;
      return `${header}\n${chunk.content}`;
    })
    .join("\n\n---\n\n");
}

