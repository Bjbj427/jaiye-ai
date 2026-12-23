# Jaiye (Ask Jide) — Frontend

All UI work happens in this folder. The backend (chat API + AI provider failover) lives outside it.

## Pages

| Route | File | What it shows |
| --- | --- | --- |
| `/` | `frontend/page.tsx` | Chat screen: collapsible sidebar, chat search, welcome screen, message bubbles, composer, power selector, theme toggle. |
| `/welcome` | `frontend/landing.tsx` | Jaiye landing page: hero, council preview, features, power modes, how it works, prompt chips, theme toggle. |
| `/login` | `frontend/login.tsx` → `auth-form.tsx` | Google/GitHub OAuth buttons + email/password log in (Supabase). |
| `/signup` | `frontend/signup.tsx` → `auth-form.tsx` | Google/GitHub OAuth buttons + create account (Supabase). |
| `/forgot-password` | `frontend/forgot-password.tsx` → `auth-form.tsx` | Send password reset link. |
| `/reset-password` | `frontend/reset-password.tsx` → `auth-form.tsx` | Choose a new password after reset link. |
| `/settings` | `frontend/settings.tsx` | Theme picker (match device / light / dark), account status, change password. |

## Shared helpers

| File | What it controls |
| --- | --- |
| `frontend/globals.css` | All styling: light/dark theme variables, sidebar, chat bubbles, composer, auth cards, landing page. |
| `frontend/theme.ts` | Saves/loads the theme choice in `localStorage` under `aysec-theme`. |
| `frontend/local-history.ts` | Guest chat history in `localStorage` (`aysec-conversations`, last 30 chats). Used when Supabase is not configured or nobody is signed in. |
| `frontend/brand.tsx` | Shared `Brand` / `BrandMark` (name: **Jaiye**, action phrase: **Ask Jide**). The logo lives at `public/jaiye-logo.png` and is used as a CSS mask (`currentColor`) so it adapts to light/dark themes. |

## Wiring only (don't edit for UI)

- `app/page.tsx`, `app/welcome/page.tsx`, `app/login/page.tsx`, `app/signup/page.tsx`, `app/forgot-password/page.tsx`, `app/reset-password/page.tsx`, `app/settings/page.tsx` — thin re-exports of the matching `frontend/*` files.
- `app/layout.tsx` — loads `frontend/globals.css` and page metadata.
- `app/api/chat/route.ts` — backend chat endpoint.
- `lib/` — backend logic (AI provider router, Supabase client).

## Notes

- Frontend talks to the backend with `fetch("/api/chat")` (POST JSON `{ messages, power, model }`). `model` is optional; omit it for Auto.
- `GET /api/models` lists configured provider/model pairs (no secrets). The top-bar model picker is optional and saved in `localStorage` as `jaiye-model`; Auto is the default.
  - Picking a model on `low` / `medium` / `high` tries that model first, then fails over normally.
  - Picking a model on `max` / `ultra` makes it the council lead; councillors still come from other providers.
- `power` comes from the top-bar selector (`POWER_OPTIONS` in `page.tsx`) and is saved in `localStorage` as `aysec-power`. Default is `max`.
  - `low` / `medium` / `high`: one model, 500 / 1100 / 2048 max output tokens.
  - `max` (default): 3 models answer in parallel, a lead model merges them.
  - `ultra`: 5 models answer in parallel, a lead model merges them.
- Response is streamed plain text; provider info comes from headers `X-AI-Provider`, `X-AI-Provider-Label`, `X-AI-Model`, `X-AI-Fallback-Count`, `X-AI-Mode`, `X-AI-Power`, `X-AI-Council-Labels`.
- Auth/history: with Supabase keys in `.env.local`, signed-in chats sync to Supabase; without keys, guests still chat and their history is saved locally in the browser. Auth pages show a hint if Supabase is missing.
- Landing prompt chips link to `/?q=...`; the chat page reads `q` and prefills the composer.
- Theme: light by default, dark follows your system unless you pick one in the sidebar or `/settings`.
- Dev server: `npx next dev -p 3000` from `aysec-ai/` → http://localhost:3000. The old Kiro sandbox was removed; `frontend/` is the only UI.

## Google & GitHub login (one-time free setup)

The buttons call `supabase.auth.signInWithOAuth({ provider: "google" | "github" })`. They work once Supabase is connected and the providers are enabled:

1. Create a free Supabase project and add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to `aysec-ai/.env.local` (then restart `npm run dev`).
2. Run `supabase/schema.sql` in the Supabase SQL editor (creates the `conversations` table + RLS).
3. **Google**: in Google Cloud Console → APIs & Services → OAuth consent screen (External, add your email as test user) → Credentials → Create OAuth client ID (Web application). Add authorized redirect URI
   `https://<project-ref>.supabase.co/auth/v1/callback`. Paste the Client ID + Secret into Supabase Dashboard → Authentication → Providers → Google → Enable.
4. **GitHub**: GitHub → Settings → Developer settings → OAuth Apps → New OAuth App. Homepage URL `http://localhost:3000`, Authorization callback URL
   `https://<project-ref>.supabase.co/auth/v1/callback`. Paste Client ID + Secret into Supabase → Authentication → Providers → GitHub → Enable.
5. Supabase → Authentication → URL Configuration: Site URL `http://localhost:3000`; Redirect URLs: `http://localhost:3000/**` (add your production URL too later).

No card is needed for Supabase's free tier or for Google/GitHub OAuth apps.
