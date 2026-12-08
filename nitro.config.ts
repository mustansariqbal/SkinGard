import { defineNitroConfig } from "nitro/config";

export default defineNitroConfig({
  plugins: ["./src/lib/partner-feeds/cron.ts"],
  cloudflare: {
    wrangler: { triggers: { crons: ["*/15 * * * *"] } },
  },
});
