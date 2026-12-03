import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { readEditorialDocument, saveEditorialDocument } from "@/lib/cms/data";
import {
  EMPTY_PAGE,
  EMPTY_SETTINGS,
  PAGE_KEYS,
  PAGES,
  SUPPORT_EMAIL,
  pageSchema,
  settingsSchema,
  type CmsBlock,
  type CmsImage,
  type CmsPage,
  type DocumentKey,
  type PageKey,
  type SiteSettings,
} from "@/lib/cms/model";
import { PAGE_COPY } from "@/lib/cms/page-copy";
import { SITE_ORIGIN } from "@/lib/skin/site-origins";
import { MediaLibrary, MediaUrlField } from "./media-library";
import { ContentBlocks } from "./published-content";

const selectStyle = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm";
const panelStyle = "space-y-5 rounded-xl border bg-card p-4 sm:p-6";
const nativeHero = new Set<PageKey>(["/", "/about", "/professionals"]);

export function SiteCms({ userId }: { userId: string }) {
  const [page, setPage] = useState<PageKey>("/");
  return (
    <section
      aria-labelledby="site-cms"
      className="my-8 rounded-2xl border bg-background p-4 sm:p-7"
    >
      <h2 id="site-cms" className="font-serif text-3xl">
        Website CMS
      </h2>
      <Tabs defaultValue="pages" className="mt-5">
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="pages">Pages & SEO</TabsTrigger>
          <TabsTrigger value="media">Media library</TabsTrigger>
          <TabsTrigger value="settings">Master settings</TabsTrigger>
        </TabsList>
        <TabsContent value="pages" className="mt-5 space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid max-w-md flex-1 gap-2 text-sm font-medium">
              Select a page
              <select
                className={selectStyle}
                value={page}
                onChange={(event) => setPage(event.target.value as PageKey)}
              >
                {PAGE_KEYS.map((path) => (
                  <option key={path} value={path}>
                    {PAGES[path].label} · {path}
                  </option>
                ))}
              </select>
            </label>
            {page !== "/results/$id" && (
              <Button asChild variant="outline">
                <a href={`${SITE_ORIGIN}${page}`} target="_blank" rel="noreferrer">
                  Open live page <ExternalLink />
                </a>
              </Button>
            )}
          </div>
          <DocumentLoader key={page} documentKey={page} userId={userId} />
        </TabsContent>
        <TabsContent value="media" className={`mt-5 ${panelStyle}`}>
          <MediaLibrary />
        </TabsContent>
        <TabsContent value="settings" className="mt-5">
          <DocumentLoader documentKey="settings" userId={userId} />
        </TabsContent>
      </Tabs>
    </section>
  );
}

type LoadedDocument = Awaited<ReturnType<typeof readEditorialDocument>>;
type Editable = CmsPage | SiteSettings;

function DocumentLoader({ documentKey, userId }: { documentKey: DocumentKey; userId: string }) {
  const query = useQuery({
    queryKey: ["cms", "document", userId, documentKey],
    queryFn: () => readEditorialDocument(documentKey),
    refetchOnWindowFocus: false,
  });
  if (query.isPending)
    return (
      <p role="status" className="text-sm">
        Loading the editor…
      </p>
    );
  if (!query.data)
    return (
      <div className={panelStyle}>
        <p role="alert" className="text-sm text-destructive">
          Couldn’t load the CMS document. {query.error?.message}
        </p>
        <Button type="button" variant="outline" onClick={() => void query.refetch()}>
          Retry
        </Button>
      </div>
    );
  return <DocumentEditor documentKey={documentKey} userId={userId} initial={query.data} />;
}

function DocumentEditor({
  documentKey,
  userId,
  initial,
}: {
  documentKey: DocumentKey;
  userId: string;
  initial: LoadedDocument;
}) {
  const queryClient = useQueryClient();
  const settings = documentKey === "settings";
  const schema = settings ? settingsSchema : pageSchema;
  const stored = schema.safeParse(initial.draft?.data ?? initial.published?.data ?? {});
  const [value, setValue] = useState<Editable>(() =>
    stored.success ? stored.data : settings ? EMPTY_SETTINGS : EMPTY_PAGE,
  );
  const [result, setResult] = useState<{ failure: boolean; message: string }>();
  const [revision, setRevision] = useState(initial.draft?.revision ?? null);
  const [published, setPublished] = useState(initial.published?.revision ?? null);
  const mutation = useMutation({
    mutationFn: async (publish: boolean) => {
      const parsed = schema.safeParse(value);
      if (!parsed.success) {
        const error = parsed.error.issues[0];
        throw new Error(`${error.path.join(" › ")}: ${error.message}`);
      }
      const data = parsed.data;
      if ("blocks" in data) {
        data.copy = Object.fromEntries(
          Object.entries(data.copy).filter(
            ([field, text]) => text && text !== PAGE_COPY[documentKey as PageKey][field],
          ),
        );
        for (const [index, block] of data.blocks.entries()) {
          if (Boolean(block.linkUrl) !== Boolean(block.linkLabel)) {
            throw new Error(`Section ${index + 1}: enter both a link label and link URL.`);
          }
        }
      }
      const nextRevision = await saveEditorialDocument(documentKey, data, revision, publish);
      return { data, nextRevision, publish };
    },
    onSuccess: ({ data, nextRevision, publish }) => {
      setValue(data);
      setRevision(nextRevision);
      if (publish) setPublished(nextRevision);
      const now = new Date().toISOString();
      queryClient.setQueryData<LoadedDocument>(
        ["cms", "document", userId, documentKey],
        (previous) => ({
          draft: { data, stage: "draft", revision: nextRevision, updated_at: now },
          published: publish
            ? { data, stage: "published", revision: nextRevision, updated_at: now }
            : previous?.published,
        }),
      );
      setResult({ failure: false, message: publish ? "Published to SkinGrad." : "Draft saved." });
    },
    onError: (error) =>
      setResult({
        failure: true,
        message: error.message || "The CMS could not save these changes.",
      }),
  });

  const status = published
    ? published === revision
      ? "Published"
      : "Unpublished draft changes"
    : revision
      ? "Draft saved"
      : "Using site defaults";

  return (
    <div className="space-y-5">
      <form onSubmit={(event) => event.preventDefault()} className="space-y-4">
        <fieldset disabled={mutation.isPending} className="space-y-4">
          {documentKey === "settings" ? (
            <SettingsEditor value={value as SiteSettings} onChange={setValue} />
          ) : (
            <PageEditor pageKey={documentKey} value={value as CmsPage} onChange={setValue} />
          )}
        </fieldset>
        <div className="flex flex-wrap items-center gap-3 border-t pt-4">
          <Button
            type="button"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate(false)}
          >
            Save draft
          </Button>
          <Button type="button" disabled={mutation.isPending} onClick={() => mutation.mutate(true)}>
            Publish changes
          </Button>
          <p className="text-sm text-muted-foreground">{mutation.isPending ? "Saving…" : status}</p>
        </div>
        {result && (
          <p
            className={result.failure ? "text-sm text-destructive" : "text-sm text-primary"}
            role={result.failure ? "alert" : "status"}
          >
            {result.message}
          </p>
        )}
        {result?.failure && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              void queryClient
                .fetchQuery({
                  queryKey: ["cms", "document", userId, documentKey],
                  queryFn: () => readEditorialDocument(documentKey),
                })
                .then(
                  (latest) => {
                    if (latest.draft?.revision === revision || (!latest.draft && !revision)) {
                      setResult({
                        failure: false,
                        message:
                          "You already have the latest saved version. Your edits are still in this form.",
                      });
                      return;
                    }
                    const parsed = schema.safeParse(
                      latest.draft?.data ?? latest.published?.data ?? {},
                    );
                    if (parsed.success) {
                      setValue(parsed.data);
                      setRevision(latest.draft?.revision ?? null);
                      setPublished(latest.published?.revision ?? null);
                      setResult({ failure: false, message: "Loaded the latest saved version." });
                    }
                  },
                  (error: Error) => setResult({ failure: true, message: error.message }),
                );
            }}
          >
            Load latest saved version
          </Button>
        )}
      </form>
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  max = 160,
  placeholder,
  multiline,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  max?: number;
  placeholder?: string;
  multiline?: boolean;
}) {
  const field = {
    value,
    maxLength: max,
    placeholder,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      onChange(event.target.value),
  };
  return (
    <label className="grid min-w-0 gap-2 text-sm font-medium">
      {label}
      {multiline ? <Textarea {...field} rows={4} /> : <Input {...field} />}
    </label>
  );
}

function PageEditor({
  pageKey,
  value,
  onChange,
}: {
  pageKey: PageKey;
  value: CmsPage;
  onChange: (page: CmsPage) => void;
}) {
  const [filter, setFilter] = useState("");
  const [preview, setPreview] = useState(false);
  const fields = Object.entries(PAGE_COPY[pageKey]).filter(
    ([field, original]) =>
      !filter ||
      `${field} ${original} ${value.copy[field] ?? ""}`
        .toLowerCase()
        .includes(filter.trim().toLowerCase()),
  );
  const update = <Key extends keyof CmsPage>(key: Key, next: CmsPage[Key]) =>
    onChange({ ...value, [key]: next });
  const updateBlock = (index: number, block: CmsBlock) =>
    update(
      "blocks",
      value.blocks.map((current, i) => (i === index ? block : current)),
    );
  const move = (from: number, to: number) => {
    const blocks = [...value.blocks];
    [blocks[from], blocks[to]] = [blocks[to], blocks[from]];
    update("blocks", blocks);
  };

  return (
    <Tabs defaultValue="copy">
      <TabsList className="h-auto flex-wrap justify-start">
        <TabsTrigger value="copy">Page text</TabsTrigger>
        <TabsTrigger value="layout">Images & sections</TabsTrigger>
        <TabsTrigger value="seo">Search & social</TabsTrigger>
      </TabsList>
      <TabsContent value="copy" className={panelStyle}>
        <p className="text-sm text-muted-foreground">
          Edit the text shown on this page. Clear an override to restore the original.
        </p>
        <TextField
          label="Find text on this page"
          value={filter}
          onChange={setFilter}
          placeholder="Search the current text"
        />
        {fields.length === 0 && <p className="text-sm text-muted-foreground">No matching text.</p>}
        <div className="max-h-[34rem] space-y-4 overflow-y-auto pr-2">
          {fields.map(([field, original]) => {
            const label = original.length > 86 ? `${original.slice(0, 83)}…` : original;
            const edit = (input: string) => {
              const copy = { ...value.copy };
              if (!input || input === original) delete copy[field];
              else copy[field] = input;
              update("copy", copy);
            };
            return (
              <div key={field} className="grid gap-2 border-t pt-3">
                <TextField
                  label={label}
                  value={value.copy[field] ?? original}
                  onChange={(text) => update("copy", { ...value.copy, [field]: text })}
                  max={7000}
                  multiline={original.length > 104}
                />
                {Object.hasOwn(value.copy, field) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="justify-self-start"
                    onClick={() => edit("")}
                  >
                    Restore original
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </TabsContent>
      <TabsContent value="layout" className={panelStyle}>
        <ImageFields
          label={nativeHero.has(pageKey) ? "Hero image" : "Editorial image"}
          value={value.heroImage}
          onChange={(image) => update("heroImage", image)}
          fixed={nativeHero.has(pageKey)}
        />
        <h3 className="font-semibold">Additional sections</h3>
        {value.blocks.map((block, index) => (
          <details
            key={block.id}
            className="rounded-lg border p-3"
            open={value.blocks.length === 1 ? true : undefined}
          >
            <summary className="cursor-pointer text-sm font-medium">
              {block.title || `Section ${index + 1}`}
            </summary>
            <div className="mt-4 space-y-4">
              <TextField
                label="Section heading"
                value={block.title}
                onChange={(title) => updateBlock(index, { ...block, title })}
              />
              <TextField
                label="Section text"
                multiline
                max={7000}
                value={block.body}
                onChange={(body) => updateBlock(index, { ...block, body })}
              />
              <ImageFields
                label="Section image"
                value={block.image}
                onChange={(image) => updateBlock(index, { ...block, image })}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField
                  label="Link label"
                  value={block.linkLabel}
                  onChange={(linkLabel) => updateBlock(index, { ...block, linkLabel })}
                />
                <TextField
                  label="Link URL"
                  value={block.linkUrl}
                  max={2048}
                  placeholder="/contact or https://"
                  onChange={(linkUrl) => updateBlock(index, { ...block, linkUrl })}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={index === 0}
                  onClick={() => move(index, index - 1)}
                >
                  <ArrowUp /> Move up
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={index === value.blocks.length - 1}
                  onClick={() => move(index, index + 1)}
                >
                  <ArrowDown /> Move down
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    update(
                      "blocks",
                      value.blocks.filter(({ id }) => id !== block.id),
                    )
                  }
                >
                  <Trash2 /> Remove section
                </Button>
              </div>
            </div>
          </details>
        ))}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={value.blocks.length >= 18}
            onClick={() => {
              update("blocks", [
                ...value.blocks,
                {
                  id: crypto.randomUUID(),
                  title: "",
                  body: "",
                  image: EMPTY_PAGE.heroImage,
                  linkLabel: "",
                  linkUrl: "",
                },
              ]);
            }}
          >
            <Plus /> Add section
          </Button>
          <Button
            type="button"
            variant="ghost"
            aria-expanded={preview}
            onClick={() => setPreview(!preview)}
          >
            {preview ? "Hide section preview" : "Preview images and sections"}
          </Button>
        </div>
        {preview && <ContentBlocks blocks={value.blocks} hero={value.heroImage} />}
      </TabsContent>
      <TabsContent value="seo" className={panelStyle}>
        <TextField
          label="Search title"
          value={value.seoTitle}
          onChange={(text) => update("seoTitle", text)}
        />
        <TextField
          label="Search description"
          multiline
          max={1000}
          value={value.seoDescription}
          onChange={(text) => update("seoDescription", text)}
        />
        <div className="grid gap-3 md:grid-cols-2">
          <TextField
            label="Social title"
            value={value.socialTitle}
            onChange={(text) => update("socialTitle", text)}
          />
          <TextField
            label="Social description"
            max={1000}
            value={value.socialDescription}
            onChange={(text) => update("socialDescription", text)}
          />
        </div>
        <MediaUrlField
          label="Social share image"
          value={value.socialImage}
          onChange={(url) => update("socialImage", url)}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={!PAGES[pageKey].indexable || value.noIndex}
            disabled={!PAGES[pageKey].indexable}
            onChange={(event) => update("noIndex", event.target.checked)}
          />{" "}
          Ask search engines to exclude this page
        </label>
        {!PAGES[pageKey].indexable && (
          <p className="text-xs text-muted-foreground">
            This account or results page is always excluded.
          </p>
        )}
      </TabsContent>
    </Tabs>
  );
}

function ImageFields({
  label,
  value,
  onChange,
  fixed,
}: {
  label: string;
  value: CmsImage;
  onChange: (image: CmsImage) => void;
  fixed?: boolean;
}) {
  return (
    <div className="space-y-3 rounded-lg border p-3">
      <MediaUrlField
        label={label}
        value={value.url}
        onChange={(url) => onChange({ ...value, url })}
      />
      <TextField
        label="Image description (alt text)"
        value={value.alt}
        onChange={(alt) => onChange({ ...value, alt })}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        {!fixed && (
          <label className="grid gap-2 text-sm font-medium">
            Crop
            <select
              className={selectStyle}
              value={value.aspect}
              onChange={(event) =>
                onChange({ ...value, aspect: event.target.value as CmsImage["aspect"] })
              }
            >
              <option value="original">Original ratio</option>
              <option value="wide">Wide</option>
              <option value="square">Square</option>
              <option value="portrait">Portrait</option>
            </select>
          </label>
        )}
        <label className="grid gap-2 text-sm font-medium">
          Focal position
          <select
            className={selectStyle}
            value={value.position}
            onChange={(event) =>
              onChange({ ...value, position: event.target.value as CmsImage["position"] })
            }
          >
            <option value="center">Centre</option>
            <option value="top">Top</option>
            <option value="bottom">Bottom</option>
            <option value="left">Left</option>
            <option value="right">Right</option>
          </select>
        </label>
      </div>
    </div>
  );
}

function SettingsEditor({
  value,
  onChange,
}: {
  value: SiteSettings;
  onChange: (settings: SiteSettings) => void;
}) {
  const set = <Key extends keyof SiteSettings>(key: Key, next: SiteSettings[Key]) =>
    onChange({ ...value, [key]: next });
  return (
    <>
      <section className={panelStyle}>
        <h3 className="font-semibold">Brand & contact</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Site name"
            value={value.siteName}
            placeholder="SkinGrad"
            onChange={(text) => set("siteName", text)}
          />
          <TextField
            label="Support and demo email"
            value={value.supportEmail}
            placeholder={SUPPORT_EMAIL}
            max={254}
            onChange={(text) => set("supportEmail", text)}
          />
          <MediaUrlField
            label="Header and footer logo"
            value={value.logoUrl}
            onChange={(url) => set("logoUrl", url)}
          />
          <MediaUrlField
            label="Browser favicon"
            value={value.faviconUrl}
            onChange={(url) => set("faviconUrl", url)}
          />
          <TextField
            label="Footer tagline"
            value={value.footerTagline}
            placeholder="Understand your skin in seconds."
            onChange={(text) => set("footerTagline", text)}
          />
          <label className="grid gap-2 text-sm font-medium">
            Brand colour palette
            <select
              className={selectStyle}
              value={value.brandPalette}
              onChange={(event) =>
                set("brandPalette", event.target.value as SiteSettings["brandPalette"])
              }
            >
              <option value="original">SkinGrad teal</option>
              <option value="plum">Plum</option>
              <option value="slate">Slate blue</option>
            </select>
          </label>
          <TextField
            label="Site-wide announcement"
            value={value.announcement}
            max={1000}
            onChange={(text) => set("announcement", text)}
          />
        </div>
      </section>
      <section className={panelStyle}>
        <h3 className="font-semibold">Navigation labels</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          {Object.entries({
            experience: "The experience",
            intelligence: "Skin intelligence",
            products: "Ingredients & care",
            professionals: "For Professionals",
          }).map(([key, label]) => {
            const item = key as keyof SiteSettings["navigationLabels"];
            return (
              <TextField
                key={item}
                label={label}
                placeholder={label}
                value={value.navigationLabels[item] ?? ""}
                onChange={(text) =>
                  set("navigationLabels", { ...value.navigationLabels, [item]: text })
                }
              />
            );
          })}
          <TextField
            label="Scan button"
            placeholder="Start scan"
            value={value.headerScanLabel}
            onChange={(text) => set("headerScanLabel", text)}
          />
          <TextField
            label="Scan history link"
            placeholder="My scans"
            value={value.headerProgressLabel}
            onChange={(text) => set("headerProgressLabel", text)}
          />
        </div>
      </section>
      <section className={panelStyle}>
        <h3 className="font-semibold">Search, social & tracking</h3>
        <MediaUrlField
          label="Default social share image"
          value={value.defaultSocialImage}
          onChange={(url) => set("defaultSocialImage", url)}
        />
        <TextField
          label="Default homepage description"
          multiline
          max={1000}
          value={value.defaultDescription}
          onChange={(text) => set("defaultDescription", text)}
        />
        <TextField
          label="Google Search Console verification token"
          value={value.searchConsoleVerification}
          max={128}
          onChange={(text) => set("searchConsoleVerification", text)}
        />
        <TextField
          label="Google Analytics 4 measurement ID"
          value={value.gaMeasurementId}
          placeholder="G-XXXXXXXXXX"
          onChange={(text) => set("gaMeasurementId", text)}
        />
        <p className="text-sm text-muted-foreground">
          A blank ID keeps Google Analytics off. Visitors must opt in. Use a GA4 stream with
          Enhanced Measurement switched off to avoid automatic event tracking.
        </p>
      </section>
    </>
  );
}
