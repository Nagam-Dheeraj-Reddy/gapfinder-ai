import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";

const PatchGapSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["open", "reviewed", "resolved"]),
});

export async function GET(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const statusFilter = searchParams.get("status");
    const topicFilter = searchParams.get("topic");

    let query = supabase
      .from("knowledge_gaps")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (
      statusFilter &&
      ["open", "reviewed", "resolved"].includes(statusFilter)
    ) {
      query = query.eq("status", statusFilter);
    }

    if (topicFilter && topicFilter !== "all") {
      query = query.eq("topic", topicFilter);
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json(
        { error: "Unable to fetch knowledge gaps." },
        { status: 500 }
      );
    }

    return NextResponse.json({ gaps: data ?? [] });
  } catch {
    return NextResponse.json(
      { error: "Unexpected error fetching knowledge gaps." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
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
    const parsed = PatchGapSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid gap status update." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("knowledge_gaps")
      .update({ status: parsed.data.status })
      .eq("id", parsed.data.id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: "Could not update knowledge gap status." },
        { status: 500 }
      );
    }

    return NextResponse.json({ gap: data });
  } catch {
    return NextResponse.json(
      { error: "Unexpected error updating knowledge gap." },
      { status: 500 }
    );
  }
}

