import { definePlugin } from "nitro";
import { scheduledPartnerSync } from "./sync.server";

export default definePlugin((app) => {
  app.hooks.hook("cloudflare:scheduled", ({ controller, env }) => {
    if (controller.cron !== "*/15 * * * *") return;
    const secret =
      env &&
      typeof env === "object" &&
      "PARTNER_FEED_CONNECTIONS" in env &&
      typeof env.PARTNER_FEED_CONNECTIONS === "string"
        ? env.PARTNER_FEED_CONNECTIONS
        : undefined;
    return scheduledPartnerSync(controller.scheduledTime, secret);
  });
});
