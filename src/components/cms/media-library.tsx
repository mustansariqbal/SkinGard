import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, MEDIA_BUCKET } from "@/lib/cms/model";

const mediaQuery = ["cms", "media"];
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
  const [message, setMessage] = useState("");
  const bucket = supabase.storage.from(MEDIA_BUCKET);
  const media = useQuery({
    queryKey: [...mediaQuery, batch],
    queryFn: async () => {
      const { data, error } = await bucket.list("", {
        limit: 25,
        offset: batch * 24,
        sortBy: { column: "created_at", order: "desc" },
      });
      if (error) throw error;
      return data;
    },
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
        cacheControl: "31536000",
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

  return (
    <div className="space-y-5">
      <div>
        <label className="grid max-w-sm gap-2 text-sm font-medium">
          Upload public image
          <Input
            type="file"
            accept={IMAGE_TYPES}
            disabled={upload.isPending}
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
        <p className="text-sm" role="status">
          {upload.isPending ? "Uploading…" : message}
        </p>
      </div>
      {media.isPending && <p className="text-sm">Loading media…</p>}
      {media.isError && (
        <p role="alert" className="text-sm text-destructive">
          {media.error.message}
        </p>
      )}
      {media.data?.length === 0 && (
        <p className="text-sm text-muted-foreground">No images uploaded yet.</p>
      )}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {media.data?.slice(0, 24).map((file) => {
          const url = bucket.getPublicUrl(file.name).data.publicUrl;
          const label = file.name.replace(/-[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}(?=\.)/i, "");
          return (
            <li key={file.id} className="min-w-0 space-y-2 rounded-lg border p-2">
              <img
                className="aspect-square w-full rounded bg-muted object-contain"
                src={url}
                alt=""
                loading="lazy"
              />
              <p className="truncate text-xs" title={label}>
                {label}
              </p>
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
            </li>
          );
        })}
      </ul>
      {(batch > 0 || (media.data?.length ?? 0) > 24) && (
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={batch === 0}
            onClick={() => setBatch(batch - 1)}
          >
            Previous
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={(media.data?.length ?? 0) <= 24}
            onClick={() => setBatch(batch + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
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
