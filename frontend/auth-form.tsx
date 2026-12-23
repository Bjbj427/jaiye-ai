"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { Github } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Brand } from "./brand";
import { applyStoredTheme } from "./theme";

export type Mode = "login" | "signup" | "forgot" | "reset";
type OAuthProvider = "google" | "github";

const copy = {
  login: { title: "Welcome back", button: "Log in" },
  signup: { title: "Create your account", button: "Sign up" },
  forgot: { title: "Reset your password", button: "Send reset link" },
  reset: { title: "Choose a new password", button: "Save password" },
};

function GoogleIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.46H12v4.66h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.57-5.17 3.57-8.82Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3c-1.08.72-2.45 1.15-4.06 1.15-3.13 0-5.78-2.11-6.73-4.96H1.26v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.27 14.28a7.2 7.2 0 0 1 0-4.56v-3.1H1.26a12 12 0 0 0 0 10.76l4.01-3.1Z" />
      <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.6 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.26 6.62l4.01 3.1C6.22 6.88 8.87 4.77 12 4.77Z" />
    </svg>
  );
}

export default function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    applyStoredTheme();
  }, []);

  async function oauth(provider: OAuthProvider) {
    setNote("");
    if (!supabase) return setNote("Add your Supabase URL and anon key to .env.local first.");
    setBusy(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/` },
    });
    if (error) {
      setNote(error.message);
      setBusy(false);
    }
    // On success the browser is redirected to the provider; no further state change needed.
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setNote("");
    if (!supabase) return setNote("Add your Supabase URL and anon key to .env.local first.");
    setBusy(true);
    const origin = window.location.origin;
    const { error } =
      mode === "login" ? await supabase.auth.signInWithPassword({ email, password })
      : mode === "signup" ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: origin } })
      : mode === "forgot" ? await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/reset-password` })
      : await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setNote(error.message);
    else if (mode === "signup") setNote("Check your email to confirm your account, then log in.");
    else if (mode === "forgot") setNote("If that email has an account, a reset link is on its way.");
    else if (mode === "reset") setNote("Password updated. You can head back to chat.");
    else router.push("/");
  }

  const showOAuth = mode === "login" || mode === "signup";

  return (
    <main className="auth-page">
      <Brand />
      <form className="auth-card" onSubmit={submit}>
        <h1>{copy[mode].title}</h1>

        {showOAuth && (
          <>
            <div className="oauth-stack">
              <button type="button" className="oauth-button" onClick={() => oauth("google")} disabled={busy}>
                <GoogleIcon /> Continue with Google
              </button>
              <button type="button" className="oauth-button" onClick={() => oauth("github")} disabled={busy}>
                <Github size={17} /> Continue with GitHub
              </button>
            </div>
            <div className="divider">or continue with email</div>
          </>
        )}

        {mode !== "reset" && (
          <input type="email" required autoComplete="email" aria-label="Email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        )}
        {mode !== "forgot" && (
          <input type="password" required minLength={mode === "login" ? undefined : 8} autoComplete={mode === "login" ? "current-password" : "new-password"} aria-label="Password" placeholder={mode === "login" ? "Password" : "Password (8+ characters)"} value={password} onChange={(e) => setPassword(e.target.value)} />
        )}
        <button className="primary-button" disabled={busy}>{busy ? "Please wait…" : copy[mode].button}</button>
        {note && <p role="status" className="status">{note}</p>}
        {mode === "login" && <><Link href="/forgot-password">Forgot password?</Link><Link href="/signup">Create an account</Link></>}
        {mode === "signup" && <Link href="/login">I already have an account</Link>}
        {mode === "forgot" && <Link href="/login">Back to log in</Link>}
        {mode === "reset" && <Link href="/">Back to chat</Link>}
        <Link href="/welcome">About Jaiye</Link>
      </form>
    </main>
  );
}
