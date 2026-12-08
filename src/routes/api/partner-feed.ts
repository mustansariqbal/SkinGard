import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { partnerAdminStatus } from "@/lib/partner-feeds/access.server";
import { partnerConnections, syncPartner } from "@/lib/partner-feeds/sync.server";

const input = z.object({ partnerId: z.string().uuid(), sync: z.boolean() });
const reply = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

export const Route = createFileRoute("/api/partner-feed")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const origin = request.headers.get("origin");
        if (origin && origin !== new URL(request.url).origin)
          return reply({ error: "Invalid origin." }, 403);
        const access = await partnerAdminStatus(request);
        if (access !== 200)
          return reply(
            {
              error:
                access === 503
                  ? "CMS access verification is unavailable."
                  : access === 401
                    ? "Sign in to the CMS again."
                    : "CMS admin access is required.",
            },
            access,
          );
        const length = Number(request.headers.get("content-length"));
        if (!Number.isFinite(length) || length > 1024)
          return reply({ error: "Invalid request." }, 400);
        const raw = await request.text().catch(() => "");
        const payload =
          raw.length <= 1024
            ? input.safeParse(
                await Promise.resolve()
                  .then(() => JSON.parse(raw))
                  .catch(() => null),
              )
            : null;
        if (!payload?.success) return reply({ error: "Invalid request." }, 400);
        const { partnerId, sync } = payload.data;
        try {
          const connections = partnerConnections();
          const provider = connections[partnerId]?.provider ?? null;
          const connection = !provider
            ? "unconfigured"
            : process.env["SUPABASE_SERVICE_ROLE_KEY"] && process.env["SUPABASE_URL"]
              ? "ready"
              : "database-unconfigured";
          if (!sync || connection !== "ready") return reply({ provider, connection, error: null });
          return reply({ provider, connection, ...(await syncPartner(partnerId, connections)) });
        } catch (error) {
          return reply({
            provider: null,
            connection: "error",
            error: error instanceof Error ? error.message : "Partner sync failed.",
          });
        }
      },
    },
  },
});
