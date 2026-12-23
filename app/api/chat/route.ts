import { NextRequest } from "next/server";
import { parsePower, startChatStream, type ChatMessage } from "@/lib/ai-providers";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_MESSAGES = 30;
const MAX_MESSAGE_CHARS = 20_000;
const MAX_TOTAL_CHARS = 60_000;

export async function POST(request: NextRequest) {
  let body: { messages?: unknown; power?: unknown; model?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return Response.json({ error: "Send at least one message." }, { status: 400 });
  }

  const rawMessages = body.messages as Array<{ role?: unknown; content?: unknown }>;
  const safeMessages: ChatMessage[] = rawMessages
    .filter(
      (message): message is { role: "user" | "assistant"; content: string } =>
        (message.role === "user" || message.role === "assistant") &&
        typeof message.content === "string" &&
        message.content.trim().length > 0
    )
    .map((message) => ({ role: message.role, content: message.content.trim() }));

  if (safeMessages.length === 0) {
    return Response.json({ error: "Send at least one message." }, { status: 400 });
  }

  const trimmedMessages = safeMessages.slice(-MAX_MESSAGES);
  const totalChars = trimmedMessages.reduce((sum, message) => sum + message.content.length, 0);
  if (
    trimmedMessages.some((message) => message.content.length > MAX_MESSAGE_CHARS) ||
    totalChars > MAX_TOTAL_CHARS
  ) {
    return Response.json(
      { error: "That conversation is too long for one request. Start a new chat or shorten the message." },
      { status: 413 }
    );
  }

  const power = parsePower(body.power);
  const preferredModel =
    typeof body.model === "string" && body.model.trim().length > 0
      ? body.model.trim().slice(0, 160)
      : undefined;
  const result = await startChatStream(trimmedMessages, request.signal, power, preferredModel);
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: result.status });
  }

  return new Response(result.stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Content-Type-Options": "nosniff",
      "X-AI-Provider": result.target.providerId,
      "X-AI-Provider-Label": result.target.providerLabel,
      "X-AI-Model": result.target.model,
      "X-AI-Fallback-Count": String(result.fallbackCount),
      "X-AI-Mode": result.mode,
      "X-AI-Power": power,
      "X-AI-Council-Labels": result.councillors.map((item) => item.providerLabel).join(", "),
    },
  });
}
