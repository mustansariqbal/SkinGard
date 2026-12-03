import { useMatches } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  EMPTY_PAGE,
  EMPTY_SETTINGS,
  SUPPORT_EMAIL,
  type SiteSettings,
  type CmsBlock,
  type CmsImage,
  type CmsPage,
} from "@/lib/cms/model";

export function useCmsPage(): CmsPage {
  return useMatches({
    select: (matches) => {
      const data = matches.at(-1)?.loaderData;
      return data && typeof data === "object" && "copy" in data ? (data as CmsPage) : EMPTY_PAGE;
    },
  });
}

export function useSiteSettings() {
  return useMatches({
    select: (matches) => (matches[0]?.loaderData as SiteSettings | undefined) ?? EMPTY_SETTINGS,
  });
}

export function SupportContact() {
  const email = useSiteSettings().supportEmail || SUPPORT_EMAIL;
  return <a href={`mailto:${email}`}>{email}</a>;
}

export function CmsText({ field, children }: { field: string; children: ReactNode }) {
  const page = useCmsPage();
  return page.copy[field] || children;
}

const shapes = {
  original: "",
  wide: "aspect-video",
  square: "aspect-square",
  portrait: "aspect-[4/5]",
};

export function CmsPicture({ image, className }: { image: CmsImage; className?: string }) {
  if (!image.url) return null;
  return (
    <img
      src={image.url}
      alt={image.alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      style={{ objectPosition: image.position }}
      className={cn("block w-full rounded-lg object-cover", shapes[image.aspect], className)}
    />
  );
}

export function ContentBlocks({ blocks, hero }: { blocks: CmsBlock[]; hero?: CmsImage }) {
  if (!hero?.url && blocks.length === 0) return null;
  return (
    <div className="mx-auto max-w-5xl space-y-10 px-5 py-12 lg:px-8">
      {hero && <CmsPicture image={hero} />}
      {blocks.map((block) => (
        <section key={block.id} className="space-y-4">
          {block.title && <h2 className="font-serif text-3xl">{block.title}</h2>}
          <CmsPicture image={block.image} />
          {block.body && (
            <p className="whitespace-pre-wrap leading-7 text-muted-foreground">{block.body}</p>
          )}
          {block.linkUrl && block.linkLabel && (
            <a
              href={block.linkUrl}
              className="font-medium text-primary underline underline-offset-4"
              rel="noreferrer"
            >
              {block.linkLabel}
            </a>
          )}
        </section>
      ))}
    </div>
  );
}

export function CmsSections({ customHero = false }: { customHero?: boolean }) {
  const page = useCmsPage();
  return <ContentBlocks blocks={page.blocks} hero={customHero ? undefined : page.heroImage} />;
}
