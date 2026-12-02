"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Loader2, Sparkles } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/db/supabase-browser";

interface AuthFormProps {
  redirectTo?: string;
  initialError?: string | null;
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function AuthForm({
  redirectTo = "/dashboard",
  initialError = null,
}: AuthFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(null);

  const isBusy = loading || googleLoading || demoLoading;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isBusy) return;

    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      const supabase = createSupabaseBrowserClient();

      if (mode === "signin") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (signInError) {
          throw new Error(signInError.message);
        }

        router.push(redirectTo);
        router.refresh();
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });

        if (signUpError) {
          throw new Error(signUpError.message);
        }

        if (data.session) {
          router.push(redirectTo);
          router.refresh();
        } else {
          setNotice(
            "Account created. Check your inbox to confirm your email before signing in."
          );
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Authentication failed. Please check your credentials."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    if (isBusy) return;

    setError(null);
    setNotice(null);
    setGoogleLoading(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const callbackUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        redirectTo
      )}`;

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl,
        },
      });

      if (oauthError) {
        throw new Error(oauthError.message);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not start Google sign-in. Ensure Google OAuth is enabled in Supabase."
      );
      setGoogleLoading(false);
    }
  }

  async function handleDemoSignIn() {
    if (isBusy) return;

    setError(null);
    setNotice(null);
    setDemoLoading(true);

    try {
      let demoEmail = "demo@gapfinder.ai";
      let demoPass = "GapFinder@1234";

      const seedRes = await fetch("/api/seed-demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "demo" }),
      });

      const seedJson = (await seedRes.json()) as {
        email?: string;
        password?: string;
        error?: string;
        missingServiceRole?: boolean;
      };

      if (!seedRes.ok && !seedJson.missingServiceRole) {
        throw new Error(
          seedJson.error || "Failed preparing the Demo Student account."
        );
      }

      if (seedJson.email && seedJson.password) {
        demoEmail = seedJson.email;
        demoPass = seedJson.password;
      }

      const supabase = createSupabaseBrowserClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: demoEmail,
        password: demoPass,
      });

      if (signInError) {
        if (seedJson.missingServiceRole) {
          throw new Error(
            "Demo user does not exist yet and SUPABASE_SERVICE_ROLE_KEY is missing in .env.local. Add SUPABASE_SERVICE_ROLE_KEY or create an account via Sign Up."
          );
        }
        throw new Error(signInError.message);
      }

      router.push(redirectTo);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not sign into the demo student account."
      );
    } finally {
      setDemoLoading(false);
    }
  }

  return (
    <div className="w-full max-w-[420px] rounded-2xl border border-slate-200 bg-white p-7 shadow-xs">
      <div className="mb-6">
        <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
          Diagnostic Workspace
        </p>
        <h1 className="font-editorial mt-1 text-2xl font-semibold text-slate-900">
          {mode === "signin" ? "Sign in to GapFinder AI" : "Create your account"}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Study notes, embeddings, and gap history stay private to your account.
        </p>
      </div>

      {/* Quick OAuth & Demo Actions */}
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={isBusy}
          className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-all duration-150 hover:bg-slate-50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {googleLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-slate-600" />
              Redirecting to Google...
            </>
          ) : (
            <>
              <GoogleIcon />
              Continue with Google
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleDemoSignIn}
          disabled={isBusy}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-700 transition-all duration-150 hover:bg-slate-100 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {demoLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-slate-600" />
              Signing in...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4 text-slate-600" />
              Demo Student Sign-In
            </>
          )}
        </button>
      </div>

      {/* Single-line non-wrapping divider */}
      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-slate-200" />
        <span className="whitespace-nowrap text-[11px] font-medium tracking-wide text-slate-400 uppercase">
          or continue with email
        </span>
        <span className="h-px flex-1 bg-slate-200" />
      </div>

      {/* Mode Switcher */}
      <div className="mb-4 grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-1">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => {
            setMode("signin");
            setError(null);
            setNotice(null);
          }}
          className={`rounded-lg py-1.5 text-sm font-medium transition-all duration-150 active:scale-[0.99] ${
            mode === "signin"
              ? "bg-white text-slate-900 shadow-2xs"
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          disabled={isBusy}
          onClick={() => {
            setMode("signup");
            setError(null);
            setNotice(null);
          }}
          className={`rounded-lg py-1.5 text-sm font-medium transition-all duration-150 active:scale-[0.99] ${
            mode === "signup"
              ? "bg-white text-slate-900 shadow-2xs"
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          Sign Up
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label
            htmlFor="email"
            className="block text-xs font-medium text-slate-700"
          >
            Email address
          </label>
          <input
            id="email"
            type="email"
            required
            disabled={isBusy}
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="student@university.edu"
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm text-slate-900 outline-none transition-colors focus:border-slate-900 focus:bg-white disabled:opacity-60"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-xs font-medium text-slate-700"
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={6}
            disabled={isBusy}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm text-slate-900 outline-none transition-colors focus:border-slate-900 focus:bg-white disabled:opacity-60"
          />
        </div>

        <button
          type="submit"
          disabled={isBusy}
          className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-all duration-150 hover:bg-slate-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {mode === "signin" ? "Signing in..." : "Creating account..."}
            </>
          ) : (
            <>
              {mode === "signin" ? "Sign In" : "Create Account"}
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}
