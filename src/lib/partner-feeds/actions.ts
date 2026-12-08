import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const partnerFeed = createServerFn({ method: "POST" })
  .inputValidator(z.object({ partnerId: z.string().uuid(), sync: z.boolean() }))
  .handler(async ({ data }) => {
    const { requirePartnerAdmin } = await import("./access.server");
    await requirePartnerAdmin();
    const { partnerConnections, syncPartner } = await import("./sync.server");
    try {
      const connections = partnerConnections();
      const provider = connections[data.partnerId]?.provider ?? null;
      const connection =
        provider && process.env["SUPABASE_SERVICE_ROLE_KEY"] && process.env["SUPABASE_URL"]
          ? ("ready" as const)
          : provider
            ? ("database-unconfigured" as const)
            : ("unconfigured" as const);
      if (!data.sync || connection !== "ready") return { provider, connection, error: null };
      return { provider, connection, ...(await syncPartner(data.partnerId, connections)) };
    } catch (error) {
      return {
        provider: null,
        connection: "error" as const,
        error: error instanceof Error ? error.message : "Partner sync failed.",
      };
    }
  });
