"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Brand } from "./brand";
import { applyStoredTheme, currentTheme, saveTheme, type ThemeChoice } from "./theme";

export default function Settings() {
  const [email, setEmail] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeChoice>("system");

  useEffect(() => {
    applyStoredTheme();
    setTheme(currentTheme());
    supabase?.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);

  function choose(next: ThemeChoice) {
    setTheme(next);
    saveTheme(next);
  }

  return (
    <main className="auth-page">
      <Brand />
      <div className="auth-card">
        <h1>Settings</h1>
        <label>
          Theme
          <select value={theme} onChange={(e) => choose(e.target.value as ThemeChoice)}>
            <option value="system">Match device</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
        {email ? (
          <>
            <p className="status">Signed in as {email}</p>
            <Link href="/reset-password">Change password</Link>
            <button
              className="primary-button"
              onClick={async () => {
                await supabase?.auth.signOut();
                setEmail(null);
              }}
            >
              Sign out
            </button>
          </>
        ) : (
          <Link href="/login">Log in</Link>
        )}
        <Link href="/welcome">About Jaiye</Link>
        <Link href="/">Back to chat</Link>
      </div>
    </main>
  );
}
