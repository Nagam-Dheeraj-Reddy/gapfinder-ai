import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { chunkStudyMaterial } from "@/lib/rag/chunker";
import { formatVectorForPg, generateChunkEmbeddings } from "@/lib/rag/embeddings";

const IngestBodySchema = z.object({
  title: z.string().trim().min(2, "Title must be at least 2 characters.").max(140),
  subject: z
    .string()
    .trim()
    .min(2, "Subject must be at least 2 characters.")
    .max(80),
  topic: z.string().trim().min(2, "Topic must be at least 2 characters.").max(100),
  content: z
    .string()
    .trim()
    .min(80, "Please provide at least 80 characters of study material so chunks are meaningful.")
    .max(60000, "Study material exceeds the 60,000-character per-document limit."),
});

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please sign in to upload and index study materials." },
        { status: 401 }
      );
    }

    const body: unknown = await request.json();
    const parsed = IngestBodySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid study material payload." },
        { status: 400 }
      );
    }

    const { title, subject, topic, content } = parsed.data;

    const chunks = chunkStudyMaterial(content, { title, subject, topic });
    if (chunks.length === 0) {
      return NextResponse.json(
        { error: "Study material produced no indexable text after normalization." },
        { status: 400 }
      );
    }

    // Create parent study_documents row first in pending state so status is observable.
    const { data: doc, error: docInsertError } = await supabase
      .from("study_documents")
      .insert({
        user_id: user.id,
        title,
        subject,
        topic,
        raw_content: content,
        chunk_count: chunks.length,
        indexing_status: "pending",
      })
      .select("*")
      .single();

    if (docInsertError || !doc) {
      return NextResponse.json(
        { error: "Could not save study document. Verify database migrations have been applied." },
        { status: 500 }
      );
    }

    try {
      const embeddings = await generateChunkEmbeddings(
        chunks.map((chunk) => chunk.content)
      );

      const chunkRows = chunks.map((chunk, idx) => ({
        document_id: doc.id,
        user_id: user.id,
        chunk_index: chunk.chunkIndex,
        content: chunk.content,
        token_estimate: chunk.tokenEstimate,
        char_start: chunk.charStart,
        char_end: chunk.charEnd,
        metadata: chunk.metadata,
        embedding: formatVectorForPg(embeddings[idx]),
      }));

      const { error: chunkInsertError } = await supabase
        .from("document_chunks")
        .insert(chunkRows);

      if (chunkInsertError) {
        throw new Error(chunkInsertError.message);
      }

      const { data: updatedDoc, error: updateError } = await supabase
        .from("study_documents")
        .update({
          indexing_status: "indexed",
          chunk_count: chunks.length,
        })
        .eq("id", doc.id)
        .select("*")
        .single();

      if (updateError) {
        throw new Error(updateError.message);
      }

      return NextResponse.json({
        document: updatedDoc,
        chunkCount: chunks.length,
      });
    } catch (embeddingOrDbError) {
      await supabase
        .from("study_documents")
        .update({ indexing_status: "failed" })
        .eq("id", doc.id);

      const detail =
        embeddingOrDbError instanceof Error
          ? embeddingOrDbError.message
          : "Embedding generation failed.";

      return NextResponse.json(
        {
          error: `Indexing failed: ${detail}`,
        },
        { status: 500 }
      );
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected error while ingesting material.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

