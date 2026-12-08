import { afterEach, describe, expect, it, vi } from "vitest";
import { partnerAdminStatus } from "./access.server";

const user = "8deac020-3554-41e2-a014-f6894a8f55b2";
const request = new Request("https://cms.skingrad.com/api/partner-feed", {
  headers: { Authorization: "Bearer sample.token.value" },
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("partner CMS authorization", () => {
  it("uses the signed-in user's own role, with the same auth headers for both checks", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://app.example.test");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "publishable");
    const send = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ id: user }))
      .mockResolvedValueOnce(Response.json([{ role: "admin" }]));
    vi.stubGlobal("fetch", send);
    await expect(partnerAdminStatus(request)).resolves.toBe(200);
    const roleUrl = new URL(String(send.mock.calls[1][0]));
    expect(roleUrl.pathname).toBe("/rest/v1/user_roles");
    expect(roleUrl.searchParams.get("user_id")).toBe(`eq.${user}`);
    expect(send.mock.calls[1][1]?.headers).toEqual({
      apikey: "publishable",
      Authorization: "Bearer sample.token.value",
    });
  });

  it("rejects valid non-admin accounts and refuses unauthenticated requests", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://app.example.test");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "publishable");
    const send = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ id: user }))
      .mockResolvedValueOnce(Response.json([]));
    vi.stubGlobal("fetch", send);
    await expect(partnerAdminStatus(request)).resolves.toBe(403);
    await expect(
      partnerAdminStatus(new Request("https://cms.skingrad.com/api/partner-feed")),
    ).resolves.toBe(401);
    expect(send).toHaveBeenCalledTimes(2);
  });
});
