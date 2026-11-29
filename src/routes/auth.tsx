import { useState, type FormEvent } from "react";
import { Link, createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { ArrowRight, LockKeyhole } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  ssr: false,
  beforeLoad: async () => {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (!error && user) throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: [
      { title: "Sign in or create an account — Halo Mentor" },
      { name: "description", content: "Use your email to sign in to Halo Mentor and work on your expert-led training projects." },
      { property: "og:title", content: "Sign in — Halo Mentor" },
      { property: "og:description", content: "Create and judge preference data in your Halo Mentor workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    const normalizedEmail = email.trim();
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
        if (error) throw error;
        await navigate({ to: "/dashboard" });
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) throw error;
      if (data.session) {
        await navigate({ to: "/dashboard" });
      } else {
        setSuccessMessage("Check your email for a confirmation link. Your workspace will be ready after you confirm.");
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "We couldn't complete that request. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page page-wrap">
      <section className="auth-panel">
        <div className="auth-emblem"><LockKeyhole className="size-5 text-primary" aria-hidden="true" /></div>
        <p className="eyebrow">Your expert workspace</p>
        <h1 className="font-display text-4xl text-foreground">{mode === "signin" ? "Welcome back." : "Make room for your judgment."}</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">{mode === "signin" ? "Sign in with your email to continue." : "Create an account to start a mentor project."}</p>

        <form className="mt-8 space-y-5" onSubmit={submit}>
          <div className="space-y-2">
            <Label htmlFor="auth-email">Email</Label>
            <Input id="auth-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="auth-password">Password</Label>
            <Input id="auth-password" type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} required />
          </div>
          {errorMessage ? <p className="notice notice-warning" role="alert">{errorMessage}</p> : null}
          {successMessage ? <p className="notice notice-success" role="status">{successMessage}</p> : null}
          <Button type="submit" className="w-full justify-between" disabled={busy}>
            {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
            <ArrowRight aria-hidden="true" />
          </Button>
        </form>

        <div className="auth-switch">
          <span>{mode === "signin" ? "New to Halo Mentor?" : "Already have an account?"}</span>
          <Button type="button" variant="link" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setErrorMessage(null); setSuccessMessage(null); }}>
            {mode === "signin" ? "Create an account" : "Sign in"}
          </Button>
        </div>
        <Link to="/" className="auth-back">Back to Halo Mentor</Link>
      </section>
    </main>
  );
}