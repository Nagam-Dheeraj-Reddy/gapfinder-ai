import { z } from "zod";

export const DiagnosticQuestionSchema = z.object({
  question: z
    .string()
    .min(10)
    .describe(
      "A targeted conceptual or explain-why diagnostic question grounded strictly in the retrieved study chunks."
    ),
  questionType: z
    .enum(["conceptual", "explain_why", "application", "compare_contrast"])
    .describe("The cognitive style of the diagnostic prompt."),
  targetConcept: z
    .string()
    .min(2)
    .describe("Short name of the core concept being tested."),
  rubricPoints: z
    .array(z.string().min(4))
    .min(2)
    .max(5)
    .describe(
      "Key causal or conceptual points a complete answer must include based on the source chunks."
    ),
  hint: z
    .string()
    .describe("A subtle nudge that points toward the mechanism without giving away the answer."),
  sourceChunkIds: z
    .array(z.string())
    .min(1)
    .describe("Exact UUIDs of the retrieved chunks used to formulate this question."),
});

export type DiagnosticQuestionOutput = z.infer<typeof DiagnosticQuestionSchema>;

export const SourceEvidenceSchema = z.object({
  chunkId: z.string().describe("Exact UUID of the cited retrieved chunk."),
  chunkIndex: z.number().int().nonnegative(),
  excerpt: z
    .string()
    .describe("Short verbatim quote or phrase from the retrieved chunk supporting the judgment."),
  relevanceNote: z
    .string()
    .describe("One-sentence explanation of why this chunk proves or disproves the student's point."),
  title: z.string().optional(),
  topic: z.string().optional(),
});

export const DetectedGapSchema = z.object({
  concept: z
    .string()
    .min(2)
    .describe("Specific sub-concept or mechanism the student missed or misunderstood."),
  gapDescription: z
    .string()
    .min(10)
    .describe("Clear explanation of what was omitted or incorrect compared to the source notes."),
  misconceptionType: z
    .enum(["omission", "misconception", "shallow_understanding"])
    .describe("Whether the student omitted a key step, stated something false, or gave a surface-level answer."),
  severity: z
    .enum(["high", "medium", "low"])
    .describe("Impact of this gap on exam readiness and downstream understanding."),
  citedChunkIds: z
    .array(z.string())
    .min(1)
    .describe("Exact UUIDs of the retrieved chunks proving this gap."),
  citedExcerpts: z
    .array(SourceEvidenceSchema)
    .min(1)
    .describe("Exact chunk evidence proving why the concept is missing or incomplete."),
});

export const AnswerEvaluationSchema = z.object({
  masteryScore: z
    .number()
    .int()
    .min(0)
    .max(100)
    .describe("Integer mastery score from 0 to 100 based strictly on rubric alignment with source chunks."),
  status: z
    .enum(["mastered", "partial", "gap"])
    .describe("mastered (>= 80), partial (50-79), or gap (< 50 or major misconception)."),
  feedbackSummary: z
    .string()
    .min(15)
    .describe("Constructive, academic summary of the student's explanation."),
  correctPoints: z
    .array(z.string())
    .describe("Specific concepts or relationships the student explained accurately."),
  missedPoints: z
    .array(z.string())
    .describe("Specific rubric points or causal links missing or inaccurate in the student's answer."),
  sourceEvidence: z
    .array(SourceEvidenceSchema)
    .min(1)
    .describe("Retrieved chunks used as ground truth during evaluation."),
  detectedGaps: z
    .array(DetectedGapSchema)
    .describe("Zero or more structured knowledge gaps extracted from missed or flawed reasoning."),
  remediationExplanation: z
    .string()
    .describe("Concise, chunk-cited explanation closing the primary gap or reinforcing mastery."),
  followUpQuestion: z
    .string()
    .describe("One targeted follow-up check question to verify the gap has been closed."),
  studyFocus: z
    .array(z.string())
    .min(1)
    .max(4)
    .describe("Prioritized 1-4 item study checklist grounded in the source material."),
});

export type AnswerEvaluationOutput = z.infer<typeof AnswerEvaluationSchema>;

export const GapClosureSchema = z.object({
  explanation: z
    .string()
    .min(20)
    .describe("Concise, chunk-cited explanation of why the gap occurred and the exact correct mechanism."),
  followUpQuestion: z
    .string()
    .min(10)
    .describe("Targeted follow-up check question testing the exact missing link."),
  studyFocus: z
    .array(z.string())
    .min(2)
    .max(4)
    .describe("Prioritized study focus steps citing the relevant concepts."),
});

export type GapClosureOutput = z.infer<typeof GapClosureSchema>;
