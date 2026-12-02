import { NextResponse } from "next/server";
import { generateObject } from "ai";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { getChatModel } from "@/lib/ai/provider";
import { AnswerEvaluationSchema } from "@/lib/ai/schemas";
import { buildAnswerEvaluationPrompt } from "@/lib/ai/prompts";
import { retrieveRelevantChunks } from "@/lib/rag/retriever";
import type { RetrievedChunk, SourceEvidenceItem } from "@/lib/db/types";

const EvaluateRequestSchema = z.object({
  documentId: z.string().uuid().optional().nullable(),
  topic: z.string().trim().min(1),
  question: z.string().trim().min(5),
  questionType: z.string().trim().optional(),
  rubricPoints: z.array(z.string()).default([]),
  studentAnswer: z
    .string()
    .trim()
    .min(10, "Please write at least a brief explanation before submitting."),
});

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sanitizeEvidence(
  items: SourceEvidenceItem[],
  chunksById: Map<string, RetrievedChunk>,
  fallbackChunk: RetrievedChunk
): SourceEvidenceItem[] {
  const sanitized = items
    .filter((item) => UUID_REGEX.test(item.chunkId) && chunksById.has(item.chunkId))
    .map((item) => {
      const chunk = chunksById.get(item.chunkId)!;
      return {
        chunkId: chunk.id,
        chunkIndex: chunk.chunk_index,
        excerpt: item.excerpt,
        relevanceNote: item.relevanceNote,
        title: chunk.metadata?.title,
        topic: chunk.metadata?.topic,
      };
    });

  if (sanitized.length > 0) {
    return sanitized;
  }

  return [
    {
      chunkId: fallbackChunk.id,
      chunkIndex: fallbackChunk.chunk_index,
      excerpt: fallbackChunk.content.slice(0, 220),
      relevanceNote: "Primary retrieved source chunk for this question.",
      title: fallbackChunk.metadata?.title,
      topic: fallbackChunk.metadata?.topic,
    },
  ];
}

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please sign in to evaluate your diagnostic answer." },
        { status: 401 }
      );
    }

    const body: unknown = await request.json();
    const parsed = EvaluateRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid evaluation payload." },
        { status: 400 }
      );
    }

    const {
      documentId,
      topic,
      question,
      questionType = "conceptual",
      rubricPoints,
      studentAnswer,
    } = parsed.data;

    // Retrieve ground-truth chunks matching both the question and student's explanation
    const chunks = await retrieveRelevantChunks({
      supabase,
      query: `${topic}\n${question}\n${studentAnswer}`,
      matchCount: 6,
      documentId: documentId || null,
      similarityThreshold: 0.1,
    });

    if (chunks.length === 0) {
      return NextResponse.json(
        {
          error:
            "Unable to retrieve source chunks to ground the evaluation. Please ensure your study material is indexed.",
        },
        { status: 400 }
      );
    }

    const promptParts = buildAnswerEvaluationPrompt({
      topic,
      question,
      rubricPoints,
      studentAnswer,
      chunks,
    });

    const { object } = await generateObject({
      model: getChatModel(),
      schema: AnswerEvaluationSchema,
      system: promptParts.system,
      prompt: promptParts.prompt,
      temperature: 0.2,
    });

    const chunksById = new Map(chunks.map((c) => [c.id, c]));
    const fallbackChunk = chunks[0];

    const cleanedEvidence = sanitizeEvidence(
      object.sourceEvidence,
      chunksById,
      fallbackChunk
    );
    const attemptChunkIds = Array.from(
      new Set(cleanedEvidence.map((e) => e.chunkId))
    );

    // Save diagnostic attempt
    const { data: attemptRow, error: attemptError } = await supabase
      .from("diagnostic_attempts")
      .insert({
        user_id: user.id,
        document_id: documentId ?? fallbackChunk.document_id,
        topic,
        question,
        question_type: questionType,
        rubric_points: rubricPoints,
        student_answer: studentAnswer,
        mastery_score: object.masteryScore,
        status: object.status,
        feedback_summary: object.feedbackSummary,
        correct_points: object.correctPoints,
        missed_points: object.missedPoints,
        source_chunk_ids: attemptChunkIds,
        source_evidence: cleanedEvidence,
      })
      .select("*")
      .single();

    if (attemptError || !attemptRow) {
      return NextResponse.json(
        { error: "Evaluation succeeded, but failed saving attempt to database." },
        { status: 500 }
      );
    }

    // Save any detected knowledge gaps
    let createdGaps: unknown[] = [];
    if (object.detectedGaps.length > 0) {
      const gapPayloads = object.detectedGaps.map((gap) => {
        const sanitizedGapEvidence = sanitizeEvidence(
          gap.citedExcerpts,
          chunksById,
          fallbackChunk
        );
        const validCitedIds = Array.from(
          new Set(
            gap.citedChunkIds
              .filter((id) => UUID_REGEX.test(id) && chunksById.has(id))
              .concat(sanitizedGapEvidence.map((e) => e.chunkId))
          )
        );

        return {
          user_id: user.id,
          document_id: documentId ?? fallbackChunk.document_id,
          attempt_id: attemptRow.id,
          topic,
          concept: gap.concept,
          gap_description: gap.gapDescription,
          misconception_type: gap.misconceptionType,
          severity: gap.severity,
          status: "open",
          cited_chunk_ids: validCitedIds,
          cited_excerpts: sanitizedGapEvidence,
          remediation_explanation: object.remediationExplanation,
          follow_up_question: object.followUpQuestion,
          study_focus: object.studyFocus,
        };
      });

      const { data: insertedGaps, error: gapsError } = await supabase
        .from("knowledge_gaps")
        .insert(gapPayloads)
        .select("*");

      if (gapsError) {
        return NextResponse.json(
          { error: "Attempt graded, but failed saving detected knowledge gaps." },
          { status: 500 }
        );
      }

      if (insertedGaps) {
        createdGaps = insertedGaps;
      }
    }

    return NextResponse.json({
      attempt: attemptRow,
      evaluation: {
        ...object,
        sourceEvidence: cleanedEvidence,
      },
      createdGaps,
      retrievedChunks: chunks,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to evaluate diagnostic answer.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

