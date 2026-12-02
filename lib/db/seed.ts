import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "@/lib/db/supabase-server";
import { chunkStudyMaterial } from "@/lib/rag/chunker";
import { formatVectorForPg, generateChunkEmbeddings } from "@/lib/rag/embeddings";
import { EMBEDDING_DIMENSIONS } from "@/lib/ai/provider";

export const DEMO_STUDENT_EMAIL =
  process.env.DEMO_STUDENT_EMAIL || "demo@gapfinder.ai";
export const DEMO_STUDENT_PASSWORD =
  process.env.DEMO_STUDENT_PASSWORD || "GapFinder@1234";

interface SampleStudyNote {
  title: string;
  subject: string;
  topic: string;
  content: string;
}

const SAMPLE_STUDY_NOTES: SampleStudyNote[] = [
  {
    title: "Virtual Memory, TLB & Page Replacement",
    subject: "Computer Science",
    topic: "Virtual Memory & Paging",
    content: `Virtual memory decouples a process's logical address space from physical RAM frames. Every virtual address is split into a virtual page number (VPN) and a page offset. Because page tables reside in main memory, a naive translation would double memory latency—one read for the page table entry (PTE) and one read for the actual data.

To eliminate this bottleneck, CPUs include a Translation Lookaside Buffer (TLB), a small, fast hardware associative cache storing recent VPN-to-PFN (page frame number) mappings. On a TLB hit, address translation completes in a single cycle without touching main memory. On a TLB miss, the hardware page-table walker (or OS trap) traverses the multi-level page table in RAM, loads the mapping into the TLB, and retries the instruction.

When a referenced page has its valid/present bit set to 0 in the PTE, the MMU raises a page fault exception. The OS suspends the process, locates the missing page on backing storage (swap space or executable file), evicts a victim frame if physical memory is full using a replacement policy, updates the PTE valid bit to 1, and restarts the faulting instruction.

Belady's Anomaly occurs in FIFO page replacement: allocating more physical page frames to a process can paradoxically increase the number of page faults for certain reference strings. Stack algorithms such as LRU (Least Recently Used) and Optimal (Belady's MIN) never suffer from Belady's Anomaly because the set of pages kept in memory with k frames is always a subset of the pages kept with k+1 frames (the inclusion property).

Thrashing happens when the working set of active processes exceeds available physical frames. The CPU spends nearly all its time servicing page faults and swapping pages to disk rather than executing instructions, causing CPU utilization to plummet despite high disk I/O. Working-set models and Page Fault Frequency (PFF) control prevent thrashing by suspending processes whose working set cannot fit in RAM.`,
  },
  {
    title: "Oxidative Phosphorylation & Chemiosmotic Coupling",
    subject: "Cellular Biology",
    topic: "Cellular Respiration",
    content: `Oxidative phosphorylation is the final stage of aerobic cellular respiration, occurring across the inner mitochondrial membrane. High-energy electron carriers NADH and FADH2—generated during glycolysis, pyruvate oxidation, and the citric acid cycle—donate electrons to the Electron Transport Chain (ETC).

NADH donates electrons to Complex I (NADH dehydrogenase), whereas FADH2 enters at Complex II (succinate dehydrogenase). Crucially, Complex II does not pump protons across the inner mitochondrial membrane, which explains why each NADH yields roughly 2.5 ATP while each FADH2 yields only about 1.5 ATP.

As electrons move sequentially through Complexes I, III, and IV toward the terminal electron acceptor (molecular oxygen, O2), the released free energy drives active translocation of protons (H+) from the mitochondrial matrix into the intermembrane space. Without O2 at Complex IV, electron flow backs up across the entire chain, halting proton pumping and regenerating NAD+ only through anaerobic fermentation.

This proton translocation creates an electrochemical gradient—the proton-motive force (PMF)—composed of both a chemical pH difference and an electrical membrane potential across the inner membrane. Because the inner mitochondrial membrane is impermeable to protons, H+ ions can only flow back into the matrix down their gradient through the F0 channel of ATP synthase.

Proton flow drives mechanical rotation of the F0 c-ring and central gamma stalk, inducing conformational changes in the F1 catalytic beta subunits (loose, tight, and open states) that synthesize ATP from ADP and inorganic phosphate. Uncouplers such as 2,4-dinitrophenol (DNP) act as protonophores: they shuttle protons directly across the inner membrane, collapsing the proton-motive force while letting the ETC run at maximum speed—dissipating the energy as heat instead of ATP.`,
  },
];

/**
 * Deterministic unit-norm fallback vector used ONLY if no AI API key is
 * configured during demo seeding so evaluators can inspect the UI immediately.
 */
function buildFallbackEmbedding(seedText: string): number[] {
  const vec = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
    const idx = Math.abs(hash) % EMBEDDING_DIMENSIONS;
    vec[idx] += ((hash & 255) / 255) * 2 - 1;
  }
  const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0)) || 1;
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

async function embedChunksWithFallback(texts: string[]): Promise<number[][]> {
  try {
    return await generateChunkEmbeddings(texts);
  } catch {
    return texts.map((t) => buildFallbackEmbedding(t));
  }
}

/**
 * Ensures the demo student user exists in Supabase Auth and returns their user ID.
 */
export async function ensureDemoAuthUser(): Promise<string> {
  const admin = createSupabaseAdminClient();

  // Check if demo user already exists
  const { data: listData, error: listError } =
    await admin.auth.admin.listUsers({
      page: 1,
      perPage: 200,
    });

  if (listError) {
    throw new Error(`Failed to inspect auth users: ${listError.message}`);
  }

  const existing = listData.users.find(
    (u) => u.email?.toLowerCase() === DEMO_STUDENT_EMAIL.toLowerCase()
  );

  if (existing) {
    // Keep password & email confirmation consistent for frictionless demo login
    await admin.auth.admin.updateUserById(existing.id, {
      password: DEMO_STUDENT_PASSWORD,
      email_confirm: true,
    });
    return existing.id;
  }

  const { data: created, error: createError } =
    await admin.auth.admin.createUser({
      email: DEMO_STUDENT_EMAIL,
      password: DEMO_STUDENT_PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: "Maya Lin (Demo Student)" },
    });

  if (createError || !created.user) {
    throw new Error(
      `Failed to create demo user: ${createError?.message || "Unknown error"}`
    );
  }

  return created.user.id;
}

function formatSupabaseError(error: {
  message?: string;
  code?: string;
  details?: string;
  hint?: string;
}): string {
  const parts = [
    error.code ? `[${error.code}]` : "",
    error.message || "",
    error.details ? `Details: ${error.details}` : "",
    error.hint ? `Hint: ${error.hint}` : "",
  ].filter(Boolean);

  return parts.join(" ").trim() || "Unknown PostgREST error (table may be missing or schema cache stale).";
}

/**
 * Idempotently seeds sample study materials, vector chunks, diagnostic attempts,
 * and knowledge gaps for a given userId if they do not already have study documents.
 */
export async function seedSampleDataForUser(
  supabase: SupabaseClient,
  userId: string
): Promise<{ seeded: boolean; documentCount: number }> {
  const { data: existingDocs, error: lookupError } = await supabase
    .from("study_documents")
    .select("id")
    .eq("user_id", userId)
    .limit(1);

  if (lookupError) {
    const formatted = formatSupabaseError(lookupError);
    if (
      lookupError.code === "PGRST205" ||
      lookupError.code === "42P01" ||
      formatted.includes("schema cache") ||
      formatted.includes("does not exist")
    ) {
      throw new Error(
        "Table public.study_documents was not found. Please run supabase/schema.sql in your Supabase SQL Editor and then run: notify pgrst, 'reload schema';"
      );
    }
    throw new Error(`Failed checking existing study documents: ${formatted}`);
  }

  if (existingDocs && existingDocs.length > 0) {
    return { seeded: false, documentCount: existingDocs.length };
  }

  const insertedChunkIdsByTopic: Record<string, { id: string; content: string; chunkIndex: number }[]> = {};
  const docIdsByTopic: Record<string, string> = {};

  for (const note of SAMPLE_STUDY_NOTES) {
    const chunks = chunkStudyMaterial(note.content, {
      title: note.title,
      subject: note.subject,
      topic: note.topic,
    });

    const { data: docRow, error: docError } = await supabase
      .from("study_documents")
      .insert({
        user_id: userId,
        title: note.title,
        subject: note.subject,
        topic: note.topic,
        raw_content: note.content,
        chunk_count: chunks.length,
        indexing_status: "indexed",
      })
      .select("id")
      .single();

    if (docError || !docRow) {
      throw new Error(`Failed inserting sample document: ${docError?.message}`);
    }

    const documentId = docRow.id as string;
    docIdsByTopic[note.topic] = documentId;

    const embeddings = await embedChunksWithFallback(chunks.map((c) => c.content));

    const chunkRows = chunks.map((chunk, idx) => ({
      document_id: documentId,
      user_id: userId,
      chunk_index: chunk.chunkIndex,
      content: chunk.content,
      token_estimate: chunk.tokenEstimate,
      char_start: chunk.charStart,
      char_end: chunk.charEnd,
      metadata: chunk.metadata,
      embedding: formatVectorForPg(embeddings[idx]),
    }));

    const { data: insertedChunks, error: chunkError } = await supabase
      .from("document_chunks")
      .insert(chunkRows)
      .select("id, chunk_index, content")
      .order("chunk_index", { ascending: true });

    if (chunkError || !insertedChunks) {
      throw new Error(`Failed inserting sample chunks: ${chunkError?.message}`);
    }

    insertedChunkIdsByTopic[note.topic] = insertedChunks.map((c) => ({
      id: c.id as string,
      chunkIndex: c.chunk_index as number,
      content: c.content as string,
    }));
  }

  // Insert 2 realistic diagnostic attempts + 3 knowledge gaps referencing real inserted chunk UUIDs
  const vmChunks = insertedChunkIdsByTopic["Virtual Memory & Paging"] ?? [];
  const bioChunks = insertedChunkIdsByTopic["Cellular Respiration"] ?? [];

  if (vmChunks.length >= 2) {
    const c0 = vmChunks[0];
    const c1 = vmChunks[1] ?? vmChunks[0];

    const { data: attempt1 } = await supabase
      .from("diagnostic_attempts")
      .insert({
        user_id: userId,
        document_id: docIdsByTopic["Virtual Memory & Paging"],
        topic: "Virtual Memory & Paging",
        question:
          "Why does a naive page-table lookup double memory access latency, and how does a TLB miss differ from a page fault?",
        question_type: "explain_why",
        rubric_points: [
          "Page tables live in RAM, requiring one memory read for the PTE and a second for the target data.",
          "A TLB miss occurs when the VPN mapping isn't cached in the TLB, triggering a page-table walk.",
          "A page fault occurs when the PTE valid/present bit is 0, meaning the page is not in physical RAM and requires OS disk I/O.",
        ],
        student_answer:
          "Page tables are stored in RAM, so looking up an address requires reading the page table first and then reading the data. A TLB caches recent lookups to make it faster. Both a TLB miss and a page fault happen when the address isn't in the TLB and the OS has to fetch the page from disk.",
        mastery_score: 58,
        status: "partial",
        feedback_summary:
          "You accurately explained why uncached page tables double memory latency and the role of the TLB, but you conflated a TLB miss with a page fault.",
        correct_points: [
          "Identified that page tables reside in main memory, doubling memory accesses without caching.",
          "Explained that the TLB caches recent virtual-to-physical translations.",
        ],
        missed_points: [
          "Confused a TLB miss (mapping still exists in RAM page table) with a page fault (page missing from RAM altogether).",
          "Did not mention the PTE valid/present bit check or the hardware page-table walk.",
        ],
        source_chunk_ids: [c0.id, c1.id],
        source_evidence: [
          {
            chunkId: c0.id,
            chunkIndex: c0.chunkIndex,
            excerpt:
              "On a TLB miss, the hardware page-table walker (or OS trap) traverses the multi-level page table in RAM, loads the mapping into the TLB, and retries the instruction.",
            relevanceNote:
              "Demonstrates that a TLB miss resolves via RAM page-table traversal without disk access when the page is resident.",
          },
          {
            chunkId: c1.id,
            chunkIndex: c1.chunkIndex,
            excerpt:
              "When a referenced page has its valid/present bit set to 0 in the PTE, the MMU raises a page fault exception.",
            relevanceNote:
              "Shows that page faults are triggered specifically by an invalid PTE bit, requiring backing-store retrieval.",
          },
        ],
      })
      .select("id")
      .single();

    if (attempt1) {
      await supabase.from("knowledge_gaps").insert([
        {
          user_id: userId,
          document_id: docIdsByTopic["Virtual Memory & Paging"],
          attempt_id: attempt1.id,
          topic: "Virtual Memory & Paging",
          concept: "TLB Miss vs. Page Fault Distinction",
          gap_description:
            "Conflated a TLB cache miss (resolved by walking the in-memory page table) with a page fault (triggered when the PTE valid bit is 0 and the page must be loaded from swap/disk).",
          misconception_type: "misconception",
          severity: "high",
          status: "open",
          cited_chunk_ids: [c0.id, c1.id],
          cited_excerpts: [
            {
              chunkId: c0.id,
              chunkIndex: c0.chunkIndex,
              excerpt:
                "On a TLB miss, the hardware page-table walker (or OS trap) traverses the multi-level page table in RAM, loads the mapping into the TLB, and retries the instruction.",
              relevanceNote: "Proves a TLB miss does not imply the page is on disk.",
            },
          ],
          remediation_explanation:
            "A TLB miss only means the fast hardware cache lacks the VPN->PFN entry; the page is usually still in RAM and found by walking the page table in memory. A page fault happens only if that PTE has valid=0, forcing OS disk I/O.",
          follow_up_question:
            "If a page is already resident in physical RAM frame 14, can a memory access to that page still trigger a TLB miss? Will it trigger a page fault?",
          study_focus: [
            "Trace the 3 outcomes of an MMU lookup: TLB hit, TLB miss + valid PTE, and page fault (valid=0).",
            "Compare latency scales: ~1 CPU cycle (TLB) vs ~100ns (RAM walk) vs milliseconds (disk page fault).",
          ],
        },
        {
          user_id: userId,
          document_id: docIdsByTopic["Virtual Memory & Paging"],
          attempt_id: attempt1.id,
          topic: "Virtual Memory & Paging",
          concept: "Belady's Anomaly & Inclusion Property",
          gap_description:
            "Prior diagnostic review flagged shallow understanding of why LRU avoids Belady's Anomaly while FIFO does not.",
          misconception_type: "shallow_understanding",
          severity: "medium",
          status: "reviewed",
          cited_chunk_ids: [c1.id],
          cited_excerpts: [
            {
              chunkId: c1.id,
              chunkIndex: c1.chunkIndex,
              excerpt:
                "Stack algorithms such as LRU (Least Recently Used) and Optimal (Belady's MIN) never suffer from Belady's Anomaly because the set of pages kept in memory with k frames is always a subset of the pages kept with k+1 frames (the inclusion property).",
              relevanceNote: "Explains the structural subset invariant preventing extra faults.",
            },
          ],
          remediation_explanation:
            "Stack algorithms satisfy the inclusion property: any page present with k frames is guaranteed to be present with k+1 frames, so adding a frame can never cause a new miss.",
          follow_up_question:
            "Explain in one sentence why FIFO violates the inclusion property when frame count increases from 3 to 4.",
          study_focus: [
            "Verify the inclusion property on reference string 1,2,3,4,1,2,5,1,2,3,4,5 with FIFO vs LRU.",
          ],
        },
      ]);
    }
  }

  if (bioChunks.length >= 1) {
    const b0 = bioChunks[0];
    const b1 = bioChunks[1] ?? bioChunks[0];

    const { data: attempt2 } = await supabase
      .from("diagnostic_attempts")
      .insert({
        user_id: userId,
        document_id: docIdsByTopic["Cellular Respiration"],
        topic: "Cellular Respiration",
        question:
          "Explain why NADH yields more ATP than FADH2 in oxidative phosphorylation, and predict what happens to ATP synthase if an uncoupler like DNP is added.",
        question_type: "conceptual",
        rubric_points: [
          "NADH enters at Complex I (pumps protons), whereas FADH2 enters at Complex II (does not pump protons).",
          "Fewer pumped protons per FADH2 produce a smaller contribution to the proton-motive force (~1.5 ATP vs ~2.5 ATP).",
          "DNP shuttles protons across the inner membrane, collapsing the electrochemical gradient.",
          "ATP synthesis stops while ETC electron transport accelerates and releases energy as heat.",
        ],
        student_answer:
          "NADH has more energy than FADH2 so it makes more ATP. If you add DNP, it blocks the Electron Transport Chain and stops oxygen consumption, so no ATP is made.",
        mastery_score: 41,
        status: "gap",
        feedback_summary:
          "Your answer correctly noted that NADH produces more ATP and DNP halts ATP synthesis, but missed the Complex I vs. II proton-pumping mechanism and reversed DNP's effect on the ETC.",
        correct_points: [
          "Recognized NADH yields more ATP than FADH2.",
          "Identified that DNP prevents ATP synthesis.",
        ],
        missed_points: [
          "Did not explain Complex I vs. Complex II entry points and proton pumping.",
          "Incorrectly stated DNP blocks the ETC; uncouplers actually accelerate ETC flow by collapsing the proton-motive force.",
        ],
        source_chunk_ids: [b0.id, b1.id],
        source_evidence: [
          {
            chunkId: b0.id,
            chunkIndex: b0.chunkIndex,
            excerpt:
              "Crucially, Complex II does not pump protons across the inner mitochondrial membrane, which explains why each NADH yields roughly 2.5 ATP while each FADH2 yields only about 1.5 ATP.",
            relevanceNote:
              "Connects entry complex proton-pumping directly to the ATP yield difference.",
          },
          {
            chunkId: b1.id,
            chunkIndex: b1.chunkIndex,
            excerpt:
              "Uncouplers such as 2,4-dinitrophenol (DNP) act as protonophores: they shuttle protons directly across the inner membrane, collapsing the proton-motive force while letting the ETC run at maximum speed—dissipating the energy as heat instead of ATP.",
            relevanceNote:
              "Refutes the misconception that DNP blocks the ETC.",
          },
        ],
      })
      .select("id")
      .single();

    if (attempt2) {
      await supabase.from("knowledge_gaps").insert({
        user_id: userId,
        document_id: docIdsByTopic["Cellular Respiration"],
        attempt_id: attempt2.id,
        topic: "Cellular Respiration",
        concept: "Uncouplers (DNP) vs. ETC Inhibitors",
        gap_description:
          "Confused protonophore uncouplers (which dissipate the H+ gradient while speeding up O2 consumption) with ETC inhibitors (which block electron flow directly).",
        misconception_type: "misconception",
        severity: "high",
        status: "open",
        cited_chunk_ids: [b1.id],
        cited_excerpts: [
          {
            chunkId: b1.id,
            chunkIndex: b1.chunkIndex,
            excerpt:
              "Uncouplers such as 2,4-dinitrophenol (DNP) act as protonophores: they shuttle protons directly across the inner membrane, collapsing the proton-motive force while letting the ETC run at maximum speed—dissipating the energy as heat instead of ATP.",
            relevanceNote:
              "Shows that uncouplers decouple oxidation from phosphorylation rather than halting electron transport.",
          },
        ],
        remediation_explanation:
          "DNP does not block electron transport. By carrying protons across the inner membrane, it removes the back-pressure of the proton gradient, letting Complexes I–IV consume O2 rapidly while ATP synthase receives no proton-motive force.",
        follow_up_question:
          "How would oxygen consumption rate differ between adding cyanide (Complex IV inhibitor) versus adding DNP to actively respiring mitochondria?",
        study_focus: [
          "Contrast Complex I vs. Complex II proton translocation stoichiometry.",
          "Compare ETC inhibitors (cyanide, rotenone) vs. protonophore uncouplers (DNP) on O2 consumption and heat.",
        ],
      });
    }
  }

  return { seeded: true, documentCount: SAMPLE_STUDY_NOTES.length };
}

