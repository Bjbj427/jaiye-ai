# Jaiye — Ask Jide anything

Jaiye is a free multi-provider AI chat app built with Next.js, Supabase Auth/Postgres, and an OpenAI-compatible failover router. Every provider in the default chain has a free tier (or a zero-cost route), and no card is required to run the app.

## Features

- **Ask Jide chat** with streaming replies, markdown, code blocks, guest history and synced Supabase history.
- **11-provider failover router**: Token Harbor, Gemini, OpenRouter, Groq, DeepSeek, Qwen, NVIDIA NIM, Cerebras, SambaNova, Mistral, BeatAPI. If one model is busy, rate-limited or failing, Jaiye automatically moves to the next.
- **Power modes**: Low (500 tokens), Medium (1,100), High (2,048), Max (3-model council + merge), Ultra (5-model council + merge).
- **Optional model picker**: leave the top-bar model on **Auto**, or pick any configured provider/model. In Low/Medium/High it is tried first (with failover); in Max/Ultra it becomes the council lead.
- **Auth**: Google OAuth, GitHub OAuth and email/password through Supabase (row-level security on saved conversations).
- **Landing page** with live conversation preview, feature cards, power modes, prompt chips and light/dark theme.

## Structure

```
app/                 Next.js routes (thin wrappers), API routes, metadata
frontend/            All UI (chat, landing, auth, settings, theme, local history)
lib/ai-providers.ts  Provider registry, failover router, power tiers, council merge
lib/supabase.ts      Supabase browser client
app/api/chat         POST streaming chat endpoint
app/api/models       GET configured provider/model list (no secrets)
supabase/schema.sql  conversations table + RLS + grants
public/jaiye-logo.png
```

Old Kiro sandbox files were removed from the main project; the new `frontend/` UI is the only frontend. A local backup clone (`../aysec-ai-clone`) keeps the pre-cleanup copy.

## Run locally

Requirements: Node.js 20.9+, npm, and a Supabase project for auth/cloud history (optional for guest chatting).

```bash
npm install
copy .env.example .env.local   # then fill in provider keys
npm run dev
```

Open http://localhost:3000 (chat) or http://localhost:3000/welcome (landing).

### Environment variables

Copy `.env.example` to `.env.local` and add the keys you have. Common ones:

```env
DEEPSEEK_API_KEY=
TOKENHARBOR_API_KEY=
GEMINI_API_KEY=
OPENROUTER_API_KEY=
GROQ_API_KEY=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

Provider order can be changed with `AI_PROVIDER_ORDER` (see `.env.example`). Model lists can be overridden per provider with `*_MODELS`. Set `AI_COUNCIL=off` to force a single model even on Max/Ultra.

### DeepSeek

The official DeepSeek key is used through `https://api.deepseek.com` when `DEEPSEEK_API_KEY` is set and has balance. Selecting a DeepSeek model in the model picker tries it first. Token Harbor's free DeepSeek V4.1 Flash route stays first in the default order because it costs nothing while its free allowance lasts.

## Supabase setup

1. Create a free project at https://supabase.com and copy the Project URL + anon/public key into `.env.local`.
2. Run `supabase/schema.sql` in the SQL editor (creates `conversations`, RLS policies and grants).
3. Authentication → URL Configuration: Site URL `http://localhost:3000`; Redirect URLs `http://localhost:3000/**`.
4. Authentication → Providers: enable Email, Google and GitHub. Both OAuth apps use the callback `https://<project-ref>.supabase.co/auth/v1/callback`.

Never put a Supabase service-role key in a `NEXT_PUBLIC_` variable or in browser code. `.env.local` is gitignored — never commit it.

## Adding providers

Edit `PROVIDER_DEFS` and `DEFAULT_ORDER` in `lib/ai-providers.ts`. A provider needs `keyEnv`, `baseUrlEnv`, `defaultBaseURL`, `modelsEnv`, `defaultModels`, and optionally `sharedCooldown`, `headers` and `extraBody`.

## Limits / notes

- Free tiers have rate limits and quotas; failover spreads load but is not unlimited.
- Set provider spending limits/alerts where available. Jaiye does not require paid plans.
- Before opening to the public, add request rate limiting, abuse protection and monitoring.
- AI can make mistakes. Check important code before using it.
