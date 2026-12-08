import { createClient } from "@supabase/supabase-js";
import { getRequest } from "@tanstack/react-start/server";
import type { Database } from "@/integrations/supabase/types";

export async function requirePartnerAdmin() {
  const token = getRequest()
    .headers.get("authorization")
    ?.match(/^Bearer ([\w.-]{1,8192})$/i)?.[1];
  if (!token) throw new Error("Sign in to the CMS.");
  const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
  const publicKey =
    process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !publicKey) throw new Error("CMS authentication is unavailable.");
  const client = createClient<Database>(url, publicKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user || data.user.is_anonymous)
    throw new Error("Sign in with a registered account.");
  const role = await client.rpc("has_role", { _user_id: data.user.id, _role: "admin" });
  if (role.error || !role.data) throw new Error("CMS admin access is required.");
}
