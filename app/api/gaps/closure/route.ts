import { NextResponse } from "next/server";
import { generateObject, streamText } from "ai";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { getChatModel } from "@/lib/ai/provider";
import { GapClosureSchema } from "@/lib/ai/schemas";
import { buildGapClosurePrompt } from "@/lib/ai/prompts";
import { retrieveRelevantChunks } from "@/lib/rag/retriever";

const ClosureRequestSchema = z.object({
  gapId: z.string().uuid(),
  stream: z.boolean().optional().default(false),
});

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body: unknown = await request.json();
    const parsed = ClosureRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid gap closure request." },
        { status: 400 }
      );
    }

    const { data: gap, error: gapError } = await supabase
      .from("knowledge_gaps")
      .select("*")
      .eq("id", parsed.data.gapId)
      .eq("user_id", user.id)
      .single();

    if (gapError || !gap) {
      return NextResponse.json(
        { error: "Knowledge gap not found." },
        { status: 404 }
      );
    }

    const chunks = await retrieveRelevantChunks({
      supabase,
      query: `${gap.topic} ${gap.concept} ${gap.gap_description}`,
      matchCount: 4,
      documentId: (gap.document_id as string | null) ?? null,
      similarityThreshold: 0.1,
    });

    if (chunks.length === 0) {
      return NextResponse.json(
        { error: "No source chunks found to ground gap remediation." },
        { status: 400 }
      );
    }

    const promptParts = buildGapClosurePrompt({
      topic: gap.topic as string,
      concept: gap.concept as string,
      gapDescription: gap.gap_description as string,
      chunks,
    });

    if (parsed.data.stream) {
      const result = streamText({
        model: getChatModel(),
        system: promptParts.system,
        prompt: `${promptParts.prompt}\n\nWrite a concise, clear study walkthrough (2 short paragraphs) citing chunk numbers, followed by one check question.`,
        temperature: 0.3,
      });

      return result.toTextStreamResponse();
    }

    const { object } = await generateObject({
      model: getChatModel(),
      schema: GapClosureSchema,
      system: promptParts.system,
      prompt: promptParts.prompt,
      temperature: 0.3,
    });

    const { data: updatedGap } = await supabase
      .from("knowledge_gaps")
      .update({
        remediation_explanation: object.explanation,
        follow_up_question: object.followUpQuestion,
        study_focus: object.studyFocus,
      })
      .eq("id", gap.id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    return NextResponse.json({
      closure: object,
      gap: updatedGap ?? gap,
      chunks,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to generate gap closure.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

