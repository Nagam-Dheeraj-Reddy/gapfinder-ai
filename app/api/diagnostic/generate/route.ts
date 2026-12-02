import { NextResponse } from "next/server";
import { generateObject } from "ai";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { getChatModel } from "@/lib/ai/provider";
import { DiagnosticQuestionSchema } from "@/lib/ai/schemas";
import { buildQuestionGenerationPrompt } from "@/lib/ai/prompts";
import { retrieveRelevantChunks } from "@/lib/rag/retriever";

const GenerateRequestSchema = z.object({
  documentId: z.string().uuid().optional().nullable(),
  topic: z.string().trim().optional(),
  focusPrompt: z.string().trim().max(400).optional(),
  previousQuestions: z.array(z.string()).max(10).optional(),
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
        { error: "Please sign in to start a diagnostic session." },
        { status: 401 }
      );
    }

    const body: unknown = await request.json();
    const parsed = GenerateRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid diagnostic generation parameters." },
        { status: 400 }
      );
    }

    const { documentId, topic, focusPrompt, previousQuestions } = parsed.data;

    let resolvedTopic = topic?.trim() || "";
    if (documentId && !resolvedTopic) {
      const { data: doc } = await supabase
        .from("study_documents")
        .select("topic, title")
        .eq("id", documentId)
        .eq("user_id", user.id)
        .single();
      resolvedTopic = (doc?.topic as string | undefined) || (doc?.title as string | undefined) || "Study Notes";
    }
    if (!resolvedTopic) {
      resolvedTopic = "Study Material Concepts";
    }

    const retrievalQuery = [
      resolvedTopic,
      focusPrompt,
      "mechanism cause effect edge cases why how",
    ]
      .filter(Boolean)
      .join(" ");

    const chunks = await retrieveRelevantChunks({
      supabase,
      query: retrievalQuery,
      matchCount: 5,
      documentId: documentId || null,
      topic: !documentId && topic ? topic : null,
      similarityThreshold: 0.1,
    });

    if (chunks.length === 0) {
      return NextResponse.json(
        {
          error:
            "No indexed study chunks matched your selection. Upload and index study notes first.",
        },
        { status: 400 }
      );
    }

    const promptParts = buildQuestionGenerationPrompt({
      topic: resolvedTopic,
      focusPrompt,
      previousQuestions,
      chunks,
    });

    const { object } = await generateObject({
      model: getChatModel(),
      schema: DiagnosticQuestionSchema,
      system: promptParts.system,
      prompt: promptParts.prompt,
      temperature: 0.4,
    });

    const validChunkIds = new Set(chunks.map((c) => c.id));
    const verifiedSourceIds = object.sourceChunkIds.filter((id) =>
      validChunkIds.has(id)
    );
    const finalSourceIds =
      verifiedSourceIds.length > 0 ? verifiedSourceIds : [chunks[0].id];

    return NextResponse.json({
      topic: resolvedTopic,
      documentId: documentId ?? chunks[0].document_id,
      question: {
        ...object,
        sourceChunkIds: finalSourceIds,
        sourceChunks: chunks.filter((c) => finalSourceIds.includes(c.id)),
      },
      retrievedChunks: chunks,
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Failed to generate a diagnostic question.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

