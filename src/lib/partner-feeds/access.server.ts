import { z } from "zod";

const identity = z.object({ id: z.string().uuid(), is_anonymous: z.boolean().optional() });
const adminRows = z.array(z.object({ role: z.literal("admin") }));

export async function partnerAdminStatus(request: Request): Promise<200 | 401 | 403 | 503> {
  const token = request.headers.get("authorization")?.match(/^Bearer ([\w.-]{1,8192})$/i)?.[1];
  if (!token) return 401;
  const base = import.meta.env["VITE_SUPABASE_URL"] || process.env["SUPABASE_URL"];
  const key =
    import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] || process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!base || !key) return 503;
  const headers = { apikey: key, Authorization: `Bearer ${token}` };
  try {
    const auth = await fetch(new URL("/auth/v1/user", base), { headers });
    if (auth.status === 401 || auth.status === 403) return 401;
    if (!auth.ok) return 503;
    const user = identity.safeParse(await auth.json());
    if (!user.success || user.data.is_anonymous) return 401;
    const rolesUrl = new URL("/rest/v1/user_roles", base);
    rolesUrl.search = new URLSearchParams({
      select: "role",
      user_id: `eq.${user.data.id}`,
      role: "eq.admin",
      limit: "1",
    }).toString();
    const roles = await fetch(rolesUrl, { headers });
    if (!roles.ok) return roles.status === 401 || roles.status === 403 ? 403 : 503;
    const rows = adminRows.safeParse(await roles.json());
    return rows.success && rows.data.length === 1 ? 200 : 403;
  } catch {
    return 503;
  }
}
