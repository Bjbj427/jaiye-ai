import { readTargets } from "@/lib/ai-providers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const models = readTargets().map((target) => ({
    key: target.key,
    providerId: target.providerId,
    providerLabel: target.providerLabel,
    model: target.model,
  }));

  return Response.json(
    { models },
    { headers: { "Cache-Control": "no-store" } }
  );
}
