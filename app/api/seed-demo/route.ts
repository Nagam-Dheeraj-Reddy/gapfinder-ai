import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/db/config";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/db/supabase-server";
import {
  DEMO_STUDENT_EMAIL,
  DEMO_STUDENT_PASSWORD,
  ensureDemoAuthUser,
  seedSampleDataForUser,
} from "@/lib/db/seed";

/**
 * Idempotent demo seeding endpoint.
 * - If invoked by an authenticated user, seeds sample notes/gaps into their account if empty.
 * - If invoked from the login page ("Demo Student Sign-In"), ensures demo@gapfinder.ai exists
 *   and is pre-populated with study notes, vector chunks, diagnostic attempts, and gaps.
 */
export async function POST(request: Request) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        {
          error:
            "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.",
        },
        { status: 400 }
      );
    }

    let mode: "demo" | "current_user" = "demo";
    try {
      const body = (await request.json()) as { mode?: string };
      if (body?.mode === "current_user") {
        mode = "current_user";
      }
    } catch {
      // Empty body defaults to demo provisioning
    }

    if (mode === "current_user") {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const result = await seedSampleDataForUser(supabase, user.id);
      return NextResponse.json({
        seeded: result.seeded,
        documentCount: result.documentCount,
      });
    }

    // Demo Student Sign-In provisioning requires SUPABASE_SERVICE_ROLE_KEY
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json(
        {
          error:
            "SUPABASE_SERVICE_ROLE_KEY is not configured in .env.local. Add it to auto-provision the Demo Student account, or sign up manually.",
          missingServiceRole: true,
        },
        { status: 400 }
      );
    }

    const demoUserId = await ensureDemoAuthUser();
    const admin = createSupabaseAdminClient();
    const result = await seedSampleDataForUser(admin, demoUserId);

    return NextResponse.json({
      email: DEMO_STUDENT_EMAIL,
      password: DEMO_STUDENT_PASSWORD,
      seeded: result.seeded,
      documentCount: result.documentCount,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to prepare demo environment.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

