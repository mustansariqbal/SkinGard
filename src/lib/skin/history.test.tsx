import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveScan, useDeleteScan } from "./history";
import { demoQuality } from "./quality";
import { scanStore, type StoredScan } from "./store";

const { from, getUser, isCloudConfigured } = vi.hoisted(() => ({
  from: vi.fn(),
  getUser: vi.fn(),
  isCloudConfigured: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from, auth: { getUser } } }));
vi.mock("@/integrations/supabase/availability", () => ({ isCloudConfigured }));

vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ user: { id: "user" }, loading: false }) }));

const scan: StoredScan = {
  id: "test-scan",
  createdAt: "2026-01-01T00:00:00Z",
  thumbnail: "",
  quality: demoQuality(),
  result: {
    overall: 72,
    signals: { hydration: 72 },
    confidence: "high",
    provider: "simulated",
    analyzedAt: "2026-01-01T00:00:00Z",
  },
};

describe("scan history", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    scanStore.remove(scan.id);
  });

  it("saves a guest scan on this device without contacting the cloud", async () => {
    isCloudConfigured.mockReturnValue(false);
    await expect(saveScan(scan, new QueryClient())).resolves.toBe(scan.id);
    expect(scanStore.get(scan.id)).toEqual(scan);
    expect(getUser).not.toHaveBeenCalled();
  });

  it("invalidates cached history after saving an account scan", async () => {
    isCloudConfigured.mockReturnValue(true);
    getUser.mockResolvedValue({ data: { user: { id: "user" } } });
    from.mockImplementation((table: string) =>
      table === "scans"
        ? {
            insert: () => ({
              select: () => ({ single: async () => ({ data: { id: "cloud-scan" } }) }),
            }),
          }
        : {
            select: () => ({
              eq: () => ({ maybeSingle: async () => ({ data: { insights_consent: false } }) }),
            }),
          },
    );
    const queryClient = new QueryClient();
    queryClient.setQueryData(["scans", "user"], []);

    await expect(saveScan(scan, queryClient)).resolves.toBe("cloud-scan");
    expect(queryClient.getQueryState(["scans", "user"])?.isInvalidated).toBe(true);
    expect(scanStore.get(scan.id)).toBeNull();
  });

  it("never silently switches an account scan to device storage", async () => {
    isCloudConfigured.mockReturnValue(true);
    getUser.mockResolvedValue({ data: { user: { id: "user" } } });
    from.mockReturnValue({
      insert: () => ({
        select: () => ({ single: async () => ({ error: { code: "42501" } }) }),
      }),
    });
    await expect(saveScan(scan, new QueryClient(), "user")).rejects.toThrow(
      "saved to your account",
    );
    expect(scanStore.get(scan.id)).toBeNull();
  });

  it("keeps cached history when the server cannot confirm a deletion", async () => {
    from.mockReturnValue({
      delete: () => ({
        eq: () => ({ select: () => ({ maybeSingle: async () => ({ data: null }) }) }),
      }),
    });
    const queryClient = new QueryClient();
    const queryKey = ["scans", "user"];
    queryClient.setQueryData(queryKey, [scan]);
    const { result } = renderHook(useDeleteScan, {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });

    await expect(result.current(scan.id)).rejects.toThrow("Could not confirm");
    expect(queryClient.getQueryData(queryKey)).toEqual([scan]);
  });
});
