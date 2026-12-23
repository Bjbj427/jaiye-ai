"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Camera,
  Check,
  GitMerge,
  Globe,
  Mic,
  Moon,
  ShieldCheck,
  Sun,
  Zap,
} from "lucide-react";
import { Brand, BrandMark } from "./brand";
import { applyStoredTheme, resolvedTheme, saveTheme } from "./theme";

const MODELS = [
  { name: "Gemini", model: "gemini-3.5-flash-lite", color: "#4285f4" },
  { name: "Groq", model: "qwen3.8-27b", color: "#f55036" },
  { name: "Token Harbor", model: "deepseek-v4.1-flash", color: "#10b981" },
  { name: "OpenRouter", model: "nemotron:free", color: "#8b5cf6" },
];

const FEATURES = [
  {
    icon: <Zap size={18} />,
    title: "Never stuck on one model",
    body: "Jaiye keeps 11 free AI providers on tap. If one is rate-limited or down, it quietly hops to the next — you just get the answer.",
    tag: "Always-on failover",
  },
  {
    icon: <GitMerge size={18} />,
    title: "Council answers",
    body: "On Max and Ultra, three or five models think in parallel and a lead model merges the best into one clean reply.",
    tag: "Max & Ultra",
  },
  {
    icon: <Camera size={18} />,
    title: "Live camera vision",
    body: "Turn on your camera and ask Jide what it sees — useful for homework, error screens, parts, or anything in front of you.",
    tag: "Live AI",
  },
  {
    icon: <Globe size={18} />,
    title: "Browser research",
    body: "Give Jaiye a link or a question. It opens the page in a real browser, screenshots it, reads the text and answers from it.",
    tag: "Web + screenshots",
  },
  {
    icon: <Mic size={18} />,
    title: "Talk instead of typing",
    body: "Voice input turns your speech into a prompt. Hands-free voice and video calling are on the way next.",
    tag: "Voice",
  },
  {
    icon: <ShieldCheck size={18} />,
    title: "Free to start",
    body: "No card, no subscription. Chat as a guest with history saved in your browser, or sign in to sync across devices.",
    tag: "No card needed",
  },
];

const POWERS = [
  { name: "Low", models: "1", desc: "Quick answers, smallest token budget. Auto or pick any model.", detail: "500 max tokens" },
  { name: "Medium", models: "1", desc: "Everyday questions and short code.", detail: "1,100 max tokens" },
  { name: "High", models: "1", desc: "Longer explanations and debugging.", detail: "2,048 max tokens" },
  { name: "Max", models: "3", desc: "Three models answer, a lead merges.", detail: "Council + merge", featured: true },
  { name: "Ultra", models: "5", desc: "Five models for the hardest problems.", detail: "Deep council" },
];

const STEPS = [
  {
    title: "Ask in plain words",
    body: "Type or speak your question — code, explain, debug, plan, summarise or brainstorm.",
  },
  {
    title: "Jaiye picks the brains",
    body: "Your prompt goes to the best free models. On Max or Ultra they compare notes and merge a final answer.",
  },
  {
    title: "Get one clean reply",
    body: "Streamed straight to your screen, with the provider shown quietly in the top bar.",
  },
];

const PROMPTS = [
  "Build me a landing page",
  "Explain this error simply",
  "Summarise a long article",
  "Make a study plan for my exam",
  "What can you see in this photo?",
];

export default function Landing() {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    applyStoredTheme();
    setTheme(resolvedTheme());
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    saveTheme(next);
  }

  return (
    <div className="lp">
      <div className="lp-glow" aria-hidden />

      <nav className="lp-nav">
        <Brand />
        <div className="lp-links">
          <a href="#features">Features</a>
          <a href="#power">Power modes</a>
          <a href="#how">How it works</a>
        </div>
        <div className="lp-actions">
          <button className="lp-icon-btn" onClick={toggleTheme} aria-label="Toggle theme" type="button">
            {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
          </button>
          <Link href="/login" className="lp-ghost">Log in</Link>
          <Link href="/signup" className="lp-cta-sm">Get started</Link>
        </div>
      </nav>

      <header className="lp-hero">
        <div className="lp-badge">
          <span className="lp-pulse" />
          Free multi-model AI · no card needed
        </div>
        <h1>Ask <span className="lp-gradient">Jide</span> anything.</h1>
        <p className="lp-sub">
          One calm chat, many free AI models. Jaiye spreads your question across the best free
          providers, merges a council answer when you want more brainpower, and fails over
          automatically when a model is busy.
        </p>
        <div className="lp-hero-cta">
          <Link href="/" className="lp-cta">
            Start chatting free <ArrowRight size={16} />
          </Link>
          <a href="#how" className="lp-cta-ghost">See how it works</a>
        </div>
        <div className="lp-proof">
          <span><Check size={14} /> No card required</span>
          <span><Check size={14} /> 11 free providers on tap</span>
          <span><Check size={14} /> Chat, camera &amp; browser research</span>
        </div>

        <div className="lp-stage" aria-hidden>
          <div className="lp-stage-top">
            <span className="lp-dots"><i /><i /><i /></span>
            <span>Jaiye · Max mode</span>
            <span className="lp-live"><span className="lp-pulse" /> live failover</span>
          </div>
          <div className="lp-stage-body">
            <div className="lp-models">
              {MODELS.map((m) => (
                <div className="lp-model" key={m.name}>
                  <span className="lp-model-dot" style={{ background: m.color }} />
                  <div style={{ minWidth: 0 }}>
                    <div className="lp-model-name">{m.name}</div>
                    <div className="lp-model-sub">{m.model}</div>
                  </div>
                  <Check size={15} className="lp-model-check" />
                </div>
              ))}
            </div>
            <div className="lp-answer">
              <div className="lp-you">What can you do?</div>
              <div className="lp-jide">
                <BrandMark size={14} className="lp-jide-mark" />
                <div>
                  <strong>Jaiye</strong>
                  <p>
                    I route across free AI models, merge a council when you need depth, read web
                    pages in a real browser, and can look through your camera. Ask me anything.
                  </p>
                </div>
              </div>
              <div className="lp-meta">3 models merged · lead: Token Harbor · 1 fallback ready</div>
            </div>
          </div>
        </div>
      </header>

      <section className="lp-section" id="features">
        <div className="lp-head">
          <div className="lp-eyebrow">Everything in one chat</div>
          <h2>One assistant, many brains.</h2>
          <p>
            Jaiye pulls together the free AI tools we already wired up — so you get more
            reliability and more depth without paying for anything.
          </p>
        </div>
        <div className="lp-features">
          {FEATURES.map((f) => (
            <article className="lp-card" key={f.title}>
              <span className="lp-card-icon">{f.icon}</span>
              <h3>{f.title}</h3>
              <p>{f.body}</p>
              <small>{f.tag}</small>
            </article>
          ))}
        </div>
      </section>

      <section className="lp-section" id="power">
        <div className="lp-head">
          <div className="lp-eyebrow">Choose your brainpower</div>
          <h2>From quick reply to full council.</h2>
          <p>
            Pick a power mode right in the chat top bar. Multi-model merging kicks in at Max,
            and Ultra brings a five-model council for the hardest problems.
          </p>
        </div>
        <div className="lp-powers">
          {POWERS.map((p) => (
            <div className={`lp-power${p.featured ? " featured" : ""}`} key={p.name}>
              {p.featured && <span className="lp-power-tag">Most popular</span>}
              <span className="lp-power-name">{p.name}</span>
              <span className="lp-power-models">{p.models}×</span>
              <p>{p.desc}</p>
              <small>{p.detail}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="lp-section" id="how">
        <div className="lp-head">
          <div className="lp-eyebrow">How it works</div>
          <h2>Ask Jide. Get one clear answer.</h2>
          <p>No setup, no keys to manage. Leave the model on Auto, or pick one yourself.</p>
        </div>
        <div className="lp-steps">
          {STEPS.map((s, i) => (
            <div className="lp-step" key={s.title}>
              <span className="lp-step-num">{i + 1}</span>
              <h3>{s.title}</h3>
              <p>{s.body}</p>
            </div>
          ))}
        </div>
        <div className="lp-prompts">
          {PROMPTS.map((p) => (
            <Link className="lp-prompt" href={`/?q=${encodeURIComponent(p)}`} key={p}>
              {p} <ArrowRight size={13} />
            </Link>
          ))}
        </div>
      </section>

      <section className="lp-closing">
        <div className="lp-eyebrow" style={{ marginBottom: 10 }}>Voice, video &amp; more on the way</div>
        <h2>Start with a message.</h2>
        <p>
          Ask Jide to code, explain, debug or plan. Sign in with Google or GitHub when you
          want your chats synced everywhere.
        </p>
        <Link href="/" className="lp-cta" style={{ display: "inline-flex" }}>
          Ask Jide <ArrowRight size={16} />
        </Link>
      </section>

      <footer className="lp-footer">
        <span>© {new Date().getFullYear()} Jaiye · powered by free AI models</span>
        <div>
          <Link href="/">Chat</Link>
          <Link href="/login">Log in</Link>
          <Link href="/signup">Sign up</Link>
          <Link href="/settings">Settings</Link>
        </div>
      </footer>
    </div>
  );
}
