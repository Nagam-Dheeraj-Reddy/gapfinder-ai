export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) return false;
  if (url.includes("your-project-id") || anonKey.includes("your-supabase")) {
    return false;
  }

  return true;
}

export function getMissingEnvSummary(): string[] {
  const missing: string[] = [];

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const hasAiKey =
    Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()) ||
    Boolean(process.env.OPENAI_API_KEY?.trim());

  if (!url || url.includes("your-project-id")) {
    missing.push("NEXT_PUBLIC_SUPABASE_URL");
  }
  if (!anonKey || anonKey.includes("your-supabase")) {
    missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  }
  if (!serviceKey || serviceKey.includes("your-supabase")) {
    missing.push("SUPABASE_SERVICE_ROLE_KEY");
  }
  if (!hasAiKey) {
    missing.push("GOOGLE_GENERATIVE_AI_API_KEY or OPENAI_API_KEY");
  }

  return missing;
}

