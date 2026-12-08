import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

type PartnerFeedInput = { partnerId: string; sync: boolean };
const status = z.object({
  provider: z.enum(["amazon", "shopify"]).nullable(),
  connection: z.enum(["ready", "database-unconfigured", "unconfigured", "error"]),
  error: z.string().nullable(),
});

export async function partnerFeed(input: PartnerFeedInput) {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Sign in to the CMS.");
  const response = await fetch("/api/partner-feed", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${data.session.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    if (response.status === 401) throw new Error("Sign in to the CMS again.");
    if (response.status === 403) throw new Error("CMS admin access is required.");
    throw new Error("Could not verify access to the partner feed.");
  }
  return status.parse(await response.json());
}
