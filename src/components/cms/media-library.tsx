import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, MEDIA_BUCKET } from "@/lib/cms/model";

const mediaQuery = ["cms", "media"];
const trashBucket = "cms-media-trash";
const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
};

export function MediaLibrary({ onChoose }: { onChoose?: (url: string) => void }) {
  const queryClient = useQueryClient();
  const [batch, setBatch] = useState(0);
  const [inTrash, setInTrash] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{ name: string; permanent: boolean }>();
  const permanent = pendingDelete?.permanent ?? false;
  const browsingTrash = !onChoose && inTrash;
  const [message, setMessage] = useState("");
  const bucket = supabase.storage.from(browsingTrash ? trashBucket : MEDIA_BUCKET);
  function showTrash(open: boolean) {
    setInTrash(open);
    setBatch(0);
    setMessage("");
  }
  const media = useQuery({
    queryKey: [...mediaQuery, browsingTrash, batch, Boolean(onChoose)],
    queryFn: async (): Promise<{
      files: { name: string }[];
      used: string[];
      purging: string[];
    }> => {
      const { data, error } = await bucket.list("", {
        limit: 25,
        offset: batch * 24,
        sortBy: { column: "created_at", order: "desc" },
      });
      if (error) throw error;
      const files = data.filter((file) => !!file.id);
      if (onChoose || !files.length) return { files, used: [], purging: [] };
      const names = files.map(({ name }) => name);
      if (browsingTrash) {
        const { data: reservations, error } = await supabase
          .from("cms_media_trash")
          .select("object_name")
          .in("object_name", names)
          .eq("purging", true);
        if (error) throw error;
        return { files, used: [], purging: reservations.map(({ object_name }) => object_name) };
      }
      const usage = await supabase.rpc("cms_used_media", { names });
      if (usage.error) throw usage.error;
      return { files, used: usage.data ?? [], purging: [] };
    },
  });

  const move = useMutation({
    mutationFn: async ({ name, restore }: { name: string; restore: boolean }) => {
      if (restore) {
        const existing = await supabase.rpc("cms_restore_media_state", { name });
        if (existing.error) throw existing.error;
        if (existing.data) return;
      } else {
        const reservation = await supabase.rpc("cms_reserve_media_trash", { name });
        if (reservation.error) throw reservation.error;
      }
      const from = restore ? trashBucket : MEDIA_BUCKET;
      const to = restore ? MEDIA_BUCKET : trashBucket;
      const { error } = await supabase.storage
        .from(from)
        .move(name, name, { destinationBucket: to });
      if (error) throw error;
      if (restore) {
        const restored = await supabase.rpc("cms_restore_media_state", { name });
        if (restored.error) throw restored.error;
        if (!restored.data)
          throw new Error("The restored image could not be found in the library.");
      }
    },
    onSuccess: (_, { restore }) => {
      setPendingDelete(undefined);
      if (batch > 0 && media.data?.files.length === 1) setBatch(batch - 1);
      setMessage(restore ? "Image restored to the library." : "Image moved to Trash.");
    },
    onError: (error) => {
      setPendingDelete(undefined);
      setMessage(error.message || "Could not move the image.");
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: mediaQuery }),
  });
  const purge = useMutation({
    mutationFn: async (name: string) => {
      const reservation = await supabase.rpc("cms_reserve_media_purge", { name });
      if (reservation.error) throw reservation.error;
      if (!reservation.data) return;

      const { data, error } = await supabase.storage.from(trashBucket).remove([name]);
      if (error) throw error;
      if (!data?.length) {
        const remaining = await supabase.rpc("cms_reserve_media_purge", { name });
        if (remaining.error) throw remaining.error;
        if (remaining.data) throw new Error("The image is still in Trash. Please try again.");
      }
    },
    onSuccess: () => {
      setPendingDelete(undefined);
      if (batch > 0 && media.data?.files.length === 1) setBatch(batch - 1);
      setMessage("Image permanently deleted.");
    },
    onError: (error) => {
      setPendingDelete(undefined);
      setMessage(error.message || "Could not permanently delete the image.");
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: mediaQuery }),
  });

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const extension = extensions[file.type];
      if (!extension || file.size < 1 || file.size > MAX_IMAGE_BYTES) {
        throw new Error("Choose a JPG, PNG, WebP, AVIF or GIF image up to 8 MB.");
      }
      const base =
        file.name
          .replace(/\.[^.]+$/, "")
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, "-")
          .slice(0, 45) || "image";
      const name = `${base}-${crypto.randomUUID()}.${extension}`;
      const { error } = await bucket.upload(name, file, {
        contentType: file.type,
        upsert: false,
        cacheControl: "300",
      });
      if (error) throw error;
      return bucket.getPublicUrl(name).data.publicUrl;
    },
    onSuccess: (url) => {
      setBatch(0);
      setMessage("Image uploaded.");
      void queryClient.invalidateQueries({ queryKey: mediaQuery });
      onChoose?.(url);
    },
    onError: (error) => setMessage(error.message || "Image upload failed."),
  });

  const files = media.data?.files ?? [];
  const busy = move.isPending || purge.isPending;
  return (
    <div className="space-y-5">
      {!onChoose && (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-pressed={!browsingTrash}
            disabled={busy}
            onClick={() => showTrash(false)}
          >
            Images
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-pressed={browsingTrash}
            disabled={busy}
            onClick={() => showTrash(true)}
          >
            Trash
          </Button>
        </div>
      )}
      {!browsingTrash && (
        <div>
          <label className="grid max-w-sm gap-2 text-sm font-medium">
            Upload public image
            <Input
              type="file"
              accept={IMAGE_TYPES}
              disabled={upload.isPending || busy}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) {
                  setMessage("");
                  upload.mutate(file);
                }
              }}
            />
          </label>
          <p className="mt-2 text-xs text-muted-foreground">
            JPG, PNG, WebP, AVIF or GIF, up to 8 MB. Anyone with the image URL can open it.
          </p>
        </div>
      )}
      <p className="text-sm" role="status">
        {upload.isPending
          ? "Uploading…"
          : purge.isPending
            ? "Deleting image…"
            : move.isPending
              ? "Moving image…"
              : message}
      </p>
      {media.isPending && <p className="text-sm">Loading media…</p>}
      {media.isError && (
        <p role="alert" className="text-sm text-destructive">
          {media.error.message}
        </p>
      )}
      {media.isSuccess && files.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {browsingTrash ? "Trash is empty." : "No images uploaded yet."}
        </p>
      )}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {files.slice(0, 24).map((file) => {
          const url = bucket.getPublicUrl(file.name).data.publicUrl;
          const label = mediaLabel(file.name);
          const used = media.data?.used.includes(file.name);
          return (
            <li key={file.name} className="min-w-0 space-y-2 rounded-lg border p-2">
              {!browsingTrash && (
                <img
                  className="aspect-square w-full rounded bg-muted object-contain"
                  src={url}
                  alt=""
                  loading="lazy"
                />
              )}
              <p className="truncate text-xs" title={label}>
                {label}
              </p>
              {browsingTrash ? (
                <div className="flex flex-wrap items-center gap-1">
                  {!media.data?.purging.includes(file.name) && (
                    <Button
                      size="sm"
                      variant="outline"
                      type="button"
                      disabled={busy}
                      aria-label={`Restore ${label}`}
                      onClick={() => {
                        setMessage("");
                        move.mutate({ name: file.name, restore: true });
                      }}
                    >
                      Restore
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    type="button"
                    disabled={busy}
                    className="text-destructive"
                    aria-label={`Permanently delete ${label}`}
                    onClick={() => setPendingDelete({ name: file.name, permanent: true })}
                  >
                    Permanently delete
                  </Button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    type="button"
                    aria-label={`${onChoose ? "Use" : "Copy link to"} ${label}`}
                    onClick={() => {
                      if (onChoose) onChoose(url);
                      else
                        void navigator.clipboard.writeText(url).then(
                          () => setMessage("Image link copied."),
                          () => setMessage("Could not copy the image link."),
                        );
                    }}
                  >
                    {onChoose ? "Use image" : "Copy link"}
                  </Button>
                  {!onChoose &&
                    (used ? (
                      <span className="px-2 text-xs text-muted-foreground">In use</span>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        aria-label={`Delete ${label}`}
                        onClick={() => setPendingDelete({ name: file.name, permanent: false })}
                      >
                        Delete
                      </Button>
                    ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {(batch > 0 || files.length > 24) && (
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy || batch === 0}
            onClick={() => setBatch(batch - 1)}
          >
            Previous
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy || files.length <= 24}
            onClick={() => setBatch(batch + 1)}
          >
            Next
          </Button>
        </div>
      )}
      {!onChoose && (
        <Dialog
          open={!!pendingDelete}
          onOpenChange={(open) => {
            if (!open && !busy) setPendingDelete(undefined);
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{permanent ? "Permanently delete image?" : "Delete image?"}</DialogTitle>
              <DialogDescription>
                {pendingDelete && mediaLabel(pendingDelete.name)}{" "}
                {permanent
                  ? "will be permanently deleted. This action cannot be undone."
                  : "will move to Trash. You can restore it there."}
              </DialogDescription>
            </DialogHeader>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setPendingDelete(undefined)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={!pendingDelete || busy}
                onClick={() => {
                  if (pendingDelete) {
                    setMessage("");
                    if (permanent) purge.mutate(pendingDelete.name);
                    else move.mutate({ name: pendingDelete.name, restore: false });
                  }
                }}
              >
                {permanent ? "Permanently delete" : "Move to Trash"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function mediaLabel(name: string) {
  return name.replace(/-[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}(?=\.)/i, "");
}

export function MediaUrlField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-2">
      <label className="grid gap-2 text-sm font-medium">
        {label}
        <Input
          type="url"
          inputMode="url"
          placeholder="https://"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button type="button" variant="outline" size="sm">
            Browse media
          </Button>
        </DialogTrigger>
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Choose an image for {label.toLowerCase()}</DialogTitle>
          </DialogHeader>
          <MediaLibrary
            onChoose={(url) => {
              onChange(url);
              setOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
