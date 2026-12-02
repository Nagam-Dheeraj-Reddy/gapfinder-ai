export type IndexingStatus = "pending" | "indexed" | "failed";
export type MasteryStatus = "mastered" | "partial" | "gap";
export type MisconceptionType =
  | "omission"
  | "misconception"
  | "shallow_understanding";
export type GapSeverity = "high" | "medium" | "low";
export type GapStatus = "open" | "reviewed" | "resolved";

export interface ChunkMetadata {
  title: string;
  subject: string;
  topic: string;
}

export interface StudyDocument {
  id: string;
  user_id: string;
  title: string;
  subject: string;
  topic: string;
  raw_content: string;
  chunk_count: number;
  indexing_status: IndexingStatus;
  created_at: string;
  updated_at: string;
}

export interface DocumentChunk {
  id: string;
  document_id: string;
  user_id: string;
  chunk_index: number;
  content: string;
  token_estimate: number;
  char_start: number;
  char_end: number;
  metadata: ChunkMetadata;
  created_at: string;
}

export interface RetrievedChunk {
  id: string;
  document_id: string;
  chunk_index: number;
  content: string;
  char_start: number;
  char_end: number;
  metadata: ChunkMetadata;
  similarity: number;
}

export interface SourceEvidenceItem {
  chunkId: string;
  chunkIndex: number;
  excerpt: string;
  relevanceNote: string;
  title?: string;
  topic?: string;
}

export interface DiagnosticAttempt {
  id: string;
  user_id: string;
  document_id: string | null;
  topic: string;
  question: string;
  question_type: string;
  rubric_points: string[];
  student_answer: string;
  mastery_score: number;
  status: MasteryStatus;
  feedback_summary: string;
  correct_points: string[];
  missed_points: string[];
  source_chunk_ids: string[];
  source_evidence: SourceEvidenceItem[];
  created_at: string;
}

export interface KnowledgeGap {
  id: string;
  user_id: string;
  document_id: string | null;
  attempt_id: string | null;
  topic: string;
  concept: string;
  gap_description: string;
  misconception_type: MisconceptionType;
  severity: GapSeverity;
  status: GapStatus;
  cited_chunk_ids: string[];
  cited_excerpts: SourceEvidenceItem[];
  remediation_explanation: string | null;
  follow_up_question: string | null;
  study_focus: string[];
  created_at: string;
  updated_at: string;
}

export interface GeneratedDiagnosticQuestion {
  question: string;
  questionType: "conceptual" | "explain_why" | "application" | "compare_contrast";
  targetConcept: string;
  rubricPoints: string[];
  hint: string;
  sourceChunkIds: string[];
  sourceChunks: RetrievedChunk[];
}

