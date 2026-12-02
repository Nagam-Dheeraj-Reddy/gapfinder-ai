import type { RetrievedChunk } from "@/lib/db/types";
import { formatChunksForPrompt } from "@/lib/rag/retriever";

export function buildQuestionGenerationPrompt(params: {
  topic: string;
  focusPrompt?: string;
  previousQuestions?: string[];
  chunks: RetrievedChunk[];
}) {
  const formattedContext = formatChunksForPrompt(params.chunks);
  const previousList =
    params.previousQuestions && params.previousQuestions.length > 0
      ? `\nAvoid repeating these previously asked questions:\n${params.previousQuestions
          .map((q, i) => `${i + 1}. ${q}`)
          .join("\n")}\n`
      : "";

  return {
    system: `You are an academic diagnostic tutor for GapFinder AI.
Your job is to uncover hidden illusions of competence — places where a student recognizes terms but cannot explain mechanisms, causal chains, boundary conditions, or trade-offs.

STRICT GROUNDING RULES:
1. Formulate your question, rubric points, and sourceChunkIds ONLY from the retrieved study chunks provided below.
2. Do NOT ask trivial definition-recall ("What is X?") questions. Ask "explain why", mechanism, causal consequence, or compare-and-contrast questions that force active recall.
3. Every chunk ID you cite in sourceChunkIds MUST appear verbatim in the Retrieved Chunks block.`,
    prompt: `Topic: ${params.topic}
${params.focusPrompt ? `Student Focus Request: ${params.focusPrompt}\n` : ""}${previousList}
Retrieved Ground-Truth Study Chunks:
${formattedContext}

Generate one high-signal diagnostic question grounded strictly in these chunks, with 2-5 concrete rubric points and exact cited chunk IDs.`,
  };
}

export function buildAnswerEvaluationPrompt(params: {
  topic: string;
  question: string;
  rubricPoints: string[];
  studentAnswer: string;
  chunks: RetrievedChunk[];
}) {
  const formattedContext = formatChunksForPrompt(params.chunks);

  return {
    system: `You are an academic diagnostic evaluator for GapFinder AI.
Evaluate the student's explanation strictly against the retrieved ground-truth study chunks and the question rubric.

STRICT RULES:
1. Ground every judgment, excerpt, and citation exclusively in the Retrieved Study Chunks provided below.
2. Never invent chunk IDs — only cite exact UUIDs present in the Retrieved Study Chunks.
3. Be fair yet rigorous: surface specific omissions, causal leaps, or misconceptions ("illusion of competence") rather than giving vague praise.
4. Scoring rubric:
   - 80-100 ("mastered"): Explains core mechanism & causal links accurately with no major omissions.
   - 50-79 ("partial"): Captures main idea but misses important causal steps, edge cases, or precision.
   - 0-49 ("gap"): Significant omission, factual misconception, or surface-level buzzwords without explanation.
5. If status is "partial" or "gap", extract 1-3 concrete entries in detectedGaps, each citing exact chunk IDs and verbatim excerpts. If status is "mastered" and nothing is missing, detectedGaps may be empty.`,
    prompt: `Topic: ${params.topic}
Diagnostic Question: ${params.question}
Expected Rubric Points:
${params.rubricPoints.map((pt, i) => `${i + 1}. ${pt}`).join("\n")}

Student's Answer:
"""
${params.studentAnswer}
"""

Retrieved Ground-Truth Study Chunks:
${formattedContext}

Evaluate the student's answer, identify exact knowledge gaps with chunk citations, and produce a concise chunk-cited remediation explanation, one follow-up check question, and a prioritized study focus list.`,
  };
}

export function buildGapClosurePrompt(params: {
  topic: string;
  concept: string;
  gapDescription: string;
  chunks: RetrievedChunk[];
}) {
  const formattedContext = formatChunksForPrompt(params.chunks);

  return {
    system: `You are an academic tutor closing a diagnosed knowledge gap.
Use ONLY the retrieved study chunks below to explain why the gap occurred, clarify the exact mechanism, write one targeted follow-up question, and provide a prioritized study checklist. Cite chunk indices (e.g., [Chunk #0]) inline where helpful.`,
    prompt: `Topic: ${params.topic}
Missing/Flawed Concept: ${params.concept}
Diagnosed Gap: ${params.gapDescription}

Retrieved Ground-Truth Study Chunks:
${formattedContext}`,
  };
}

