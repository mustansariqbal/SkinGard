import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { MediaLibrary } from "./media-library";

const { fromBucket, fromTable, rpc, remove } = vi.hoisted(() => ({
  fromBucket: vi.fn(),
  fromTable: vi.fn(),
  rpc: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from: fromBucket }, from: fromTable, rpc },
}));

it("permanently deletes the selected Trash image only after explicit confirmation", async () => {
  const name = "fixture-12515900-1234-4000-8200-235804876543.jpg";
  let deleted = false;
  fromBucket.mockImplementation((bucket: string) => ({
    list: async () => ({
      data: bucket === "cms-media-trash" && !deleted ? [{ id: "fixture", name }] : [],
      error: null,
    }),
    getPublicUrl: () => ({ data: { publicUrl: "" } }),
    remove,
  }));
  fromTable.mockReturnValue({
    select: () => ({ in: () => ({ eq: async () => ({ data: [], error: null }) }) }),
  });
  rpc.mockResolvedValue({ data: true, error: null });
  remove.mockImplementation(async () => {
    deleted = true;
    return { data: [{ name }], error: null };
  });

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MediaLibrary />
    </QueryClientProvider>,
  );

  expect(screen.queryByRole("button", { name: /permanently delete/i })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Trash" }));
  const trigger = await screen.findByRole("button", { name: "Permanently delete fixture.jpg" });
  fireEvent.click(trigger);

  const dialog = () => within(screen.getByRole("dialog", { name: "Permanently delete image?" }));
  expect(
    dialog().getByText(/fixture\.jpg will be permanently deleted.*cannot be undone/i),
  ).toBeVisible();
  fireEvent.click(dialog().getByRole("button", { name: "Cancel" }));
  expect(rpc).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();

  fireEvent.click(trigger);
  fireEvent.click(dialog().getByRole("button", { name: "Permanently delete" }));
  expect(await screen.findByText("Image permanently deleted.")).toBeVisible();
  expect(rpc).toHaveBeenCalledOnce();
  expect(rpc).toHaveBeenCalledWith("cms_reserve_media_purge", { name });
  expect(fromBucket).toHaveBeenCalledWith("cms-media-trash");
  expect(remove).toHaveBeenCalledExactlyOnceWith([name]);
  expect(await screen.findByText("Trash is empty.")).toBeVisible();
});
