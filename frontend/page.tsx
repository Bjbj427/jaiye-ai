"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import Link from "next/link";
import remarkGfm from "remark-gfm";
import {
  ArrowUp,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Plus,
  Settings as SettingsIcon,
  Sun,
  UserPlus,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  loadLocalConversations,
  saveLocalConversation,
  type LocalConversation,
  type LocalMessage,
} from "./local-history";
import { Brand } from "./brand";
import { applyStoredTheme, resolvedTheme, saveTheme } from "./theme";

type Message = LocalMessage;
type Conversation = LocalConversation;

type ProviderInfo = {
  id: string;
  label: string;
  model: string;
  fallbacks: number;
  mode: "single" | "council";
  councilLabels: string[];
};

type ModelOption = {
  key: string;
  providerId: string;
  providerLabel: string;
  model: string;
};

const POWER_OPTIONS = [
  { value: "low", label: "Low · 1 model" },
  { value: "medium", label: "Medium · 1 model" },
  { value: "high", label: "High · 1 model" },
  { value: "max", label: "Max · 3 + merge" },
  { value: "ultra", label: "Ultra · 5 + merge" },
];

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [user, setUser] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [answeredBy, setAnsweredBy] = useState<ProviderInfo | null>(null);
  const [power, setPower] = useState("max");
  const [models, setModels] = useState<ModelOption[]>([]);
  const [model, setModel] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  /* ── theme ── */
  useEffect(() => {
    applyStoredTheme();
    setTheme(resolvedTheme());
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    saveTheme(next);
  }

  /* ── power ── */
  useEffect(() => {
    const saved = window.localStorage.getItem("aysec-power");
    if (saved && POWER_OPTIONS.some((o) => o.value === saved)) setPower(saved);
  }, []);

  function changePower(value: string) {
    setPower(value);
    window.localStorage.setItem("aysec-power", value);
  }

  /* ── optional model picker (Auto is always the default) ── */
  useEffect(() => {
    let active = true;
    fetch("/api/models")
      .then((response) => (response.ok ? response.json() : { models: [] }))
      .then((data: { models?: ModelOption[] }) => {
        if (!active) return;
        const list = Array.isArray(data.models) ? data.models : [];
        setModels(list);
        const saved = window.localStorage.getItem("jaiye-model") || "";
        if (saved && !list.some((item) => item.key === saved)) {
          window.localStorage.removeItem("jaiye-model");
        } else if (saved) {
          setModel(saved);
        }
      })
      .catch(() => {
        if (active) setModels([]);
      });
    return () => {
      active = false;
    };
  }, []);

  function changeModel(value: string) {
    setModel(value);
    if (value) window.localStorage.setItem("jaiye-model", value);
    else window.localStorage.removeItem("jaiye-model");
  }

  /* ── prefill from landing prompt chips (?q=...) ── */
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q && q.trim()) setInput(q.trim());
  }, []);

  /* ── sidebar (mobile drawer) ── */
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  useEffect(() => {
    setOpen(window.innerWidth > 720);
  }, []);

  /* ── auth ── */
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => setUser(data.user?.id ?? null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user?.id ?? null);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  /* ── history: Supabase when signed in, local browser storage otherwise ── */
  useEffect(() => {
    if (!supabase || !user) {
      setConversations(loadLocalConversations());
      return;
    }
    supabase
      .from("conversations")
      .select("id,title,messages,updated_at")
      .order("updated_at", { ascending: false })
      .limit(30)
      .then(({ data, error: fetchError }) => {
        if (fetchError) setError("Could not load chat history. Check the Supabase SQL setup.");
        else setConversations((data ?? []) as Conversation[]);
      });
  }, [user]);

  useEffect(() => {
    // Only follow the reply if the reader is already near the bottom.
    const gap = document.documentElement.scrollHeight - window.scrollY - window.innerHeight;
    if (gap < 240 || messages.at(-1)?.content === "") {
      bottomRef.current?.scrollIntoView({ block: "end" });
    }
  }, [messages]);

  async function signOut() {
    await supabase?.auth.signOut();
    setMessages([]);
    setActiveId(null);
    setAnsweredBy(null);
  }

  async function saveConversation(nextMessages: Message[], id: string | null) {
    if (!supabase || !user) {
      const savedId = saveLocalConversation(nextMessages, id);
      setActiveId(savedId);
      setConversations(loadLocalConversations());
      return;
    }
    const title = nextMessages.find((message) => message.role === "user")?.content.slice(0, 55) || "New chat";
    if (id) {
      await supabase
        .from("conversations")
        .update({ title, messages: nextMessages, updated_at: new Date().toISOString() })
        .eq("id", id);
    } else {
      const { data } = await supabase
        .from("conversations")
        .insert({ user_id: user, title, messages: nextMessages })
        .select("id,title,messages,updated_at")
        .single();
      if (data) setActiveId(data.id);
    }
    const { data } = await supabase
      .from("conversations")
      .select("id,title,messages,updated_at")
      .order("updated_at", { ascending: false })
      .limit(30);
    if (data) setConversations(data as Conversation[]);
  }

  async function sendMessage(event?: FormEvent) {
    event?.preventDefault();
    const prompt = input.trim();
    if (!prompt || busy) return;
    const nextMessages: Message[] = [...messages, { role: "user", content: prompt }];
    setMessages([...nextMessages, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    setError("");
    setAnsweredBy(null);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages, power, model: model || undefined }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || "AI request failed.");
      }
      if (!response.body) throw new Error("Your browser could not read the AI response.");
      const usedProvider = response.headers.get("X-AI-Provider");
      if (usedProvider) {
        setAnsweredBy({
          id: usedProvider,
          label: response.headers.get("X-AI-Provider-Label") || usedProvider,
          model: response.headers.get("X-AI-Model") || "",
          fallbacks: Number(response.headers.get("X-AI-Fallback-Count") || 0),
          mode: response.headers.get("X-AI-Mode") === "council" ? "council" : "single",
          councilLabels: (response.headers.get("X-AI-Council-Labels") || "")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        });
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let answer = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        setMessages([...nextMessages, { role: "assistant", content: answer }]);
      }
      const finished: Message[] = [...nextMessages, { role: "assistant", content: answer }];
      setMessages(finished);
      await saveConversation(finished, activeId);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
      setMessages(nextMessages);
    } finally {
      setBusy(false);
    }
  }

  function newChat() {
    setMessages([]);
    setActiveId(null);
    setError("");
    setAnsweredBy(null);
    if (window.innerWidth <= 720) setOpen(false);
  }

  function openConversation(conversation: Conversation) {
    setMessages(conversation.messages ?? []);
    setActiveId(conversation.id);
    setAnsweredBy(null);
    setError("");
    if (window.innerWidth <= 720) setOpen(false);
  }

  function providerSummary(info: ProviderInfo) {
    const fb = info.fallbacks > 0 ? ` (fallback +${info.fallbacks})` : "";
    if (info.mode === "council") {
      const count = Math.max(1, info.councilLabels.length);
      const lead = info.label + (info.model ? ` · ${info.model}` : "");
      return ` · Council ×${count} → ${lead}${fb}`;
    }
    return ` · ${info.label}${info.model ? ` · ${info.model}` : ""}${fb}`;
  }

  const filteredConversations = conversations.filter((c) =>
    c.title.toLowerCase().includes(query.toLowerCase())
  );

  const modelGroups = Array.from(
    models.reduce((groups, item) => {
      const group = groups.get(item.providerLabel) ?? [];
      group.push(item);
      groups.set(item.providerLabel, group);
      return groups;
    }, new Map<string, ModelOption[]>())
  );

  return (
    <main className="app-shell">
      {open && (
        <aside className="sidebar">
          <div className="side-head">
            <Brand href="/welcome" />
            <button className="icon-button" aria-label="Close sidebar" onClick={() => setOpen(false)}>
              <X size={16} />
            </button>
          </div>
          <button className="side-item" onClick={newChat}>
            <Plus size={16} /> New chat
          </button>
          <input
            className="search"
            aria-label="Search chats"
            placeholder="Search chats"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="status">Recents</div>
          <div className="chat-list">
            {filteredConversations.map((conversation) => (
              <button
                key={conversation.id}
                className={`side-item ${conversation.id === activeId ? "active" : ""}`}
                onClick={() => openConversation(conversation)}
              >
                <span className="truncate">{conversation.title}</span>
              </button>
            ))}
          </div>
          <div className="auth-panel">
            <button className="side-item" type="button" onClick={toggleTheme}>
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
              {theme === "dark" ? "Light mode" : "Dark mode"}
            </button>
            <Link className="side-item" href="/settings">
              <SettingsIcon size={16} /> Settings
            </Link>
            {user ? (
              <button className="side-item" onClick={signOut}>
                <LogOut size={16} /> Sign out
              </button>
            ) : (
              <>
                <Link className="side-item" href="/login">
                  <LogIn size={16} /> Log in
                </Link>
                <Link className="side-item" href="/signup">
                  <UserPlus size={16} /> Sign up
                </Link>
              </>
            )}
          </div>
        </aside>
      )}

      <section className="main">
        <header className="topbar">
          {!open && (
            <button className="icon-button" aria-label="Open sidebar" onClick={() => setOpen(true)}>
              <Menu size={18} />
            </button>
          )}
          <div className="model-label">
            {conversations.find((c) => c.id === activeId)?.title ?? "Jaiye"}
            {answeredBy && <span>{providerSummary(answeredBy)}</span>}
          </div>
          <div className="topbar-controls">
            <select
              className="model-select"
              value={model}
              onChange={(e) => changeModel(e.target.value)}
              aria-label="Model (optional)"
              title="Optional: pick a model, or leave Auto to use the best available one"
            >
              <option value="">Model: Auto (best available)</option>
              {modelGroups.map(([provider, items]) => (
                <optgroup key={provider} label={provider}>
                  {items.map((item) => (
                    <option key={item.key} value={item.key}>{item.model}</option>
                  ))}
                </optgroup>
              ))}
            </select>
            <select
              className="power-select"
              value={power}
              onChange={(e) => changePower(e.target.value)}
              aria-label="Power mode"
            >
              {POWER_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </header>

        <div className="content">
          {messages.length === 0 ? (
            <div className="welcome">
              <h1>What are we building today?</h1>
              <p>Ask Jide</p>
            </div>
          ) : (
            messages.map((message, index) => (
              <article className={`message ${message.role}`} key={index}>
                <div className="avatar">{message.role === "user" ? "You" : "A"}</div>
                <div className="message-body">
                  {message.role === "assistant" ? (
                    message.content || (busy && index === messages.length - 1) ? (
                      message.content ? (
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
                      ) : (
                        <div className="thinking">Thinking…</div>
                      )
                    ) : null
                  ) : (
                    <p>{message.content}</p>
                  )}
                </div>
              </article>
            ))
          )}
          {error && <p role="alert" className="error">{error}</p>}
          <div ref={bottomRef} />
        </div>

        <div className="composer-wrap">
          <form className="composer" onSubmit={sendMessage}>
            <textarea
              rows={1}
              aria-label="Ask Jide"
              placeholder="Ask Jide"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  sendMessage();
                }
              }}
            />
            <button className="send-button" type="submit" aria-label="Send" disabled={busy || !input.trim()}>
              <ArrowUp size={18} />
            </button>
          </form>
          <p className="status" style={{ textAlign: "center", margin: "9px 0 0" }}>
            AI can make mistakes. Check important code before using it.
          </p>
        </div>
      </section>
    </main>
  );
}
