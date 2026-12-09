import { describe, expect, it, vi } from "vitest";
import { handlePartnerSnapshot } from "../../../supabase/functions/partner-stock-writer/handler";

const partner = "5a39e8b0-ee4a-4cb6-9e94-e6872bd660de";
const token = "1a".repeat(32);
const getSetting = (key: string) =>
  new Map([
    ["PARTNER_STOCK_WRITER_TOKEN", token],
    ["PARTNER_STOCK_WRITER_ALLOWLIST", `shopify:${partner}`],
    ["SUPABASE_URL", "https://database.example.test"],
    ["SUPABASE_SERVICE_ROLE_KEY", "sb_secret_test"],
  ]).get(key);

const snapshot = () => ({
  p_partner: partner,
  p_provider: "shopify",
  p_started: new Date().toISOString(),
  p_rows: [],
  p_duplicate_count: 0,
  p_error: null,
});
function request(body: unknown, secret = token) {
  return new Request("https://database.example.test/functions/v1/partner-stock-writer", {
    method: "POST",
    headers: { "x-partner-writer-token": secret },
    body: JSON.stringify(body),
  });
}

describe("restricted partner stock writer", () => {
  it("admits only the correct credential and an allowlisted provider and partner", async () => {
    const send = vi.fn<typeof fetch>();
    const { status } = await handlePartnerSnapshot(
      request(snapshot(), "a".repeat(64)),
      getSetting,
      send,
    );
    expect(status).toBe(401);
    expect(
      (
        await handlePartnerSnapshot(
          request({ ...snapshot(), p_provider: "amazon" }),
          getSetting,
          send,
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await handlePartnerSnapshot(
          request({ ...snapshot(), p_started: "2000-01-01" }),
          getSetting,
          send,
        )
      ).status,
    ).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });

  it("writes through the existing inventory-only RPC, with no credential in the returned response", async () => {
    const send = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }));
    const body = snapshot();
    const reply = await handlePartnerSnapshot(
      request({ ...body, other: "ignored" }),
      getSetting,
      send,
    );
    expect(reply.status).toBe(204);
    expect(await reply.text()).toBe("");
    expect(String(send.mock.calls[0][0])).toBe(
      "https://database.example.test/rest/v1/rpc/apply_partner_snapshot",
    );
    const sent = send.mock.calls[0][1];
    expect(JSON.parse(String(sent?.body))).toEqual(body);
    expect(new Headers(sent?.headers).get("apikey")).toBe("sb_secret_test");
    expect(new Headers(sent?.headers).has("authorization")).toBe(false);
  });
});
