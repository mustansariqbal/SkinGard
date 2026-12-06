import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { analyzeSkinPhoto, configuredVision } from "@/lib/skinAnalyzer";
import { visionPayload } from "@/lib/skin/vision-schema";
import { SIGNALS } from "@/lib/skin/signals";
import { rgbGradeNotes } from "@/lib/skinVision";

function reply(payload: unknown, status = 200) {
  return Response.json(payload, { status, headers: { "Cache-Control": "no-store" } });
}

async function readLimitedJson(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0;
  let payload = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) return JSON.parse(payload + decoder.decode());
    size += value.length;
    if (size > 355_000) {
      await reader.cancel();
      return null;
    }
    payload += decoder.decode(value, { stream: true });
  }
}

export const Route = createFileRoute("/api/analyze")({
  server: {
    handlers: {
      GET: () => reply({ provider: configuredVision()?.provider ?? null }),
      POST: async ({ request }) => {
        const config = configuredVision();
        if (!config) return reply({ error: "On-device analysis is available." }, 503);
        const authorization = request.headers.get("authorization");
        const token = authorization?.match(/^Bearer ([\w.-]{1,8192})$/i)?.[1];
        if (!token) return reply({ error: "Sign in to use vision analysis." }, 401);
        try {
          const { data, error } = await supabase.auth.getUser(token);
          if (error || !data.user || data.user.is_anonymous) {
            return reply({ error: "Sign in with a registered account." }, 401);
          }
        } catch {
          return reply({ error: "Could not verify your sign-in." }, 503);
        }
        const raw = await readLimitedJson(request).catch(() => null);
        const parsed = visionPayload.safeParse(raw);
        if (!parsed.success) return reply({ error: "A consented cropped JPEG is required." }, 400);
        if (parsed.data.provider !== config.provider) return reply({ error: "Vision provider changed. Review your consent." }, 409);
        try {
          const scores = await analyzeSkinPhoto(parsed.data.photo, parsed.data.metrics, config);
          return reply({
            provider: config.provider,
            scores,
            signals: SIGNALS.map(({ key, ingredientFamilies }) => ({
              key,
              score: scores[key] ?? null,
              explanation: scores[key] === undefined ? "The photo did not support an estimate for this signal." : rgbGradeNotes[key],
              ingredientFamilies: scores[key] === undefined ? [] : ingredientFamilies,
            })),
          });
        } catch {
          return reply({ error: "Vision analysis is unavailable. Continue with on-device estimates." }, 502);
        }
      },
    },
  },
});
