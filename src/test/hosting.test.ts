import { describe, expect, it } from "vitest";
import server from "@/server";

const brandedOrigin = "https://www.skingrad.com";
const lovableOrigin = "https://custom-glow-genius.lovable.app";
const cmsOrigin = "https://cms.skingrad.com";

describe("SkinGrad hosting redirects", () => {
  it("sends the old admin URL to the CMS host", async () => {
    const response = await server.fetch(
      new Request(`${brandedOrigin}/admin/`),
      undefined,
      undefined,
    );
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(`${cmsOrigin}/admin`);
  });

  it("opens the CMS dashboard at the subdomain root and keeps site pages on the main host", async () => {
    const [home, publicPage] = await Promise.all([
      server.fetch(new Request(cmsOrigin), undefined, undefined),
      server.fetch(new Request(`${cmsOrigin}/products?ref=staff`), undefined, undefined),
    ]);
    expect(home.headers.get("location")).toBe(`${cmsOrigin}/admin`);
    expect(publicPage.headers.get("location")).toBe(`${brandedOrigin}/products?ref=staff`);
  });

  it("sends old website links to the branded origin with their path and query", async () => {
    const response = await server.fetch(
      new Request(`${lovableOrigin}/scan?ref=old`),
      undefined,
      undefined,
    );
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(`${brandedOrigin}/scan?ref=old`);
  });

  it("starts Google sign-in through the existing backend's broker", async () => {
    const path = "/~oauth/initiate";
    const params = new URLSearchParams({
      provider: "google",
      redirect_uri: `${brandedOrigin}/progress`,
      state: "5a2c",
    });
    const response = await server.fetch(
      new Request(`${brandedOrigin}${path}?${params}`),
      undefined,
      undefined,
    );
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(`${lovableOrigin}${path}?${params}`);
  });

  it("rejects a Google sign-in callback outside SkinGrad", async () => {
    const params = new URLSearchParams({
      provider: "google",
      redirect_uri: "https://example.org/progress",
      state: "5a2c",
    });
    const response = await server.fetch(
      new Request(`${brandedOrigin}/~oauth/initiate?${params}`),
      undefined,
      undefined,
    );
    expect(response.status).toBe(400);
    expect(response.headers.get("location")).toBeNull();
  });
});
